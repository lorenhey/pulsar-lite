import typer
from rich.console import Console
from rich.table import Table
from typing import Optional
import numpy as np

from pulsar_lite.io import read_sigproc
from pulsar_lite.core import dedisperse_incoherent, fold_time_series, PulsarModel
from pulsar_lite.synth import generate_synthetic_pulsar

app = typer.Typer(help="pulsar-lite: A lightweight lab for pulsar observation, dedispersion, and folding.")
console = Console()

@app.command()
def demo():
    """
    Run the Golden Demo: create synthetic data, dedisperse, and fold to see a pulsar.
    """
    console.print("[bold green]Generating synthetic observation...[/bold green]")
    search_data, truth_model = generate_synthetic_pulsar(
        duration_s=5.0, dm=26.8, period_s=0.714
    )
    
    console.print(f"[bold cyan]Synthetic data ready.[/bold cyan]")
    console.print(f"Channels: {search_data.metadata.n_channels}")
    console.print(f"Duration: {search_data.metadata.duration_s} s")
    console.print(f"DM (truth): {truth_model.dm} pc cm^-3")
    console.print(f"Period (truth): {truth_model.period_s} s")
    
    console.print("\n[bold green]Dedispersing...[/bold green]")
    dedispersed = dedisperse_incoherent(search_data, dm=truth_model.dm)
    
    console.print("[bold green]Folding...[/bold green]")
    fold_result = fold_time_series(dedispersed, truth_model, n_bins=64)
    
    console.print("\n[bold magenta]Results:[/bold magenta]")
    # Calculate simple S/N
    peak = np.max(fold_result.profile)
    off_pulse = np.median(fold_result.profile)
    std = np.std(fold_result.profile)
    snr = (peak - off_pulse) / std if std > 0 else 0
    console.print(f"Folded Profile S/N: {snr:.2f}")
    
    # Simple representation rule says no ASCII graphics, so we skip the sparkline.

@app.command()
def inspect(file_path: str):
    """Inspect the metadata of an observation file."""
    if file_path.endswith(".fil"):
        search_data = read_sigproc(file_path)
    else:
        console.print(f"[bold red]Unsupported format for file:[/bold red] {file_path}")
        raise typer.Exit(1)
        
    meta = search_data.metadata
    table = Table(title=f"Observation: {meta.source_name}")
    table.add_column("Property", style="cyan")
    table.add_column("Value", style="magenta")
    
    table.add_row("Format", meta.format_name)
    table.add_row("Duration", f"{meta.duration_s:.2f} s")
    table.add_row("Start (MJD)", f"{meta.start_time_mjd:.8f}")
    table.add_row("Center Freq", f"{meta.center_freq_mhz:.3f} MHz")
    table.add_row("Bandwidth", f"{meta.bandwidth_mhz:.3f} MHz")
    table.add_row("Channels", str(meta.n_channels))
    table.add_row("Channel Width", f"{meta.channel_width_mhz:.6f} MHz")
    table.add_row("Sample Time", f"{meta.sample_time_s * 1e6:.2f} μs")
    
    console.print(table)

@app.command()
def dedisperse(file_path: str, dm: float, out: Optional[str] = None):
    """Dedisperse an observation and optionally save it."""
    console.print(f"Reading {file_path}...")
    search_data = read_sigproc(file_path)
    
    console.print(f"Applying DM = {dm}...")
    dedispersed = dedisperse_incoherent(search_data, dm=dm)
    
    console.print("Done.")

@app.command()
def fold(file_path: str, dm: float, period: float, bins: int = 64):
    """Dedisperse and fold an observation."""
    console.print(f"Reading {file_path}...")
    search_data = read_sigproc(file_path)
    
    console.print(f"Applying DM = {dm}...")
    dedispersed = dedisperse_incoherent(search_data, dm=dm)
    
    console.print(f"Folding with period = {period} s into {bins} bins...")
    model = PulsarModel(dm=dm, period_s=period, barycentric=False)
    fold_result = fold_time_series(dedispersed, model, n_bins=bins)
    
    peak = np.max(fold_result.profile)
    off_pulse = np.median(fold_result.profile)
    std = np.std(fold_result.profile)
    snr = (peak - off_pulse) / std if std > 0 else 0
    console.print(f"\n[bold green]Success.[/bold green] Profile S/N: {snr:.2f}")

@app.command()
def gui():
    """Launch the Pulsar Lite desktop application."""
    from pulsar_lite.gui.main import run_gui
    run_gui()

@app.command()
def report(file_path: str, dm: float, period: float, out_md: str = "report.md", out_json: str = "session.json"):
    """Analyze an observation and generate a Markdown report and JSON session file."""
    console.print(f"Reading {file_path}...")
    search_data = read_sigproc(file_path)
    
    console.print("Dedispersing...")
    dedispersed = dedisperse_incoherent(search_data, dm=dm)
    
    console.print("Folding...")
    model = PulsarModel(dm=dm, period_s=period, barycentric=False)
    fold_result = fold_time_series(dedispersed, model, n_bins=64)
    
    from pulsar_lite.visualization.reports import export_session_json, generate_markdown_report
    export_session_json(fold_result, out_json)
    generate_markdown_report(fold_result, out_md)
    console.print(f"[bold green]Saved reports to {out_md} and {out_json}[/bold green]")

if __name__ == "__main__":
    app()
