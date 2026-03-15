/* ──────────────────────────────────────────
   ALTITUDE EXPLORER — Application Logic
   ────────────────────────────────────────── */

// ── Country name lookup (ISO 3166-1 Numeric → Name) ──
const COUNTRY_NAMES = {
  "004":"Afghanistan","008":"Albania","012":"Algeria","016":"American Samoa",
  "020":"Andorra","024":"Angola","032":"Argentina","036":"Australia",
  "040":"Austria","050":"Bangladesh","051":"Armenia","056":"Belgium",
  "064":"Bhutan","068":"Bolivia","070":"Bosnia and Herzegovina","072":"Botswana",
  "076":"Brazil","084":"Belize","090":"Solomon Islands","096":"Brunei",
  "100":"Bulgaria","104":"Myanmar","108":"Burundi","112":"Belarus",
  "116":"Cambodia","120":"Cameroon","124":"Canada","140":"Central African Rep.",
  "144":"Sri Lanka","148":"Chad","152":"Chile","156":"China","170":"Colombia",
  "174":"Comoros","178":"Congo","180":"Dem. Rep. Congo","188":"Costa Rica",
  "191":"Croatia","192":"Cuba","196":"Cyprus","203":"Czechia","204":"Benin",
  "208":"Denmark","214":"Dominican Rep.","218":"Ecuador","818":"Egypt",
  "222":"El Salvador","226":"Equatorial Guinea","232":"Eritrea","233":"Estonia",
  "231":"Ethiopia","238":"Falkland Islands","242":"Fiji","246":"Finland",
  "250":"France","260":"French Southern Territories","266":"Gabon","270":"Gambia",
  "268":"Georgia","276":"Germany","288":"Ghana","300":"Greece","304":"Greenland",
  "320":"Guatemala","324":"Guinea","328":"Guyana","332":"Haiti","340":"Honduras",
  "348":"Hungary","352":"Iceland","356":"India","360":"Indonesia","364":"Iran",
  "368":"Iraq","372":"Ireland","376":"Israel","380":"Italy","384":"Côte d'Ivoire",
  "388":"Jamaica","392":"Japan","398":"Kazakhstan","400":"Jordan","404":"Kenya",
  "408":"North Korea","410":"South Korea","414":"Kuwait","417":"Kyrgyzstan",
  "418":"Laos","422":"Lebanon","426":"Lesotho","428":"Latvia","430":"Liberia",
  "434":"Libya","440":"Lithuania","442":"Luxembourg","450":"Madagascar",
  "454":"Malawi","458":"Malaysia","462":"Maldives","466":"Mali","470":"Malta",
  "478":"Mauritania","480":"Mauritius","484":"Mexico","496":"Mongolia",
  "498":"Moldova","499":"Montenegro","504":"Morocco","508":"Mozambique",
  "512":"Oman","516":"Namibia","524":"Nepal","528":"Netherlands",
  "540":"New Caledonia","548":"Vanuatu","554":"New Zealand","558":"Nicaragua",
  "562":"Niger","566":"Nigeria","578":"Norway","586":"Pakistan","591":"Panama",
  "598":"Papua New Guinea","600":"Paraguay","604":"Peru","608":"Philippines",
  "616":"Poland","620":"Portugal","624":"Guinea-Bissau","626":"Timor-Leste",
  "630":"Puerto Rico","634":"Qatar","642":"Romania","643":"Russia",
  "646":"Rwanda","682":"Saudi Arabia","686":"Senegal","688":"Serbia",
  "694":"Sierra Leone","702":"Singapore","703":"Slovakia","704":"Vietnam",
  "705":"Slovenia","706":"Somalia","710":"South Africa","716":"Zimbabwe",
  "724":"Spain","728":"South Sudan","729":"Sudan","740":"Suriname",
  "748":"Eswatini","752":"Sweden","756":"Switzerland","760":"Syria",
  "762":"Tajikistan","764":"Thailand","768":"Togo","780":"Trinidad and Tobago",
  "784":"United Arab Emirates","788":"Tunisia","792":"Turkey","795":"Turkmenistan",
  "800":"Uganda","804":"Ukraine","807":"North Macedonia","826":"United Kingdom",
  "834":"Tanzania","840":"United States","854":"Burkina Faso","858":"Uruguay",
  "860":"Uzbekistan","862":"Venezuela","887":"Yemen","894":"Zambia",
  "010":"Antarctica"
};

// ── State ──
let map, elevationLayer, maskLayer, boundaryLayer;
let worldTopo = null;
let selectedCountryId = null;
let altitudeThreshold = 500;
let tileCache = new Map();

// ── Initialization ──
document.addEventListener('DOMContentLoaded', init);

async function init() {
  initMap();
  initControls();
  await loadWorldData();
  document.getElementById('loader').classList.add('hidden');
}

