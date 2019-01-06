import numpy as np
import pytest
from pulsar_lite.core.physics import dispersion_delay, intrachannel_smearing, DISPERSION_CONSTANT

def test_dispersion_delay():
    # DM=0 should be identity (0 delay)
    assert dispersion_delay(0.0, 1000.0, np.inf) == 0.0
    
    # Check exact value for known DM
    dm = 10.0
    freq = 1000.0 # 1 GHz
    delay = dispersion_delay(dm, freq, np.inf)
    # Delay = k_DM * DM * 1/freq^2 = 4148.808 * 10 / 1e6 ≈ 0.04148808 seconds
    np.testing.assert_allclose(delay, DISPERSION_CONSTANT * dm / (freq**2))
    
    # Relative delay
    delay_rel = dispersion_delay(dm, 500.0, 1000.0)
    # 500 MHz should arrive LATER than 1000 MHz (positive delay)
    assert delay_rel > 0.0
    expected = DISPERSION_CONSTANT * dm * (1/(500.0**2) - 1/(1000.0**2))
    np.testing.assert_allclose(delay_rel, expected)

def test_intrachannel_smearing():
    dm = 10.0
    freq = 1000.0
    bw = 1.0 # 1 MHz bandwidth
    smearing = intrachannel_smearing(dm, freq, bw)
    expected = 2.0 * DISPERSION_CONSTANT * dm * bw / (freq**3)
    np.testing.assert_allclose(smearing, expected)
    
    # Smearing should be positive regardless of bandwidth sign
    smearing_neg_bw = intrachannel_smearing(dm, freq, -1.0)
    assert smearing_neg_bw == smearing

def test_dispersion_delay_invalid():
    with pytest.raises(ValueError):
        dispersion_delay(10.0, -100.0)
