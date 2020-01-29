"""Física de dispersión en plasma frío interestelar. / Cold interstellar plasma dispersion physics."""

import numpy as np

# DISPERSION CONSTANT (k_DM)
# According to conventional pulsar astronomy (e.g. Lorimer & Kramer, Handbook of Pulsar Astronomy, eq 4.7)
# The dispersion constant is defined exactly as:
# D = 1 / (2.41 * 10^-4) MHz^2 pc^-1 cm^3 s
# D ≈ 4148.808 MHz^2 pc^-1 cm^3 s
# Note: Modern precise physical constants give a slightly different value (≈4149.3775),
# but the standard in pulsar timing (TEMPO/TEMPO2/PRESTO) uses the 1 / (2.41e-4) convention
# unless otherwise specified. We explicitly use the standard convention for reproducibility.

DISPERSION_CONSTANT = 1.0 / 2.41e-4  # MHz^2 pc^-1 cm^3 s

def dispersion_delay(dm: float, freq_mhz: float, ref_freq_mhz: float = np.inf) -> float:
    """
    Calculate the cold-plasma dispersion delay in seconds.
    
    Parameters
    ----------
    dm : float
        Dispersion measure in pc cm^-3
    freq_mhz : float
        Frequency in MHz
    ref_freq_mhz : float, optional
        Reference frequency in MHz (default is infinite frequency)
        
    Returns
    -------
    float
        Delay in seconds relative to the reference frequency.
        Positive value means the signal at `freq_mhz` arrives LATER than at `ref_freq_mhz`.
    """
    if freq_mhz <= 0:
        raise ValueError("Frequency must be positive.")
    
    if np.isinf(ref_freq_mhz):
        delay = DISPERSION_CONSTANT * dm * (1.0 / (freq_mhz**2))
    else:
        if ref_freq_mhz <= 0:
             raise ValueError("Reference frequency must be positive if not infinite.")
        delay = DISPERSION_CONSTANT * dm * (1.0 / (freq_mhz**2) - 1.0 / (ref_freq_mhz**2))
        
    return delay

def intrachannel_smearing(dm: float, freq_mhz: float, chan_bw_mhz: float) -> float:
    """
    Calculate the dispersion smearing across a single channel.
    
    Using the derivative of the dispersion delay:
    dt = -2 * k_DM * DM * dnu / nu^3
    
    Parameters
    ----------
    dm : float
        Dispersion measure in pc cm^-3
    freq_mhz : float
        Center frequency of the channel in MHz
    chan_bw_mhz : float
        Bandwidth of the channel in MHz
        
    Returns
    -------
    float
        Smearing time across the channel in seconds (absolute value).
    """
    if freq_mhz <= 0:
        raise ValueError("Frequency must be positive.")
    
    smearing = 2.0 * DISPERSION_CONSTANT * dm * abs(chan_bw_mhz) / (freq_mhz**3)
    return smearing
