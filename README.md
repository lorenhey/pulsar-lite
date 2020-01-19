# pulsar-lite

[![Deploy pulsar-lite to GitHub Pages](https://github.com/lorenhey/pulsar-lite/actions/workflows/deploy.yml/badge.svg)](https://github.com/lorenhey/pulsar-lite/actions/workflows/deploy.yml)
[![Sitio web](https://img.shields.io/badge/web-GitHub%20Pages-111111.svg)](https://lorenhey.github.io/pulsar-lite/)
[![Python Version](https://img.shields.io/badge/python-3.10%2B-3776ab.svg)](https://www.python.org/)
[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-lightgrey.svg)](https://creativecommons.org/publicdomain/zero/1.0/)

**pulsar-lite** es una herramienta ligera de radioastronomía para inspeccionar observaciones de púlsares conocidos o candidatos concretos: visualizar espectros dinámicos, corregir la dispersión del plasma frío interestelar mediante **dedispersión incoherente**, plegar por época (*epoch folding*), comprobar la coherencia temporal en subintegraciones y explorar localmente el barrido de *Dispersion Measure* (DM).

> Aplicación web estática (100 % en cliente, sin backend ni CDN externos): [https://lorenhey.github.io/pulsar-lite/](https://lorenhey.github.io/pulsar-lite/)

---

## Fundamento físico y convenciones

### 1. Dispersión en plasma frío interestelar
Al propagarse por el medio interestelar (ISM), las ondas de radio interactúan con los electrones libres del plasma frío. El retardo temporal diferencial entre una frecuencia $\nu$ y una frecuencia de referencia $\nu_{\text{ref}}$ es:

$$\Delta t(\nu) = \mathcal{D} \cdot \text{DM} \cdot \left(\frac{1}{\nu^2} - \frac{1}{\nu_{\text{ref}}^2}\right)$$

con la constante de dispersión astrofísica adoptada por convención en cronometría de púlsares (Lorimer & Kramer; TEMPO / TEMPO2 / PRESTO):

$$\mathcal{D} = \frac{1}{2.41 \times 10^{-4}} \approx 4148.808\ \text{MHz}^2\,\text{pc}^{-1}\,\text{cm}^3\,\text{s}$$

y la medida de dispersión definida como la densidad de columna de electrones libres a lo largo de la línea de visión:

$$\text{DM} = \int_0^d n_e(l)\,dl \quad [\text{pc}\,\text{cm}^{-3}]$$

### 2. Dedispersión incoherente y smearing intracanal
Para datos detectados y canalizados (*search mode* en SIGPROC `.fil` o PSRFITS), `pulsar-lite` realiza **dedispersión incoherente** por desplazamiento temporal entero de canales (marcando con `NaN` los bordes sin cobertura para evitar sesgos al plegar). No reemplaza la dedispersión coherente sobre voltajes complejos en banda base. Dentro de cada canal de ancho $|\Delta\nu_{\text{ch}}|$ persiste un ensanchamiento instrumental irreductible:

$$\Delta t_{\text{ch}} = 2\,\mathcal{D}\cdot\text{DM}\cdot\frac{|\Delta\nu_{\text{ch}}|}{\nu_c^3}$$

### 3. Plegado por época y subintegraciones
La fase rotacional $\phi_i \in [0, 1)$ de cada muestra en tiempo absoluto $t_i$ respecto del período topocéntrico $P$ es:

$$\phi_i = \left(\frac{t_i - t_0}{P}\right) \bmod 1$$

Al dividir la serie en subintegraciones sucesivas conservando $t_0$, un período correcto produce una columna vertical continua, mientras que un error $\Delta P = P - P_0$ genera una deriva diagonal con pendiente:

$$\frac{d\phi}{dt} = -\frac{\Delta P}{P_0^2}$$

---

## Aplicación web estática

El sitio desplegado en GitHub Pages (`index.html`, `css/style.css` y `js/*.js`, escritos a mano sin frameworks ni CDN externos) ofrece:

- **Banco de dedispersión y plegado**: seis observaciones sintéticas calibradas de púlsares canónicos y lectura directa en navegador de archivos locales SIGPROC `.fil` (8, 16 o 32 bits, sin subir datos a ningún servidor).
- **Cuatro vistas diagnósticas**: perfil promedio plegado en 2 ciclos con línea de base y $W_{50}$, matriz de subintegraciones tiempo vs. fase (2 ciclos), espectro dinámico en modo crudo (con trayectoria $\nu^{-2}$) o dedispersado al DM actual, y curva local de ensayo de DM.
- **Ajuste interactivo**: controles deslizantes y entradas numéricas exactas para DM, período y número de *bins*, exportación de sesión a JSON e impresión de hoja diagnóstica.
- **Catálogo de referencia**: tabla con parámetros nominales de referencia (ATNF Pulsar Catalogue, Manchester et al. 2005) y carga directa al banco de plegado.

---

## Paquete Python, CLI e interfaz de escritorio

### Instalación local

```bash
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
python -m venv .venv
source .venv/bin/activate  # En Windows: .venv\Scripts\activate
pip install -e .

# Opcional: interfaz de escritorio (PySide6 + PyQtGraph)
pip install -e ".[gui]"
```

### Pruebas unitarias

```bash
python -m pytest
```

### Comandos de la CLI (`src/pulsar_lite/cli.py`)

```bash
# Demostración sintética de punta a punta
pulsar-lite demo

# Inspeccionar metadatos de un archivo SIGPROC (.fil)
pulsar-lite inspect observacion.fil

# Dedispersar incoherentemente a un DM dado
pulsar-lite dedisperse observacion.fil 26.764

# Dedispersar y plegar a un período dado (en segundos)
pulsar-lite fold observacion.fil 26.764 0.71452 --bins 64

# Generar informe en Markdown y sesión JSON
pulsar-lite report observacion.fil 26.764 0.71452

# Abrir la aplicación de escritorio (requiere extra [gui])
pulsar-lite gui
```

---

## Púlsares de referencia incluidos

| Púlsar | Período $P_0$ | DM ($\text{pc}\,\text{cm}^{-3}$) | Frecuencia $\nu_0$ | Banda sintética | Notas |
| :--- | ---: | ---: | ---: | :--- | :--- |
| **PSR B0329+54** | 714.520 ms | 26.764 | 1.40 Hz | 432–369 MHz (P) | Púlsar brillante del hemisferio norte, referencia clásica de verificación. |
| **PSR B0833-45 (Vela)** | 89.328 ms | 67.970 | 11.19 Hz | 1480–1228 MHz (L) | Joven en el remanente de Vela, conocido por sus glitches rotacionales. |
| **PSR B0531+21 (Crab)** | 33.392 ms | 56.770 | 29.95 Hz | 1500–1248 MHz (L) | Asociado a SN 1054; pulso principal e interpulso separado ~0.405 ciclos. |
| **PSR B1937+21** | 1.558 ms | 71.020 | 641.85 Hz | 2200–2074 MHz (S) | Primer púlsar de milisegundo descubierto (Backer et al., 1982). |
| **PSR J0437-4715** | 5.757 ms | 2.645 | 173.70 Hz | 750–624 MHz (UHF) | Púlsar de milisegundo cercano de muy baja dispersión. |
| **PSR B0950+08** | 253.065 ms | 2.970 | 3.95 Hz | 180–148.5 MHz (VHF) | Baja dispersión en la burbuja local; detectable en bandas métricas. |

---

## Relación con otras herramientas

- **pulsar-lite**: inspección rápida, docencia, verificación visual de púlsares conocidos y ajuste local de DM y período.
- **PRESTO**: búsquedas ciegas a escala de survey (FFT masivas, aceleración/jerk, grandes bancos de DM y filtrado avanzado de RFI).
- **DSPSR / PSRCHIVE**: dedispersión coherente sobre voltajes complejos, polarimetría completa y archivado masivo.
- **PINT / TEMPO2**: cronometría relativista de alta precisión (TOAs y modelos de *timing*).

---

## Licencia y dominio público

Toda la obra original de este repositorio —código fuente Python (`src/`), suite de pruebas (`tests/`), aplicación web estática (`index.html`, `css/`, `js/`), documentación (`README.md`) y configuración de despliegue— se dedica al dominio público mediante **[CC0 1.0 Universal (Public Domain Dedication)](https://creativecommons.org/publicdomain/zero/1.0/)**. El texto legal íntegro figura en [LICENSE](LICENSE).

- **Activos de terceros embebidos o por CDN**: ninguno (la aplicación web no carga frameworks, tipografías ni bibliotecas externas).
- **Dependencias externas del paquete Python**: las bibliotecas declaradas en `pyproject.toml` (`astropy`, `numpy`, `scipy`, `pydantic`, `rich`, `typer` y opcionales `pyside6`, `pyqtgraph`, `matplotlib`, `h5py`, `pytest`, `pytest-cov`) se instalan de forma independiente y conservan sus licencias originales.
- **Parámetros astronómicos de referencia**: valores redondeados de dominio público científico basados en el ATNF Pulsar Catalogue (Manchester et al., 2005).
