/**
 * pulsar-lite — Physics & Signal Processing Engine (Client-Side)
 * Cold-plasma dispersion delay, intrachannel smearing, SIGPROC .fil reader,
 * incoherent dedispersion, epoch folding, subintegrations, and local DM sweep.
 */

const PulsarEngine = (() => {
  // Standard pulsar astronomy dispersion constant (Lorimer & Kramer, eq. 4.7;
  // convention adopted by TEMPO / TEMPO2 / PRESTO):
  // D = 1 / (2.41e-4) ≈ 4148.808 MHz^2 pc^-1 cm^3 s
  const DISPERSION_CONSTANT = 1.0 / 2.41e-4;

  function dispersionDelay(dm, freqMhz, refFreqMhz = Infinity) {
    if (freqMhz <= 0) return 0.0;
    if (!isFinite(refFreqMhz)) {
      return DISPERSION_CONSTANT * dm * (1.0 / (freqMhz * freqMhz));
    }
    if (refFreqMhz <= 0) return 0.0;
    return DISPERSION_CONSTANT * dm * (1.0 / (freqMhz * freqMhz) - 1.0 / (refFreqMhz * refFreqMhz));
  }

  function intrachannelSmearing(dm, freqMhz, chanBwMhz) {
    if (freqMhz <= 0) return 0.0;
    return 2.0 * DISPERSION_CONSTANT * dm * Math.abs(chanBwMhz) / (freqMhz * freqMhz * freqMhz);
  }

  /**
   * Generate a synthetic filterbank observation (N_samples x N_chans) with
   * cold-plasma dispersive delay relative to the highest frequency in the band.
   */
  function generateSyntheticObservation(options) {
    const {
      sourceName = 'Synthetic',
      durationS = 4.0,
      tsampS = 0.001,
      nChans = 64,
      fch1Mhz = 432.0,
      foffMhz = -1.0,
      dm = 26.764,
      periodS = 0.71452,
      pulseWidthPhase = 0.020,
      interpulse = null,
      snrPerSample = 0.55,
      noiseRms = 8.0,
      seed = 42
    } = options;

    const nSamples = Math.max(64, Math.floor(durationS / tsampS));
    const actualDurationS = nSamples * tsampS;
    const freqs = new Float64Array(nChans);
    for (let c = 0; c < nChans; c++) {
      freqs[c] = fch1Mhz + c * foffMhz;
    }

    let highestFreq = -Infinity;
    let lowestFreq = Infinity;
    for (let c = 0; c < nChans; c++) {
      if (freqs[c] > highestFreq) highestFreq = freqs[c];
      if (freqs[c] < lowestFreq) lowestFreq = freqs[c];
    }

    const delaysS = new Float64Array(nChans);
    for (let c = 0; c < nChans; c++) {
      delaysS[c] = dispersionDelay(dm, freqs[c], highestFreq);
    }

    // Deterministic Park-Miller LCG + Box-Muller Gaussian noise
    let state = seed >>> 0 || 1;
    function rand() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return (state + 1) / 4294967297.0;
    }
    function gaussian() {
      const u1 = Math.max(1e-12, rand());
      const u2 = rand();
      return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    }

    const data = new Float32Array(nSamples * nChans);
    const amp = noiseRms * snrPerSample * 1.45;
    const invTwoSig2 = 1.0 / (2.0 * pulseWidthPhase * pulseWidthPhase);

    const hasInter = Boolean(interpulse && interpulse.relAmp > 0);
    const interCenter = hasInter ? ((0.5 + interpulse.offsetPhase) % 1.0) : 0.0;
    const interAmp = hasInter ? amp * interpulse.relAmp : 0.0;
    const interInvTwoSig2 = hasInter ? 1.0 / (2.0 * interpulse.widthPhase * interpulse.widthPhase) : 0.0;

    for (let i = 0; i < nSamples; i++) {
      const t = i * tsampS;
      const baseIdx = i * nChans;

      for (let c = 0; c < nChans; c++) {
        const tAligned = t - delaysS[c];
        const phase = ((tAligned / periodS) % 1.0 + 1.0) % 1.0;

        let dMain = Math.abs(phase - 0.5);
        if (dMain > 0.5) dMain = 1.0 - dMain;
        let pulse = amp * Math.exp(-(dMain * dMain) * invTwoSig2);

        if (hasInter) {
          let dInter = Math.abs(phase - interCenter);
          if (dInter > 0.5) dInter = 1.0 - dInter;
          pulse += interAmp * Math.exp(-(dInter * dInter) * interInvTwoSig2);
        }

        data[baseIdx + c] = 128.0 + gaussian() * noiseRms + pulse;
      }
    }

    return {
      sourceName,
      formatName: 'Sintético (filterbank)',
      isSynthetic: true,
      startMjd: 60000.0,
      nSamples,
      totalSamplesInFile: nSamples,
      truncated: false,
      nChans,
      tsampS,
      durationS: actualDurationS,
      fch1Mhz,
      foffMhz,
      highestFreq,
      lowestFreq,
      freqs,
      data,
      trueDm: dm,
      truePeriodS: periodS,
      totalBandDelay: dispersionDelay(dm, lowestFreq, highestFreq),
      maxChanSmear: intrachannelSmearing(dm, lowestFreq, foffMhz)
    };
  }

  /**
   * Parse a local SIGPROC filterbank (.fil) file from an ArrayBuffer.
   * Mirrors src/pulsar_lite/io/sigproc.py (8, 16, or 32-bit samples).
   */
  function parseSigprocFilterbank(arrayBuffer, fileName = 'observation.fil', maxFloats = 2097152) {
    const view = new DataView(arrayBuffer);
    const totalBytes = arrayBuffer.byteLength;
    let offset = 0;

    const decoder = new TextDecoder('utf-8');
    function readString() {
      if (offset + 4 > totalBytes) throw new Error('Fin inesperado al leer longitud de cadena SIGPROC.');
      const len = view.getUint32(offset, true);
      offset += 4;
      if (len === 0 || len > 10000 || offset + len > totalBytes) {
        throw new Error(`Longitud de clave SIGPROC inválida (${len}). El archivo no parece ser un .fil válido.`);
      }
      const bytes = new Uint8Array(arrayBuffer, offset, len);
      offset += len;
      return decoder.decode(bytes);
    }

    const startTag = readString();
    if (startTag !== 'HEADER_START') {
      throw new Error(`Cabecera inválida: se esperaba "HEADER_START", se obtuvo "${startTag}".`);
    }

    const INT_KEYS = new Set([
      'telescope_id', 'machine_id', 'data_type', 'nchans', 'nbits',
      'nifs', 'barycentric', 'pulsarcentric', 'ibeam', 'nbeams', 'nsamples'
    ]);
    const DOUBLE_KEYS = new Set([
      'tstart', 'tsamp', 'fch1', 'foff', 'refdm', 'az_start',
      'za_start', 'src_raj', 'src_dej', 'period'
    ]);
    const STR_KEYS = new Set(['source_name', 'rawdatafile']);

    const header = {};
    let guard = 0;
    while (offset < totalBytes && guard < 256) {
      guard++;
      const kw = readString();
      if (kw === 'HEADER_END') break;

      if (INT_KEYS.has(kw)) {
        header[kw] = view.getInt32(offset, true);
        offset += 4;
      } else if (DOUBLE_KEYS.has(kw)) {
        header[kw] = view.getFloat64(offset, true);
        offset += 8;
      } else if (STR_KEYS.has(kw)) {
        header[kw] = readString();
      } else if (kw === 'signed') {
        header[kw] = view.getUint8(offset);
        offset += 1;
      } else {
        throw new Error(`Clave SIGPROC no soportada en cabecera: "${kw}".`);
      }
    }

    const nChans = header.nchans;
    const nbits = header.nbits || 8;
    const tsampS = header.tsamp;
    const fch1Mhz = header.fch1;
    const foffMhz = header.foff;
    const startMjd = header.tstart || 0.0;
    const sourceName = (header.source_name || fileName).trim() || fileName;

    if (!nChans || !tsampS || fch1Mhz === undefined || foffMhz === undefined) {
      throw new Error('Faltan metadatos obligatorios en la cabecera SIGPROC (nchans, tsamp, fch1, foff).');
    }
    if (nbits !== 8 && nbits !== 16 && nbits !== 32) {
      throw new Error(`Profundidad de bits nbits=${nbits} no soportada en el navegador (soportado: 8, 16, 32).`);
    }

    const bytesPerVal = nbits / 8;
    const dataBytes = totalBytes - offset;
    const totalSamplesInFile = Math.floor(dataBytes / (nChans * bytesPerVal));
    if (totalSamplesInFile < 16) {
      throw new Error(`Muy pocas muestras temporales en el archivo (${totalSamplesInFile}).`);
    }

    const maxSamplesAllowed = Math.max(64, Math.floor(maxFloats / nChans));
    const truncated = totalSamplesInFile > maxSamplesAllowed;
    const nSamples = truncated ? maxSamplesAllowed : totalSamplesInFile;

    const totalVals = nSamples * nChans;
    const data = new Float32Array(totalVals);

    if (nbits === 8) {
      const signedFlag = header.signed === 1;
      const raw = signedFlag
        ? new Int8Array(arrayBuffer, offset, totalVals)
        : new Uint8Array(arrayBuffer, offset, totalVals);
      for (let i = 0; i < totalVals; i++) data[i] = raw[i];
    } else if (nbits === 16) {
      for (let i = 0; i < totalVals; i++) {
        data[i] = view.getUint16(offset + i * 2, true);
      }
    } else if (nbits === 32) {
      for (let i = 0; i < totalVals; i++) {
        data[i] = view.getFloat32(offset + i * 4, true);
      }
    }

    const freqs = new Float64Array(nChans);
    let highestFreq = -Infinity;
    let lowestFreq = Infinity;
    for (let c = 0; c < nChans; c++) {
      const f = fch1Mhz + c * foffMhz;
      freqs[c] = f;
      if (f > highestFreq) highestFreq = f;
      if (f < lowestFreq) lowestFreq = f;
    }

    const durationS = nSamples * tsampS;
    const refDm = typeof header.refdm === 'number' && isFinite(header.refdm) ? header.refdm : 0.0;
    const refPeriod = typeof header.period === 'number' && header.period > 0 ? header.period : null;

    return {
      sourceName,
      formatName: `SIGPROC .fil (${nbits}-bit)`,
      isSynthetic: false,
      startMjd,
      nSamples,
      totalSamplesInFile,
      truncated,
      nChans,
      tsampS,
      durationS,
      fch1Mhz,
      foffMhz,
      highestFreq,
      lowestFreq,
      freqs,
      data,
      trueDm: refDm,
      truePeriodS: refPeriod,
      totalBandDelay: dispersionDelay(refDm, lowestFreq, highestFreq),
      maxChanSmear: intrachannelSmearing(refDm, lowestFreq, foffMhz)
    };
  }

  /**
   * Perform incoherent dedispersion by integer sample shifts relative to the
   * highest frequency in the band. Regions with zero channel coverage are NaN.
   */
  function dedisperseIncoherent(obs, trialDm) {
    const { nSamples, nChans, tsampS, freqs, data, highestFreq } = obs;
    const shifts = new Int32Array(nChans);
    for (let c = 0; c < nChans; c++) {
      const delayS = dispersionDelay(trialDm, freqs[c], highestFreq);
      shifts[c] = Math.round(delayS / tsampS);
    }

    const dedispersed = new Float64Array(nSamples);
    const counts = new Float64Array(nSamples);

    for (let c = 0; c < nChans; c++) {
      const shift = shifts[c];
      if (shift >= 0) {
        const limit = nSamples - shift;
        for (let i = 0; i < limit; i++) {
          dedispersed[i] += data[(i + shift) * nChans + c];
          counts[i] += 1.0;
        }
      } else {
        const start = -shift;
        for (let i = start; i < nSamples; i++) {
          dedispersed[i] += data[(i + shift) * nChans + c];
          counts[i] += 1.0;
        }
      }
    }

    for (let i = 0; i < nSamples; i++) {
      if (counts[i] > 0) {
        dedispersed[i] /= counts[i];
      } else {
        dedispersed[i] = NaN;
      }
    }

    return dedispersed;
  }

  /**
   * Shift channels in time without collapsing frequency, returning a 2D slice
   * [numSamples x nChans] for visual comparison (raw vs. dedispersed waterfall).
   */
  function getDedispersedSlice(obs, trialDm, startSample, numSamples) {
    const { nSamples, nChans, tsampS, freqs, data, highestFreq } = obs;
    const shifts = new Int32Array(nChans);
    for (let c = 0; c < nChans; c++) {
      shifts[c] = Math.round(dispersionDelay(trialDm, freqs[c], highestFreq) / tsampS);
    }

    const out = new Float32Array(numSamples * nChans);
    for (let i = 0; i < numSamples; i++) {
      const outBase = i * nChans;
      const sampleIdx = startSample + i;
      for (let c = 0; c < nChans; c++) {
        const srcIdx = sampleIdx + shifts[c];
        if (srcIdx >= 0 && srcIdx < nSamples) {
          out[outBase + c] = data[srcIdx * nChans + c];
        } else {
          out[outBase + c] = NaN;
        }
      }
    }
    return out;
  }

  /**
   * Epoch fold a dedispersed 1D time series into nBins phase bins.
   * Uses absolute time t = tStartS + i * tsampS and ignores NaN samples.
   */
  function foldProfile(timeSeries, tsampS, periodS, nBins = 64, tStartS = 0.0) {
    const nSamples = timeSeries.length;
    const profile = new Float64Array(nBins);
    const counts = new Float64Array(nBins);

    for (let i = 0; i < nSamples; i++) {
      const val = timeSeries[i];
      if (!isFinite(val)) continue;
      const t = tStartS + i * tsampS;
      const phase = ((t / periodS) % 1.0 + 1.0) % 1.0;
      let bin = Math.floor(phase * nBins);
      if (bin >= nBins) bin = nBins - 1;
      if (bin < 0) bin = 0;
      profile[bin] += val;
      counts[bin] += 1.0;
    }

    // Compute mean across populated bins for graceful fill of any unexposed bin
    let populatedSum = 0;
    let populatedCount = 0;
    for (let b = 0; b < nBins; b++) {
      if (counts[b] > 0) {
        profile[b] /= counts[b];
        populatedSum += profile[b];
        populatedCount++;
      }
    }
    const fallbackVal = populatedCount > 0 ? populatedSum / populatedCount : 0.0;
    for (let b = 0; b < nBins; b++) {
      if (counts[b] === 0) profile[b] = fallbackVal;
    }

    // Peak bin
    let maxBin = 0;
    for (let b = 1; b < nBins; b++) {
      if (profile[b] > profile[maxBin]) maxBin = b;
    }

    // Robust off-pulse baseline via iterative sigma clipping (handles interpulses cleanly)
    let offMask = new Uint8Array(nBins).fill(1);
    const excludeHalf = Math.max(1, Math.floor(nBins * 0.10));
    for (let b = 0; b < nBins; b++) {
      const d = Math.min(Math.abs(b - maxBin), nBins - Math.abs(b - maxBin));
      if (d <= excludeHalf) offMask[b] = 0;
    }

    let baselineMean = fallbackVal;
    let baselineRms = 1e-9;
    for (let iter = 0; iter < 3; iter++) {
      let sum = 0;
      let cnt = 0;
      for (let b = 0; b < nBins; b++) {
        if (offMask[b]) {
          sum += profile[b];
          cnt++;
        }
      }
      if (cnt < 4) break;
      baselineMean = sum / cnt;
      let vSum = 0;
      for (let b = 0; b < nBins; b++) {
        if (offMask[b]) {
          const diff = profile[b] - baselineMean;
          vSum += diff * diff;
        }
      }
      baselineRms = Math.sqrt(vSum / Math.max(1, cnt - 1)) || 1e-9;
      let removed = 0;
      for (let b = 0; b < nBins; b++) {
        if (offMask[b] && (profile[b] - baselineMean) > 2.8 * baselineRms) {
          offMask[b] = 0;
          removed++;
        }
      }
      if (removed === 0) break;
    }

    const peakFlux = profile[maxBin] - baselineMean;
    const snr = Math.max(0.0, peakFlux / baselineRms);

    // Circular FWHM (W50) around peak
    const halfLevel = baselineMean + peakFlux * 0.5;
    let leftSteps = 0;
    while (leftSteps < nBins / 2) {
      const idx = (maxBin - leftSteps - 1 + nBins) % nBins;
      if (profile[idx] > halfLevel) leftSteps++;
      else break;
    }
    let rightSteps = 0;
    while (rightSteps < nBins / 2) {
      const idx = (maxBin + rightSteps + 1) % nBins;
      if (profile[idx] > halfLevel) rightSteps++;
      else break;
    }
    const w50Bins = Math.max(1, leftSteps + rightSteps + 1);
    const w50Fraction = w50Bins / nBins;
    const w50Ms = w50Fraction * periodS * 1000.0;

    // Reduced chi-squared relative to off-pulse baseline
    let chi2 = 0;
    for (let b = 0; b < nBins; b++) {
      const z = (profile[b] - baselineMean) / baselineRms;
      chi2 += z * z;
    }
    chi2 /= Math.max(1, nBins - 1);

    const phaseBins = new Array(nBins);
    for (let b = 0; b < nBins; b++) {
      phaseBins[b] = (b + 0.5) / nBins;
    }

    return {
      nBins,
      profile: Array.from(profile),
      exposure: Array.from(counts),
      phaseBins,
      maxBin,
      peakPhase: (maxBin + 0.5) / nBins,
      baselineMean,
      baselineRms,
      peakFlux,
      snr,
      w50Bins,
      w50Fraction,
      w50Ms,
      chi2
    };
  }

  /**
   * Compute subintegrations matrix (time vs. phase) preserving absolute time
   * phase coherence so period errors appear as diagonal drift d(phi)/dt = -dP / P^2.
   */
  function computeSubintegrations(timeSeries, tsampS, periodS, nBins = 64) {
    const totalSamples = timeSeries.length;
    const totalDurationS = totalSamples * tsampS;
    const nPeriods = totalDurationS / periodS;

    // Ensure each subintegration spans at least ~1 full period whenever possible
    const nSub = Math.max(4, Math.min(16, Math.floor(nPeriods)));
    const samplesPerSub = Math.max(1, Math.floor(totalSamples / nSub));
    const matrix = [];

    for (let s = 0; s < nSub; s++) {
      const startIdx = s * samplesPerSub;
      const endIdx = (s === nSub - 1) ? totalSamples : (startIdx + samplesPerSub);
      const subSlice = timeSeries.subarray(startIdx, endIdx);
      const tStartS = startIdx * tsampS;
      const subFold = foldProfile(subSlice, tsampS, periodS, nBins, tStartS);
      matrix.push(subFold.profile);
    }

    return {
      nSub,
      nBins,
      durationS: totalDurationS,
      matrix
    };
  }

  /**
   * Compute local DM trial sweep (SNR vs. trial DM).
   */
  function computeDmCurve(obs, centerDm, periodS, nBins = 64, nTrials = 31, rangeRatio = 0.55) {
    let minDm;
    let maxDm;
    if (centerDm > 0.2) {
      minDm = Math.max(0.0, centerDm * (1.0 - rangeRatio));
      maxDm = centerDm * (1.0 + rangeRatio);
    } else {
      minDm = 0.0;
      maxDm = 50.0;
    }
    const step = (maxDm - minDm) / Math.max(1, nTrials - 1);

    const trialDms = new Array(nTrials);
    const snrs = new Array(nTrials);
    let bestIdx = 0;

    for (let i = 0; i < nTrials; i++) {
      const dm = minDm + i * step;
      const dedisp = dedisperseIncoherent(obs, dm);
      const folded = foldProfile(dedisp, obs.tsampS, periodS, nBins, 0.0);
      trialDms[i] = dm;
      snrs[i] = folded.snr;
      if (folded.snr > snrs[bestIdx]) bestIdx = i;
    }

    return {
      trialDms,
      snrs,
      minDm,
      maxDm,
      bestDm: trialDms[bestIdx],
      bestSnr: snrs[bestIdx]
    };
  }

  return {
    DISPERSION_CONSTANT,
    dispersionDelay,
    intrachannelSmearing,
    generateSyntheticObservation,
    parseSigprocFilterbank,
    dedisperseIncoherent,
    getDedispersedSlice,
    foldProfile,
    computeSubintegrations,
    computeDmCurve
  };
})();
