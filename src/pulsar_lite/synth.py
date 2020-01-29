"""Generador de observaciones sintéticas de púlsares dispersados. / Synthetic dispersed radio pulsar observation generator."""

import numpy as np
from pulsar_lite.core import ObservationMetadata, SearchData, FrequencyAxis, TimeAxis, PulsarModel, calculate_channel_delays

def generate_synthetic_pulsar(
    duration_s: float = 10.0,
    tsamp_s: float = 0.001,
    n_chans: int = 128,
    fch1_mhz: float = 1500.0,
    foff_mhz: float = -1.0,
    dm: float = 50.0,
    period_s: float = 0.714,
    pulse_width_phase: float = 0.05,
    snr_per_sample: float = 0.1,
    start_mjd: float = 60000.0,
    seed: int = 42
) -> tuple[SearchData, PulsarModel]:
    """
    Generate synthetic channelized data with a dispersed periodic signal.
    """
    rng = np.random.default_rng(seed)
    
    n_samples = int(duration_s / tsamp_s)
    freqs = fch1_mhz + np.arange(n_chans) * foff_mhz
    
    # Generate background noise
    data = rng.normal(loc=128.0, scale=10.0, size=(n_samples, n_chans)).astype(np.float32)
    
    # Calculate dispersion delays
    ref_freq = freqs[0] if foff_mhz < 0 else freqs[-1] # Highest frequency
    delays_s = calculate_channel_delays(freqs, dm, ref_freq)
    
    # Generate pulse train for each channel
    times = np.arange(n_samples) * tsamp_s
    amplitude = 10.0 * snr_per_sample # simple scaling
    
    for c in range(n_chans):
        # Shift times back to reference frame to calculate phase
        t_ref = times - delays_s[c]
        phases = (t_ref / period_s) % 1.0
        
        # Gaussian pulse profile at phase 0.5
        pulse = amplitude * np.exp(-0.5 * ((phases - 0.5) / pulse_width_phase)**2)
        data[:, c] += pulse
        
    metadata = ObservationMetadata(
        source_name="Synthetic",
        start_time_mjd=start_mjd,
        duration_s=duration_s,
        center_freq_mhz=fch1_mhz + (n_chans/2.0 - 0.5) * foff_mhz,
        bandwidth_mhz=abs(foff_mhz * n_chans),
        n_channels=n_chans,
        sample_time_s=tsamp_s,
        format_name="Synthetic"
    )
    
    freq_axis = FrequencyAxis(frequencies_mhz=freqs)
    time_axis = TimeAxis(start_mjd=start_mjd, sample_time_s=tsamp_s, n_samples=n_samples)
    weights = np.ones(n_chans, dtype=np.float32)
    
    search_data = SearchData(
        metadata=metadata,
        freq_axis=freq_axis,
        time_axis=time_axis,
        data=data,
        weights=weights
    )
    
    model = PulsarModel(
        name="SyntheticTruth",
        dm=dm,
        period_s=period_s,
        epoch_mjd=start_mjd,
        barycentric=False
    )
    
    return search_data, model
