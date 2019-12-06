# pulsar-lite

[![Deploy pulsar-lite to GitHub Pages](https://github.com/lorenhey/pulsar-lite/actions/workflows/deploy.yml/badge.svg)](https://github.com/lorenhey/pulsar-lite/actions/workflows/deploy.yml)
[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-blue.svg)](https://lorenhey.github.io/pulsar-lite/)
[![Python Version](https://img.shields.io/badge/python-3.10%2B-brightgreen.svg)](https://www.python.org/)
[![Version](https://img.shields.io/badge/version-2.0.0-orange.svg)](https://github.com/lorenhey/pulsar-lite/releases/tag/v2.0.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**pulsar-lite** es un banco de trabajo interactivo para radioastronomía y análisis de púlsares: permite simular e inspeccionar espectros dinámicos en datos de radiofrecuencia (filterbank), calcular retardos de dispersión en plasma frío interestelar, dedispersar incoherentemente, plegar series temporales por época (epoch folding) y explorar resonancias de Dispersion Measure (DM).

> **Demostración Interactiva en Vivo**: [https://lorenhey.github.io/pulsar-lite/](https://lorenhey.github.io/pulsar-lite/) (100% cliente web, sin dependencias de backend, con renderizado SVG y fórmulas KaTeX).

---

## 🌌 Fundamento Físico y Matemático

### 1. Dispersión en Plasma Frío Interestelar
Al propagarse a través del medio interestelar (ISM), la radiación electromagnética interactúa con los electrones libres del plasma. La relación de dispersión en plasma no magnetizado viene dada por:

$$\omega^2 = \omega_p^2 + c^2 k^2$$

donde la frecuencia de plasma es $\omega_p = \sqrt{n_e e^2 / (\epsilon_0 m_e)}$. Debido a que la velocidad de grupo $v_g = d\omega/dk = c\sqrt{1 - \omega_p^2/\omega^2} < c$, las frecuencias más bajas viajan más lentamente que las frecuencias más altas.

El tiempo de retardo diferencial entre una frecuencia $\nu$ y una frecuencia de referencia $\nu_{\text{ref}}$ (típicamente el canal superior de la banda) responde a:

$$\Delta t(\nu) = \mathcal{D} \cdot \text{DM} \cdot \left(\frac{1}{\nu^2} - \frac{1}{\nu_{\text{ref}}^2}\right)$$

con la constante de dispersión astrofísica:

$$\mathcal{D} = \frac{e^2}{2\pi m_e c} \approx 4148.808\text{ MHz}^2\text{ pc}^{-1}\text{ cm}^3\text{ s}$$

y la Medida de Dispersión (DM) definida como la densidad de columna de electrones libres a lo largo de la línea de visión al púlsar de distancia $d$:

$$\text{DM} = \int_0^d n_e(l) \, dl \quad \left[\text{pc}\cdot\text{cm}^{-3}\right]$$

### 2. Smearing Intracanal
Dentro de cada canal de ancho de banda finito $\Delta\nu_{\text{ch}}$, la dispersión introduce un ensanchamiento instrumental no corregible por métodos incoherentes:

$$\Delta t_{\text{chan}} \approx 2\mathcal{D} \cdot \text{DM} \cdot \frac{|\Delta\nu_{\text{ch}}|}{\nu_c^3}$$

### 3. Plegado por Época (Epoch Folding)
Para cada muestra temporal en el tiempo $t_i$ tras dedispersión, la fase rotacional del púlsar $\phi_i \in [0, 1)$ se calcula módulo 1 respecto del período topocéntrico $P_0$:

$$\phi_i = \left(\frac{t_i - t_0}{P_0}\right) \pmod 1$$

El perfil integrado $I_k$ en el bin de fase $k$ ($k = 0, \dots, N_{\text{bins}}-1$) acumula la potencia promedio, aumentando la relación señal/ruido (SNR) con la raíz cuadrada del número de períodos sumados:

$$\text{SNR}_{\text{fold}} \propto \sqrt{N_{\text{pulsos}}} \cdot \text{SNR}_{\text{single}}$$

### 4. Matriz de Subintegraciones y Coherencia de Fase
La matriz $M(t_{\text{sub}}, \phi)$ divide la observación en subintervalos temporales. Si el período de ensayo coincide exactamente con el período rotacional intrínseco, el pulso aparece como una columna vertical continua y perfectamente coherente. Cualquier desvío $\Delta P$ genera una deriva diagonal característica:

$$\frac{d\phi}{dt} = -\frac{\Delta P}{P_0^2}$$

---

## 🚀 Inicio Rápido (Python CLI & GUI)

### Instalación local
```bash
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
python -m venv .venv
source .venv/bin/activate  # En Windows: .venv\Scripts\activate
pip install -e .
```

### Ejecución de Pruebas Unitarias
```bash
python -m pytest
```

### Comandos de Consola
```bash
# Ejecutar demostración interactiva
pulsar-lite demo

# Plegar datos SIGPROC filterbank (.fil)
pulsar-lite fold observation.fil --dm 26.8 --period 0.714

# Abrir interfaz gráfica de escritorio
pulsar-lite gui
```

---

## 💻 Simulador Web y Emulador CLI

La versión web incluye un emulador CLI completo que podés operar directamente desde el navegador en la pestaña **Terminal CLI**:

```text
pulsar-lite:~$ catalog
[1] PSR B0329+54  (P = 0.714520 s, DM = 26.76 pc/cm^3)
[2] Vela B0833-45 (P = 0.089328 s, DM = 67.97 pc/cm^3)
[3] Crab B0531+21 (P = 0.033392 s, DM = 56.77 pc/cm^3)
[4] B1937+21      (P = 0.001558 s, DM = 71.02 pc/cm^3)

pulsar-lite:~$ synth --pulsar vela --snr 8.0
pulsar-lite:~$ dedisperse --dm 67.97
pulsar-lite:~$ fold --period 0.089328 --nbins 64
pulsar-lite:~$ dmsearch --min 60 --max 75 --steps 40
```

---

## 📊 Púlsares Canónicos Incluidos

| Nombre | Período $P_0$ | DM ($\text{pc}\cdot\text{cm}^{-3}$) | Frecuencia de Giro | Notas Históricas / Físicas |
| :--- | :--- | :--- | :--- | :--- |
| **PSR B0329+54** | $714.52\text{ ms}$ | $26.76$ | $1.40\text{ Hz}$ | El púlsar más brillante del hemisferio norte, estándar para calibración. |
| **Vela (B0833-45)** | $89.33\text{ ms}$ | $67.97$ | $11.19\text{ Hz}$ | Joven y altamente energético en el remanente de supernova de Vela. |
| **Crab (B0531+21)** | $33.39\text{ ms}$ | $56.77$ | $29.95\text{ Hz}$ | Asociado a la supernova SN 1054 observada por astrónomos chinos y árabes. |
| **PSR B1937+21** | $1.558\text{ ms}$ | $71.02$ | $641.93\text{ Hz}$ | El primer púlsar de milisegundo descubierto (Backer et al., 1982). |
| **PSR J0437-4715** | $5.757\text{ ms}$ | $2.64$ | $173.69\text{ Hz}$ | Púlsar de milisegundo ultra-estable muy cercano a la Tierra. |
| **PSR B0950+08** | $253.07\text{ ms}$ | $2.97$ | $3.95\text{ Hz}$ | Baja dispersión interestelar, detectable con antenas de radioaficionados. |

---

## 🛠️ Relación con el Ecosistema Astrofísico

- **PRESTO**: Diseñado para búsquedas a escala de grandes surveys (aceleración/jerk searches, armónicos en FFT masivas y RFI masking).
- **pulsar-lite**: Diseñado para verificación visual inmediata, comprensión intuitiva del retardo dispersivo $\nu^{-2}$, docencia y refinamiento interactivo de candidatos.
- **DSPSR / PSRCHIVE**: Motores de producción para dedispersión coherente y polarimetría completa de cuatro parámetros de Stokes.
- **PINT / TEMPO2**: Soluciones de alta precisión para modelos de *timing* relativista.

---

## 📄 Licencia

Este proyecto está distribuido bajo los términos de la [Licencia MIT](LICENSE).
