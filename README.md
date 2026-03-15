# Altitude Explorer — Global DEM Viewer

A browser-based elevation visualization tool that lets you pick any country and an altitude threshold, then highlights all terrain above that altitude using a topographic color gradient. Built with vanilla HTML/CSS/JS — no build step required.

![Altitude Explorer](https://img.shields.io/badge/Deploy-GitHub%20Pages-blue)
![License](https://img.shields.io/badge/License-MIT-green)

## Features

- **Country Selection** — Choose from ~180 countries/territories worldwide
- **Altitude Threshold** — Adjustable slider from 0m to 6,000m
- **Real-time DEM Rendering** — Terrain-RGB tiles decoded client-side with canvas
- **Topographic Color Gradient** — Green → Yellow → Orange → Red → White
- **Country Masking** — Inverted polygon mask isolates the selected country
- **Responsive** — Collapsible panel for mobile devices
- **No API keys required** — Uses fully open data sources

## Data Sources

| Layer | Source | Resolution |
|-------|--------|------------|
| Elevation | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Terrarium) | ~30m (SRTM/GMTED) globally; ~10m in select regions at max zoom |
| Boundaries | [Natural Earth via world-atlas](https://github.com/topojson/world-atlas) (50m) | 1:50m scale |
| Basemap | [CARTO Dark](https://carto.com/basemaps/) | Vector tiles |

### A Note on Resolution

The app uses AWS Terrain Tiles which encode elevation data in Terrarium format. The underlying data is primarily SRTM (~30m globally) and GMTED2010. At zoom level 14, each pixel represents roughly 10m, but the source DEM accuracy remains ~30m for most of the world. Some regions (notably the US via 3DEP) have higher-resolution source data. The app is honest about the effective resolution — check the info panel.

## How to Use

1. **Select a Country:** Use the dropdown in the control panel to choose any country or territory.
2. **Adjust Altitude:** Use the slider to set your desired elevation threshold (0m to 6,000m).
3. **Visualize:** Click "Visualize Terrain" to render the topography. Areas above your threshold will be colored according to elevation, while areas below will be transparent.

![Altitude Explorer Screenshot](docs/screenshot.png)

## Project Structure

```
elevation-explorer/
├── index.html          # Main page
├── css/
│   └── style.css       # Dark topographic theme
├── js/
│   └── app.js          # Map logic, terrain processing, UI
└── README.md           # This file
```

## How It Works

1. Country boundaries are loaded as TopoJSON from the `world-atlas` package
2. When you select a country and click "Visualize Terrain":
   - Terrarium-encoded elevation tiles are fetched from AWS S3
   - Each tile is drawn to a `<canvas>` element
   - Pixel data is read and decoded: `elevation = (R×256 + G + B/256) − 32768`
   - Pixels above the threshold are colored using a topographic gradient
   - Pixels below are made transparent
3. An inverted polygon mask darkens everything outside the country
4. A golden boundary outline highlights the country border

## Browser Support

Modern browsers with canvas and ES6 support (Chrome 80+, Firefox 78+, Safari 14+, Edge 80+).

## License

MIT — do whatever you want with it.
