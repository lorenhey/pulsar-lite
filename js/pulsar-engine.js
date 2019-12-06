/**
 * pulsar-lite - Pulsar Physics Engine
 * Cold-plasma interstellar dispersion, incoherent dedispersion,
 * epoch folding, and subintegration phase-coherence matrix.
 */

const PulsarEngine = (() => {
  // Standard pulsar dispersion constant k_DM (Lorimer & Kramer, 1 / 2.41e-4)
  const DISPERSION_CONSTANT = 1.0 / 2.41e-4; // 4148.808 MHz^2 pc^-1 cm^3 s

  /**
   * Calculate cold-plasma dispersion delay in seconds.
   */
  function dispersionDelay(dm, freqMhz, refFreqMhz = Infinity) {
    if (freqMhz <= 0) return 0.0;
    if (!isFinite(refFreqMhz)) {
      return DISPERSION_CONSTANT * dm * (1.0 / (freqMhz * freqMhz));
    }
    return DISPERSION_CONSTANT * dm * (1.0 / (freqMhz * freqMhz) - 1.0 / (refFreqMhz * refFreqMhz));
  }

  /**
   * Calculate intrachannel smearing in seconds across a channel bandwidth.
   */
  function intrachannelSmearing(dm, freqMhz, chanBwMhz) {
    if (freqMhz <= 0) return 0.0;
    return 2.0 * DISPERSION_CONSTANT * dm * Math.abs(chanBwMhz) / (freqMhz * freqMhz * freqMhz);
  }

  /**
   * Synthesize a channelized filterbank observation (N_samples x N_chans).
   */
  function generateSyntheticObservation(options) {
    const {
      durationS = 4.0,
      tsampS = 0.001,
      nChans = 64,
      fch1Mhz = 1450.0,
      foffMhz = -1.0,
      dm = 26.764,
      periodS = 0.71452,
      pulseWidthPhase = 0.04,
      snrPerSample = 0.6,
      noiseRms = 8.0,
      seed = 42
    } = options;

    const nSamples = Math.floor(durationS / tsampS);
    const freqs = [];
    for (let c = 0; c < nChans; c++) {
      freqs.push(fch1Mhz + c * foffMhz);
    }

    const highestFreq = Math.max(...freqs);
    const delaysS = freqs.map(f => dispersionDelay(dm, f, highestFreq));

    // Simple pseudo-random generator with seed
    let s = seed;
    function rand() {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280.0;
    }
    function gaussian() {
      const u1 = Math.max(1e-10, rand());
      const u2 = rand();
      return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }

    // Allocate 2D matrix: data[sample][chan]
    // Flattened Float32Array: index = sIdx * nChans + cIdx
    const data = new Float32Array(nSamples * nChans);
    const amp = noiseRms * snrPerSample * 1.5;

    for (let i = 0; i < nSamples; i++) {
      const t = i * tsampS;
      const baseIdx = i * nChans;

      for (let c = 0; c < nChans; c++) {
        // Dispersed pulse arrival
        const tAligned = t - delaysS[c];
        const phase = ((tAligned / periodS) % 1.0 + 1.0) % 1.0;
        const phaseDiff = Math.abs(phase - 0.5);
        const minPhaseDiff = Math.min(phaseDiff, 1.0 - phaseDiff);

        const pulse = amp * Math.exp(-(minPhaseDiff * minPhaseDiff) / (2.0 * pulseWidthPhase * pulseWidthPhase));
        const noise = gaussian() * noiseRms + 128.0;

        data[baseIdx + c] = noise + pulse;
      }
    }

    const lowestFreq = Math.min(...freqs);
    const totalBandDelay = dispersionDelay(dm, lowestFreq, highestFreq);
    const maxChanSmear = intrachannelSmearing(dm, lowestFreq, foffMhz);

    return {
      nSamples,
      nChans,
      tsampS,
      durationS,
      freqs,
      data,
      trueDm: dm,
      truePeriodS: periodS,
      totalBandDelay,
      maxChanSmear
    };
  }

  /**
   * Perform incoherent dedispersion by shifting channels in time.
   */
  function dedisperseIncoherent(obs, trialDm) {
    const { nSamples, nChans, tsampS, freqs, data } = obs;
    const highestFreq = Math.max(...freqs);
    const delaysS = freqs.map(f => dispersionDelay(trialDm, f, highestFreq));
    const shiftsSamples = delaysS.map(d => Math.round(d / tsampS));

    const dedispersed = new Float64Array(nSamples);
    const counts = new Float64Array(nSamples);

    for (let c = 0; c < nChans; c++) {
      const shift = shiftsSamples[c];
      for (let i = 0; i < nSamples; i++) {
        const srcIdx = i + shift;
        if (srcIdx < nSamples) {
          dedispersed[i] += data[srcIdx * nChans + c];
          counts[i] += 1.0;
        }
      }
    }

    for (let i = 0; i < nSamples; i++) {
      if (counts[i] > 0) dedispersed[i] /= counts[i];
    }

    return dedispersed;
  }

  /**
   * Fold dedispersed time series into pulse profile with N_bins.
   */
  function foldProfile(timeSeries, tsampS, periodS, nBins = 64) {
    const nSamples = timeSeries.length;
    const profile = new Float64Array(nBins);
    const counts = new Float64Array(nBins);

    for (let i = 0; i < nSamples; i++) {
      const t = i * tsampS;
      const phase = ((t / periodS) % 1.0 + 1.0) % 1.0;
      const bin = Math.min(nBins - 1, Math.floor(phase * nBins));
      profile[bin] += timeSeries[i];
      counts[bin] += 1.0;
    }

    for (let b = 0; b < nBins; b++) {
      if (counts[b] > 0) profile[b] /= counts[b];
    }

    // Metrics: Find off-pulse baseline and peak
    let maxBin = 0;
    for (let b = 1; b < nBins; b++) {
      if (profile[b] > profile[maxBin]) maxBin = b;
    }

    // Off-pulse median / mean (exclude window around peak)
    const windowBins = Math.max(2, Math.floor(nBins * 0.15));
    const offPulseVals = [];
    for (let b = 0; b < nBins; b++) {
      const dist = Math.min(Math.abs(b - maxBin), nBins - Math.abs(b - maxBin));
      if (dist > windowBins) {
        offPulseVals.push(profile[b]);
      }
    }

    let baselineMean = 0;
    if (offPulseVals.length > 0) {
      baselineMean = offPulseVals.reduce((a, b) => a + b, 0) / offPulseVals.length;
    }
    let baselineVar = 0;
    for (const v of offPulseVals) {
      const diff = v - baselineMean;
      baselineVar += diff * diff;
    }
    const baselineRms = Math.sqrt(baselineVar / Math.max(1, offPulseVals.length - 1)) || 1.0;

    const peakFlux = profile[maxBin] - baselineMean;
    const snr = Math.max(0, peakFlux / baselineRms);

    // Compute FWHM (W50)
    const halfLevel = baselineMean + peakFlux * 0.5;
    let leftBin = maxBin;
    while (leftBin > 0 && profile[leftBin] > halfLevel) leftBin--;
    let rightBin = maxBin;
    while (rightBin < nBins - 1 && profile[rightBin] > halfLevel) rightBin++;
    const w50Fraction = Math.abs(rightBin - leftBin) / nBins;
    const w50Ms = w50Fraction * periodS * 1000.0;

    // Reduced Chi-squared
    let chi2 = 0;
    for (let b = 0; b < nBins; b++) {
      const normDiff = (profile[b] - baselineMean) / baselineRms;
      chi2 += normDiff * normDiff;
    }
    chi2 /= Math.max(1, nBins - 1);

    const phaseBins = [];
    for (let b = 0; b < nBins; b++) {
      phaseBins.push((b + 0.5) / nBins);
    }

    return {
      nBins,
      profile: Array.from(profile),
      phaseBins,
      maxBin,
      peakPhase: (maxBin + 0.5) / nBins,
      baselineMean,
      baselineRms,
      peakFlux,
      snr,
      w50Fraction,
      w50Ms,
      chi2
    };
  }

  /**
   * Compute Subintegrations Matrix (Phase vs Time Waterfall)
   */
  function computeSubintegrations(timeSeries, tsampS, periodS, nSub = 16, nBins = 64) {
    const totalSamples = timeSeries.length;
    const samplesPerSub = Math.floor(totalSamples / nSub);
    const subMatrix = [];

    for (let s = 0; s < nSub; s++) {
      const startIdx = s * samplesPerSub;
      const subSlice = timeSeries.slice(startIdx, startIdx + samplesPerSub);
      const subFold = foldProfile(subSlice, tsampS, periodS, nBins);
      subMatrix.push(subFold.profile);
    }

    return {
      nSub,
      nBins,
      matrix: subMatrix
    };
  }

  /**
   * Compute DM trial search curve (SNR vs trial DM).
   */
  function computeDmCurve(obs, baseDm, periodS, nTrials = 21, rangeRatio = 0.5) {
    const minDm = Math.max(0.1, baseDm * (1.0 - rangeRatio));
    const maxDm = baseDm * (1.0 + rangeRatio);
    const step = (maxDm - minDm) / (nTrials - 1);

    const trialDms = [];
    const snrs = [];

    for (let i = 0; i < nTrials; i++) {
      const dm = minDm + i * step;
      const dedisp = dedisperseIncoherent(obs, dm);
      const folded = foldProfile(dedisp, obs.tsampS, periodS, 64);
      trialDms.push(dm);
      snrs.push(folded.snr);
    }

    return { trialDms, snrs };
  }

  return {
    DISPERSION_CONSTANT,
    dispersionDelay,
    intrachannelSmearing,
    generateSyntheticObservation,
    dedisperseIncoherent,
    foldProfile,
    computeSubintegrations,
    computeDmCurve
  };
})();
