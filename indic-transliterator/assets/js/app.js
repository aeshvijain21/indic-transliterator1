// UI wiring for the Bharat Script Transliterator (basic version)
(function() {
  const fromSel = document.getElementById('from-script');
  const toSel = document.getElementById('to-script');
  const input = document.getElementById('input-text');
  const output = document.getElementById('output-text');
  const translitBtn = document.getElementById('transliterate');
  const status = document.getElementById('status');
  const clearBtn = document.getElementById('clear-input');
  const copyBtn = document.getElementById('copy-output');
  const speakBtn = document.getElementById('speak-output');
  const stopBtn = document.getElementById('stop-speech');
  const sampleBtn = document.getElementById('sample');
  const swapBtn = document.getElementById('swap');
  const loadExtBtn = document.getElementById('load-extended');
  const extStatus = document.getElementById('extended-status');

  // OCR elements (optional)
  const ocrFile = document.getElementById('ocr-file');
  const ocrRun = document.getElementById('ocr-run');
  const ocrStatus = document.getElementById('ocr-status');

  function setStatus(msg, timeout=1500) {
    status.textContent = msg;
    if (timeout) setTimeout(() => { if (status.textContent === msg) status.textContent = ''; }, timeout);
  }
  function setExtStatus(msg, timeout=2000) {
    extStatus.textContent = msg;
    if (timeout) setTimeout(() => { if (extStatus.textContent === msg) extStatus.textContent = ''; }, timeout);
  }

  // --- Speech Synthesis Setup ---
  const synth = window.speechSynthesis;
  let voices = [];
  function loadVoices() { voices = synth.getVoices ? synth.getVoices() : []; }
  loadVoices();
  if (synth && 'onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;

  const scriptToLangs = (script) => {
    switch (script) {
      case 'devanagari': return ['hi-IN','mr-IN','ne-NP'];
      case 'gurmukhi': return ['pa-IN'];
      case 'bengali': return ['bn-IN'];
      case 'gujarati': return ['gu-IN'];
      case 'oriya': return ['or-IN','od-IN','or'];
      case 'tamil': return ['ta-IN'];
      case 'telugu': return ['te-IN'];
      case 'kannada': return ['kn-IN'];
      case 'malayalam': return ['ml-IN'];
      default: return ['en-IN','en-US'];
    }
  };
  function pickVoice(prefLangs) {
    if (!voices || !voices.length) return null;
    // Exact match
    for (const tag of prefLangs) {
      const v = voices.find(v => (v.lang || '').toLowerCase() === tag.toLowerCase());
      if (v) return v;
    }
    // Base language match (e.g., hi-*)
    for (const tag of prefLangs) {
      const base = tag.split('-')[0].toLowerCase();
      const v = voices.find(v => (v.lang || '').toLowerCase().startsWith(base));
      if (v) return v;
    }
    // Any Indian English as fallback
    const vIn = voices.find(v => (v.lang || '').toLowerCase().startsWith('en-in'));
    if (vIn) return vIn;
    // Any English
    const vEn = voices.find(v => (v.lang || '').toLowerCase().startsWith('en'));
    return vEn || null;
  }
  function labelForValue(selectEl, value) {
    const opt = Array.from(selectEl.options).find(o => o.value === value);
    return opt ? opt.textContent : value;
  }
  function speakOutputNow() {
    const text = (output.value || '').trim();
    if (!text) { setStatus('Nothing to speak'); return; }

    const toScript = toSel.value;
    const fromChoice = fromSel.value;
    const detected = (window.BharatTransliterator && typeof window.BharatTransliterator.detect === 'function')
      ? window.BharatTransliterator.detect(input.value || '')
      : null;

    const srcKey = fromChoice === 'auto' ? (detected || 'auto') : fromChoice;
    const srcLabel = srcKey === 'auto'
      ? 'Auto'
      : labelForValue(fromSel, srcKey) + (fromChoice === 'auto' && detected ? ' (detected)' : '');
    const tgtLabel = labelForValue(toSel, toScript);

    // Build two utterances: announcement (English) + content (target language)
    const announcement = `Transliteration from ${srcLabel} to ${tgtLabel}.`;
    const u1 = new SpeechSynthesisUtterance(announcement);
    const annVoice = pickVoice(['en-IN','en-US','en-GB']);
    if (annVoice) u1.voice = annVoice; u1.lang = (annVoice && annVoice.lang) ? annVoice.lang : 'en-US';
    u1.rate = 1.0; u1.pitch = 1.0; u1.volume = 1.0;

    const langs = scriptToLangs(toScript);
    const u2 = new SpeechSynthesisUtterance(text);
    const v = pickVoice(langs);
    if (v) u2.voice = v;
    if (langs.length) u2.lang = langs[0];
    u2.rate = 1.0; u2.pitch = 1.0; u2.volume = 1.0;

    try {
      synth.cancel();
      setStatus('Speaking...');

      // If no target-language voice found, fall back to romanized content in English
      if (!v) {
        try {
          const roman = window.BharatTransliterator && typeof window.BharatTransliterator.romanize === 'function'
            ? window.BharatTransliterator.romanize(text, toScript)
            : text;
          u2.text = roman;
          const eng = annVoice || pickVoice(['en-IN','en-US','en-GB']);
          if (eng) u2.voice = eng;
          u2.lang = (eng && eng.lang) ? eng.lang : 'en-US';
        } catch (_) { /* keep original text if romanization fails */ }
      }

      // Queue both utterances in the same user gesture
      u1.onerror = () => setStatus('Speech error');
      u2.onend = () => setStatus('Done');
      u2.onerror = () => setStatus('Speech error');
      synth.speak(u1);
      synth.speak(u2);

      // Safari fallback in case queueing is finicky
      setTimeout(() => {
        if (!synth.speaking && !synth.pending) {
          try { synth.speak(u2); } catch (_) {}
        }
      }, 50);
    } catch (e) {
      console.error(e);
      setStatus('Speech not supported', 2500);
    }
  }
  function stopSpeech() { try { synth.cancel(); setStatus('Stopped'); } catch (_) {} }

  function doTransliterate() {
    try {
      const from = fromSel.value;
      const to = toSel.value;
      const text = input.value;
      if (!text.trim()) { output.value = ''; setStatus(''); return; }
      output.value = window.BharatTransliterator.transliterate(text, from, to);
      setStatus('Done');
    } catch (e) {
      console.error(e);
      setStatus('Error: ' + e.message, 2500);
    }
  }

  input.addEventListener('input', doTransliterate);
  fromSel.addEventListener('change', doTransliterate);
  toSel.addEventListener('change', doTransliterate);
  translitBtn.addEventListener('click', doTransliterate);

  clearBtn.addEventListener('click', () => { input.value = ''; doTransliterate(); input.focus(); });
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(output.value || ''); setStatus('Output copied'); } catch (_) { setStatus('Copy failed'); }
  });
  if (speakBtn) speakBtn.addEventListener('click', speakOutputNow);
  if (stopBtn) stopBtn.addEventListener('click', stopSpeech);

  sampleBtn.addEventListener('click', () => {
    const samples = [
      'दिल्ली मेट्रो स्टेशन → राजीव चौक',
      'ਅੰਮ੍ਰਿਤਸਰ ਰੇਲਵੇ ਸਟੇਸ਼ਨ',
      'హైదరాబాద్ మెట్రో రైలు',
      'തിരുവനന്തപുരം KSRTC ബസ് സ്റ്റേഷൻ'
    ];
    input.value = samples[Math.floor(Math.random() * samples.length)];
    fromSel.value = 'auto';
    doTransliterate();
  });

  swapBtn.addEventListener('click', () => {
    const f = fromSel.value; const t = toSel.value;
    fromSel.value = t === 'auto' ? 'devanagari' : t;
    toSel.value = f === 'auto' ? 'devanagari' : f;
    if (window.Sanscript && output.value) input.value = output.value;
    doTransliterate();
  });

  loadExtBtn.addEventListener('click', async () => {
    loadExtBtn.disabled = true; setExtStatus('Loading…');
    try {
      const res = await window.BharatTransliterator.loadExtended();
      setExtStatus(res === 'already-loaded' ? 'Extended engine already loaded' : 'Extended engine loaded');
      doTransliterate();
    } catch (e) {
      console.error(e); setExtStatus(e.message || 'Failed to load');
    } finally { loadExtBtn.disabled = false; }
  });

  // OCR wiring (if UI present)
  if (ocrRun && ocrFile) {
    ocrRun.addEventListener('click', async () => {
      if (!ocrFile.files || !ocrFile.files[0]) { if (ocrStatus) ocrStatus.textContent = 'Please choose an image'; return; }
      const file = ocrFile.files[0];
      ocrRun.disabled = true; if (ocrStatus) ocrStatus.textContent = 'Loading OCR…';
      try {
        const scriptForOCR = fromSel.value; // respect user selection; if 'auto', smart-try multiple
        const text = await window.OCR.recognizeSmart(file, scriptForOCR, (m) => {
          if (ocrStatus && m && typeof m.progress === 'number') {
            ocrStatus.textContent = `${m.status || 'Recognizing'} ${(m.progress*100).toFixed(0)}%`;
          }
        });
        if (text && text.trim()) {
          input.value = (input.value ? (input.value + '\n') : '') + text.trim();
          doTransliterate();
          if (ocrStatus) ocrStatus.textContent = 'Done';
        } else {
          if (ocrStatus) ocrStatus.textContent = 'No text found';
        }
      } catch (e) {
        console.error(e); if (ocrStatus) ocrStatus.textContent = e && e.message ? e.message : 'OCR failed';
      } finally {
        ocrRun.disabled = false;
        setTimeout(()=>{ if (ocrStatus && ocrStatus.textContent) ocrStatus.textContent = ''; }, 3000);
      }
    });
  }

  doTransliterate();
})();
