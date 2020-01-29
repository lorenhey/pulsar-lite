"""Lector de archivos PSRFITS en modo búsqueda. / Search-mode PSRFITS reader."""

from astropy.io import fits
import numpy as np
from pulsar_lite.core.models import ObservationMetadata, SearchData, FrequencyAxis, TimeAxis

def read_psrfits_search(file_path: str) -> SearchData:
    """
    Read a PSRFITS file in search mode.
    Currently reads the first subintegration table and concatenates the data block.
    """
    with fits.open(file_path, mode='readonly') as hdul:
        primary_hdr = hdul[0].header
        subint_hdu = hdul['SUBINT']
        subint_hdr = subint_hdu.header
        subint_data = subint_hdu.data
        
        # Verify it is search mode
        obs_mode = primary_hdr.get('OBS_MODE', '')
        if obs_mode.strip() not in ['SEARCH', 'SRCH']:
            raise ValueError(f"Expected SEARCH mode PSRFITS, got '{obs_mode}'")
            
        source_name = primary_hdr.get('SRC_NAME', 'Unknown')
        start_mjd = primary_hdr.get('STT_IMJD', 0.0) + primary_hdr.get('STT_SMJD', 0.0) / 86400.0 + primary_hdr.get('STT_OFFS', 0.0) / 86400.0
        
        n_chans = subint_hdr.get('NCHAN', 1)
        n_pols = subint_hdr.get('NPOL', 1)
        tsamp = subint_hdr.get('TBIN', 1.0)
        n_bits = subint_hdr.get('NBITS', 8)
        
        freqs = subint_data['DAT_FREQ'][0] # Frequencies for the first row, assuming constant
        
        fch1 = freqs[0]
        foff = freqs[1] - freqs[0] if len(freqs) > 1 else 0.0
        center_freq = np.mean(freqs)
        bandwidth = abs(foff * n_chans)
        
        # Extract data
        # Data in SUBINT is usually (NAXIS2 rows) of (DAT_SCL, DAT_OFFS, DATA)
        # DATA shape is typically (NSUBINT, NBITS? No, it's (NSBLK, NPOL, NCHAN))
        raw_data = subint_data['DATA']  # Shape: (NROWS, NSBLK, NPOL, NCHAN) or similar depending on NBITS
        
        # Note: PSRFITS packing can be complex (e.g. 1-bit, 2-bit, 4-bit, 8-bit).
        # We assume 8-bit or 32-bit float unpacked for now in this simple V1.
        # If the shape is flat bytes, we would need to unpack it.
        # Astropy FITS might return it as (NROWS, NSBLK, NPOL, NCHAN).
        
        if len(raw_data.shape) == 4:
            nrows, nsblk, npol, nchan = raw_data.shape
            # For V1, we only take Stokes I (pol 0)
            data_stokes = raw_data[:, :, 0, :].reshape(nrows * nsblk, nchan)
        else:
            raise NotImplementedError(f"Unhandled PSRFITS data shape: {raw_data.shape}")
            
        # Apply scales and offsets
        dat_scl = subint_data['DAT_SCL'] # Shape (NROWS, NPOL, NCHAN)
        dat_offs = subint_data['DAT_OFFS'] # Shape (NROWS, NPOL, NCHAN)
        
        # We need to broadcast scl and offs to the data shape
        # For simplicity, if we have memory, we can do it directly
        data_scaled = np.zeros_like(data_stokes, dtype=np.float32)
        for i in range(nrows):
            scl = dat_scl[i, 0, :]
            offs = dat_offs[i, 0, :]
            data_scaled[i*nsblk : (i+1)*nsblk, :] = data_stokes[i*nsblk : (i+1)*nsblk, :] * scl + offs
            
        n_samples = data_scaled.shape[0]
        duration = n_samples * tsamp
        
        metadata = ObservationMetadata(
            source_name=source_name,
            start_time_mjd=start_mjd,
            duration_s=duration,
            center_freq_mhz=center_freq,
            bandwidth_mhz=bandwidth,
            n_channels=n_chans,
            sample_time_s=tsamp,
            format_name="PSRFITS (Search)"
        )
        
        freq_axis = FrequencyAxis(frequencies_mhz=freqs)
        time_axis = TimeAxis(start_mjd=start_mjd, sample_time_s=tsamp, n_samples=n_samples)
        weights = np.ones(n_chans, dtype=np.float32)
        
        return SearchData(
            metadata=metadata,
            freq_axis=freq_axis,
            time_axis=time_axis,
            data=data_scaled,
            weights=weights
        )

def read_psrfits_fold(file_path: str):
    """
    Read a PSRFITS file in fold mode.
    Not fully implemented for V1 yet.
    """
    raise NotImplementedError("PSRFITS fold mode reading is a work in progress.")
