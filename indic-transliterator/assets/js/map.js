// Map module using Leaflet + Overpass API
(function(global){
  let map, markersLayer;
  const DEFAULT = { lat: 28.6139, lon: 77.2090, zoom: 12 }; // New Delhi default

  function initMap() {
    if (map) return map;
    map = L.map('map').setView([DEFAULT.lat, DEFAULT.lon], DEFAULT.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    markersLayer = L.layerGroup().addTo(map);
    map.on('moveend', () => {
      const c = map.getCenter();
      global.MapApp._lastCenter = { lat: c.lat, lon: c.lng };
    });
    return map;
  }

  function setStatus(text){
    const el = document.getElementById('map-status');
    if (el) el.textContent = text || '';
  }

  function clearMarkers(){
    if (markersLayer) markersLayer.clearLayers();
  }

  function addPlaceMarker(lat, lon, name, transliterated, useTranslit) {
    const title = useTranslit && transliterated ? transliterated : name;
    const popup = transliterated && transliterated !== name
      ? `<strong>${title}</strong><br/><span style="color:#9ca3af">${name}</span>`
      : `<strong>${title}</strong>`;
    L.marker([lat, lon]).addTo(markersLayer).bindPopup(popup);
  }

  function geolocate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('Geolocation not supported'));
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          map.setView([latitude, longitude], 15);
          resolve({ lat: latitude, lon: longitude });
        },
        (err) => reject(err),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  const scriptToLangs = {
    devanagari: ['hi','mr','ne'],
    gurmukhi: ['pa'],
    telugu: ['te'],
    malayalam: ['ml'],
    bengali: ['bn'],
    gujarati: ['gu'],
    kannada: ['kn'],
    oriya: ['or'],
    tamil: ['ta']
  };

  function bestLocalName(tags, toScript) {
    const langs = scriptToLangs[toScript] || [];
    for (const l of langs) {
      const v = tags['name:' + l] || tags['alt_name:' + l] || tags['short_name:' + l];
      if (v) return v;
    }
    return null;
  }

  const isASCII = (s) => /^[\x00-\x7F]*$/.test(s || '');

  async function searchNearby(lat, lon, radiusMeters, toScript, transliterateToggle, preferLocal) {
    setStatus('Searching…');

    // Prefer current map bounds if available; otherwise use around(lat,lon)
    const r = radiusMeters || 1200;

    const buildBBoxQuery = () => {
      if (!map) return null;
      const b = map.getBounds();
      if (!b) return null;
      const s = b.getSouth().toFixed(6); const w = b.getWest().toFixed(6);
      const n = b.getNorth().toFixed(6); const e = b.getEast().toFixed(6);
      return `
[out:json][timeout:25];
(
  node["name"](${s},${w},${n},${e});
  way["name"](${s},${w},${n},${e});
  relation["name"](${s},${w},${n},${e});
);
out center 100;`;
    };
    const buildAroundQuery = () => {
      const R = r;
      return `
[out:json][timeout:25];
(
  node(around:${R},${lat},${lon})["name"];
  way(around:${R},${lat},${lon})["name"];
  relation(around:${R},${lat},${lon})["name"];
);
out center 100;`;
    };

    const endpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://lz4.overpass-api.de/api/interpreter',
      'https://z.overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter'
    ];

    async function fetchOverpass(query){
      for (const ep of endpoints) {
        // Try GET first
        try {
          const url = ep + '?data=' + encodeURIComponent(query);
          const res = await fetch(url, { method: 'GET', headers: { 'Accept': 'application/json' } });
          if (res.ok) return await res.json();
        } catch(_) {}
        // Then try POST
        try {
          const body = 'data=' + encodeURIComponent(query);
          const res2 = await fetch(ep, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'Accept':'application/json' } });
          if (res2.ok) return await res2.json();
        } catch(_) {}
      }
      throw new Error('All Overpass endpoints failed');
    }

    let data = null;
    // Try bbox first, then around
    const qBBox = buildBBoxQuery();
    if (qBBox) {
      try { data = await fetchOverpass(qBBox); } catch(_) {}
    }
    if (!data || !Array.isArray(data.elements)) {
      try { data = await fetchOverpass(buildAroundQuery()); } catch(e) {
        setStatus('Failed to fetch places (network)');
        throw e;
      }
    }

    if (!data || !Array.isArray(data.elements) || data.elements.length === 0) {
      setStatus('No places found in this area');
      clearMarkers();
      return;
    }

    clearMarkers();
    const useTranslit = !!transliterateToggle;
    const translit = (txt) => {
      try { return global.BharatTransliterator.transliterate(txt, 'auto', toScript || 'devanagari'); }
      catch(_) { return txt; }
    };

    let count = 0;
    for (const el of data.elements || []) {
      const tags = el.tags || {};
      let base = null;
      if (preferLocal) base = bestLocalName(tags, toScript);
      if (!base) base = tags.name || tags['name:en'] || '';
      if (!base) continue;

      const p = el.type === 'node' ? { lat: el.lat, lon: el.lon } : (el.center || el);
      if (!p || p.lat == null || p.lon == null) continue;

      let shown = base;
      if (useTranslit) {
        // Only transliterate if base is not already in target script
        const detected = global.BharatTransliterator.detect(base);
        if (detected !== toScript) {
          if (detected === 'english' && global.EnglishTransliterator) {
            try { shown = await global.EnglishTransliterator.transliterate(base, toScript); }
            catch(_) { shown = translit(base); }
          } else {
            shown = translit(base);
          }
        }
      }
      addPlaceMarker(p.lat, p.lon, base, shown, true);
      count++;
      if (count > 100) break;
    }
    setStatus(`Loaded ${count} places`);
  }

  global.MapApp = { initMap, geolocate, searchNearby };
})(window);
