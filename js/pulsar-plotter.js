/**
 * pulsar-lite - Interactive SVG Visualizer
 * Dynamic spectrum (Frequency vs Time), folded profile,
 * subintegrations phase-coherence waterfall, and DM resonance curve.
 */

const PulsarPlotter = (() => {

  /**
   * Render Dynamic Spectrum / Filterbank Waterfall (Frequency vs. Time)
   */
  function renderDynamicSpectrum(container, obs, trialDm) {
    if (!container || !obs) return;

    const width = 640;
    const height = 220;
    const padL = 55;
    const padR = 20;
    const padT = 20;
    const padB = 35;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    // Subsample observation into display grid (e.g. 100 time columns x nChans)
    const nCols = 100;
    const nRows = obs.nChans;
    const samplesPerCol = Math.max(1, Math.floor(obs.nSamples / nCols));

    let minVal = Infinity;
    let maxVal = -Infinity;
    const grid = new Float32Array(nCols * nRows);

    for (let c = 0; c < nRows; c++) {
      for (let col = 0; col < nCols; col++) {
        let sum = 0;
        let cnt = 0;
        const start = col * samplesPerCol;
        const end = Math.min(obs.nSamples, start + samplesPerCol);

        for (let i = start; i < end; i++) {
          sum += obs.data[i * nRows + c];
          cnt++;
        }
        const val = cnt > 0 ? (sum / cnt) : 128;
        grid[c * nCols + col] = val;
        if (val < minVal) minVal = val;
        if (val > maxVal) maxVal = val;
      }
    }

    const valSpan = Math.max(1.0, maxVal - minVal);
    const cellW = plotW / nCols;
    const cellH = plotH / nRows;

    let cellsHtml = '';
    for (let c = 0; c < nRows; c += 2) { // step by 2 for lightweight SVG
      const y = padT + (c / nRows) * plotH;
      for (let col = 0; col < nCols; col += 2) {
        const x = padL + (col / nCols) * plotW;
        const norm = Math.max(0, Math.min(1.0, (grid[c * nCols + col] - minVal) / valSpan));
        // Colormap: deep navy -> cyan -> white peak
        const r = Math.floor(norm * 255);
        const g = Math.floor(Math.pow(norm, 0.7) * 220);
        const b = Math.floor(Math.min(255, norm * 150 + 50));

        cellsHtml += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(cellW * 2).toFixed(1)}" height="${(cellH * 2).toFixed(1)}" fill="rgb(${r},${g},${b})" opacity="0.9"/>`;
      }
    }

    // Theoretical Dispersion Sweep Parabola Overlay
    const highestFreq = Math.max(...obs.freqs);
    const lowestFreq = Math.min(...obs.freqs);
    let sweepPath = '';
    // Show sweep for first pulse passing through
    const t0 = obs.durationS * 0.25;

    for (let c = 0; c < nRows; c++) {
      const f = obs.freqs[c];
      const delay = PulsarEngine.dispersionDelay(trialDm, f, highestFreq);
      const t = t0 + delay;
      const px = padL + (t / obs.durationS) * plotW;
      const py = padT + ((highestFreq - f) / (highestFreq - lowestFreq)) * plotH;

      if (px >= padL && px <= padL + plotW) {
        sweepPath += (sweepPath === '' ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`);
      }
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <text x="15" y="16" fill="#64748b" font-size="10" font-family="monospace" uppercase font-weight="bold">
          ESPECTRO DINÁMICO (FRECUENCIA VS. TIEMPO) & BARRIDO DISPERSIVO
        </text>
        <g id="heatmap">${cellsHtml}</g>
        ${sweepPath ? `<path d="${sweepPath}" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="4 2"/>` : ''}
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#334155" stroke-width="1.2"/>
        <text x="${width/2}" y="${height - 8}" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle">
          Tiempo (s) [0 — ${obs.durationS.toFixed(1)}s]
        </text>
        <text x="18" y="${height/2}" fill="#94a3b8" font-size="10" font-family="monospace" text-anchor="middle" transform="rotate(-90 18 ${height/2})">
          Frecuencia (${lowestFreq.toFixed(0)} - ${highestFreq.toFixed(0)} MHz)
        </text>
      </svg>
    `;
  }

  /**
   * Render Folded Pulse Profile Plot (Phase 0 to 1)
   */
  function renderFoldedProfile(container, foldResult) {
    if (!container || !foldResult) return;

    const width = 640;
    const height = 240;
    const padL = 55;
    const padR = 25;
    const padT = 25;
    const padB = 40;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const profile = foldResult.profile;
    const nBins = profile.length;
    let minVal = Math.min(...profile);
    let maxVal = Math.max(...profile);
    const padVal = Math.max(1.0, (maxVal - minVal) * 0.15);
    minVal -= padVal;
    maxVal += padVal;

    function map(binIdx, val) {
      const px = padL + (binIdx / nBins) * plotW;
      const py = (height - padB) - ((val - minVal) / (maxVal - minVal)) * plotH;
      return { px, py };
    }

    let linePath = '';
    let areaPath = '';
    for (let b = 0; b < nBins; b++) {
      const pt = map(b, profile[b]);
      if (b === 0) {
        linePath += `M ${pt.px} ${pt.py}`;
        areaPath += `M ${pt.px} ${height - padB} L ${pt.px} ${pt.py}`;
      } else {
        linePath += ` L ${pt.px} ${pt.py}`;
        areaPath += ` L ${pt.px} ${pt.py}`;
      }
    }
    const lastPt = map(nBins - 1, profile[nBins - 1]);
    areaPath += ` L ${lastPt.px} ${height - padB} Z`;

    // Baseline Line
    const basePt = map(0, foldResult.baselineMean);
    const peakPt = map(foldResult.maxBin, profile[foldResult.maxBin]);

    // W50 Bar
    const halfLevel = foldResult.baselineMean + foldResult.peakFlux * 0.5;
    const halfPt1 = map(Math.max(0, foldResult.maxBin - foldResult.w50Fraction * nBins * 0.5), halfLevel);
    const halfPt2 = map(Math.min(nBins, foldResult.maxBin + foldResult.w50Fraction * nBins * 0.5), halfLevel);

    // Ticks
    let ticksHtml = '';
    for (let frac = 0; frac <= 1.0; frac += 0.2) {
      const px = padL + frac * plotW;
      ticksHtml += `
        <line x1="${px}" y1="${height - padB}" x2="${px}" y2="${height - padB + 5}" stroke="#475569"/>
        <text x="${px}" y="${height - padB + 16}" fill="#64748b" font-size="9" font-family="monospace" text-anchor="middle">
          ${frac.toFixed(1)}
        </text>
      `;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <text x="15" y="16" fill="#64748b" font-size="10" font-family="monospace" uppercase font-weight="bold">
          PERFIL PROMEDIO PLEGADO (PULSE PROFILE) — FASE ROTACIONAL [0, 1]
        </text>
        <path d="${areaPath}" fill="#0284c7" fill-opacity="0.2"/>
        <path d="${linePath}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        
        <!-- Baseline line -->
        <line x1="${padL}" y1="${basePt.py}" x2="${width - padR}" y2="${basePt.py}" stroke="#f43f5e" stroke-width="1.2" stroke-dasharray="4 2"/>
        
        <!-- W50 Bar -->
        <line x1="${halfPt1.px}" y1="${halfPt1.py}" x2="${halfPt2.px}" y2="${halfPt2.py}" stroke="#f59e0b" stroke-width="2.5"/>
        <circle cx="${halfPt1.px}" cy="${halfPt1.py}" r="2" fill="#f59e0b"/>
        <circle cx="${halfPt2.px}" cy="${halfPt2.py}" r="2" fill="#f59e0b"/>
        <text x="${(halfPt1.px + halfPt2.px) / 2}" y="${halfPt1.py - 6}" fill="#f59e0b" font-size="9" font-family="monospace" font-weight="bold" text-anchor="middle">
          W50 = ${foldResult.w50Ms.toFixed(2)} ms
        </text>

        <!-- Peak marker -->
        <circle cx="${peakPt.px}" cy="${peakPt.py}" r="4" fill="#38bdf8" stroke="#ffffff" stroke-width="1.5"/>

        <!-- Frame -->
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#334155" stroke-width="1.2"/>
        <g>${ticksHtml}</g>
        <text x="${width/2}" y="${height - 8}" fill="#94a3b8" font-size="10" font-family="system-ui" font-weight="600" text-anchor="middle">
          Fase del Pulso (ϕ)
        </text>
        <text x="18" y="${height/2}" fill="#94a3b8" font-size="10" font-family="system-ui" font-weight="600" text-anchor="middle" transform="rotate(-90 18 ${height/2})">
          Intensidad Normalizada
        </text>
      </svg>
    `;
  }

  /**
   * Render Subintegrations Matrix (Phase vs Time Waterfall)
   */
  function renderSubintegrations(container, subData) {
    if (!container || !subData) return;

    const width = 320;
    const height = 240;
    const padL = 40;
    const padR = 15;
    const padT = 25;
    const padB = 30;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const { nSub, nBins, matrix } = subData;
    const cellW = plotW / nBins;
    const cellH = plotH / nSub;

    // Find global min and max across all subints
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let s = 0; s < nSub; s++) {
      for (let b = 0; b < nBins; b++) {
        if (matrix[s][b] < minVal) minVal = matrix[s][b];
        if (matrix[s][b] > maxVal) maxVal = matrix[s][b];
      }
    }
    const span = Math.max(1.0, maxVal - minVal);

    let cellsHtml = '';
    for (let s = 0; s < nSub; s++) {
      const y = padT + s * cellH;
      for (let b = 0; b < nBins; b += 2) {
        const x = padL + b * cellW;
        const norm = Math.max(0, Math.min(1.0, (matrix[s][b] - minVal) / span));
        const r = Math.floor(norm * 255);
        const g = Math.floor(Math.pow(norm, 0.8) * 200);
        const bl = Math.floor(norm * 180 + 40);

        cellsHtml += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(cellW * 2).toFixed(1)}" height="${cellH.toFixed(1)}" fill="rgb(${r},${g},${bl})"/>`;
      }
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <text x="15" y="16" fill="#64748b" font-size="10" font-family="monospace" uppercase font-weight="bold">
          SUBINTEGRACIONES (FASE VS. TIEMPO)
        </text>
        <g>${cellsHtml}</g>
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#334155" stroke-width="1.2"/>
        <text x="${width/2}" y="${height - 6}" fill="#94a3b8" font-size="9" font-family="monospace" text-anchor="middle">
          Fase ϕ [0 - 1]
        </text>
        <text x="14" y="${height/2}" fill="#94a3b8" font-size="9" font-family="monospace" text-anchor="middle" transform="rotate(-90 14 ${height/2})">
          Subint [1 - ${nSub}]
        </text>
      </svg>
    `;
  }

  /**
   * Render DM Resonance Curve (SNR vs Trial DM)
   */
  function renderDmCurve(container, curveData, activeDm) {
    if (!container || !curveData) return;

    const width = 320;
    const height = 240;
    const padL = 40;
    const padR = 15;
    const padT = 25;
    const padB = 30;

    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const { trialDms, snrs } = curveData;
    const minDm = trialDms[0];
    const maxDm = trialDms[trialDms.length - 1];
    const maxSnr = Math.max(5.0, Math.max(...snrs) * 1.15);

    function map(dm, snr) {
      const px = padL + ((dm - minDm) / (maxDm - minDm)) * plotW;
      const py = (height - padB) - (snr / maxSnr) * plotH;
      return { px, py };
    }

    let linePath = '';
    for (let i = 0; i < trialDms.length; i++) {
      const pt = map(trialDms[i], snrs[i]);
      linePath += (i === 0 ? `M ${pt.px} ${pt.py}` : ` L ${pt.px} ${pt.py}`);
    }

    const curPt = map(activeDm, snrs[Math.floor(snrs.length/2)]);

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <text x="15" y="16" fill="#64748b" font-size="10" font-family="monospace" uppercase font-weight="bold">
          RESONANCIA SNR VS. DM DE ENSAYO
        </text>
        <path d="${linePath}" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="${curPt.px}" y1="${padT}" x2="${curPt.px}" y2="${height - padB}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3 2"/>
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#334155" stroke-width="1.2"/>
        <text x="${width/2}" y="${height - 6}" fill="#94a3b8" font-size="9" font-family="monospace" text-anchor="middle">
          DM (${minDm.toFixed(1)} - ${maxDm.toFixed(1)} pc/cm³)
        </text>
        <text x="14" y="${height/2}" fill="#94a3b8" font-size="9" font-family="monospace" text-anchor="middle" transform="rotate(-90 14 ${height/2})">
          SNR
        </text>
      </svg>
    `;
  }

  return {
    renderDynamicSpectrum,
    renderFoldedProfile,
    renderSubintegrations,
    renderDmCurve
  };
})();