function initMap() {
  map = L.map('map', {
    center: [20, 0],
    zoom: 3,
    minZoom: 2,
    maxZoom: 14,
    zoomControl: true,
    attributionControl: true,
    preferCanvas: true
  });

  // Dark basemap from CARTO
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  // Labels on top (added later so they render above elevation layer)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19,
    pane: 'shadowPane'  // keep labels on top
  }).addTo(map);

  // Move zoom control to bottom-right
  map.zoomControl.setPosition('bottomright');
}

function initControls() {
  const slider = document.getElementById('altitude-slider');
  const valueDisplay = document.getElementById('altitude-value');
  const countrySelect = document.getElementById('country-select');
  const applyBtn = document.getElementById('apply-btn');
  const panelToggle = document.getElementById('panel-toggle');
  const panel = document.getElementById('panel');

  // Slider
  slider.addEventListener('input', () => {
    altitudeThreshold = parseInt(slider.value);
    valueDisplay.textContent = altitudeThreshold.toLocaleString();
  });

  // Country select
  countrySelect.addEventListener('change', () => {
    selectedCountryId = countrySelect.value;
    applyBtn.disabled = !selectedCountryId;
    slider.disabled = !selectedCountryId;

    if (selectedCountryId && worldTopo) {
      const countries = topojson.feature(worldTopo, worldTopo.objects.countries);
      const feature = countries.features.find(f => f.id === selectedCountryId);
      if (feature) {
        const tempLayer = L.geoJSON(feature);
        map.fitBounds(tempLayer.getBounds(), { padding: [60, 60], maxZoom: 10 });
      }
    }
  });

  // Apply button
  applyBtn.addEventListener('click', () => {
    if (!selectedCountryId) return;
    applyVisualization();
  });

  // Mobile panel toggle
  panelToggle.addEventListener('click', () => {
    panel.classList.toggle('open');
    panelToggle.classList.toggle('shifted');
  });

  // Close panel on map click (mobile)
  map.on('click', () => {
    if (window.innerWidth <= 768) {
      panel.classList.remove('open');
      panelToggle.classList.remove('shifted');
    }
  });
}

async function loadWorldData() {
  try {
    const resp = await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    worldTopo = await resp.json();
    populateCountrySelector();
  } catch (err) {
    console.error('Failed to load world data:', err);
    showToast('Failed to load country data. Check your connection.');
  }
}

function populateCountrySelector() {
  const select = document.getElementById('country-select');
  const countries = topojson.feature(worldTopo, worldTopo.objects.countries);

  // Build list with names
  const countryList = countries.features
    .map(f => ({
      id: f.id,
      name: COUNTRY_NAMES[f.id] || `Unknown (${f.id})`
    }))
    .filter(c => c.name && !c.name.startsWith('Unknown'))
    .sort((a, b) => a.name.localeCompare(b.name));

  countryList.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    select.appendChild(opt);
  });
}

// ── Visualization ──

function applyVisualization() {
  const btn = document.getElementById('apply-btn');
  btn.classList.add('loading');

  // Clear previous layers
  clearVisualization();

  const countries = topojson.feature(worldTopo, worldTopo.objects.countries);
  const feature = countries.features.find(f => f.id === selectedCountryId);
  if (!feature) {
    btn.classList.remove('loading');
    return;
  }

  const countryName = COUNTRY_NAMES[selectedCountryId] || 'Unknown';

  // 1. Add elevation layer
  elevationLayer = new ElevationGridLayer({
    threshold: altitudeThreshold,
    opacity: 0.85
  });
  elevationLayer.addTo(map);

  // 2. Create inverted mask to hide areas outside country
  maskLayer = createInvertedMask(feature);
  maskLayer.addTo(map);

  // 3. Add country boundary outline
  boundaryLayer = L.geoJSON(feature, {
    style: {
      color: '#e8b931',
      weight: 2,
      opacity: 0.9,
      fillColor: 'transparent',
      fill: false,
      dashArray: null
    }
  }).addTo(map);

  // 4. Fit map to country
  map.fitBounds(boundaryLayer.getBounds(), { padding: [60, 60], maxZoom: 10 });

  // 5. Update UI
  updateInfoPanel(countryName);

  setTimeout(() => btn.classList.remove('loading'), 600);
}

function clearVisualization() {
  if (elevationLayer) { map.removeLayer(elevationLayer); elevationLayer = null; }
  if (maskLayer) { map.removeLayer(maskLayer); maskLayer = null; }
  if (boundaryLayer) { map.removeLayer(boundaryLayer); boundaryLayer = null; }
  tileCache.clear();
}

