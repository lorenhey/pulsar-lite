"""Modelos de datos para observaciones, parámetros y perfiles plegados. / Data models for observations, pulsar parameters, and folded profiles."""

from dataclasses import dataclass
from typing import Optional, List, Dict, Any, Tuple
import numpy as np
from astropy.time import Time
from pydantic import BaseModel, Field

class ObservationMetadata(BaseModel):
    """
    Core metadata for a radio observation.
    """
    source_name: str
    start_time_mjd: float = Field(description="Start time of the observation in Modified Julian Date")
    duration_s: float
    center_freq_mhz: float
    bandwidth_mhz: float
    n_channels: int
    sample_time_s: float
    polarizations: str = Field(default="I", description="Polarization state, e.g. 'I', 'XX,YY', etc.")
    observatory: Optional[str] = None
    ra_deg: Optional[float] = None
    dec_deg: Optional[float] = None
    format_name: str
    
    @property
    def channel_width_mhz(self) -> float:
        return self.bandwidth_mhz / self.n_channels

class PulsarModel(BaseModel):
    """
    Represents the expected parameters of a pulsar.
    """
    name: str = "Candidate"
    dm: float = Field(..., description="Dispersion Measure in pc cm^-3")
    period_s: Optional[float] = None
    f0: Optional[float] = Field(None, description="Spin frequency in Hz")
    f1: Optional[float] = Field(None, description="Spin frequency derivative in Hz/s")
    epoch_mjd: Optional[float] = None
    ra_deg: Optional[float] = None
    dec_deg: Optional[float] = None
    barycentric: bool = Field(default=False, description="Whether the model parameters are barycentric")

    def get_frequency(self, time_mjd: Optional[float] = None) -> float:
        """Get frequency at a given epoch, using f0 and f1 if available, otherwise 1/period."""
        if self.f0 is not None:
            freq = self.f0
            if self.f1 is not None and time_mjd is not None and self.epoch_mjd is not None:
                dt_s = (time_mjd - self.epoch_mjd) * 86400.0
                freq += self.f1 * dt_s
            return freq
        elif self.period_s is not None:
            return 1.0 / self.period_s
        else:
            raise ValueError("Neither period nor f0 is defined in the model.")

    def get_period(self, time_mjd: Optional[float] = None) -> float:
        return 1.0 / self.get_frequency(time_mjd)

@dataclass
class FrequencyAxis:
    frequencies_mhz: np.ndarray  # 1D array of channel center frequencies
    
    @property
    def n_channels(self) -> int:
        return len(self.frequencies_mhz)
        
    @property
    def is_ascending(self) -> bool:
        if self.n_channels > 1:
            return self.frequencies_mhz[-1] > self.frequencies_mhz[0]
        return True

@dataclass
class TimeAxis:
    start_mjd: float
    sample_time_s: float
    n_samples: int
    
    def get_times_s(self) -> np.ndarray:
        """Returns time relative to start in seconds."""
        return np.arange(self.n_samples) * self.sample_time_s

@dataclass
class SearchData:
    """
    Represents channelized search-mode data (Time x Frequency).
    """
    metadata: ObservationMetadata
    freq_axis: FrequencyAxis
    time_axis: TimeAxis
    data: np.ndarray  # Shape: (n_samples, n_channels)
    weights: np.ndarray  # Shape: (n_channels,) - simple channel weights/mask (1.0 = good, 0.0 = bad)
    
    def apply_channel_mask(self, mask: np.ndarray):
        """Apply a boolean or float mask to channels."""
        self.weights *= mask

@dataclass
class DedispersedData:
    """
    Represents time-series data after dedispersion and frequency integration.
    """
    metadata: ObservationMetadata
    time_axis: TimeAxis
    data: np.ndarray  # Shape: (n_samples,)
    applied_dm: float
    reference_freq_mhz: float

@dataclass
class FoldResult:
    """
    Represents a folded pulse profile.
    """
    metadata: ObservationMetadata
    profile: np.ndarray  # Shape: (n_bins,)
    phase_bins: np.ndarray # Shape: (n_bins,)
    exposure: np.ndarray # Shape: (n_bins,)
    applied_dm: float
    applied_period: float
    barycentric: bool
    reference_epoch_mjd: float
