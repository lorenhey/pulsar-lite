import numpy as np
from pulsar_lite.synth import generate_synthetic_pulsar
from pulsar_lite.core import dedisperse_incoherent, fold_time_series, PulsarModel

def test_dedispersion_and_folding_golden():
    # Golden truth recovery test
    # Generate pulsar with DM=25.0, Period=0.5
    dm_truth = 25.0
    period_truth = 0.5
    duration_s = 2.0 # 4 periods
    tsamp = 0.001 # 1 ms
    
    search_data, truth_model = generate_synthetic_pulsar(
        duration_s=duration_s, tsamp_s=tsamp, dm=dm_truth, period_s=period_truth, snr_per_sample=10.0,
        fch1_mhz=400.0, foff_mhz=-1.0, n_chans=128
    )
    
    # 1. Dedisperse with TRUTH DM
    dedispersed = dedisperse_incoherent(search_data, dm=truth_model.dm)
    
    # 2. Fold with TRUTH period
    n_bins = 64
    fold_result = fold_time_series(dedispersed, truth_model, n_bins=n_bins)
    
    # Peak should be very high compared to noise
    peak = np.max(fold_result.profile)
    off_pulse = np.median(fold_result.profile)
    std = np.std(fold_result.profile)
    
    # We injected SNR=10 per sample, so folded peak should be high
    # Use standard deviation of the bottom 80% to avoid pulse inflation
    sorted_prof = np.sort(fold_result.profile)
    off_pulse_std = np.std(sorted_prof[:int(0.8 * n_bins)])
    assert (peak - off_pulse) / off_pulse_std > 10.0
    
    # 3. Dedisperse with WRONG DM
    # Should reduce the peak significantly
    dd_wrong = dedisperse_incoherent(search_data, dm=0.0)
    fold_wrong = fold_time_series(dd_wrong, truth_model, n_bins=n_bins)
    
    peak_wrong = np.max(fold_wrong.profile)
    assert peak_wrong < peak
    
    # 4. Fold with WRONG period
    # Should smear the pulse across bins
    model_wrong = PulsarModel(dm=dm_truth, period_s=period_truth * 1.05)
    fold_wrong_p = fold_time_series(dedispersed, model_wrong, n_bins=n_bins)
    
    peak_wrong_p = np.max(fold_wrong_p.profile)
    assert peak_wrong_p < peak
    
def test_dm_zero_is_identity():
    search_data, truth_model = generate_synthetic_pulsar(dm=0.0)
    
    # Dedisperse with 0 DM
    dedispersed = dedisperse_incoherent(search_data, dm=0.0)
    
    # The output array should just be the mean across valid channels for each sample
    # Wait, dedisperse_incoherent averages across channels.
    # The sum across channels for the first sample should match exactly.
    chan_mean = np.mean(search_data.data, axis=1)
    np.testing.assert_allclose(dedispersed.data, chan_mean, rtol=1e-5)
    
def test_fractional_shifts_unimplemented():
    search_data, truth_model = generate_synthetic_pulsar()
    import pytest
    with pytest.raises(NotImplementedError):
        dedisperse_incoherent(search_data, dm=10.0, fractional=True)
