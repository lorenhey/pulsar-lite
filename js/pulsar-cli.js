/**
 * pulsar-lite - CliEmulator
 * In-browser interactive terminal emulating the 'pulsar-lite' CLI tool.
 */

const CliEmulator = (() => {
  let outputElement = null;
  let inputElement = null;
  let appStateRef = null;
  let executeAction = null;

  const COMMAND_HISTORY = [];
  let historyIndex = -1;

  function init(outputEl, inputEl, appState, actionCallback) {
    outputElement = outputEl;
    inputElement = inputEl;
    appStateRef = appState;
    executeAction = actionCallback;

    printBanner();

    inputElement.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const cmd = inputElement.value.trim();
        if (cmd) {
          COMMAND_HISTORY.push(cmd);
          historyIndex = COMMAND_HISTORY.length;
          printLine(`$ ${cmd}`, 'text-emerald-400 font-bold');
          executeCommand(cmd);
          inputElement.value = '';
          scrollBottom();
        }
      } else if (e.key === 'ArrowUp') {
        if (historyIndex > 0) {
          historyIndex--;
          inputElement.value = COMMAND_HISTORY[historyIndex];
        }
      } else if (e.key === 'ArrowDown') {
        if (historyIndex < COMMAND_HISTORY.length - 1) {
          historyIndex++;
          inputElement.value = COMMAND_HISTORY[historyIndex];
        } else {
          historyIndex = COMMAND_HISTORY.length;
          inputElement.value = '';
        }
      }
    });
  }

  function printBanner() {
    printLine('pulsar-lite v2.0.0 — Lightweight Pulsar Dedispersion & Epoch Folding Lab', 'text-cyan-400 font-bold');
    printLine('Inspección de espectro dinámico, dedispersión de plasma frío y plegado de perfiles.\nEscribí "help" para ver comandos disponibles o "demo" para iniciar una sesión guiada.\n', 'text-slate-400');
  }

  function printLine(text, className = 'text-slate-200') {
    if (!outputElement) return;
    const div = document.createElement('div');
    div.className = className;
    div.textContent = text;
    outputElement.appendChild(div);
  }

  function scrollBottom() {
    if (outputElement) outputElement.scrollTop = outputElement.scrollHeight;
  }

  function executeCommand(rawInput) {
    const parts = rawInput.split(' ').filter(Boolean);
    let cmd = parts[0];
    let args = parts.slice(1);

    if (cmd === 'pulsar-lite' && parts.length > 1) {
      cmd = parts[1];
      args = parts.slice(2);
    }

    switch (cmd) {
      case 'help':
        printLine('Comandos soportados:', 'text-amber-400 font-semibold');
        printLine('  pulsar-lite fold [--dm <val>] [--period <val>]  Dedispersa y pliega la señal.');
        printLine('  pulsar-lite dedisperse --dm <val>               Aplica corrección dispersiva por plasma.');
        printLine('  pulsar-lite dmsearch                            Ejecuta barrido de ensayo de DM.');
        printLine('  pulsar-lite catalog                             Lista los púlsares de referencia.');
        printLine('  pulsar-lite synth [pulsar_id]                   Genera datos sintéticos de prueba.');
        printLine('  demo                                            Ejecuta demostración guiada completa.');
        printLine('  clear                                           Limpia la terminal.');
        break;

      case 'clear':
        if (outputElement) outputElement.innerHTML = '';
        break;

      case 'catalog':
        printLine('--- CATÁLOGO DE PÚLSARES DE REFERENCIA ---', 'text-cyan-400 font-bold');
        PulsarCatalog.PULSARS.forEach(p => {
          printLine(`  [${p.id.padEnd(8)}] ${p.name.padEnd(30)} P: ${(p.periodS*1000).toFixed(2)} ms | DM: ${p.dm.toFixed(3)} pc/cm³`);
        });
        break;

      case 'fold':
        let trialDm = appStateRef.trialDm;
        let trialP = appStateRef.trialPeriodS;

        const dmIdx = args.indexOf('--dm');
        if (dmIdx !== -1 && args[dmIdx + 1]) trialDm = parseFloat(args[dmIdx + 1]);

        const pIdx = args.indexOf('--period');
        if (pIdx !== -1 && args[pIdx + 1]) trialP = parseFloat(args[pIdx + 1]);

        if (executeAction) executeAction('set_parameters', { dm: trialDm, period: trialP });
        printLine(`Plegando con DM = ${trialDm.toFixed(3)} pc/cm³ y Período = ${(trialP*1000).toFixed(3)} ms...`, 'text-cyan-300');
        setTimeout(() => {
          const res = appStateRef.foldResult;
          if (res) {
            printLine(`=== RESULTADO DE PLEGADO (EPOCH FOLDING) ===`, 'text-emerald-400 font-bold');
            printLine(`SNR Pico:             ${res.snr.toFixed(2)} σ`);
            printLine(`Fase del Pico:        ${res.peakPhase.toFixed(4)} ϕ`);
            printLine(`Ancho de Pulso (W50): ${res.w50Ms.toFixed(2)} ms (${(res.w50Fraction*100).toFixed(1)}% del ciclo)`);
            printLine(`Chi-cuadrado Reducido: ${res.chi2.toFixed(2)}`);
          }
        }, 100);
        break;

      case 'dmsearch':
        printLine('Ejecutando barrido de ensayo de DM alrededor del valor objetivo...', 'text-amber-300');
        if (executeAction) executeAction('run_dm_search', null);
        printLine('Barrido finalizado. Visualizá la curva de resonancia en el panel.', 'text-emerald-400');
        break;

      case 'synth':
        let pid = args[0] || 'b0329';
        let found = PulsarCatalog.PULSARS.find(x => x.id === pid);
        if (!found) found = PulsarCatalog.PULSARS[0];
        printLine(`Generando observación sintética para ${found.name}...`, 'text-cyan-300');
        if (executeAction) executeAction('load_pulsar', found.id);
        printLine(`Datos sintéticos listos.`, 'text-emerald-400');
        break;

      case 'demo':
        printLine('=== INICIANDO DEMOSTRACIÓN GUIADA DE PULSAR-LITE ===', 'text-amber-400 font-bold');
        printLine('Paso 1: Cargando púlsar canónico PSR B0329+54 (P = 714.52 ms, DM = 26.76 pc/cm³)...', 'text-slate-300');
        if (executeAction) executeAction('load_pulsar', 'b0329');
        setTimeout(() => {
          printLine('Paso 2: Aplicando dedispersión y plegado de época...', 'text-slate-300');
          executeCommand('fold');
          setTimeout(() => {
            printLine('Paso 3: Realizando curva de resonancia por ensayo de DM...', 'text-slate-300');
            executeCommand('dmsearch');
            printLine('\nDemostración completada. Modificá el deslizador de DM o probá un púlsar de milisegundo.', 'text-emerald-400 font-semibold');
          }, 400);
        }, 400);
        break;

      default:
        printLine(`Comando no reconocido: "${cmd}". Escribí "help" para ver la lista de comandos disponibles.`, 'text-rose-400');
        break;
    }
  }

  return {
    init,
    printLine,
    executeCommand
  };
})();
