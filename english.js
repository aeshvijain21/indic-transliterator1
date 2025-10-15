// English transliteration (online-first, offline fallback)
// Tries Google Input Tools for high-quality online transliteration. Falls back to a heuristic offline transliterator.
(function(global){
  const LANG_CODE = {
    devanagari: 'hi',
    gurmukhi: 'pa',
    telugu: 'te',
    malayalam: 'ml',
    bengali: 'bn',
    gujarati: 'gu',
    kannada: 'kn',
    oriya: 'or',
    tamil: 'ta'
  };

  async function online(text, toScript) {
    const lang = LANG_CODE[toScript];
    if (!lang) throw new Error('No online translit mapping for ' + toScript);
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=${lang}-t-i0-und&num=1&ie=utf-8&oe=utf-8`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Online transliteration failed');
    const data = await res.json();
    if (!Array.isArray(data) || data[0] !== 'SUCCESS') throw new Error('Online service error');
    const candidates = data[1] && data[1][0] && data[1][0][1];
    const out = candidates && candidates[0];
    if (!out) throw new Error('No result');
    return out;
  }

  // Fallback: use the core engine's offline english parsing into tokens then render
  function offline(text, toScript) {
    try {
      return global.BharatTransliterator.transliterate(text, 'english', toScript);
    } catch (_) {
      return text;
    }
  }

  async function transliterate(text, toScript) {
    // Try online, then fallback
    try {
      return await online(text, toScript);
    } catch (_) {
      return offline(text, toScript);
    }
  }

  global.EnglishTransliterator = { transliterate };
})(window);
