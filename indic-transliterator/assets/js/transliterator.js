/*
  Bharat Script Transliterator (Offline)
  Supports: Devanagari, Gurmukhi, Bengali-Assamese, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam
  Note: Transliteration is approximate where scripts differ phonetically (e.g., Tamil aspirates).
*/
(function (global) {
  // Build a reverse lookup map for arrays of characters
  const makeMap = (arr) => {
    const m = Object.create(null);
    arr.forEach((ch, i) => { if (ch) m[ch] = i; });
    return m;
  };

  // Master vowel indices
  const VOWELS = ['a','aa','i','ii','u','uu','r','rr','l','ll','e','ai','o','au'];
  const V = {
    A:0, AA:1, I:2, II:3, U:4, UU:5, R:6, RR:7, L:8, LL:9, E:10, AI:11, O:12, AU:13
  };

  // Script tables
  const SCRIPTS = {
    devanagari: {
      name: 'Devanagari', range:[0x0900,0x097F],
      vowels:['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ॡ','ए','ऐ','ओ','औ'],
      marks: ['', 'ा','ि','ी','ु','ू','ृ','ॄ','ॢ','ॣ','े','ै','ो','ौ'],
      virama:'्', anusvara:'ं', visarga:'ः', chandrabindu:'ँ',
      consonants:[
        'क','ख','ग','घ','ङ','च','छ','ज','झ','ञ',
        'ट','ठ','ड','ढ','ण','त','थ','द','ध','न',
        'प','फ','ब','भ','म','य','र','ल','व','श','ष','स','ह','ळ'
      ],
      digits:['०','१','२','३','४','५','६','७','८','९']
    },
    bengali: {
      name: 'Bengali-Assamese', range:[0x0980,0x09FF],
      vowels:['অ','আ','ই','ঈ','উ','ঊ','ঋ','ৠ','ঌ','ৡ','এ','ঐ','ও','ঔ'],
      marks: ['', 'া','ি','ী','ু','ূ','ৃ','ৄ','ৢ','ৣ','ে','ৈ','ো','ৌ'],
      virama:'্', anusvara:'ং', visarga:'ঃ', chandrabindu:'ঁ',
      consonants:[
        'ক','খ','গ','ঘ','ঙ','চ','ছ','জ','ঝ','ঞ',
        'ট','ঠ','ড','ঢ','ণ','ত','থ','দ','ধ','ন',
        'প','ফ','ব','ভ','ম','য','র','ল','ব','শ','ষ','স','হ','ল'
      ],
      digits:['০','১','২','৩','৪','৫','৬','৭','৮','৯']
    },
    gurmukhi: {
      name: 'Gurmukhi', range:[0x0A00,0x0A7F],
      vowels:['ਅ','ਆ','ਇ','ਈ','ਉ','ਊ',null,null,null,null,'ਏ','ਐ','ਓ','ਔ'],
      marks: ['', 'ਾ','ਿ','ੀ','ੁ','ੂ',null,null,null,null,'ੇ','ੈ','ੋ','ੌ'],
      virama:'੍', anusvara:'ਂ', visarga:'ਃ', chandrabindu:null,
      consonants:[
        'ਕ','ਖ','ਗ','ਘ','ਙ','ਚ','ਛ','ਜ','ਝ','ਞ',
        'ਟ','ਠ','ਡ','ਢ','ਣ','ਤ','ਥ','ਦ','ਧ','ਨ',
        'ਪ','ਫ','ਬ','ਭ','ਮ','ਯ','ਰ','ਲ','ਵ','ਸ਼','ਸ਼','ਸ','ਹ','ਲ਼'
      ],
      digits:['੦','੧','੨','੩','੪','੫','੬','੭','੮','੯']
    },
    gujarati: {
      name: 'Gujarati', range:[0x0A80,0x0AFF],
      vowels:['અ','આ','ઇ','ઈ','ઉ','ઊ','ઋ','ૠ','ઌ','ૡ','એ','ઐ','ઓ','ઔ'],
      marks: ['', 'ા','િ','ી','ુ','ૂ','ૃ','ૄ','ૢ','ૣ','ે','ૈ','ો','ૌ'],
      virama:'્', anusvara:'ં', visarga:'ઃ', chandrabindu:'ઁ',
      consonants:[
        'ક','ખ','ગ','ઘ','ઙ','ચ','છ','જ','ઝ','ઞ',
        'ટ','ઠ','ડ','ઢ','ણ','ત','થ','દ','ધ','ન',
        'પ','ફ','બ','ભ','મ','ય','ર','લ','વ','શ','ષ','સ','હ','ળ'
      ],
      digits:['૦','૧','૨','૩','૪','૫','૬','૭','૮','૯']
    },
    oriya: { // Odia
      name: 'Odia', range:[0x0B00,0x0B7F],
      vowels:['ଅ','ଆ','ଇ','ଈ','ଉ','ଊ','ଋ','ୠ','ଌ','ୡ','ଏ','ଐ','ଓ','ଔ'],
      marks: ['', 'ା','ି','ୀ','ୁ','ୂ','ୃ','ୄ','ୢ','ୣ','େ','ୈ','ୋ','ୌ'],
      virama:'୍', anusvara:'ଂ', visarga:'ଃ', chandrabindu:'ଁ',
      consonants:[
        'କ','ଖ','ଗ','ଘ','ଙ','ଚ','ଛ','ଜ','ଝ','ଞ',
        'ଟ','ଠ','ଡ','ଢ','ଣ','ତ','ଥ','ଦ','ଧ','ନ',
        'ପ','ଫ','ବ','ଭ','ମ','ୟ','ର','ଲ','ୱ','ଶ','ଷ','ସ','ହ','ଳ'
      ],
      digits:['୦','୧','୨','୩','୪','୫','୬','୭','୮','୯']
    },
    tamil: {
      name: 'Tamil', range:[0x0B80,0x0BFF],
      vowels:['அ','ஆ','இ','ஈ','உ','ஊ',null,null,null,null,'ஏ','ஐ','ஓ','ஔ'],
      marks: ['', 'ா','ி','ீ','ு','ூ',null,null,null,null,'ே','ை','ோ','ௌ'],
      virama:'்', anusvara:'ஂ', visarga:'ஃ', chandrabindu:null,
      consonants:[
        'க','க','க','க','ங','ச','ச','ஜ','ஜ','ஞ',
        'ட','ட','ட','ட','ண','த','த','த','த','ந',
        'ப','ப','ப','ப','ம','ய','ர','ல','வ','ஷ','ஷ','ஸ','ஹ','ள'
      ],
      digits:['௦','௧','௨','௩','௪','௫','௬','௭','௮','௯']
    },
    telugu: {
      name: 'Telugu', range:[0x0C00,0x0C7F],
      vowels:['అ','ఆ','ఇ','ఈ','ఉ','ఊ','ఋ','ౠ','ఌ','ౡ','ఏ','ఐ','ఓ','ఔ'],
      marks: ['', 'ా','ి','ీ','ు','ూ','ృ','ౄ','ౢ','ౣ','ే','ై','ో','ౌ'],
      virama:'్', anusvara:'ం', visarga:'ః', chandrabindu:'ఁ',
      consonants:[
        'క','ఖ','గ','ఘ','ఙ','చ','ఛ','జ','ఝ','ఞ',
        'ట','ఠ','డ','ఢ','ణ','త','థ','ద','ధ','న',
        'ప','ఫ','బ','భ','మ','య','ర','ల','వ','శ','ష','స','హ','ళ'
      ],
      digits:['౦','౧','౨','౩','౪','౫','౬','౭','౮','౯']
    },
    kannada: {
      name: 'Kannada', range:[0x0C80,0x0CFF],
      vowels:['ಅ','ಆ','ಇ','ಈ','ಉ','ಊ','ಋ','ೠ','ಌ','ೡ','ಏ','ಐ','ಓ','ಔ'],
      marks: ['', 'ಾ','ಿ','ೀ','ು','ೂ','ೃ','ೄ','ೢ','ೣ','ೇ','ೈ','ೋ','ೌ'],
      virama:'್', anusvara:'ಂ', visarga:'ಃ', chandrabindu:'ಁ',
      consonants:[
        'ಕ','ಖ','ಗ','ಘ','ಙ','ಚ','ಛ','ಜ','ಝ','ಞ',
        'ಟ','ಠ','ಡ','ಢ','ಣ','ತ','ಥ','ದ','ಧ','ನ',
        'ಪ','ಫ','ಬ','ಭ','ಮ','ಯ','ರ','ಲ','ವ','ಶ','ಷ','ಸ','ಹ','ಳ'
      ],
      digits:['೦','೧','೨','೩','೪','೫','೬','೭','೮','೯']
    },
    malayalam: {
      name: 'Malayalam', range:[0x0D00,0x0D7F],
      vowels:['അ','ആ','ഇ','ഈ','ഉ','ഊ','ഋ','ൠ','ഌ','ൡ','എ','ഐ','ഒ','ഔ'],
      marks: ['', 'ാ','ി','ീ','ു','ൂ','ൃ','ൄ','ൢ','ൣ','െ','ൈ','ൊ','ൌ'],
      virama:'്', anusvara:'ം', visarga:'ഃ', chandrabindu:'ഁ',
      consonants:[
        'ക','ഖ','ഗ','ഘ','ങ','ച','ഛ','ജ','ഝ','ഞ',
        'ട','ഠ','ഡ','ഢ','ണ','ത','ഥ','ദ','ധ','ന',
        'പ','ഫ','ബ','ഭ','മ','യ','ര','ല','വ','ശ','ഷ','സ','ഹ','ള'
      ],
      digits:['൦','൧','൨','൩','൪','൫','൬','൭','൮','൯']
    }
  };

  // Add reverse lookups
  Object.values(SCRIPTS).forEach(sc => {
    sc._vowelMap = makeMap(sc.vowels);
    sc._markMap = makeMap(sc.marks);
    sc._consMap = makeMap(sc.consonants);
    sc._digitMap = makeMap(sc.digits || []);
  });

  function inRange(ch, sc){
    const cp = ch.codePointAt(0);
    const [a,b] = sc.range; return cp >= a && cp <= b;
  }

  function detectScript(text){
    const counts = {};
    for (const k of Object.keys(SCRIPTS)) counts[k] = 0;
    for (const ch of text) {
      for (const [k,sc] of Object.entries(SCRIPTS)) {
        if (inRange(ch, sc)) counts[k]++;
      }
    }
    let best = null, n = 0;
    for (const [k,c] of Object.entries(counts)) { if (c>n) { n=c; best=k; } }
    return n>0 ? best : null;
  }

  // Tokenization from source Brahmic script into internal tokens
  function toTokens(text, src){
    const sc = SCRIPTS[src];
    const toks = [];
    for (let i=0; i<text.length; i++){
      const ch = text[i];

      if (sc._consMap[ch] !== undefined) {
        // Start a consonant akshara with inherent 'a'
        let v = V.A; let advance = 0;
        const next = text[i+1] || '';
        if (next && sc._markMap[next] !== undefined) { v = sc._markMap[next] + 1; advance = 1; }
        else if (next === sc.virama) { v = null; advance = 1; }
        toks.push({t:'C', c: sc._consMap[ch], v});
        i += advance;
        continue;
      }

      if (sc._vowelMap[ch] !== undefined) { toks.push({t:'V', v: sc._vowelMap[ch]}); continue; }
      if (sc._digitMap[ch] !== undefined) { toks.push({t:'D', d: sc._digitMap[ch]}); continue; }
      if (ch === sc.anusvara) { toks.push({t:'S', k:'anus'}); continue; }
      if (ch === sc.visarga) { toks.push({t:'S', k:'vis'}); continue; }
      if (sc.chandrabindu && ch === sc.chandrabindu) { toks.push({t:'S', k:'chand'}); continue; }

      toks.push({t:'X', ch});
    }
    return toks;
  }

  function fromTokens(toks, tgt){
    const sc = SCRIPTS[tgt];
    let out = '';
    const mat = (v) => sc.marks[v-1] || '';
    for (const tk of toks){
      if (tk.t === 'C'){
        const base = sc.consonants[tk.c] || '';
        if (tk.v === null) out += base + sc.virama;
        else if (tk.v === V.A) out += base;
        else out += base + mat(tk.v);
      } else if (tk.t === 'V'){
        out += sc.vowels[tk.v] || '';
      } else if (tk.t === 'D'){
        out += (sc.digits && sc.digits[tk.d]) ? sc.digits[tk.d] : String(tk.d);
      } else if (tk.t === 'S'){
        if (tk.k === 'anus') out += sc.anusvara || '';
        else if (tk.k === 'vis') out += sc.visarga || '';
        else if (tk.k === 'chand') out += sc.chandrabindu || '';
      } else if (tk.t === 'X'){
        out += tk.ch;
      }
    }
    return out;
  }

  function transliterate(text, from, to){
    if (!text) return '';
    if (from === 'auto' || !from) {
      const d = detectScript(text);
      if (d) from = d; else return text;
    }
    if (from === to) return text;
    if (!SCRIPTS[from]) throw new Error('Unsupported source script: ' + from);
    if (!SCRIPTS[to]) throw new Error('Unsupported target script: ' + to);
    const toks = toTokens(text, from);
    return fromTokens(toks, to);
  }

  // Romanization (Latin) for TTS fallback
  const ROMAN = {
    vowels: ['a','aa','i','ii','u','uu','r','rr','l','ll','e','ai','o','au'],
    consonants: [
      'k','kh','g','gh','ng',
      'ch','chh','j','jh','ny',
      'tt','tth','dd','ddh','nn',
      't','th','d','dh','n',
      'p','ph','b','bh','m',
      'y','r','l','v',
      'sh','ss','s','h','l'
    ]
  };
  function romanize(text, from){
    if (!text) return '';
    if (from === 'auto' || !from) {
      const d = detectScript(text);
      if (!d) return text;
      from = d;
    }
    if (!SCRIPTS[from]) return text;
    const toks = toTokens(text, from);
    let out = '';
    for (const tk of toks){
      if (tk.t === 'C'){
        out += ROMAN.consonants[tk.c] || '';
        if (tk.v === null) { /* dead consonant */ }
        else if (tk.v === 0) out += 'a';
        else out += ROMAN.vowels[tk.v] || '';
      } else if (tk.t === 'V'){
        out += ROMAN.vowels[tk.v] || '';
      } else if (tk.t === 'D'){
        out += String(tk.d);
      } else if (tk.t === 'X'){
        out += tk.ch;
      } // signs ignored
    }
    return out;
  }

  const API = {
    detect: detectScript,
    transliterate,
    romanize,
    transliterateAsync: async (text, from, to) => transliterate(text, from, to),
    // For this offline build, extended support is already included. We keep the API for compatibility.
    loadExtended: () => Promise.resolve('already-loaded-offline')
  };

  global.BharatTransliterator = API;
})(typeof window !== 'undefined' ? window : globalThis);
