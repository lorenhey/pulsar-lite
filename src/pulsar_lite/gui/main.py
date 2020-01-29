"""Interfaz gráfica de escritorio (PySide6 / PyQtGraph) para pulsar-lite. / Desktop GUI (PySide6 / PyQtGraph) for pulsar-lite."""

import sys
import numpy as np
from PySide6.QtWidgets import (
    QApplication, QMainWindow, QWidget, QVBoxLayout, QHBoxLayout,
    QPushButton, QLabel, QFileDialog, QTabWidget, QFormLayout,
    QDoubleSpinBox, QSpinBox, QSplitter
)
from PySide6.QtCore import Qt
import pyqtgraph as pg

from pulsar_lite.io import read_sigproc
from pulsar_lite.core import dedisperse_incoherent, fold_time_series, subintegration_fold, PulsarModel


class PulsarLiteGUI(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("pulsar-lite: Laboratorio de dedispersión y plegado / Dispersion & Folding Lab")
        self.resize(1200, 800)

        self.search_data = None
        self.dedispersed = None
        self.fold_result = None

        self.init_ui()

    def init_ui(self):
        main_widget = QWidget()
        self.setCentralWidget(main_widget)

        layout = QVBoxLayout(main_widget)

        # Toolbar
        toolbar = QHBoxLayout()
        btn_open = QPushButton("Abrir observación (.fil) / Open Observation (.fil)")
        btn_open.clicked.connect(self.open_file)

        self.lbl_info = QLabel("Sin archivo cargado. / No file loaded.")

        toolbar.addWidget(btn_open)
        toolbar.addWidget(self.lbl_info)
        toolbar.addStretch()

        layout.addLayout(toolbar)

        # Main Splitter
        splitter = QSplitter(Qt.Horizontal)
        layout.addWidget(splitter)

        # Left Panel (Controls)
        controls_widget = QWidget()
        controls_layout = QFormLayout(controls_widget)

        self.spin_dm = QDoubleSpinBox()
        self.spin_dm.setRange(0, 10000)
        self.spin_dm.setDecimals(3)
        self.spin_dm.setSingleStep(1.0)

        self.spin_period = QDoubleSpinBox()
        self.spin_period.setRange(0.001, 100.0)
        self.spin_period.setDecimals(6)
        self.spin_period.setSingleStep(0.001)

        self.spin_bins = QSpinBox()
        self.spin_bins.setRange(16, 2048)
        self.spin_bins.setValue(64)

        btn_process = QPushButton("Dedispersar y plegar / Dedisperse & Fold")
        btn_process.clicked.connect(self.process_data)

        controls_layout.addRow("DM (pc cm^-3):", self.spin_dm)
        controls_layout.addRow("Período / Period (s):", self.spin_period)
        controls_layout.addRow("Canales de fase / Phase Bins:", self.spin_bins)
        controls_layout.addRow("", btn_process)

        splitter.addWidget(controls_widget)

        # Right Panel (Tabs for Plots)
        self.tabs = QTabWidget()
        splitter.addWidget(self.tabs)

        # Tab 1: Dynamic Spectrum
        self.plot_dyn = pg.PlotWidget(title="Espectro dinámico (crudo) / Dynamic Spectrum (Raw)")
        self.img_dyn = pg.ImageItem()
        self.plot_dyn.addItem(self.img_dyn)
        self.tabs.addTab(self.plot_dyn, "Espectro dinámico / Dynamic Spectrum")

        # Tab 2: Dedispersed Time Series
        self.plot_ts = pg.PlotWidget(title="Serie temporal dedispersada / Dedispersed Time Series")
        self.tabs.addTab(self.plot_ts, "Serie temporal / Time Series")

        # Tab 3: Folded Profile
        self.plot_prof = pg.PlotWidget(title="Perfil plegado / Folded Profile")
        self.tabs.addTab(self.plot_prof, "Perfil plegado / Folded Profile")

        # Tab 4: Subintegration
        self.plot_subint = pg.PlotWidget(title="Subintegración vs. fase / Subintegration vs Phase")
        self.img_subint = pg.ImageItem()
        self.plot_subint.addItem(self.img_subint)
        self.tabs.addTab(self.plot_subint, "Subintegraciones / Subintegration")

        splitter.setSizes([300, 900])

    def open_file(self):
        file_path, _ = QFileDialog.getOpenFileName(
            self,
            "Abrir SIGPROC / Open SIGPROC",
            "",
            "Filterbank (*.fil);;Todos los archivos / All Files (*)",
        )
        if file_path:
            self.lbl_info.setText(f"Cargando / Loading {file_path}...")
            # For responsiveness, in a real app this should be in a thread, but memory mapping is fast
            try:
                self.search_data = read_sigproc(file_path)
                m = self.search_data.metadata
                self.lbl_info.setText(
                    f"{m.source_name} | {m.n_channels} ch | {m.duration_s:.1f} s | {m.center_freq_mhz:.1f} MHz"
                )

                # Plot dynamic spectrum (decimate if too large)
                data_2d = self.search_data.data
                if data_2d.shape[0] > 2000:
                    decimation = data_2d.shape[0] // 2000
                    data_2d = data_2d[::decimation, :]

                # pyqtgraph ImageItem expects (x, y) orientation, so we might need to transpose
                self.img_dyn.setImage(data_2d.T, autoLevels=True)

            except Exception as e:
                self.lbl_info.setText(f"Error: {e}")

    def process_data(self):
        if self.search_data is None:
            return

        dm = self.spin_dm.value()
        period = self.spin_period.value()
        bins = self.spin_bins.value()

        if period <= 0:
            self.lbl_info.setText("Error: el período debe ser > 0 / Period must be > 0")
            return

        self.lbl_info.setText("Dedispersando / Dedispersing...")
        QApplication.processEvents()

        self.dedispersed = dedisperse_incoherent(self.search_data, dm=dm)

        # Plot Time Series
        self.plot_ts.clear()
        times = self.dedispersed.time_axis.get_times_s()

        # Decimate TS if huge
        dec_ts = max(1, len(times) // 5000)
        self.plot_ts.plot(times[::dec_ts], self.dedispersed.data[::dec_ts], pen='y')

        self.lbl_info.setText("Plegando / Folding...")
        QApplication.processEvents()

        model = PulsarModel(dm=dm, period_s=period)
        self.fold_result = fold_time_series(self.dedispersed, model, n_bins=bins)

        # Plot Profile (2 cycles)
        self.plot_prof.clear()
        phases_2 = np.concatenate([self.fold_result.phase_bins, self.fold_result.phase_bins + 1.0])
        prof_2 = np.concatenate([self.fold_result.profile, self.fold_result.profile])
        self.plot_prof.plot(phases_2, prof_2, pen='c', stepMode="center")

        # Subintegrations
        subints = subintegration_fold(self.dedispersed, model, n_bins=bins, n_subints=64)
        subints_2 = np.hstack([subints, subints])
        self.img_subint.setImage(subints_2.T, autoLevels=True)

        self.lbl_info.setText("Listo / Done.")


def run_gui():
    app = QApplication(sys.argv)
    window = PulsarLiteGUI()
    window.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    run_gui()
