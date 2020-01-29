/**
 * pulsar-lite — Controlador principal de la aplicación web / Main Web Application Controller
 * Coordinates canonical synthetic observations, local SIGPROC .fil uploads,
 * incoherent dedispersion, epoch folding, subintegrations, DM sweep, JSON export,
 * and offline ES / EN language switching.
 */

document.addEventListener('DOMContentLoaded', () => {
  const I18N = {
    es: {
      pageTitle: 'pulsar-lite — Dedispersión incoherente y plegado por época',
      brandSubtitle: 'Inspección de espectros dinámicos, dedispersión incoherente y plegado por época para púlsares de radio.',
      navAria: 'Navegación principal',
      navWorkbench: 'Banco de plegado',
      navCatalog: 'Catálogo de referencia',
      navPhysics: 'Referencia física',
      navCli: 'Python y CLI',
      navRepo: 'Repositorio',
      themeAria: 'Tema visual',
      themeSystem: 'Sistema',
      themeDark: 'Oscuro',
      themeLight: 'Claro',
      workbenchAria: 'Banco de dedispersión y plegado',
      sec1Legend: '1. Observación',
      labelPulsar: 'Púlsar canónico (datos sintéticos)',
      labelFil: 'O abrir archivo SIGPROC (.fil)',
      hintFil: 'Lectura local en el navegador (8, 16 o 32 bits). No se sube ningún archivo a servidores externos.',
      statusLoading: 'Cargando observación de referencia...',
      sec2Legend: '2. Parámetros de ensayo',
      labelTrialDm: 'DM de ensayo',
      labelExactDm: 'Valor exacto (pc cm⁻³)',
      labelPeriod: 'Período',
      labelExactPeriod: 'Valor exacto (ms)',
      labelBins: 'Canales de fase (bins)',
      labelDynSpec: 'Espectro dinámico',
      radioRaw: 'Crudo (con curva ν⁻²)',
      radioDedisp: 'Dedispersado al DM actual',
      btnDmSearch: 'Barrido de DM',
      btnReset: 'Nominales',
      btnExport: 'Exportar JSON',
      btnPrint: 'Imprimir hoja',
      sec3Legend: '3. Diagnóstico de sesión',
      metaSource: 'Fuente',
      metaFormat: 'Formato',
      metaBand: 'Banda',
      metaFreqOrder: 'Orden freq.',
      metaDuration: 'Duración',
      metaTsamp: 'Muestreo',
      metaBandDelay: 'Retardo Δt',
      metaSmear: 'Smearing ch.',
      metaSnr: 'S/N pico',
      metaChi2: 'χ² reducido',
      metaW50: 'Ancho W50',
      metaPeakPhase: 'Fase pico',
      metaDmBest: 'Pico DM',
      sheetLoading: 'Cargando metadatos...',
      fig1Title: 'Fig. 1 — Perfil promedio plegado',
      fig1Caption: 'Dos ciclos completos de fase rotacional [0, 2]. La línea punteada marca la línea de base fuera de pulso y el segmento marcado el ancho a mitad de altura (W50).',
      fig2Title: 'Fig. 2 — Subintegraciones',
      fig2Caption: 'Un período correcto mantiene el pulso en una banda vertical; un desvío ΔP inclina la traza con pendiente dϕ/dt = −ΔP / P₀².',
      fig3Title: 'Fig. 3 — Espectro dinámico',
      fig3Caption: 'Escala monocroma de intensidad (mayor contraste = mayor potencia). Alterná a «Dedispersado al DM actual» para comprobar cómo desaparece la curvatura dispersiva ν⁻².',
      fig4Title: 'Fig. 4 — Ensayo de DM',
      fig4Caption: 'Relación señal-ruido del perfil plegado frente a distintos valores de DM local. La recta roja discontinua indica el DM aplicado actualmente.',
      catHeading: 'Catálogo de púlsares de referencia',
      catIntro: 'Seis púlsares conocidos de referencia para pruebas de dedispersión incoherente y plegado. Cada fila indica el período rotacional nominal, la medida de dispersión y la banda de observación empleada en la simulación local.',
      catColPulsar: 'Púlsar',
      catColClass: 'Clase',
      catColDist: 'Dist. (kpc)',
      catColBand: 'Banda sintética',
      catColNotes: 'Notas',
      catColAction: 'Acción',
      catLoadBtn: 'Cargar',
      catFootnote: 'Parámetros nominales redondeados a partir del catálogo público ATNF Pulsar Catalogue (Manchester et al., 2005, AJ 129, 1993).',
      physHeading: 'Referencia física y convenciones implementadas',
      physH1: '1. Retardo dispersivo en plasma frío interestelar',
      physP1: 'Una onda de radio de frecuencia ν que atraviesa el plasma frío del medio interestelar viaja con velocidad de grupo v<sub>g</sub> &lt; c. La integral de la densidad electrónica libre a lo largo de la línea de visión define la medida de dispersión DM = ∫ n<sub>e</sub> dl (en pc cm⁻³). El retardo temporal de la frecuencia ν respecto de una referencia ν<sub>ref</sub> es:',
      physP2: 'Tanto el núcleo Python (<code>src/pulsar_lite/core/physics.py</code>) como esta interfaz web adoptan explícitamente la convención estándar de cronometría de púlsares (Lorimer &amp; Kramer; TEMPO / TEMPO2 / PRESTO):',
      physH2: '2. Dedispersión incoherente y smearing intracanal',
      physP3: 'Para datos detectados y canalizados (<em>search mode</em> en SIGPROC o PSRFITS), <code>pulsar-lite</code> aplica exclusivamente <strong>dedispersión incoherente</strong>: desplaza cada canal de frecuencia en un número entero de muestras y promedia los canales válidos (ignorando bordes sin cobertura mediante <code>NaN</code>). Esto no equivale a dedispersión coherente sobre voltajes complejos en banda base. Dentro de cada canal de ancho |Δν<sub>ch</sub>| permanece un ensanchamiento instrumental irreductible:',
      physH3: '3. Plegado por época y deriva en subintegraciones',
      physP4: 'Dada la serie temporal dedispersada y un período topocéntrico P, cada muestra en tiempo absoluto t se asigna a la fase ϕ(t) = ((t − t₀) / P) mod 1. Al dividir la observación en subintegraciones sucesivas conservando el origen temporal t₀, un error de período ΔP = P − P₀ introduce una deriva lineal de fase observable como una banda diagonal en la Fig. 2:',
      cliHeading: 'Paquete Python, CLI y aplicación de escritorio',
      cliIntro: 'El repositorio incluye la biblioteca <code>pulsar_lite</code>, una CLI con <code>typer</code> para operar sobre archivos SIGPROC <code>.fil</code> y PSRFITS (modo búsqueda) y una interfaz de escritorio en PySide6 / PyQtGraph.',
      cliCode: `# Instalación local (núcleo CLI + API Python)
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
pip install -e .

# Opcional: interfaz de escritorio PySide6 / PyQtGraph
pip install -e ".[gui]"

# Comandos reales de la CLI
pulsar-lite demo
pulsar-lite inspect observacion.fil
pulsar-lite dedisperse observacion.fil 26.764
pulsar-lite fold observacion.fil 26.764 0.71452 --bins 64
pulsar-lite report observacion.fil 26.764 0.71452
pulsar-lite gui`,
      scopeColTool: 'Herramienta',
      scopeColPurpose: 'Propósito principal',
      scopePulsarLite: 'Inspección rápida, docencia, verificación visual de púlsares conocidos y ajuste local de DM y período.',
      scopePresto: 'Búsquedas ciegas a escala de survey, FFT masivas, búsquedas de aceleración/jerk y bancos extensos de DM.',
      scopeDspsr: 'Dedispersión coherente sobre voltajes crudos en banda base, polarimetría completa y archivado masivo.',
      scopePint: 'Cronometría relativista de alta precisión (TOAs, efemérides baricéntricas y modelos binarios).',
      footerLicense1: '<strong>pulsar-lite</strong> — Dedicado al dominio público bajo <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 Universal (Public Domain Dedication)</a> (<a href="https://github.com/lorenhey/pulsar-lite/blob/master/LICENSE" target="_blank" rel="noopener noreferrer">LICENSE</a>).',
      footerLicense2: 'La dedicación CC0 1.0 aplica íntegramente a la obra original de este repositorio (código Python, pruebas, documentación y aplicación web estática sin activos de terceros). Las dependencias externas declaradas en <code>pyproject.toml</code> conservan sus respectivas licencias originales.'
    },
    en: {
      pageTitle: 'pulsar-lite — Incoherent dedispersion and epoch folding',
      brandSubtitle: 'Dynamic spectrum inspection, incoherent dedispersion, and epoch folding for radio pulsars.',
      navAria: 'Main navigation',
      navWorkbench: 'Folding workbench',
      navCatalog: 'Reference catalog',
      navPhysics: 'Physics reference',
      navCli: 'Python & CLI',
      navRepo: 'Repository',
      themeAria: 'Visual theme',
      themeSystem: 'System',
      themeDark: 'Dark',
      themeLight: 'Light',
      workbenchAria: 'Dedispersion and folding workbench',
      sec1Legend: '1. Observation',
      labelPulsar: 'Canonical pulsar (synthetic data)',
      labelFil: 'Or open SIGPROC file (.fil)',
      hintFil: 'Local browser parsing (8, 16, or 32 bit). No files are uploaded to external servers.',
      statusLoading: 'Loading reference observation...',
      sec2Legend: '2. Trial parameters',
      labelTrialDm: 'Trial DM',
      labelExactDm: 'Exact value (pc cm⁻³)',
      labelPeriod: 'Period',
      labelExactPeriod: 'Exact value (ms)',
      labelBins: 'Phase bins',
      labelDynSpec: 'Dynamic spectrum',
      radioRaw: 'Raw (with ν⁻² sweep)',
      radioDedisp: 'Dedispersed at current DM',
      btnDmSearch: 'DM sweep',
      btnReset: 'Nominal',
      btnExport: 'Export JSON',
      btnPrint: 'Print sheet',
      sec3Legend: '3. Session diagnostics',
      metaSource: 'Source',
      metaFormat: 'Format',
      metaBand: 'Band',
      metaFreqOrder: 'Freq. order',
      metaDuration: 'Duration',
      metaTsamp: 'Sampling',
      metaBandDelay: 'Delay Δt',
      metaSmear: 'Ch. smearing',
      metaSnr: 'Peak S/N',
      metaChi2: 'Reduced χ²',
      metaW50: 'Width W50',
      metaPeakPhase: 'Peak phase',
      metaDmBest: 'Best DM',
      sheetLoading: 'Loading metadata...',
      fig1Title: 'Fig. 1 — Folded average profile',
      fig1Caption: 'Two full rotational phase cycles [0, 2]. The dashed line marks the off-pulse baseline and the caliper shows the full width at half maximum (W50).',
      fig2Title: 'Fig. 2 — Subintegrations',
      fig2Caption: 'A correct period keeps the pulse along a vertical band; a period offset ΔP tilts the track with slope dϕ/dt = −ΔP / P₀².',
      fig3Title: 'Fig. 3 — Dynamic spectrum',
      fig3Caption: 'Monochrome intensity scale (higher contrast = higher power). Switch to "Dedispersed at current DM" to verify that the ν⁻² dispersive curvature disappears.',
      fig4Title: 'Fig. 4 — DM trial curve',
      fig4Caption: 'Folded-profile signal-to-noise ratio across local trial DM values. The dashed red line marks the currently applied DM.',
      catHeading: 'Reference pulsar catalog',
      catIntro: 'Six well-known reference pulsars for testing incoherent dedispersion and epoch folding. Each row lists the nominal spin period, dispersion measure, and observing band used in the local simulation.',
      catColPulsar: 'Pulsar',
      catColClass: 'Class',
      catColDist: 'Dist. (kpc)',
      catColBand: 'Synthetic band',
      catColNotes: 'Notes',
      catColAction: 'Action',
      catLoadBtn: 'Load',
      catFootnote: 'Rounded nominal parameters from the public ATNF Pulsar Catalogue (Manchester et al., 2005, AJ 129, 1993).',
      physHeading: 'Physics reference and implemented conventions',
      physH1: '1. Cold interstellar plasma dispersive delay',
      physP1: 'A radio wave of frequency ν propagating through the cold interstellar plasma travels at group velocity v<sub>g</sub> &lt; c. The line-of-sight integral of free electron density defines the dispersion measure DM = ∫ n<sub>e</sub> dl (in pc cm⁻³). The arrival time delay at frequency ν relative to a reference ν<sub>ref</sub> is:',
      physP2: 'Both the Python core (<code>src/pulsar_lite/core/physics.py</code>) and this web interface explicitly adopt the standard pulsar timing convention (Lorimer &amp; Kramer; TEMPO / TEMPO2 / PRESTO):',
      physH2: '2. Incoherent dedispersion and intrachannel smearing',
      physP3: 'For detected, channelized data (<em>search mode</em> in SIGPROC or PSRFITS), <code>pulsar-lite</code> applies strictly <strong>incoherent dedispersion</strong>: each frequency channel is shifted by an integer number of samples and valid channels are averaged (ignoring uncovered edges via <code>NaN</code>). This is not equivalent to coherent dedispersion on complex baseband voltages. Within each channel of width |Δν<sub>ch</sub>|, an irreducible instrumental broadening remains:',
      physH3: '3. Epoch folding and subintegration drift',
      physP4: 'Given the dedispersed time series and a topocentric period P, each sample at absolute time t is assigned phase ϕ(t) = ((t − t₀) / P) mod 1. When splitting the observation into consecutive subintegrations while preserving the reference epoch t₀, a period error ΔP = P − P₀ introduces a linear phase drift visible as a diagonal track in Fig. 2:',
      cliHeading: 'Python package, CLI, and desktop application',
      cliIntro: 'The repository includes the <code>pulsar_lite</code> library, a <code>typer</code> CLI for SIGPROC <code>.fil</code> and search-mode PSRFITS files, and an optional PySide6 / PyQtGraph desktop interface.',
      cliCode: `# Local installation (CLI core + Python API)
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
pip install -e .

# Optional: PySide6 / PyQtGraph desktop GUI
pip install -e ".[gui]"

# CLI commands
pulsar-lite demo
pulsar-lite inspect observation.fil
pulsar-lite dedisperse observation.fil 26.764
pulsar-lite fold observation.fil 26.764 0.71452 --bins 64
pulsar-lite report observation.fil 26.764 0.71452
pulsar-lite gui`,
      scopeColTool: 'Tool',
      scopeColPurpose: 'Primary purpose',
      scopePulsarLite: 'Fast inspection, teaching, visual verification of known pulsars, and local DM/period refinement.',
      scopePresto: 'Survey-scale blind searches, massive FFTs, acceleration/jerk searches, and large DM trials.',
      scopeDspsr: 'Coherent dedispersion on raw baseband voltages, full polarimetry, and large-scale archiving.',
      scopePint: 'High-precision relativistic pulsar timing (TOAs, barycentric ephemerides, and binary models).',
      footerLicense1: '<strong>pulsar-lite</strong> — Dedicated to the public domain under <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0 Universal (Public Domain Dedication)</a> (<a href="https://github.com/lorenhey/pulsar-lite/blob/master/LICENSE" target="_blank" rel="noopener noreferrer">LICENSE</a>).',
      footerLicense2: 'The CC0 1.0 dedication applies to all original work in this repository (Python code, tests, documentation, and static web app with zero third-party assets). External dependencies declared in <code>pyproject.toml</code> retain their respective original licenses.'
    }
  };

  const LANG_STORAGE_KEY = 'pulsar-lite-lang';
  let currentLang = document.documentElement.dataset.lang === 'en' ? 'en' : 'es';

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
    dmCurve: null,
    statusKind: null,
    statusPayload: null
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
  const langButtons = document.querySelectorAll('.lang-btn');
  const cliCodeBlock = document.getElementById('cli-code-block');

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

  // Populate pulsar selector once
  PulsarCatalog.PULSARS.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${(p.periodS * 1000).toFixed(1)} ms · DM ${p.dm.toFixed(1)})`;
    pulsarSelect.appendChild(opt);
  });

  function renderCatalogTable() {
    if (!catalogTbody) return;
    const isEn = currentLang === 'en';
    const loadLabel = I18N[currentLang].catLoadBtn;
    catalogTbody.innerHTML = '';
    PulsarCatalog.PULSARS.forEach((p) => {
      const tr = document.createElement('tr');
      const f0 = 1.0 / p.periodS;
      const pType = isEn && p.typeEn ? p.typeEn : p.type;
      const pNotes = isEn && p.notesEn ? p.notesEn : p.notes;
      tr.innerHTML = `
        <td class="col-name"><strong>${p.name}</strong><br><span class="muted">${p.jName}</span></td>
        <td>${pType}</td>
        <td class="num">${(p.periodS * 1000).toFixed(3)}</td>
        <td class="num">${f0.toFixed(2)}</td>
        <td class="num">${p.dm.toFixed(3)}</td>
        <td class="num">${p.distanceKpc.toFixed(2)}</td>
        <td class="mono">${p.bandLabel}</td>
        <td>${pNotes}</td>
        <td class="col-action"><button type="button" class="btn-inline" data-load-pulsar="${p.id}">${loadLabel}</button></td>
      `;
      catalogTbody.appendChild(tr);
    });
  }

  function renderStatusFromState() {
    const isEn = currentLang === 'en';
    if (appState.statusKind === 'synthetic' && appState.statusPayload) {
      const p = appState.statusPayload;
      setStatus(
        isEn
          ? `Calibrated synthetic observation: ${p.name} (${p.bandLabel}).`
          : `Observación sintética calibrada: ${p.name} (${p.bandLabel}).`,
        false
      );
    } else if (appState.statusKind === 'local' && appState.statusPayload) {
      const obs = appState.statusPayload;
      let msg = isEn
        ? `Local file loaded: ${obs.sourceName} (${obs.nChans} ch, ${obs.nSamples} samples).`
        : `Archivo local cargado: ${obs.sourceName} (${obs.nChans} ch, ${obs.nSamples} muestras).`;
      if (obs.truncated) {
        msg += isEn
          ? ` Initial window capped out of ${obs.totalSamplesInFile} samples to preserve memory.`
          : ` Ventana inicial acotada de ${obs.totalSamplesInFile} muestras para preservar memoria.`;
      }
      if (!obs.truePeriodS) {
        msg += isEn
          ? ' Enter the expected target period and DM.'
          : ' Ingresá el período y DM esperados del objetivo.';
      }
      setStatus(msg, false);
    }
  }

  function applyLang(lang, rerender = true) {
    currentLang = lang === 'en' ? 'en' : 'es';
    document.documentElement.dataset.lang = currentLang;
    document.documentElement.lang = currentLang;

    try {
      localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    } catch (e) {}

    const dict = I18N[currentLang];
    document.title = dict.pageTitle;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      if (dict[key] !== undefined) el.innerHTML = dict[key];
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (dict[key] !== undefined) el.setAttribute('aria-label', dict[key]);
    });
    if (cliCodeBlock && dict.cliCode) {
      cliCodeBlock.textContent = dict.cliCode;
    }

    langButtons.forEach((btn) => {
      const active = btn.getAttribute('data-lang-value') === currentLang;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    renderCatalogTable();
    renderStatusFromState();

    if (rerender && appState.observation) {
      processAndRender();
      if (appState.dmCurve) {
        PulsarPlotter.renderDmCurve(dmCurveContainer, appState.dmCurve, appState.trialDm);
      }
    }
  }

  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyLang(btn.getAttribute('data-lang-value'), true);
    });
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
      const isEn = currentLang === 'en';
      appState.statusKind = null;
      setStatus(isEn ? `Reading ${file.name}...` : `Leyendo ${file.name}...`, false);
      try {
        const buffer = await file.arrayBuffer();
        const obs = PulsarEngine.parseSigprocFilterbank(buffer, file.name);
        loadLocalObservation(obs);
      } catch (err) {
        setStatus(
          isEn ? `Error opening ${file.name}: ${err.message}` : `Error al abrir ${file.name}: ${err.message}`,
          true
        );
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
    appState.statusKind = 'synthetic';
    appState.statusPayload = p;
    renderStatusFromState();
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

    appState.statusKind = 'local';
    appState.statusPayload = obs;
    renderStatusFromState();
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
      const isEn = currentLang === 'en';
      if (appState.dynMode === 'dedispersed') {
        figDynTag.textContent = isEn
          ? `Dedispersed · DM = ${appState.trialDm.toFixed(2)} pc cm⁻³`
          : `Dedispersado · DM = ${appState.trialDm.toFixed(2)} pc cm⁻³`;
      } else {
        figDynTag.textContent = isEn
          ? `Raw · ν⁻² sweep for DM = ${appState.trialDm.toFixed(2)}`
          : `Crudo · trayectoria ν⁻² para DM = ${appState.trialDm.toFixed(2)}`;
      }
    }
  }

  function processAndRender() {
    const obs = appState.observation;
    if (!obs) return;
    const isEn = currentLang === 'en';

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
      const methodNote = isEn
        ? 'Incoherent dedispersion (no barycentric correction)'
        : 'Dedispersión incoherente (sin corrección baricéntrica)';
      sheetSubline.textContent =
        `${obs.formatName} · ${obs.lowestFreq.toFixed(1)}–${obs.highestFreq.toFixed(1)} MHz (${obs.nChans} ch) · ` +
        `tsamp = ${tsampStr} · ${methodNote}`;
    }

    if (metaEls.source) metaEls.source.textContent = obs.sourceName;
    if (metaEls.format) metaEls.format.textContent = obs.formatName;
    if (metaEls.band) metaEls.band.textContent = `${obs.lowestFreq.toFixed(0)}–${obs.highestFreq.toFixed(0)}\u00A0MHz (${obs.nChans}\u00A0ch)`;
    if (metaEls.freqOrder) metaEls.freqOrder.textContent = orderLabel;
    if (metaEls.duration) {
      const durStr = obs.durationS < 1.0 ? `${(obs.durationS * 1000).toFixed(1)}\u00A0ms` : `${obs.durationS.toFixed(2)}\u00A0s`;
      const sampUnit = isEn ? 'samp.' : 'm.';
      metaEls.duration.textContent = `${durStr} (${obs.nSamples}\u00A0${sampUnit})`;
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
        notes.push(
          isEn
            ? `Detectable periodic signal (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ, red. χ² = ${foldRes.chi2.toFixed(1)}).`
            : `Señal periódica detectable (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ, χ² red. = ${foldRes.chi2.toFixed(1)}).`
        );
      } else {
        notes.push(
          isEn
            ? `Weak or misaligned signal (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ); check DM and period.`
            : `Señal débil o desalineada (S/N = ${foldRes.snr.toFixed(1)}\u00A0σ); revisar DM y período.`
        );
      }
      if (chanSmearS * 1000.0 > foldRes.w50Ms * 0.45) {
        notes.push(
          isEn
            ? `Notice: intrachannel smearing (${(chanSmearS * 1000).toFixed(2)}\u00A0ms) is comparable to the pulse width.`
            : `Aviso: smearing intracanal (${(chanSmearS * 1000).toFixed(2)}\u00A0ms) comparable al ancho del pulso.`
        );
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

  // Sync language UI before first synthetic load
  applyLang(currentLang, false);

  // Initial load: PSR B0329+54
  loadSyntheticPulsar(appState.currentPulsar);
});
