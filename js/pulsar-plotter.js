/**
 * pulsar-lite — Scientific Plot Renderer
 * Archival observatory aesthetic: white plot fields, fine charcoal axes,
 * inverted grayscale waterfalls rendered via offscreen canvas embedded inside
 * exact SVG coordinate frames, and rust-red / ochre diagnostic overlays.
 */

const PulsarPlotter = (() => {
  const INK_PRIMARY = '#1b2e3c';
  const INK_AXIS = '#2a2824';
  const INK_LABEL = '#3f3c35';
  const INK_GRID = '#e3dfd5';
  const ACCENT_RUST = '#9b2c2c';
  const ACCENT_OCHRE = '#8a5a14';
  const FONT_MONO = '"DejaVu Sans Mono", "Liberation Mono", "Courier New", monospace';

  function niceTicks(minVal, maxVal, count = 5) {
    const span = maxVal - minVal;
    if (!(span > 0) || !isFinite(span)) return [minVal];
    const roughStep = span / Math.max(1, count - 1);
    const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const norm = roughStep / mag;
    let step;
    if (norm <= 1.5) step = 1 * mag;
    else if (norm <= 3) step = 2 * mag;
    else if (norm <= 7) step = 5 * mag;
    else step = 10 * mag;

    const start = Math.ceil(minVal / step) * step;
    const ticks = [];
    for (let v = start; v <= maxVal + step * 1e-6; v += step) {
      ticks.push(Math.abs(v) < 1e-12 ? 0 : v);
    }
    return ticks;
  }

  function formatTick(v, span) {
    if (!isFinite(v)) return '';
    if (span >= 50) return v.toFixed(0);
    if (span >= 5) return v.toFixed(1);
    if (span >= 0.5) return v.toFixed(2);
    return v.toFixed(3);
  }

  /**
   * Compute robust percentile bounds [pLow, pHigh] of finite values in a Float32Array.
   */
  function percentileBounds(arr, pLow = 0.03, pHigh = 0.995) {
    const finite = [];
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (isFinite(v)) finite.push(v);
    }
    if (finite.length === 0) return { lo: 0, hi: 1 };
    finite.sort((a, b) => a - b);
    const lo = finite[Math.floor(pLow * (finite.length - 1))];
    const hi = finite[Math.floor(pHigh * (finite.length - 1))];
    return { lo, hi: hi > lo ? hi : lo + 1 };
  }

  /**
   * Map normalized value [0, 1] to inverted observatory grayscale + subtle slate ink.
   * 0 -> crisp paper white (#fbfaf6), 1 -> deep Prussian charcoal (#13212c).
   */
  function mapIntensityRgb(norm) {
    const t = Math.pow(Math.max(0, Math.min(1, norm)), 1.05);
    const r = Math.round(251 - t * (251 - 19));
    const g = Math.round(250 - t * (250 - 33));
    const b = Math.round(246 - t * (246 - 44));
    return [r, g, b];
  }

  /**
   * 1. Folded Pulse Profile (2 rotational cycles [0, 2])
   */
  function renderFoldedProfile(container, foldResult) {
    if (!container || !foldResult) return;

    const width = 560;
    const height = 250;
    const padL = 64;
    const padR = 16;
    const padT = 18;
    const padB = 40;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const prof = foldResult.profile;
    const nBins = prof.length;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let b = 0; b < nBins; b++) {
      if (prof[b] < minVal) minVal = prof[b];
      if (prof[b] > maxVal) maxVal = prof[b];
    }
    const rawSpan = Math.max(1e-6, maxVal - minVal);
    minVal -= rawSpan * 0.14;
    maxVal += rawSpan * 0.20;
    const ySpan = maxVal - minVal;

    const mapX = (phase) => padL + (phase / 2.0) * plotW;
    const mapY = (val) => (padT + plotH) - ((val - minVal) / ySpan) * plotH;

    // Step/polyline path across 2 full cycles [0, 2]
    let lineD = '';
    let areaD = '';
    const totalSteps = nBins * 2;
    for (let k = 0; k < totalSteps; k++) {
      const b = k % nBins;
      const p0 = k / nBins;
      const p1 = (k + 1) / nBins;
      const x0 = mapX(p0);
      const x1 = mapX(p1);
      const y = mapY(prof[b]);
      if (k === 0) {
        lineD += `M ${x0.toFixed(2)} ${y.toFixed(2)} L ${x1.toFixed(2)} ${y.toFixed(2)}`;
        areaD += `M ${x0.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${x0.toFixed(2)} ${y.toFixed(2)} L ${x1.toFixed(2)} ${y.toFixed(2)}`;
      } else {
        lineD += ` L ${x0.toFixed(2)} ${y.toFixed(2)} L ${x1.toFixed(2)} ${y.toFixed(2)}`;
        areaD += ` L ${x0.toFixed(2)} ${y.toFixed(2)} L ${x1.toFixed(2)} ${y.toFixed(2)}`;
      }
    }
    areaD += ` L ${mapX(2.0).toFixed(2)} ${(padT + plotH).toFixed(2)} Z`;

    const baseY = mapY(foldResult.baselineMean);
    const peakPhase = foldResult.peakPhase;
    const peakX1 = mapX(peakPhase);
    const peakX2 = mapX(peakPhase + 1.0);
    const peakY = mapY(prof[foldResult.maxBin]);

    // W50 caliper on first cycle (place label cleanly to the right/left of pulse to avoid overlapping peak)
    const halfLevel = foldResult.baselineMean + foldResult.peakFlux * 0.5;
    const halfY = mapY(halfLevel);
    const w50Half = foldResult.w50Fraction * 0.5;
    const calX1 = mapX(Math.max(0.0, peakPhase - w50Half));
    const calX2 = mapX(Math.min(2.0, peakPhase + w50Half));
    const placeRight = (calX2 + 95) < (padL + plotW);
    const w50LabelX = placeRight ? (calX2 + 7) : (calX1 - 7);
    const w50Anchor = placeRight ? 'start' : 'end';
    const w50LabelY = Math.max(padT + 14, Math.min(padT + plotH - 8, halfY + 3.5));

    // X ticks (0.0 to 2.0)
    let xTicksSvg = '';
    for (let p = 0; p <= 2.001; p += 0.5) {
      const x = mapX(p);
      xTicksSvg += `
        <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="${INK_GRID}" stroke-width="${p === 1.0 ? 1.1 : 0.7}" ${p === 1.0 ? 'stroke-dasharray="3 3"' : ''}/>
        <line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${x.toFixed(1)}" y="${padT + plotH + 16}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="middle">${p.toFixed(1)}</text>
      `;
    }

    // Y ticks
    const yTicks = niceTicks(minVal, maxVal, 5);
    let yTicksSvg = '';
    for (const v of yTicks) {
      const y = mapY(v);
      if (y < padT + 2 || y > padT + plotH - 2) continue;
      yTicksSvg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="${INK_GRID}" stroke-width="0.7"/>
        <line x1="${padL - 4}" y1="${y.toFixed(1)}" x2="${padL}" y2="${y.toFixed(1)}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="end">${formatTick(v, ySpan)}</text>
      `;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="Perfil promedio plegado en dos ciclos de fase">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#ffffff"/>
        ${yTicksSvg}
        ${xTicksSvg}
        <path d="${areaD}" fill="${INK_PRIMARY}" fill-opacity="0.08"/>
        <line x1="${padL}" y1="${baseY.toFixed(2)}" x2="${padL + plotW}" y2="${baseY.toFixed(2)}" stroke="#7a7468" stroke-width="1" stroke-dasharray="4 3"/>
        <path d="${lineD}" fill="none" stroke="${INK_PRIMARY}" stroke-width="1.6"/>
        <line x1="${calX1.toFixed(2)}" y1="${halfY.toFixed(2)}" x2="${calX2.toFixed(2)}" y2="${halfY.toFixed(2)}" stroke="${ACCENT_OCHRE}" stroke-width="2"/>
        <line x1="${calX1.toFixed(2)}" y1="${(halfY - 3).toFixed(2)}" x2="${calX1.toFixed(2)}" y2="${(halfY + 3).toFixed(2)}" stroke="${ACCENT_OCHRE}" stroke-width="1.4"/>
        <line x1="${calX2.toFixed(2)}" y1="${(halfY - 3).toFixed(2)}" x2="${calX2.toFixed(2)}" y2="${(halfY + 3).toFixed(2)}" stroke="${ACCENT_OCHRE}" stroke-width="1.4"/>
        <text x="${w50LabelX.toFixed(1)}" y="${w50LabelY.toFixed(1)}" fill="${ACCENT_OCHRE}" font-size="10" font-family='${FONT_MONO}' font-weight="bold" text-anchor="${w50Anchor}">W50 = ${foldResult.w50Ms.toFixed(2)} ms</text>
        <circle cx="${peakX1.toFixed(2)}" cy="${peakY.toFixed(2)}" r="3.2" fill="${ACCENT_RUST}" stroke="#ffffff" stroke-width="1"/>
        <circle cx="${peakX2.toFixed(2)}" cy="${peakY.toFixed(2)}" r="3.2" fill="${ACCENT_RUST}" stroke="#ffffff" stroke-width="1"/>
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${INK_AXIS}" stroke-width="1.1"/>
        <text x="${padL + plotW / 2}" y="${height - 7}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle">Fase rotacional ϕ (2 ciclos)</text>
        <text x="15" y="${padT + plotH / 2}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle" transform="rotate(-90 15 ${padT + plotH / 2})">Intensidad (u.a.)</text>
      </svg>
    `;
  }

  /**
   * 2. Subintegrations Matrix (Time vs. Phase, 2 cycles [0, 2])
   */
  function renderSubintegrations(container, subData) {
    if (!container || !subData) return;

    const width = 440;
    const height = 250;
    const padL = 54;
    const padR = 14;
    const padT = 18;
    const padB = 40;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const { nSub, nBins, durationS, matrix } = subData;
    const cols = nBins * 2;

    // Render crisp offscreen canvas: row 0 = top (latest subint), row nSub-1 = bottom (t = 0)
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = nSub;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(cols, nSub);

    // Flatten for global robust bounds (keeps quiet subints honest)
    const flat = new Float32Array(nSub * nBins);
    let ptr = 0;
    for (let s = 0; s < nSub; s++) {
      for (let b = 0; b < nBins; b++) {
        flat[ptr++] = matrix[s][b];
      }
    }
    const { lo, hi } = percentileBounds(flat, 0.04, 0.995);
    const span = Math.max(1e-6, hi - lo);

    for (let s = 0; s < nSub; s++) {
      const yRow = nSub - 1 - s; // t=0 at bottom, t=durationS at top
      const rowData = matrix[s];
      for (let k = 0; k < cols; k++) {
        const val = rowData[k % nBins];
        const norm = (val - lo) / span;
        const [r, g, b] = mapIntensityRgb(norm);
        const idx = (yRow * cols + k) * 4;
        imgData.data[idx] = r;
        imgData.data[idx + 1] = g;
        imgData.data[idx + 2] = b;
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');

    // Time axis units (ms if < 1 s, else s)
    const useMs = durationS < 1.0;
    const tMaxDisp = useMs ? durationS * 1000.0 : durationS;
    const tUnit = useMs ? 'ms' : 's';

    let xTicksSvg = '';
    for (let p = 0; p <= 2.001; p += 0.5) {
      const x = padL + (p / 2.0) * plotW;
      xTicksSvg += `
        <line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${x.toFixed(1)}" y="${padT + plotH + 16}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="middle">${p.toFixed(1)}</text>
      `;
    }

    const yTicks = niceTicks(0, tMaxDisp, 5);
    let yTicksSvg = '';
    for (const v of yTicks) {
      const y = (padT + plotH) - (v / Math.max(1e-9, tMaxDisp)) * plotH;
      if (y < padT - 1 || y > padT + plotH + 1) continue;
      yTicksSvg += `
        <line x1="${padL - 4}" y1="${y.toFixed(1)}" x2="${padL}" y2="${y.toFixed(1)}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="end">${formatTick(v, tMaxDisp)}</text>
      `;
    }

    const midX = padL + plotW / 2;

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="Matriz de subintegraciones tiempo frente a fase">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#fbfaf6"/>
        <image href="${dataUrl}" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" preserveAspectRatio="none" style="image-rendering: pixelated;"/>
        <line x1="${midX.toFixed(1)}" y1="${padT}" x2="${midX.toFixed(1)}" y2="${padT + plotH}" stroke="${ACCENT_RUST}" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.65"/>
        ${xTicksSvg}
        ${yTicksSvg}
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${INK_AXIS}" stroke-width="1.1"/>
        <text x="${padL + plotW / 2}" y="${height - 7}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle">Fase rotacional ϕ (2 ciclos)</text>
        <text x="15" y="${padT + plotH / 2}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle" transform="rotate(-90 15 ${padT + plotH / 2})">Tiempo (${tUnit})</text>
      </svg>
    `;
  }

  /**
   * 3. Dynamic Spectrum / Filterbank Waterfall (Frequency vs. Time)
   * Supports mode = 'raw' (with theoretical nu^-2 dispersion track) or
   * mode = 'dedispersed' (channel-shifted at trialDm so the pulse straightens).
   */
  function renderDynamicSpectrum(container, obs, trialDm, trialPeriodS, peakPhase = 0.5, mode = 'raw') {
    if (!container || !obs) return;

    const width = 560;
    const height = 250;
    const padL = 64;
    const padR = 16;
    const padT = 18;
    const padB = 40;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const highestFreq = obs.highestFreq;
    const lowestFreq = obs.lowestFreq;
    const freqSpan = Math.max(1e-6, highestFreq - lowestFreq);
    const bandDelay = PulsarEngine.dispersionDelay(Math.max(trialDm, obs.trueDm || 0), lowestFreq, highestFreq);

    // Choose a resolved time window (~2.5 periods + band delay) so individual sweeps are visible
    const baseP = trialPeriodS > 0 ? trialPeriodS : (obs.truePeriodS || obs.durationS * 0.25);
    const targetWindowS = Math.max(baseP * 2.4, bandDelay * 1.65 + baseP * 0.7);
    const windowS = Math.min(obs.durationS, targetWindowS);
    const windowSamples = Math.max(16, Math.min(obs.nSamples, Math.floor(windowS / obs.tsampS)));
    const actualWindowS = windowSamples * obs.tsampS;

    // Source 2D array: raw slice or dedispersed slice
    const srcSlice = (mode === 'dedispersed')
      ? PulsarEngine.getDedispersedSlice(obs, trialDm, 0, windowSamples)
      : obs.data.subarray(0, windowSamples * obs.nChans);

    const nCols = Math.min(260, windowSamples);
    const nRows = obs.nChans;
    const grid = new Float32Array(nRows * nCols);

    for (let c = 0; c < nRows; c++) {
      // Map physical channel frequency to display row (highest freq at top row 0)
      const rowFloat = ((highestFreq - obs.freqs[c]) / freqSpan) * (nRows - 1);
      const dispRow = Math.max(0, Math.min(nRows - 1, Math.round(rowFloat)));

      for (let col = 0; col < nCols; col++) {
        const s0 = Math.floor((col / nCols) * windowSamples);
        const s1 = Math.max(s0 + 1, Math.floor(((col + 1) / nCols) * windowSamples));
        let sum = 0;
        let cnt = 0;
        for (let i = s0; i < s1; i++) {
          const v = srcSlice[i * nRows + c];
          if (isFinite(v)) {
            sum += v;
            cnt++;
          }
        }
        grid[dispRow * nCols + col] = cnt > 0 ? (sum / cnt) : NaN;
      }
    }

    const { lo, hi } = percentileBounds(grid, 0.03, 0.996);
    const span = Math.max(1e-6, hi - lo);

    const canvas = document.createElement('canvas');
    canvas.width = nCols;
    canvas.height = nRows;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(nCols, nRows);

    for (let rIdx = 0; rIdx < nRows; rIdx++) {
      for (let col = 0; col < nCols; col++) {
        const v = grid[rIdx * nCols + col];
        const pxIdx = (rIdx * nCols + col) * 4;
        if (!isFinite(v)) {
          // Masked / shifted edge region: subtle warm parchment
          imgData.data[pxIdx] = 240;
          imgData.data[pxIdx + 1] = 236;
          imgData.data[pxIdx + 2] = 226;
          imgData.data[pxIdx + 3] = 255;
        } else {
          const norm = (v - lo) / span;
          const [r, g, b] = mapIntensityRgb(norm);
          imgData.data[pxIdx] = r;
          imgData.data[pxIdx + 1] = g;
          imgData.data[pxIdx + 2] = b;
          imgData.data[pxIdx + 3] = 255;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');

    // Anchor overlay on first pulse arrival at highest frequency
    const tAnchor = obs.isSynthetic ? (0.5 * (obs.truePeriodS || baseP)) : (peakPhase * baseP);
    let overlaySvg = '';

    if (mode === 'raw') {
      let sweepPath = '';
      const steps = Math.max(32, nRows);
      for (let k = 0; k < steps; k++) {
        const f = highestFreq - (k / (steps - 1)) * freqSpan;
        const t = tAnchor + PulsarEngine.dispersionDelay(trialDm, f, highestFreq);
        const px = padL + (t / actualWindowS) * plotW;
        const py = padT + (k / (steps - 1)) * plotH;
        if (px >= padL && px <= padL + plotW) {
          sweepPath += (sweepPath === '' ? `M ${px.toFixed(2)} ${py.toFixed(2)}` : ` L ${px.toFixed(2)} ${py.toFixed(2)}`);
        }
      }
      if (sweepPath) {
        overlaySvg = `<path d="${sweepPath}" fill="none" stroke="${ACCENT_RUST}" stroke-width="2" stroke-dasharray="5 3"/>`;
      }
    } else {
      const px = padL + (tAnchor / actualWindowS) * plotW;
      if (px >= padL && px <= padL + plotW) {
        overlaySvg = `<line x1="${px.toFixed(2)}" y1="${padT}" x2="${px.toFixed(2)}" y2="${padT + plotH}" stroke="${ACCENT_RUST}" stroke-width="1.6" stroke-dasharray="5 3"/>`;
      }
    }

    // X ticks (ms if window < 1 s, else s)
    const useMs = actualWindowS < 1.0;
    const tMaxDisp = useMs ? actualWindowS * 1000.0 : actualWindowS;
    const tUnit = useMs ? 'ms' : 's';
    const xTicks = niceTicks(0, tMaxDisp, 6);
    let xTicksSvg = '';
    for (const v of xTicks) {
      const x = padL + (v / Math.max(1e-9, tMaxDisp)) * plotW;
      if (x < padL - 1 || x > padL + plotW + 1) continue;
      xTicksSvg += `
        <line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${x.toFixed(1)}" y="${padT + plotH + 16}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="middle">${formatTick(v, tMaxDisp)}</text>
      `;
    }

    // Y ticks (Frequency MHz)
    const yTicks = niceTicks(lowestFreq, highestFreq, 5);
    let yTicksSvg = '';
    for (const f of yTicks) {
      const y = padT + ((highestFreq - f) / freqSpan) * plotH;
      if (y < padT - 1 || y > padT + plotH + 1) continue;
      yTicksSvg += `
        <line x1="${padL - 4}" y1="${y.toFixed(1)}" x2="${padL}" y2="${y.toFixed(1)}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="end">${f.toFixed(0)}</text>
      `;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="Espectro dinámico frecuencia frente a tiempo">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#fbfaf6"/>
        <image href="${dataUrl}" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" preserveAspectRatio="none" style="image-rendering: pixelated;"/>
        ${overlaySvg}
        ${xTicksSvg}
        ${yTicksSvg}
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${INK_AXIS}" stroke-width="1.1"/>
        <text x="${padL + plotW / 2}" y="${height - 7}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle">Tiempo (${tUnit}) — ventana inicial de ${formatTick(tMaxDisp, tMaxDisp)} ${tUnit}</text>
        <text x="15" y="${padT + plotH / 2}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle" transform="rotate(-90 15 ${padT + plotH / 2})">Frecuencia (MHz)</text>
      </svg>
    `;
  }

  /**
   * 4. DM Trial Curve (SNR vs. Trial DM)
   */
  function renderDmCurve(container, curveData, activeDm) {
    if (!container || !curveData) return;

    const width = 440;
    const height = 250;
    const padL = 50;
    const padR = 16;
    const padT = 18;
    const padB = 40;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const { trialDms, snrs, bestDm, bestSnr } = curveData;
    const minDm = trialDms[0];
    const maxDm = trialDms[trialDms.length - 1];
    const dmSpan = Math.max(1e-6, maxDm - minDm);
    const maxSnr = Math.max(5.0, Math.max(...snrs) * 1.28);

    const mapX = (dm) => padL + ((dm - minDm) / dmSpan) * plotW;
    const mapY = (snr) => (padT + plotH) - (snr / maxSnr) * plotH;

    let lineD = '';
    for (let i = 0; i < trialDms.length; i++) {
      const x = mapX(trialDms[i]);
      const y = mapY(snrs[i]);
      lineD += (i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    const bestX = mapX(bestDm);
    const bestY = mapY(bestSnr);
    const bestLabelX = Math.max(padL + 68, Math.min(padL + plotW - 68, bestX));
    const bestLabelY = Math.max(padT + 14, bestY - 10);

    const inRange = activeDm >= minDm && activeDm <= maxDm;
    const activeX = mapX(Math.max(minDm, Math.min(maxDm, activeDm)));

    const xTicks = niceTicks(minDm, maxDm, 5);
    let xTicksSvg = '';
    for (const v of xTicks) {
      const x = mapX(v);
      if (x < padL - 1 || x > padL + plotW + 1) continue;
      xTicksSvg += `
        <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="${INK_GRID}" stroke-width="0.7"/>
        <line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${x.toFixed(1)}" y="${padT + plotH + 16}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="middle">${formatTick(v, dmSpan)}</text>
      `;
    }

    const yTicks = niceTicks(0, maxSnr, 5);
    let yTicksSvg = '';
    for (const v of yTicks) {
      const y = mapY(v);
      if (y < padT - 1 || y > padT + plotH + 1) continue;
      yTicksSvg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="${INK_GRID}" stroke-width="0.7"/>
        <line x1="${padL - 4}" y1="${y.toFixed(1)}" x2="${padL}" y2="${y.toFixed(1)}" stroke="${INK_AXIS}" stroke-width="1"/>
        <text x="${padL - 7}" y="${(y + 3.5).toFixed(1)}" fill="${INK_LABEL}" font-size="10" font-family='${FONT_MONO}' text-anchor="end">${formatTick(v, maxSnr)}</text>
      `;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="Curva de ensayo relación señal a ruido frente a DM">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#ffffff"/>
        ${yTicksSvg}
        ${xTicksSvg}
        <path d="${lineD}" fill="none" stroke="${INK_PRIMARY}" stroke-width="1.8"/>
        ${inRange ? `<line x1="${activeX.toFixed(2)}" y1="${padT}" x2="${activeX.toFixed(2)}" y2="${padT + plotH}" stroke="${ACCENT_RUST}" stroke-width="1.4" stroke-dasharray="4 3"/>` : ''}
        <circle cx="${bestX.toFixed(2)}" cy="${bestY.toFixed(2)}" r="3.5" fill="#ffffff" stroke="${INK_PRIMARY}" stroke-width="1.8"/>
        <text x="${bestLabelX.toFixed(1)}" y="${bestLabelY.toFixed(1)}" fill="${INK_PRIMARY}" font-size="10" font-family='${FONT_MONO}' font-weight="bold" text-anchor="middle">máx ${bestDm.toFixed(2)} (${bestSnr.toFixed(1)}σ)</text>
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="${INK_AXIS}" stroke-width="1.1"/>
        <text x="${padL + plotW / 2}" y="${height - 7}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle">DM de ensayo (pc cm⁻³)</text>
        <text x="15" y="${padT + plotH / 2}" fill="${INK_AXIS}" font-size="11" font-family='${FONT_MONO}' text-anchor="middle" transform="rotate(-90 15 ${padT + plotH / 2})">S/N pico (σ)</text>
      </svg>
    `;
  }

  return {
    renderFoldedProfile,
    renderSubintegrations,
    renderDynamicSpectrum,
    renderDmCurve
  };
})();
