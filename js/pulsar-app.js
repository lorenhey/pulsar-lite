/**
 * pulsar-lite - Main Application Controller
 * Coordinates reactive UI, cold-plasma dedispersion, epoch folding,
 * dynamic spectrum rendering, and CLI emulator.
 */

document.addEventListener('DOMContentLoaded', () => {
  const appState = {
    currentPulsar: PulsarCatalog.PULSARS[0], // PSR B0329+54
    observation: null,
    trialDm: 26.764,
    trialPeriodS: 0.714520,
    nBins: 64,
    foldResult: null,
    subintegrations: null,
    dmCurve: null
  };

  // DOM Elements
  const pulsarSelect = document.getElementById('pulsar-select');
  const binsSelect = document.getElementById('bins-select');

  const sliderDm = document.getElementById('slider-dm');
  const inputDmNum = document.getElementById('input-dm-num');
  const labelDmVal = document.getElementById('label-dm-val');

  const sliderPeriodOffset = document.getElementById('slider-period-offset');
  const inputPeriodNum = document.getElementById('input-period-num');
  const labelPeriodVal = document.getElementById('label-period-val');

  const btnReDedisperse = document.getElementById('btn-re-dedisperse');
  const btnDmSearch = document.getElementById('btn-dm-search');
  const btnResetParams = document.getElementById('btn-reset-params');

  const metricSnr = document.getElementById('metric-snr');
  const metricW50 = document.getElementById('metric-w50');
  const metricChi2 = document.getElementById('metric-chi2');
  const metricDispersionDelay = document.getElementById('metric-dispersion-delay');
  const metricChanSmear = document.getElementById('metric-chan-smear');

  const dynamicSpectrumContainer = document.getElementById('dynamic-spectrum-container');
  const foldedProfileContainer = document.getElementById('folded-profile-container');
  const subintegrationsContainer = document.getElementById('subintegrations-container');
  const dmCurveContainer = document.getElementById('dm-curve-container');

  // Tab Navigation
  const tabButtons = document.querySelectorAll('.nav-tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      tabButtons.forEach(b => {
        if (b.getAttribute('data-tab') === tabId) {
          b.classList.add('active-tab');
          b.classList.remove('inactive-tab');
        } else {
          b.classList.remove('active-tab');
          b.classList.add('inactive-tab');
        }
      });
      tabContents.forEach(c => {
        if (c.id === `tab-${tabId}`) c.classList.remove('hidden');
        else c.classList.add('hidden');
      });
    });
  });

  // Populate Selects
  PulsarCatalog.PULSARS.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (P=${(p.periodS*1000).toFixed(1)}ms, DM=${p.dm.toFixed(1)})`;
    pulsarSelect.appendChild(opt);
  });

  // Event Listeners
  pulsarSelect.addEventListener('change', () => {
    const p = PulsarCatalog.PULSARS.find(x => x.id === pulsarSelect.value);
    if (!p) return;
    loadPulsar(p);
  });

  binsSelect.addEventListener('change', () => {
    appState.nBins = parseInt(binsSelect.value) || 64;
    processAndRender();
  });

  sliderDm.addEventListener('input', () => {
    appState.trialDm = parseFloat(sliderDm.value);
    inputDmNum.value = appState.trialDm.toFixed(3);
    labelDmVal.textContent = `${appState.trialDm.toFixed(3)} pc/cm³`;
    processAndRender();
  });

  inputDmNum.addEventListener('change', () => {
    appState.trialDm = parseFloat(inputDmNum.value) || 0;
    sliderDm.value = appState.trialDm;
    labelDmVal.textContent = `${appState.trialDm.toFixed(3)} pc/cm³`;
    processAndRender();
  });

  sliderPeriodOffset.addEventListener('input', () => {
    const offsetUs = parseFloat(sliderPeriodOffset.value); // microseconds
    const trueP = appState.currentPulsar.periodS;
    appState.trialPeriodS = trueP + (offsetUs * 1e-6);
    inputPeriodNum.value = (appState.trialPeriodS * 1000.0).toFixed(4);
    labelPeriodVal.textContent = `${(appState.trialPeriodS * 1000.0).toFixed(4)} ms (${offsetUs > 0 ? '+' : ''}${offsetUs.toFixed(1)} µs)`;
    processAndRender();
  });

  inputPeriodNum.addEventListener('change', () => {
    appState.trialPeriodS = (parseFloat(inputPeriodNum.value) || 1.0) / 1000.0;
    const diffUs = (appState.trialPeriodS - appState.currentPulsar.periodS) * 1e6;
    sliderPeriodOffset.value = Math.max(-500, Math.min(500, diffUs));
    labelPeriodVal.textContent = `${(appState.trialPeriodS * 1000.0).toFixed(4)} ms`;
    processAndRender();
  });

  btnResetParams.addEventListener('click', () => {
    appState.trialDm = appState.currentPulsar.dm;
    appState.trialPeriodS = appState.currentPulsar.periodS;
    updateControlBounds();
    processAndRender();
  });

  btnDmSearch.addEventListener('click', () => {
    runDmSearch();
  });

  function loadPulsar(p) {
    appState.currentPulsar = p;
    appState.trialDm = p.dm;
    appState.trialPeriodS = p.periodS;

    // Generate Observation Data
    const obs = PulsarEngine.generateSyntheticObservation({
      durationS: Math.max(3.0, p.periodS * 10.0),
      tsampS: 0.0005,
      nChans: p.nChans,
      fch1Mhz: p.fch1Mhz,
      foffMhz: p.foffMhz,
      dm: p.dm,
      periodS: p.periodS,
      pulseWidthPhase: p.widthPhase,
      snrPerSample: 0.5
    });

    appState.observation = obs;
    updateControlBounds();
    processAndRender();
    runDmSearch();
  }

  function updateControlBounds() {
    const p = appState.currentPulsar;

    // DM Slider bounds
    const minDm = Math.max(0.1, p.dm * 0.5);
    const maxDm = p.dm * 1.5;
    sliderDm.min = minDm.toFixed(1);
    sliderDm.max = maxDm.toFixed(1);
    sliderDm.step = ((maxDm - minDm) / 200.0).toFixed(3);
    sliderDm.value = appState.trialDm;

    inputDmNum.value = appState.trialDm.toFixed(3);
    labelDmVal.textContent = `${appState.trialDm.toFixed(3)} pc/cm³`;

    // Period Slider bounds: +- 500 microseconds offset
    sliderPeriodOffset.min = -500;
    sliderPeriodOffset.max = 500;
    sliderPeriodOffset.step = 0.5;
    sliderPeriodOffset.value = 0;

    inputPeriodNum.value = (appState.trialPeriodS * 1000.0).toFixed(4);
    labelPeriodVal.textContent = `${(appState.trialPeriodS * 1000.0).toFixed(4)} ms (0.0 µs)`;
  }

  function processAndRender() {
    if (!appState.observation) return;

    // 1. Incoherent Dedispersion
    const dedispersed = PulsarEngine.dedisperseIncoherent(appState.observation, appState.trialDm);

    // 2. Profile Folding
    const foldRes = PulsarEngine.foldProfile(dedispersed, appState.observation.tsampS, appState.trialPeriodS, appState.nBins);
    appState.foldResult = foldRes;

    // 3. Subintegrations
    const subRes = PulsarEngine.computeSubintegrations(dedispersed, appState.observation.tsampS, appState.trialPeriodS, 16, appState.nBins);
    appState.subintegrations = subRes;

    // 4. Update KPI Metrics
    metricSnr.textContent = `${foldRes.snr.toFixed(1)} σ`;
    metricW50.textContent = `${foldRes.w50Ms.toFixed(2)} ms`;
    metricChi2.textContent = foldRes.chi2.toFixed(1);

    const fHigh = Math.max(...appState.observation.freqs);
    const fLow = Math.min(...appState.observation.freqs);
    const bandDelay = PulsarEngine.dispersionDelay(appState.trialDm, fLow, fHigh);
    const chanSmear = PulsarEngine.intrachannelSmearing(appState.trialDm, fLow, appState.currentPulsar.foffMhz);

    metricDispersionDelay.textContent = `${(bandDelay * 1000.0).toFixed(1)} ms`;
    metricChanSmear.textContent = `${(chanSmear * 1000.0).toFixed(2)} ms`;

    // 5. Render Plots
    PulsarPlotter.renderDynamicSpectrum(dynamicSpectrumContainer, appState.observation, appState.trialDm);
    PulsarPlotter.renderFoldedProfile(foldedProfileContainer, foldRes);
    PulsarPlotter.renderSubintegrations(subintegrationsContainer, subRes);
  }

  function runDmSearch() {
    if (!appState.observation) return;
    const curve = PulsarEngine.computeDmCurve(appState.observation, appState.currentPulsar.dm, appState.trialPeriodS, 25, 0.4);
    appState.dmCurve = curve;
    PulsarPlotter.renderDmCurve(dmCurveContainer, curve, appState.trialDm);
  }

  // CLI Initializer
  const cliOutput = document.getElementById('cli-terminal-output');
  const cliInput = document.getElementById('cli-terminal-input');
  if (cliOutput && cliInput) {
    CliEmulator.init(cliOutput, cliInput, appState, (action, payload) => {
      if (action === 'load_pulsar') {
        const found = PulsarCatalog.PULSARS.find(x => x.id === payload);
        if (found) {
          pulsarSelect.value = found.id;
          loadPulsar(found);
        }
      } else if (action === 'set_parameters') {
        if (payload.dm !== undefined) appState.trialDm = payload.dm;
        if (payload.period !== undefined) appState.trialPeriodS = payload.period;
        updateControlBounds();
        processAndRender();
      } else if (action === 'run_dm_search') {
        runDmSearch();
      }
    });
  }

  // Initial Boot
  loadPulsar(appState.currentPulsar);
});
