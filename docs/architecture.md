# Architecture

Altitude Explorer is a client-side only, vanilla JavaScript web application. It requires no build tools or server-side processing, relying instead on modern browser features for rendering and processing geospatial data.

## Core Technologies

- **HTML5/CSS3:** Structure and styling of the user interface.
- **Vanilla JavaScript (ES6+):** Application logic and pixel manipulation.
- **Leaflet.js (v1.9.4):** The core mapping library used to handle interactions, zooming, and pan events.
- **Canvas API:** Used to render map tiles and decode pixel data into elevation values.
- **TopoJSON Client:** Used to decode compact TopoJSON country boundaries into standard GeoJSON.

## Data Flow & Processing

The core visual effect—highlighting terrain above a specific threshold inside a selected country—is achieved through a combination of Leaflet tile layers, canvas pixel manipulation, and vector masking.

### 1. Vector Boundaries (Masking)

1. The application loads world boundaries from a static TopoJSON file (`world-atlas`).
2. When a user selects a country, the application extracts the country's geometry.
3. To only show terrain *inside* the country, an "inverted mask" is created. This is a massive polygon covering the whole world with the selected country's shape cut out of it.
4. This inverted mask is added to the Leaflet map as a dark overlay, effectively hiding the terrain outside the country borders.
5. The country's actual boundary is typically drawn on top as an outline.

### 2. Raster Processing (Terrain Rendering)

1. The application uses a custom Leaflet GridLayer or TileLayer that creates a `<canvas>` element for every map tile requested.
2. For each tile request, the application fetches an RGB image from the **AWS Terrain Tiles (Terrarium)** dataset.
3. Once the image is loaded, it is drawn onto the tile's canvas.
4. The application reads the raw pixel data from the canvas (`getImageData()`).
5. **Decoding:** Each pixel's RGB values encode the elevation in meters using the Terrarium formula:
   `elevation = (R * 256) + G + (B / 256) - 32768`
6. **Filtering & Coloring:** 
   - If the calculated `elevation` is below the user's selected threshold, the pixel's Alpha channel is set to `0` (transparent).
   - If the `elevation` is above the threshold, the pixel's color is re-mapped to a topographic color gradient (e.g., green to white) based on its height relative to the threshold or maximum elevation.
7. The modified pixel data is placed back onto the canvas (`putImageData()`), making the tile visible on the map.

### Limitations

- **Performance:** Processing thousands of pixels per tile in JavaScript on the main thread can be intensive on slower devices or at high zoom levels.
- **Data Resolution:** The base dataset is mostly 30m resolution (SRTM). While tiles are available at higher zoom levels, the underlying precision does not increase globally.