function createInvertedMask(feature) {
  // World outer ring (counter-clockwise for GeoJSON)
  const worldOuter = [
    [-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]
  ];

  // Extract all polygon outer rings from the country as holes
  let holes = [];
  const geom = feature.geometry;

  if (geom.type === 'Polygon') {
    holes.push(geom.coordinates[0]);
  } else if (geom.type === 'MultiPolygon') {
    geom.coordinates.forEach(poly => {
      holes.push(poly[0]);
    });
  }

  const maskGeoJSON = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [worldOuter, ...holes]
    }
  };

  return L.geoJSON(maskGeoJSON, {
    style: {
      color: 'none',
      weight: 0,
      fillColor: '#060a12',
      fillOpacity: 0.82
    }
  });
}

function updateInfoPanel(countryName) {
  const legend = document.getElementById('legend');
  const infoBox = document.getElementById('info-box');
  const legendMin = document.getElementById('legend-min');
  const legendMid = document.getElementById('legend-mid');
  const legendMax = document.getElementById('legend-max');

  legend.style.display = 'flex';
  infoBox.style.display = 'flex';

  legendMin.textContent = `${altitudeThreshold.toLocaleString()}m`;
  const midVal = altitudeThreshold + 2000;
  legendMid.textContent = `${midVal.toLocaleString()}m`;
  const maxVal = altitudeThreshold + 4000;
  legendMax.textContent = `${maxVal.toLocaleString()}m+`;

  document.getElementById('info-country').textContent = countryName;
  document.getElementById('info-altitude').textContent = `≥ ${altitudeThreshold.toLocaleString()}m`;

  // Resolution depends on zoom
  const zoom = map.getZoom();
  const mpp = (156543.03 * Math.cos(map.getCenter().lat * Math.PI / 180)) / Math.pow(2, zoom);
  const res = Math.round(mpp);
  document.getElementById('info-resolution').textContent = `~${res > 1000 ? Math.round(res/1000)+'km' : res+'m'}/px (zoom ${zoom})`;

  // Update resolution on zoom change
  map.off('zoomend.info');
  map.on('zoomend.info', () => {
    const z = map.getZoom();
    const m = (156543.03 * Math.cos(map.getCenter().lat * Math.PI / 180)) / Math.pow(2, z);
    const r = Math.round(m);
    document.getElementById('info-resolution').textContent = `~${r > 1000 ? Math.round(r/1000)+'km' : r+'m'}/px (zoom ${z})`;
  });
}

// ── Custom Elevation Tile Layer ──

const ElevationGridLayer = L.GridLayer.extend({
  options: {
    threshold: 500,
    tileSize: 256,
    maxZoom: 14,
    maxNativeZoom: 14,
    crossOrigin: true,
    updateWhenZooming: false,
    keepBuffer: 4
  },

  createTile: function (coords, done) {
    const canvas = document.createElement('canvas');
    const size = this.getTileSize();
    canvas.width = size.x;
    canvas.height = size.y;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${coords.z}/${coords.x}/${coords.y}.png`;

    const threshold = this.options.threshold;

    img.onload = function () {
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size.x, size.y);
      const imageData = ctx.getImageData(0, 0, size.x, size.y);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // Terrarium encoding: elevation = (r * 256 + g + b / 256) - 32768
        const elevation = (r * 256 + g + b / 256) - 32768;

        if (elevation >= threshold && elevation < 9000) {
          const color = elevationColor(elevation, threshold);
          data[i]     = color[0];
          data[i + 1] = color[1];
          data[i + 2] = color[2];
          data[i + 3] = 190;
        } else {
          // Below threshold or invalid — transparent
          data[i + 3] = 0;
        }
      }

      ctx.putImageData(imageData, 0, 0);
      done(null, canvas);
    };

    img.onerror = function () {
      // Return empty transparent tile on error
      done(null, canvas);
    };

    return canvas;
  }
});

// ── Elevation → Color Mapping ──

function elevationColor(elevation, threshold) {
  const above = elevation - threshold;
  const maxRange = 4000; // color range spans 4000m above threshold
  const t = Math.min(Math.max(above / maxRange, 0), 1);

  // 5-stop gradient: dark green → green → yellow → orange → red → white
  const stops = [
    { t: 0.00, c: [22, 101, 52]  },   // dark green
    { t: 0.15, c: [34, 197, 94]  },   // green
    { t: 0.35, c: [234, 179, 8]  },   // yellow/gold
    { t: 0.55, c: [249, 115, 22] },   // orange
    { t: 0.75, c: [220, 38, 38]  },   // red
    { t: 0.90, c: [254, 202, 202]},   // light red/pink
    { t: 1.00, c: [255, 255, 255]}    // white (snow)
  ];

  // Find the segment
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i].t && t <= stops[i + 1].t) {
      const segT = (t - stops[i].t) / (stops[i + 1].t - stops[i].t);
      return lerpColor(stops[i].c, stops[i + 1].c, segT);
    }
  }

  return stops[stops.length - 1].c;
}

function lerpColor(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t)
  ];
}

// ── Toast ──

function showToast(msg, duration = 4000) {
  const toast = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.add('hidden'), duration);
}
