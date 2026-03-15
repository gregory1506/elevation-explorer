# Data Sources

Altitude Explorer relies entirely on open data sources, requiring no API keys or backend servers to function.

## Overview

| Layer | Source | Format | Scale / Resolution |
|-------|--------|--------|--------------------|
| **Elevation Data** | [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) | PNG (Terrarium) | \~30m globally at max zoom |
| **Boundaries** | [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas) | TopoJSON | 1:50m scale |
| **Basemap** | [CARTO Basemaps](https://carto.com/basemaps/) | Raster/Vector Tiles | Global |

---

## AWS Terrain Tiles

The core elevation visualization relies on the open registry of terrain tiles sponsored by Mapzen/Nextzen and hosted on Amazon S3.

**Endpoint:** `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`

### Data Composition

The tiles are built from a mix of data sources to provide global coverage:
1.  **3DEP:** High-resolution (10m) data in the contiguous USA.
2.  **SRTM (Shuttle Radar Topography Mission):** The primary source globally, with a resolution of \~30m.
3.  **GMTED2010:** Lower-resolution backup for global coverage where SRTM is unavailable (primarily near the poles and over oceans).

### The Terrarium Format

The tiles are returned as standard PNG images, but the colors do not represent a visual image of the ground. Instead, the red, green, and blue (RGB) color channels mathematically encode the elevation value.

**Decoding Formula:**

`elevation = (R * 256) + G + (B / 256) - 32768`

**How it works:**
-   **R (Red):** Encodes the "hundreds" or "thousands" of meters. It is multiplied by 256.
-   **G (Green):** Encodes single meters.
-   **B (Blue):** Encodes sub-meter precision (fractions of a meter), by dividing by 256.
-   **Offset:** The formula subtracts `32768` to support negative elevations (e.g., the Dead Sea, submarine topography). The value 32768 corresponds to exactly `R=128, G=0, B=0` which represents sea level (0 meters).

This format allows browsers to easily download elevation data natively as images and then read the pixel values via the Canvas API.

---

## TopoJSON Boundaries

To isolate the visualization to a single selected country, the application requires global political boundaries. 

The application uses the `world-atlas` package, which provides pre-processed data from Natural Earth.

**Source:** `https://unpkg.com/world-atlas@2.0.2/countries-50m.json`

### Why TopoJSON?

1.  **Compactness:** TopoJSON is an extension of GeoJSON that encodes topology rather than discrete polygons. If two countries share a border, the coordinates for that border are only stored once.
2.  **Performance:** This compression dramatically reduces file size (often by 80% or more), making it fast to download and parse in the browser.

### Resolution

The file used is the `50m` (1:50 million) scale dataset. While 1:10m datasets offer more detail, the 50m data represents an optimal balance between accuracy and file size for a global browser-based application, maintaining enough detail for accurate masking while loading instantly.
