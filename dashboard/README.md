# Interactive dashboard

Run `python dashboard/build_dashboard.py` from the project root after generating the project’s local data extracts. Open `outputs/interactive_dashboard.html` in a browser. The generated file works offline and contains the selected project data.

The shared interface uses JavaScript, CSS and Three.js r159.0 for the interactive engineering car scene. The strategy workspace includes accelerated playback of a generic circuit, tied to the selected plan's tyre, weather and pit assumptions. Three.js is MIT licensed; see `dashboard/THREE-LICENSE.txt`. The engineering car, strategy playback and performance estimates are educational models, not measured F1 data. Historical views retain the limitations of their source extracts. See the project’s data documentation for source attribution, coverage and terms. Generated dashboards stay local until redistribution rights are reviewed.

Edit the files in this folder and rerun the build to update the dashboard. Python 3.9 or later is required. The race replay also needs the locally collected OpenF1 driver snapshot.
