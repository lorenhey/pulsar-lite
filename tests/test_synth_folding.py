import pytest
import numpy as np
from pulsar_lite.synth import generate_synthetic_pulsar
from pulsar_lite.core import fold_time_series, dedisperse_incoherent

def test_synthetic_and_folding():
    # Generate 5 seconds of synthetic pulsar with known DM and period
    true_dm = 30.0
    true_p = 0.500
    search_data, model = generate_synthetic_pulsar(
        duration_s=5.0,
        tsamp_s=0.002,
        n_chans=64,
        fch1_mhz=1400.0,
        foff_mhz=-1.0,
        dm=true_dm,
        period_s=true_p,
        snr_per_sample=0.5,
        seed=123
    )
    
    assert search_data.data.shape[1] == 64
    
    # Dedisperse with correct DM and matching reference frequency
    ref_f = search_data.freq_axis.frequencies_mhz[0]
    dedisp = dedisperse_incoherent(search_data, dm=true_dm, ref_freq_mhz=ref_f)
    assert len(dedisp.data) == search_data.data.shape[0]
    
    # Fold with correct period
    fold_res = fold_time_series(dedisp, model, n_bins=64)
    assert len(fold_res.profile) == 64
    
    # Peak should be centered near phase 0.5
    peak_bin = np.argmax(fold_res.profile)
    peak_phase = fold_res.phase_bins[peak_bin]
    assert np.isclose(peak_phase, 0.5, atol=0.1)
