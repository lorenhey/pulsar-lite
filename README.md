# pulsar-lite

[Español](#español) · [English](#english)

---

## Español

Herramienta en Python para inspeccionar observaciones de púlsares de radio, aplicar dedispersión incoherente y plegar perfiles temporales.

### Alcance

- Lectura de archivos SIGPROC filterbank (`.fil`) con mapeo en memoria y PSRFITS en modo búsqueda.
- Generación de observaciones sintéticas dispersadas con parámetros conocidos.
- Dedispersión incoherente por desplazamiento entero de muestras (`D = 1 / 2.41e-4 MHz² pc⁻¹ cm³ s`).
- Plegado topocéntrico por época y matriz de subintegraciones.
- Exportación de resultados a Markdown y JSON.
- CLI e interfaz de escritorio opcional (`PySide6` / `pyqtgraph`).

No realiza búsquedas ciegas de survey ni timing de precisión.

### Instalación

Requiere Python >= 3.10.

```bash
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
python -m venv .venv
source .venv/bin/activate  # En Windows: .venv\Scripts\activate
pip install -e .
```

Con interfaz gráfica de escritorio:

```bash
pip install -e ".[gui]"
```

### Uso

#### CLI

```bash
pulsar-lite demo
pulsar-lite inspect observacion.fil
pulsar-lite dedisperse observacion.fil 26.764
pulsar-lite fold observacion.fil 26.764 0.71452 --bins 64
pulsar-lite report observacion.fil 26.764 0.71452 --out-md report.md --out-json session.json
pulsar-lite gui
```

#### Python

```python
from pulsar_lite.io import read_sigproc
from pulsar_lite.core import PulsarModel, dedisperse_incoherent, fold_time_series

obs = read_sigproc("observacion.fil")
dedisp = dedisperse_incoherent(obs, dm=26.764)
model = PulsarModel(dm=26.764, period_s=0.71452)
fold = fold_time_series(dedisp, model, n_bins=64)
```

### Tests

```bash
pip install -e ".[dev]"
pytest
```

### Licencia

Obra original dedicada al dominio público bajo [CC0 1.0 Universal](LICENSE). Las dependencias externas declaradas en `pyproject.toml` conservan sus licencias originales.

---

## English

Python tool for radio pulsar inspection, incoherent dedispersion, and epoch folding.

### Scope

- Reading SIGPROC filterbank (`.fil`) files with memory mapping and search-mode PSRFITS files.
- Generation of synthetic dispersed observations with known parameters.
- Incoherent dedispersion via integer sample shifting (`D = 1 / 2.41e-4 MHz² pc⁻¹ cm³ s`).
- Topocentric epoch folding and subintegration matrix generation.
- Export of results to Markdown and JSON.
- CLI and optional desktop interface (`PySide6` / `pyqtgraph`).

It does not perform blind survey searches or high-precision pulsar timing.

### Installation

Requires Python >= 3.10.

```bash
git clone https://github.com/lorenhey/pulsar-lite.git
cd pulsar-lite
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -e .
```

With the desktop GUI:

```bash
pip install -e ".[gui]"
```

### Usage

#### CLI

```bash
pulsar-lite demo
pulsar-lite inspect observation.fil
pulsar-lite dedisperse observation.fil 26.764
pulsar-lite fold observation.fil 26.764 0.71452 --bins 64
pulsar-lite report observation.fil 26.764 0.71452 --out-md report.md --out-json session.json
pulsar-lite gui
```

#### Python

```python
from pulsar_lite.io import read_sigproc
from pulsar_lite.core import PulsarModel, dedisperse_incoherent, fold_time_series

obs = read_sigproc("observation.fil")
dedisp = dedisperse_incoherent(obs, dm=26.764)
model = PulsarModel(dm=26.764, period_s=0.71452)
fold = fold_time_series(dedisp, model, n_bins=64)
```

### Tests

```bash
pip install -e ".[dev]"
pytest
```

### License

Original work dedicated to the public domain under [CC0 1.0 Universal](LICENSE). External dependencies declared in `pyproject.toml` retain their original licenses.
