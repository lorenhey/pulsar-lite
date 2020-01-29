/**
 * pulsar-lite — Catálogo de referencia de púlsares de radio canónicos / Reference catalog of canonical radio pulsars.
 * Spin periods, dispersion measures, and distances follow standard rounded
 * values from the ATNF Pulsar Catalogue (Manchester et al. 2005).
 * Observing bands and sample intervals are chosen so that the cold-plasma
 * dispersion sweep is resolved without excessive intrachannel smearing.
 */

const PulsarCatalog = (() => {
  const PULSARS = [
    {
      id: 'b0329',
      name: 'PSR B0329+54',
      jName: 'J0332+5434',
      periodS: 0.714520,
      dm: 26.764,
      distanceKpc: 1.06,
      fch1Mhz: 432.0,
      foffMhz: -1.0,
      nChans: 64,
      tsampS: 0.002,
      nPeriods: 10,
      widthPhase: 0.020,
      snrPerSample: 0.58,
      interpulse: null,
      type: 'Normal aislado',
      typeEn: 'Isolated normal',
      bandLabel: '432–369 MHz (P)',
      notes: 'Púlsar muy brillante del hemisferio norte (1968), referencia clásica para verificación instrumental.',
      notesEn: 'Very bright northern-sky pulsar (1968), classic benchmark for instrumental verification.'
    },
    {
      id: 'vela',
      name: 'PSR B0833-45',
      jName: 'J0835-4510 · Vela',
      periodS: 0.089328,
      dm: 67.970,
      distanceKpc: 0.29,
      fch1Mhz: 1480.0,
      foffMhz: -4.0,
      nChans: 64,
      tsampS: 0.0004,
      nPeriods: 16,
      widthPhase: 0.024,
      snrPerSample: 0.52,
      interpulse: null,
      type: 'Joven (SNR Vela)',
      typeEn: 'Young (Vela SNR)',
      bandLabel: '1480–1228 MHz (L)',
      notes: 'Púlsar joven en el remanente de supernova de Vela, conocido por sus glitches rotacionales.',
      notesEn: 'Young pulsar in the Vela supernova remnant, well known for its rotational glitches.'
    },
    {
      id: 'crab',
      name: 'PSR B0531+21',
      jName: 'J0534+2200 · Crab',
      periodS: 0.033392,
      dm: 56.770,
      distanceKpc: 2.00,
      fch1Mhz: 1500.0,
      foffMhz: -4.0,
      nChans: 64,
      tsampS: 0.0002,
      nPeriods: 20,
      widthPhase: 0.020,
      snrPerSample: 0.50,
      interpulse: {
        offsetPhase: 0.405,
        relAmp: 0.38,
        widthPhase: 0.024
      },
      type: 'Joven (SN 1054)',
      typeEn: 'Young (SN 1054)',
      bandLabel: '1500–1248 MHz (L)',
      notes: 'Motor central de la Nebulosa del Cangrejo; presenta pulso principal e interpulso separado ~0.405 ciclos.',
      notesEn: 'Central engine of the Crab Nebula; shows main pulse and interpulse separated by ~0.405 cycles.'
    },
    {
      id: 'b1937',
      name: 'PSR B1937+21',
      jName: 'J1939+2134',
      periodS: 0.001558,
      dm: 71.020,
      distanceKpc: 3.60,
      fch1Mhz: 2200.0,
      foffMhz: -2.0,
      nChans: 64,
      tsampS: 0.000016,
      nPeriods: 36,
      widthPhase: 0.026,
      snrPerSample: 0.46,
      interpulse: {
        offsetPhase: 0.520,
        relAmp: 0.48,
        widthPhase: 0.026
      },
      type: 'Milisegundo aislado',
      typeEn: 'Isolated millisecond',
      bandLabel: '2200–2074 MHz (S)',
      notes: 'Primer púlsar de milisegundo descubierto (Backer et al. 1982); muestra pulso principal e interpulso.',
      notesEn: 'First millisecond pulsar discovered (Backer et al. 1982); exhibits main pulse and interpulse.'
    },
    {
      id: 'j0437',
      name: 'PSR J0437-4715',
      jName: 'J0437-4715',
      periodS: 0.005757,
      dm: 2.645,
      distanceKpc: 0.16,
      fch1Mhz: 750.0,
      foffMhz: -2.0,
      nChans: 64,
      tsampS: 0.00005,
      nPeriods: 28,
      widthPhase: 0.025,
      snrPerSample: 0.48,
      interpulse: null,
      type: 'Milisegundo binario',
      typeEn: 'Binary millisecond',
      bandLabel: '750–624 MHz (UHF)',
      notes: 'Púlsar de milisegundo más cercano y brillante del cielo austral, de muy baja dispersión.',
      notesEn: 'Nearest and brightest southern-sky millisecond pulsar, with very low dispersion measure.'
    },
    {
      id: 'b0950',
      name: 'PSR B0950+08',
      jName: 'J0953+0755',
      periodS: 0.253065,
      dm: 2.970,
      distanceKpc: 0.28,
      fch1Mhz: 180.0,
      foffMhz: -0.5,
      nChans: 64,
      tsampS: 0.001,
      nPeriods: 12,
      widthPhase: 0.024,
      snrPerSample: 0.54,
      interpulse: null,
      type: 'Normal cercano',
      typeEn: 'Nearby normal',
      bandLabel: '180–148.5 MHz (VHF)',
      notes: 'Baja medida de dispersión en la burbuja local; detectable en bandas métricas y VHF.',
      notesEn: 'Low dispersion measure in the local bubble; detectable at metric and VHF bands.'
    }
  ];

  return {
    PULSARS
  };
})();
