"""Plegado por época y subintegraciones de series temporales. / Epoch folding and time-series subintegrations."""

import numpy as np
from pulsar_lite.core.models import DedispersedData, FoldResult, PulsarModel, SearchData

def get_phases(times_s: np.ndarray, model: PulsarModel, reference_epoch_mjd: float, start_mjd: float) -> np.ndarray:
    """
    Calculate the phase [0, 1) for each time sample according to the PulsarModel.
    """
    # Time relative to reference epoch in seconds
    t_ref_s = (start_mjd - reference_epoch_mjd) * 86400.0 + times_s
    
    if model.f0 is not None:
        f0 = model.f0
        f1 = model.f1 or 0.0
        # Phase = f0 * t + 0.5 * f1 * t^2
        phases = f0 * t_ref_s + 0.5 * f1 * (t_ref_s**2)
    elif model.period_s is not None:
        phases = t_ref_s / model.period_s
    else:
        raise ValueError("Model must have f0 or period_s")
        
    return phases % 1.0

def fold_time_series(
    dedispersed: DedispersedData,
    model: PulsarModel,
    n_bins: int = 64
) -> FoldResult:
    """
    Fold a dedispersed time series into a pulse profile.
    """
    times_s = dedispersed.time_axis.get_times_s()
    
    # Use observation start as reference epoch if none provided
    ref_epoch = model.epoch_mjd if model.epoch_mjd is not None else dedispersed.metadata.start_time_mjd
    
    phases = get_phases(times_s, model, ref_epoch, dedispersed.time_axis.start_mjd)
    
    # Binning
    bin_indices = (phases * n_bins).astype(np.int32)
    bin_indices = np.clip(bin_indices, 0, n_bins - 1)
    
    # Ignore NaN values
    valid_mask = ~np.isnan(dedispersed.data)
    valid_data = dedispersed.data[valid_mask]
    valid_bins = bin_indices[valid_mask]
    
    profile = np.zeros(n_bins, dtype=np.float64)
    exposure = np.zeros(n_bins, dtype=np.float64)
    
    # Accumulate
    np.add.at(profile, valid_bins, valid_data)
    np.add.at(exposure, valid_bins, 1.0)
    
    # Normalize by exposure (handle gaps/zeros)
    mask = exposure > 0
    profile[mask] /= exposure[mask]
    
    phase_bins = np.linspace(0, 1.0, n_bins, endpoint=False) + (0.5 / n_bins)
    
    return FoldResult(
        metadata=dedispersed.metadata,
        profile=profile,
        phase_bins=phase_bins,
        exposure=exposure,
        applied_dm=dedispersed.applied_dm,
        applied_period=model.get_period(ref_epoch),
        barycentric=model.barycentric,
        reference_epoch_mjd=ref_epoch
    )

def subintegration_fold(
    dedispersed: DedispersedData,
    model: PulsarModel,
    n_bins: int = 64,
    n_subints: int = 64
) -> np.ndarray:
    """
    Fold into a 2D array (subintegration vs phase)
    Returns: 2D array of shape (n_subints, n_bins)
    """
    times_s = dedispersed.time_axis.get_times_s()
    ref_epoch = model.epoch_mjd if model.epoch_mjd is not None else dedispersed.metadata.start_time_mjd
    phases = get_phases(times_s, model, ref_epoch, dedispersed.time_axis.start_mjd)
    
    bin_indices = (phases * n_bins).astype(np.int32)
    bin_indices = np.clip(bin_indices, 0, n_bins - 1)
    
    # Assign subintegrations
    n_samples = len(times_s)
    subint_indices = (np.arange(n_samples) / n_samples * n_subints).astype(np.int32)
    subint_indices = np.clip(subint_indices, 0, n_subints - 1)
    
    valid_mask = ~np.isnan(dedispersed.data)
    valid_data = dedispersed.data[valid_mask]
    valid_bins = bin_indices[valid_mask]
    valid_subints = subint_indices[valid_mask]

    subints = np.zeros((n_subints, n_bins), dtype=np.float64)
    exposure = np.zeros((n_subints, n_bins), dtype=np.float64)
    
    np.add.at(subints, (valid_subints, valid_bins), valid_data)
    np.add.at(exposure, (valid_subints, valid_bins), 1.0)
    
    mask = exposure > 0
    subints[mask] /= exposure[mask]
    
    return subints
