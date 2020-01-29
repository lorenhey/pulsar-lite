"""Dedispersión incoherente por desplazamiento de muestras. / Incoherent dedispersion by sample shifting."""

import numpy as np
from typing import Tuple, Optional
from pulsar_lite.core.models import SearchData, DedispersedData, TimeAxis
from pulsar_lite.core.physics import dispersion_delay

def calculate_channel_delays(freqs_mhz: np.ndarray, dm: float, ref_freq_mhz: float = np.inf) -> np.ndarray:
    """
    Calculate the delay for each channel in seconds.
    """
    delays = np.zeros_like(freqs_mhz, dtype=np.float64)
    for i, f in enumerate(freqs_mhz):
        delays[i] = dispersion_delay(dm, f, ref_freq_mhz)
    return delays

def dedisperse_incoherent(
    search_data: SearchData,
    dm: float,
    ref_freq_mhz: float = np.inf,
    fractional: bool = False
) -> DedispersedData:
    """
    Perform incoherent dedispersion by shifting channels in time.
    
    Parameters
    ----------
    search_data : SearchData
        The channelized search data.
    dm : float
        Dispersion measure to apply.
    ref_freq_mhz : float
        Reference frequency for alignment.
    fractional : bool
        If True, use fractional sample shifting (interpolation).
        If False, round to nearest integer sample shift.
        
    Returns
    -------
    DedispersedData
        The time series after integrating across frequency.
    """
    tsamp = search_data.metadata.sample_time_s
    freqs = search_data.freq_axis.frequencies_mhz
    
    # Calculate delays in seconds
    delays_s = calculate_channel_delays(freqs, dm, ref_freq_mhz)
    
    # Shifts in samples (positive delay means it arrived later, so we must shift it BACK in time, i.e. negative shift)
    # Actually, if signal at f arrived at t = t0 + delay, we want to move it to t0.
    # So new_index = old_index - shift
    shifts_samples = delays_s / tsamp
    
    n_samples, n_chans = search_data.data.shape
    dedispersed_series = np.zeros(n_samples, dtype=np.float64)
    weight_series = np.zeros(n_samples, dtype=np.float64)
    
    # We do integer shifts for V1
    if not fractional:
        int_shifts = np.round(shifts_samples).astype(np.int64)
        
        for c in range(n_chans):
            w = search_data.weights[c]
            if w <= 0:
                continue
                
            shift = int_shifts[c]
            chan_data = search_data.data[:, c]
            
            shifted_chan = np.zeros_like(chan_data, dtype=np.float64)
            shifted_w = np.zeros_like(chan_data, dtype=np.float64)
            
            if shift > 0:
                # Arrived late, shift left (earlier)
                if shift < n_samples:
                    shifted_chan[:-shift] = chan_data[shift:]
                    shifted_w[:-shift] = w
            elif shift < 0:
                # Arrived early, shift right (later)
                abs_shift = -shift
                if abs_shift < n_samples:
                    shifted_chan[abs_shift:] = chan_data[:-abs_shift]
                    shifted_w[abs_shift:] = w
            else:
                shifted_chan[:] = chan_data[:]
                shifted_w[:] = w
                
            dedispersed_series += shifted_chan * w
            weight_series += shifted_w
            
    else:
        raise NotImplementedError("Fractional shifts are not yet implemented in V1 core.")
        
    mask = weight_series > 0
    dedispersed_series[mask] /= weight_series[mask]
    dedispersed_series[~mask] = np.nan
        
    return DedispersedData(
        metadata=search_data.metadata,
        time_axis=search_data.time_axis,
        data=dedispersed_series,
        applied_dm=dm,
        reference_freq_mhz=ref_freq_mhz
    )
