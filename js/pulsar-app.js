/**
 * pulsar-lite — Main Web Application Controller
 * Coordinates canonical synthetic observations, local SIGPROC .fil uploads,
 * incoherent dedispersion, epoch folding, subintegrations, DM sweep, and JSON export.
 */

document.addEventListener('DOMContentLoaded', () => {
  const appState = {
    currentPulsar: PulsarCatalog.PULSARS[0],
    observation: null,
    nominalDm: PulsarCatalog.PULSARS[0].dm,
    nominalPeriodS: PulsarCatalog.PULSARS[0].periodS,
    trialDm: PulsarCatalog.PULSARS[0].dm,
    trialPeriodS: PulsarCatalog.PULSARS[0].periodS,
    periodOffsetMaxS: 0.01,
    nBins: 64,
    dynMode: 'raw',
    foldResult: null,
    subintegrations: null,
    dmCurve: null
  };

  // Controls
  const pulsarSelect = document.getElementById('pulsar-select');
  const filFileInput = document.getElementById('fil-file-input');
  const sourceStatus = document.getElementById('source-status');
  const binsSelect = document.getElementById('bins-select');
  const dynModeInputs = document.querySelectorAll('input[name="dyn-mode"]');

  const sliderDm = document.getElementById('slider-dm');
  const inputDmNum = document.getElementById('input-dm-num');
  const labelDmVal = document.getElementById('label-dm-val');

  const sliderPeriodOffset = document.getElementById('slider-period-offset');
  const inputPeriodNum = document.getElementById('input-period-num');
  const labelPeriodVal = document.getElementById('label-period-val');

  const btnDmSearch = document.getElementById('btn-dm-search');
  const btnResetParams = document.getElementById('btn-reset-params');
  const btnExportJson = document.getElementById('btn-export-json');
  const btnPrint = document.getElementById('btn-print');
  const themeButtons = document.querySelectorAll('.theme-btn');

  // Theme controller (System default / Dark / Light)
  const THEME_STORAGE_KEY = 'pulsar-lite-theme';
  const darkMediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function resolveTheme(pref) {
    if (pref === 'dark' || pref === 'light') return pref;
    return (darkMediaQuery && darkMediaQuery.matches) ? 'dark' : 'light';
  }

  function applyTheme(pref, rerender = true) {
    const validPref = (pref === 'dark' || pref === 'light' || pref === 'system') ? pref : 'system';
    const effective = resolveTheme(validPref);
    document.documentElement.dataset.themePref = validPref;
    document.documentElement.dataset.theme = effective;

    try {
      localStorage.setItem(THEME_STORAGE_KEY, validPref);
    } catch (e) {}

    themeButtons.forEach((btn) => {
      const active = btn.getAttribute('data-theme-value') === validPref;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (rerender && appState.observation) {
      rerenderPlots();
    }
  }

  function rerenderPlots() {
    if (appState.foldResult) {
      PulsarPlotter.renderFoldedProfile(foldedProfileContainer, appState.foldResult);
    }
    if (appState.subintegrations) {
      PulsarPlotter.renderSubintegrations(subintegrationsContainer, appState.subintegrations);
    }
    renderDynamicSpectrumOnly();
    if (appState.dmCurve) {
      PulsarPlotter.renderDmCurve(dmCurveContainer, appState.dmCurve, appState.trialDm);
    }
  }

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTheme(btn.getAttribute('data-theme-value'), true);
    });
  });

  if (darkMediaQuery) {
    const onSystemChange = () => {
      if (document.documentElement.dataset.themePref === 'system') {
        applyTheme('system', true);
      }
    };
    if (typeof darkMediaQuery.addEventListener === 'function') {
      darkMediaQuery.addEventListener('change', onSystemChange);
    } else if (typeof darkMediaQuery.addListener === 'function') {
      darkMediaQuery.addListener(onSystemChange);
    }
  }

  // Sync button pressed states with pre-paint head script
  applyTheme(document.documentElement.dataset.themePref || 'system', false);

  // Header strip & metadata table
  const sheetTitle = document.getElementById('sheet-title');
  const sheetSubline = document.getElementById('sheet-subline');
  const figDynTag = document.getElementById('fig-dyn-tag');
  const figProfTag = document.getElementById('fig-prof-tag');
  const figSubTag = document.getElementById('fig-sub-tag');
  const figDmTag = document.getElementById('fig-dm-tag');
  const diagNote = document.getElementById('diag-note');

  const metaEls = {
    source: document.getElementById('meta-source'),
    format: document.getElementById('meta-format'),
    band: document.getElementById('meta-band'),
    freqOrder: document.getElementById('meta-freq-order'),
    duration: document.getElementById('meta-duration'),
    tsamp: document.getElementById('meta-tsamp'),
    bandDelay: document.getElementById('meta-band-delay'),
    smear: document.getElementById('meta-smear'),
    snr: document.getElementById('meta-snr'),
    chi2: document.getElementById('meta-chi2'),
    w50: document.getElementById('meta-w50'),
    peakPhase: document.getElementById('meta-peak-phase'),
    dmBest: document.getElementById('meta-dm-best')
  };

  // Plot containers
  const foldedProfileContainer = document.getElementById('folded-profile-container');
  const subintegrationsContainer = document.getElementById('subintegrations-container');
  const dynamicSpectrumContainer = document.getElementById('dynamic-spectrum-container');
  const dmCurveContainer = document.getElementById('dm-curve-container');

  // Catalog table
  const catalogTbody = document.getElementById('catalog-tbody');

  // Populate pulsar selector & catalog table
  PulsarCatalog.PULSARS.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${(p.periodS * 1000).toFixed(1)} ms · DM ${p.dm.toFixed(1)})`;
    pulsarSelect.appendChild(opt);

    if (catalogTbody) {
      const tr = document.createElement('tr');
      const f0 = 1.0 / p.periodS;
      tr.innerHTML = `
        <td class="col-name"><strong>${p.name}</strong><br><span class="muted">${p.jName}</span></td>
        <td>${p.type}</td>
        <td class="num">${(p.periodS * 1000).toFixed(3)}</td>
        <td class="num">${f0.toFixed(2)}</td>
        <td class="num">${p.dm.toFixed(3)}</td>
        <td class="num">${p.distanceKpc.toFixed(2)}</td>
        <td class="mono">${p.bandLabel}</td>
        <td>${p.notes}</td>
        <td class="col-action"><button type="button" class="btn-inline" data-load-pulsar="${p.id}">Cargar</button></td>
      `;
      catalogTbody.appendChild(tr);
    }
  });

  if (catalogTbody) {
    catalogTbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-load-pulsar]');
      if (!btn) return;
      const pid = btn.getAttribute('data-load-pulsar');
      const found = PulsarCatalog.PULSARS.find((x) => x.id === pid);
      if (!found) return;
      pulsarSelect.value = found.id;
      if (filFileInput) filFileInput.value = '';
      loadSyntheticPulsar(found);
      const banco = document.getElementById('banco');
      if (banco) banco.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }

  // Event listeners
  pulsarSelect.addEventListener('change', () => {
    const found = PulsarCatalog.PULSARS.find((x) => x.id === pulsarSelect.value);
    if (!found) return;
    if (filFileInput) filFileInput.value = '';
    loadSyntheticPulsar(found);
  });

  if (filFileInput) {
    filFileInput.addEventListener('change', async () => {
      const file = filFileInput.files && filFileInput.files[0];
      if (!file) return;
      setStatus(`Leyendo ${file.name}...`, false);
      try {
        const buffer = await file.arrayBuffer();
        const obs = PulsarEngine.parseSigprocFilterbank(buffer, file.name);
        loadLocalObservation(obs);
      } catch (err) {
        setStatus(`Error al abrir ${file.name}: ${err.message}`, true);
      }
    });
  }

  binsSelect.addEventListener('change', () => {
    appState.nBins = parseInt(binsSelect.value, 10) || 64;
    processAndRender();
  });

  dynModeInputs.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        appState.dynMode = radio.value;
        renderDynamicSpectrumOnly();
      }
    });
  });

  sliderDm.addEventListener('input', () => {
    appState.trialDm = parseFloat(sliderDm.value);
    inputDmNum.value = appState.trialDm.toFixed(3);
    labelDmVal.textContent = `${appState.trialDm.toFixed(3)} pc cm⁻³`;
    processAndRender();
    if (appState.dmCurve) {
      PulsarPlotter.renderDmCurve(dmCurveContainer, appState.dmCurve, appState.trialDm);
    }
  });

  inputDmNum.addEventListener('change', () => {
    const v = Math.max(0, parseFloat(inputDmNum.value) || 0);
    appState.trialDm = v;
    if (v > parseFloat(sliderDm.max)) sliderDm.max = (v * 1.3).toFixed(2);
    if (v < parseFloat(sliderDm.min)) sliderDm.min = Math.max(0, v * 0.5).toFixed(2);
    sliderDm.value = v;
    labelDmVal.textContent = `${v.toFixed(3)} pc cm⁻³`;
    processAndRender();
    if (appState.dmCurve) {
      PulsarPlotter.renderDmCurve(dmCurveContainer, appState.dmCurve, appState.trialDm);
    }
  });

  sliderPeriodOffset.addEventListener('input', () => {
    const offsetMs = parseFloat(sliderPeriodOffset.value);
    const candidateS = appState.nominalPeriodS + offsetMs * 1e-3;
    appState.trialPeriodS = Math.max(1e-5, candidateS);
    inputPeriodNum.value = (appState.trialPeriodS * 1000.0).toFixed(4);
    updatePeriodLabel(offsetMs);
    processAndRender();
  });

  inputPeriodNum.addEventListener('change', () => {
    const ms = Math.max(0.05, parseFloat(inputPeriodNum.value) || 100.0);
    appState.trialPeriodS = ms / 1000.0;
    const offsetMs = (appState.trialPeriodS - appState.nominalPeriodS) * 1000.0;
    const lim = parseFloat(sliderPeriodOffset.max);
    if (Math.abs(offsetMs) > lim) {
      // Re-center nominal around user-entered period for local fine tuning
      appState.nominalPeriodS = appState.trialPeriodS;
      updatePeriodSliderBounds();
      updatePeriodLabel(0);
    } else {
      sliderPeriodOffset.value = offsetMs;
      updatePeriodLabel(offsetMs);
    }
    processAndRender();
  });

  btnResetParams.addEventListener('click', () => {
    appState.trialDm = appState.nominalDm;
    appState.trialPeriodS = appState.nominalPeriodS;
    updateControlBounds();
    processAndRender();
    runDmSearch();
  });

  btnDmSearch.addEventListener('click', () => {
    runDmSearch();
  });

  if (btnExportJson) {
    btnExportJson.addEventListener('click', exportSessionJson);
  }
  if (btnPrint) {
    btnPrint.addEventListener('click', () => window.print());
  }

  function setStatus(msg, isError) {
    if (!sourceStatus) return;
    sourceStatus.textContent = msg;
    sourceStatus.className = isError ? 'status-line status-error' : 'status-line';
  }

  function updatePeriodLabel(offsetMs) {
    const pMs = appState.trialPeriodS * 1000.0;
    const absOff = Math.abs(offsetMs);
    let offStr;
    if (absOff < 0.1) {
      offStr = `${offsetMs >= 0 ? '+' : ''}${(offsetMs * 1000.0).toFixed(1)} µs`;
    } else {
      offStr = `${offsetMs >= 0 ? '+' : ''}${offsetMs.toFixed(3)} ms`;
    }
    labelPeriodVal.textContent = `${pMs.toFixed(4)} ms (${offStr})`;
  }

  function updatePeriodSliderBounds() {
    const obs = appState.observation;
    const durS = obs ? obs.durationS : 4.0;
    // Set local period offset range so total phase drift across observation is ~ +-0.6 cycles:
    // dP_max = 0.6 * P^2 / T
    const maxOffsetS = Math.max(1e-6, Math.min(appState.nominalPeriodS * 0.15, 0.6 * (appState.nominalPeriodS * appState.nominalPeriodS) / Math.max(1e-4, durS)));
    appState.periodOffsetMaxS = maxOffsetS;
    const maxOffsetMs = maxOffsetS * 1000.0;

    sliderPeriodOffset.min = (-maxOffsetMs).toFixed(6);
    sliderPeriodOffset.max = maxOffsetMs.toFixed(6);
    sliderPeriodOffset.step = (maxOffsetMs / 100.0).toFixed(6);
    sliderPeriodOffset.value = 0;

    inputPeriodNum.value = (appState.trialPeriodS * 1000.0).toFixed(4);
    updatePeriodLabel(0);
  }

  function updateControlBounds() {
    const baseDm = appState.nominalDm;
    const minDm = baseDm > 0.2 ? Math.max(0.0, baseDm * 0.45) : 0.0;
    const maxDm = baseDm > 0.2 ? baseDm * 1.55 : 100.0;

    sliderDm.min = minDm.toFixed(2);
    sliderDm.max = maxDm.toFixed(2);
    sliderDm.step = Math.max(0.005, (maxDm - minDm) / 220.0).toFixed(4);
    sliderDm.value = appState.trialDm;

    inputDmNum.value = appState.trialDm.toFixed(3);
    labelDmVal.textContent = `${appState.trialDm.toFixed(3)} pc cm⁻³`;

    updatePeriodSliderBounds();
  }

  function loadSyntheticPulsar(p) {
    appState.currentPulsar = p;
    appState.nominalDm = p.dm;
    appState.nominalPeriodS = p.periodS;
    appState.trialDm = p.dm;
    appState.trialPeriodS = p.periodS;

    const displaySource = p.name.includes(p.jName) ? p.name : `${p.name} (${p.jName})`;

    const obs = PulsarEngine.generateSyntheticObservation({
      sourceName: displaySource,
      durationS: p.periodS * p.nPeriods,
      tsampS: p.tsampS,
      nChans: p.nChans,
      fch1Mhz: p.fch1Mhz,
      foffMhz: p.foffMhz,
      dm: p.dm,
      periodS: p.periodS,
      pulseWidthPhase: p.widthPhase,
      interpulse: p.interpulse,
      snrPerSample: p.snrPerSample
    });

    appState.observation = obs;
    setStatus(`Observación sintética calibrada: ${p.name} (${p.bandLabel}).`, false);
    updateControlBounds();
    processAndRender();
    runDmSearch();
  }

  function loadLocalObservation(obs) {
    appState.currentPulsar = null;
    appState.observation = obs;
    appState.nominalDm = obs.trueDm || 0.0;
    appState.nominalPeriodS = obs.truePeriodS || Math.min(0.5, obs.durationS / 8.0);
    appState.trialDm = appState.nominalDm;
    appState.trialPeriodS = appState.nominalPeriodS;

    let msg = `Archivo local cargado: ${obs.sourceName} (${obs.nChans} ch, ${obs.nSamples} muestras).`;
    if (obs.truncated) {
      msg += ` Ventana inicial acotada de ${obs.totalSamplesInFile} muestras para preservar memoria.`;
    }
    if (!obs.truePeriodS) {
      msg += ' Ingresá el período y DM esperados del objetivo.';
    }
    setStatus(msg, false);
    updateControlBounds();
    processAndRender();
    runDmSearch();
  }

  function renderDynamicSpectrumOnly() {
    if (!appState.observation) return;
    const peakPhase = appState.foldResult ? appState.foldResult.peakPhase : 0.5;
    PulsarPlotter.renderDynamicSpectrum(
      dynamicSpectrumContainer,
      appState.observation,
      appState.trialDm,
      appState.trialPeriodS,
      peakPhase,
      appState.dynMode
    );
    if (figDynTag) {
      figDynTag.textContent = appState.dynMode === 'dedispersed'
        ? `Dedispersado · DM = ${appState.trialDm.toFixed(2)} pc cm⁻³`
        : `Crudo · trayectoria ν⁻² para DM = ${appState.trialDm.toFixed(2)}`;
    }
  }

  function processAndRender() {
    const obs = appState.observation;
    if (!obs) return;

    // 1. Incoherent dedispersion (never coherent)
    const dedispersed = PulsarEngine.dedisperseIncoherent(obs, appState.trialDm);

    // 2. Fold profile
    const foldRes = PulsarEngine.foldProfile(dedispersed, obs.tsampS, appState.trialPeriodS, appState.nBins, 0.0);
    appState.foldResult = foldRes;

    // 3. Subintegrations (with absolute time coherence)
    const subRes = PulsarEngine.computeSubintegrations(dedispersed, obs.tsampS, appState.trialPeriodS, appState.nBins);
    appState.subintegrations = subRes;

    // 4. Dispersion budget
    const bandDelayS = PulsarEngine.dispersionDelay(appState.trialDm, obs.lowestFreq, obs.highestFreq);
    const chanSmearS = PulsarEngine.intrachannelSmearing(appState.trialDm, obs.lowestFreq, obs.foffMhz);
    const orderLabel = obs.foffMhz < 0
      ? `Desc. (${obs.foffMhz.toFixed(2)}\u00A0MHz/ch)`
      : `Asc. (+${obs.foffMhz.toFixed(2)}\u00A0MHz/ch)`;

    // Update sheet header & metadata table
    if (sheetTitle) sheetTitle.textContent = obs.sourceName;
    if (sheetSubline) {
      const tsampUs = obs.tsampS * 1e6;
      const tsampStr = tsampUs >= 1000 ? `${(obs.tsampS * 1000).toFixed(2)} ms` : `${tsampUs.toFixed(0)} µs`;
      sheetSubline.textContent =
        `${obs.formatName} · ${obs.lowestFreq.toFixed(1)}–${obs.highestFreq.toFixed(1)} MHz (${obs.nChans} ch) · ` +
        `tsamp = ${tsampStr} · Dedispersión incoherente (sin corrección baricéntrica)`;
    }

    if (metaEls.source) metaEls.source.textContent = obs.sourceName;
    if (metaEls.format) metaEls.format.textContent = obs.formatName;
    if (metaEls.band) metaEls.band.textContent = `${obs.lowestFreq.toFixed(0)}–${obs.highestFreq.toFixed(0)}\u00A0MHz (${obs.nChans}\u00A0ch)`;
    if (metaEls.freqOrder) metaEls.freqOrder.textContent = orderLabel;
    if (metaEls.duration) {
      const durStr = obs.durationS < 1.0 ? `${(obs.durationS * 1000).toFixed(1)}\u00A0ms` : `${obs.durationS.toFixed(2)}\u00A0s`;
      metaEls.duration.textContent = `${durStr} (${obs.nSamples}\u00A0m.)`;
    }
    if (metaEls.tsamp) metaEls.tsamp.textContent = `${(obs.tsampS * 1e6).toFixed(1)}\u00A0µs`;
    if (metaEls.bandDelay) metaEls.bandDelay.textContent = `${(bandDelayS * 1000.0).toFixed(2)}\u00A0ms`;
    if (metaEls.smear) metaEls.smear.textContent = `${(chanSmearS * 1000.0).toFixed(3)}\u00A0ms`;
    if (metaEls.snr) metaEls.snr.textContent = `${foldRes.snr.toFixed(2)}\u00A0σ`;
    if (metaEls.chi2) metaEls.chi2.textContent = foldRes.chi2.toFixed(2);
    if (metaEls.w50) metaEls.w50.textContent = `${foldRes.w50Ms.toFixed(2)}\u00A0ms (${(foldRes.w50Fraction * 100).toFixed(1)}\u00A0%)`;
    if (metaEls.peakPhase) metaEls.peakPhase.textContent = `${foldRes.peakPhase.toFixed(3)}`;

    // Honest diagnostic note (plain typography, no pastel alert banner)
    if (diagNote) {
      const notes = [];
      if (foldRes.snr >= 6.0) {
        notes.push(`Señal periódica detectable (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ, χ² red. = ${foldRes.chi2.toFixed(1)}).`);
      } else {
        notes.push(`Señal débil o desalineada (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ); revisar DM y período.`);
      }
      if (chanSmearS * 1000.0 > foldRes.w50Ms * 0.45) {
        notes.push(`Aviso: smearing intracanal (${(chanSmearS * 1000).toFixed(2)}\u00A0ms) comparable al ancho del pulso.`);
      }
      diagNote.textContent = notes.join(' ');
    }

    // Update figure tags
    if (figProfTag) figProfTag.textContent = `${appState.nBins} bins · S/N ${foldRes.snr.toFixed(1)} σ`;
    if (figSubTag) figSubTag.textContent = `${subRes.nSub} subint. · P = ${(appState.trialPeriodS * 1000).toFixed(2)} ms`;

    // Render plots
    PulsarPlotter.renderFoldedProfile(foldedProfileContainer, foldRes);
    PulsarPlotter.renderSubintegrations(subintegrationsContainer, subRes);
    renderDynamicSpectrumOnly();
  }

  function runDmSearch() {
    const obs = appState.observation;
    if (!obs) return;
    const centerDm = appState.trialDm > 0.2 ? appState.trialDm : (appState.nominalDm > 0.2 ? appState.nominalDm : 25.0);
    const curve = PulsarEngine.computeDmCurve(obs, centerDm, appState.trialPeriodS, appState.nBins, 31, 0.55);
    appState.dmCurve = curve;

    if (metaEls.dmBest) {
      metaEls.dmBest.textContent = `${curve.bestDm.toFixed(2)}\u00A0pc\u00A0cm⁻³ (${curve.bestSnr.toFixed(1)}\u00A0σ)`;
    }
    if (figDmTag) {
      figDmTag.textContent = `[${curve.minDm.toFixed(1)}, ${curve.maxDm.toFixed(1)}] pc cm⁻³`;
    }
    PulsarPlotter.renderDmCurve(dmCurveContainer, curve, appState.trialDm);
  }

  function exportSessionJson() {
    const obs = appState.observation;
    const fold = appState.foldResult;
    if (!obs || !fold) return;

    const payload = {
      version: 'pulsar-lite 2.0.0',
      generated_at: new Date().toISOString(),
      dedispersion_method: 'incoherent',
      observation: {
        source_name: obs.sourceName,
        format: obs.formatName,
        start_time_mjd: obs.startMjd,
        duration_s: obs.durationS,
        n_samples: obs.nSamples,
        n_channels: obs.nChans,
        fch1_mhz: obs.fch1Mhz,
        foff_mhz: obs.foffMhz,
        sample_time_s: obs.tsampS
      },
      analysis: {
        applied_dm: appState.trialDm,
        applied_period_s: appState.trialPeriodS,
        n_bins: fold.nBins,
        barycentric: false,
        dispersion_constant: PulsarEngine.DISPERSION_CONSTANT
      },
      results: {
        snr_peak: fold.snr,
        reduced_chi2: fold.chi2,
        w50_ms: fold.w50Ms,
        peak_phase: fold.peakPhase,
        phase_bins: fold.phaseBins,
        profile: fold.profile,
        exposure: fold.exposure
      }
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = obs.sourceName.replace(/[^a-zA-Z0-9_-]+/g, '_').toLowerCase();
    a.href = url;
    a.download = `pulsar-lite_${safeName}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Initial load: PSR B0329+54
  loadSyntheticPulsar(appState.currentPulsar);
});
