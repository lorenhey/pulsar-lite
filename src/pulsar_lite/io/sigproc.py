"""Lector de archivos SIGPROC filterbank (.fil) con mapeo en memoria. / Memory-mapped SIGPROC filterbank (.fil) reader."""

import struct
import numpy as np
from pathlib import Path
from pulsar_lite.core.models import ObservationMetadata, SearchData, FrequencyAxis, TimeAxis
from astropy.time import Time

def _read_string(f) -> str:
    """Reads a SIGPROC header string."""
    length_struct = f.read(4)
    if not length_struct or len(length_struct) < 4:
        raise EOFError("Unexpected EOF while reading string length")
    length = struct.unpack("I", length_struct)[0]
    if length > 10000:
        raise ValueError(f"String length too large ({length}), likely not a valid SIGPROC header.")
    s = f.read(length)
    return s.decode('utf-8', errors='ignore')

def read_sigproc_header(file_path: str) -> tuple[dict, int]:
    """
    Reads the header of a SIGPROC filterbank file.
    Returns a tuple (header_dict, header_size_bytes).
    """
    header = {}
    with open(file_path, "rb") as f:
        # The first item must be "HEADER_START"
        start_str = _read_string(f)
        if start_str != "HEADER_START":
            raise ValueError(f"File {file_path} is not a valid SIGPROC filterbank file.")
        
        while True:
            keyword = _read_string(f)
            if keyword == "HEADER_END":
                break
                
            if keyword in ["telescope_id", "machine_id", "data_type", "nchans", "nbits", "nifs", "barycentric", "pulsarcentric"]:
                val = struct.unpack("I", f.read(4))[0]
                header[keyword] = val
            elif keyword in ["tstart", "tsamp", "fch1", "foff", "refdm", "az_start", "za_start", "src_raj", "src_dej"]:
                val = struct.unpack("d", f.read(8))[0]
                header[keyword] = val
            elif keyword in ["source_name", "rawdatafile"]:
                val = _read_string(f)
                header[keyword] = val
            else:
                # Try to gracefully ignore unknown keywords if they're standard types
                pass
        
        header_size = f.tell()
    return header, header_size

def read_sigproc(file_path: str, chunk_size: int = None) -> SearchData:
    """
    Read a SIGPROC filterbank file and return a SearchData object.
    For V1, we will memory map the data to avoid loading huge files entirely.
    """
    header, header_size = read_sigproc_header(file_path)
    
    n_chans = header.get("nchans")
    nbits = header.get("nbits", 8)
    tsamp = header.get("tsamp")
    tstart = header.get("tstart")
    fch1 = header.get("fch1")
    foff = header.get("foff")
    source_name = header.get("source_name", "Unknown")
    
    if None in [n_chans, tsamp, tstart, fch1, foff]:
        raise ValueError("Missing essential metadata in SIGPROC header (nchans, tsamp, tstart, fch1, foff).")
        
    dtype_map = {8: np.uint8, 16: np.uint16, 32: np.float32}
    if nbits not in dtype_map:
        raise NotImplementedError(f"nbits={nbits} is not supported yet.")
        
    dtype = dtype_map[nbits]
    
    # Memory map the data
    data_shape = (-1, n_chans)
    mmap_data = np.memmap(file_path, dtype=dtype, mode='r', offset=header_size)
    mmap_data = mmap_data.reshape(-1, n_chans)
    n_samples = mmap_data.shape[0]
    duration = n_samples * tsamp
    
    metadata = ObservationMetadata(
        source_name=source_name,
        start_time_mjd=tstart,
        duration_s=duration,
        center_freq_mhz=fch1 + (n_chans/2.0 - 0.5) * foff,
        bandwidth_mhz=abs(foff * n_chans),
        n_channels=n_chans,
        sample_time_s=tsamp,
        polarizations="I",
        format_name="SIGPROC"
    )
    
    freqs = fch1 + np.arange(n_chans) * foff
    freq_axis = FrequencyAxis(frequencies_mhz=freqs)
    time_axis = TimeAxis(start_mjd=tstart, sample_time_s=tsamp, n_samples=n_samples)
    
    weights = np.ones(n_chans, dtype=np.float32)
    
    return SearchData(
        metadata=metadata,
        freq_axis=freq_axis,
        time_axis=time_axis,
        data=mmap_data,
        weights=weights
    )
