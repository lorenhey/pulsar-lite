# pulsar-lite

**pulsar-lite** es un pequeño banco de trabajo para hacer visible una señal pulsada en datos de radio: abrir una observación, corregir dispersión, plegar por período, ajustar localmente los parámetros y comprobar si la señal permanece coherente.

> This is not a survey-scale pulsar-search pipeline.

## First Example

```bash
pulsar-lite demo
```

Después, para analizar tus propios datos:

```bash
pulsar-lite fold observation.fil --dm 26.8 --period 0.714
```

O abrir la interfaz gráfica:

```bash
pulsar-lite gui
```

## Features

- **Incoherent Dedispersion**: Corrección transparente y documentada basada en constantes físicas estándar (DM).
- **Folding**: Plegado de series temporales en modo topocéntrico o simple.
- **RFI & Normalization**: Soporte básico para ignorar canales ruidosos (usar NaN).
- **Formatos V1**: Soporta inspección nativa de SIGPROC filterbank (`.fil`) y PSRFITS Search-Mode.
- **Reportes**: Genera un informe Markdown y un JSON de sesión de análisis para validación posterior o docencia.
- **Synthetics**: Incluye un generador de observaciones sintéticas para probar el pipeline con *ground truth*.

## Uso de la Interfaz Gráfica

`pulsar-lite gui` levanta una aplicación de escritorio que permite:
1. Abrir datos `.fil`.
2. Inspeccionar el espectro dinámico.
3. Especificar DM y Período.
4. Dedispersar (alinear pulsos) y plegar (promediar fase).
5. Visualizar el resultado como serie temporal, perfil plegado y waterfall de subintegraciones.

## Relación con otras herramientas

- **PRESTO** es apropiado para RFI preparation, large DM searches, Fourier searches, acceleration/jerk searches y survey candidate generation.
- **pulsar-lite** está optimizado para inspección, enseñanza, known targets, local candidate refinement, y visual verification de forma simple.
- **DSPSR / PSRCHIVE** son las herramientas robustas para polarimetría, archivado masivo, y dedispersión coherente.
- **PINT / TEMPO** resuelven precise timing. No utilices pulsar-lite para campañas de pulsar timing de alta precisión científica.
