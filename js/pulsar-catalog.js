/**
 * pulsar-lite - Pulsar Catalog & Observational Benchmarks
 */

const PulsarCatalog = (() => {
  const PULSARS = [
    {
      id: 'b0329',
      name: 'PSR B0329+54 (J0332+5434)',
      periodS: 0.714520,
      dm: 26.764,
      fch1Mhz: 1450.0,
      foffMhz: -1.0,
      nChans: 64,
      widthPhase: 0.045,
      type: 'Púlsar Clásico Aislado',
      description: 'El púlsar más brillante y estable del hemisferio norte, estándar dorado para verificación instrumental.'
    },
    {
      id: 'vela',
      name: 'PSR B0833-45 (Púlsar de Vela)',
      periodS: 0.089328,
      dm: 67.970,
      fch1Mhz: 1420.0,
      foffMhz: -1.0,
      nChans: 64,
      widthPhase: 0.055,
      type: 'Joven en Remanente de Supernova',
      description: 'Asociado al remanente de Vela a 287 pc, de rotación rápida y caracterizado por glitches abruptos de período.'
    },
    {
      id: 'crab',
      name: 'PSR B0531+21 (Púlsar del Cangrejo)',
      periodS: 0.033392,
      dm: 56.770,
      fch1Mhz: 1400.0,
      foffMhz: -1.0,
      nChans: 64,
      widthPhase: 0.040,
      type: 'Plerión / SN 1054',
      description: 'Estrella de neutrones central de la Nebulosa del Cangrejo con pulso principal y notable interpulso a 180°.'
    },
    {
      id: 'b1937',
      name: 'PSR B1937+21 (Primer Milisegundo)',
      periodS: 0.001558,
      dm: 71.020,
      fch1Mhz: 1400.0,
      foffMhz: -0.5,
      nChans: 64,
      widthPhase: 0.035,
      type: 'Púlsar de Milisegundo (MSP)',
      description: 'Descubierto en 1982 girando a 642 revoluciones por segundo, demostró la existencia de púlsares reciclados.'
    },
    {
      id: 'j0437',
      name: 'PSR J0437-4715',
      periodS: 0.005757,
      dm: 2.645,
      fch1Mhz: 1400.0,
      foffMhz: -1.0,
      nChans: 64,
      widthPhase: 0.050,
      type: 'MSP Binario de Baja Dispersión',
      description: 'El púlsar de milisegundo más cercano y brillante del cielo austral, clave para detección de ondas gravitacionales de fondo.'
    },
    {
      id: 'b0950',
      name: 'PSR B0950+08',
      periodS: 0.253065,
      dm: 2.970,
      fch1Mhz: 1400.0,
      foffMhz: -1.0,
      nChans: 64,
      widthPhase: 0.060,
      type: 'Púlsar Cercano en Burbuja Local',
      description: 'Muy baja medida de dispersión interestelar, detectable incluso en radiofrecuencias métricas y VHF.'
    }
  ];

  return {
    PULSARS
  };
})();
