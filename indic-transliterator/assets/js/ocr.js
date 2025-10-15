// OCR module using Tesseract.js
// Loads the library on demand and recognizes text from images.
(function(global){
  const STATE = { loaded: false, loading: false };
  // Use a known-stable version/API of Tesseract.js v4 and explicit worker/core paths so it works under http(s) and localhost
  const CDN = 'https://unpkg.com/tesseract.js@4.0.2/dist/tesseract.min.js';
  const WORKER_PATH = 'https://unpkg.com/tesseract.js@4.0.2/dist/worker.min.js';
  const CORE_PATH = 'https://unpkg.com/tesseract.js-core@4.0.2/tesseract-core.wasm.js';
  // Use "best" models for higher accuracy on signage
  const LANG_PATH = 'https://tessdata.projectnaptha.com/4.0.0_best';

  function load() {
    if (STATE.loaded) return Promise.resolve('already-loaded');
    if (STATE.loading) return new Promise((res, rej) => {
      const interval = setInterval(()=>{ if (STATE.loaded) { clearInterval(interval); res('loaded'); }}, 100);
      setTimeout(()=>{ clearInterval(interval); if (!STATE.loaded) rej(new Error('Timeout loading Tesseract')); }, 15000);
    });
    STATE.loading = true;
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CDN;
      s.async = true;
      s.onload = () => { STATE.loaded = true; resolve('loaded'); };
      s.onerror = () => reject(new Error('Failed to load OCR engine. Check your internet connection.'));
      document.head.appendChild(s);
    });
  }

  // Map our script selection to Tesseract language codes
  function langForScript(script) {
    switch(script){
      case 'devanagari': return 'hin'; // Hindi model
      case 'gurmukhi': return 'pan';  // Punjabi
      case 'telugu': return 'tel';
      case 'malayalam': return 'mal';
      case 'bengali': return 'ben';
      case 'gujarati': return 'guj';
      case 'kannada': return 'kan';
      case 'oriya': return 'ori';
      case 'tamil': return 'tam';
      default: return 'eng';
    }
  }

  // Simple image pre-processing: scale down large images and increase contrast
  async function preprocess(file) {
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = rej;
        i.src = URL.createObjectURL(file);
      });
      const maxDim = 1600;
      let { width, height } = img;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      // 1) grayscale + mild blur
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let p = 0; p < d.length; p += 4) {
        const r = d[p], g = d[p+1], b = d[p+2];
        let y = 0.299*r + 0.587*g + 0.114*b;
        d[p]=d[p+1]=d[p+2]=y;
      }
      // Simple 3x3 box blur to reduce halos
      const copy = new Uint8ClampedArray(d);
      for (let y=1; y<h-1; y++) {
        for (let x=1; x<w-1; x++) {
          const idx = (y*w + x) * 4;
          let sum=0; for (let dy=-1; dy<=1; dy++){ for(let dx=-1; dx<=1; dx++){ sum += copy[((y+dy)*w + (x+dx))*4]; }}
          const v = Math.round(sum / 9);
          d[idx]=d[idx+1]=d[idx+2]=v;
        }
      }

      // 2) Otsu threshold to binary (black text on white)
      // Build histogram
      const hist = new Array(256).fill(0);
      for (let p=0; p<d.length; p+=4) hist[d[p]]++;
      let total = w*h; let sum=0; for (let i=0;i<256;i++) sum += i*hist[i];
      let sumB=0, wB=0, wF=0, varMax=0, threshold=128;
      for (let t=0;t<256;t++){
        wB += hist[t]; if (!wB) continue; wF = total - wB; if (!wF) break;
        sumB += t*hist[t];
        const mB = sumB / wB; const mF = (sum - sumB)/wF;
        const v = wB*wF*(mB - mF)*(mB - mF);
        if (v > varMax) { varMax = v; threshold = t; }
      }
      // Apply threshold + invert to get black text on white
      const binary = new Uint8ClampedArray(d);
      for (let p=0; p<binary.length; p+=4){
        const v = d[p] > threshold ? 255 : 0;
        // invert: if text is bright (typical signage), make it black
        const inv = v === 255 ? 0 : 255;
        binary[p]=binary[p+1]=binary[p+2]=inv; binary[p+3]=255;
      }
      const imgDataBin = new ImageData(binary, w, h);

      // 3) Compose two candidates: bin (black text) and its inverse (sometimes needed)
      const canvasBin = document.createElement('canvas'); canvasBin.width=w; canvasBin.height=h;
      const ctxB = canvasBin.getContext('2d'); ctxB.putImageData(imgDataBin,0,0);
      const binBlob = await new Promise(res => canvasBin.toBlob(res, 'image/png', 0.95));

      const canvasInv = document.createElement('canvas'); canvasInv.width=w; canvasInv.height=h;
      const ctxI = canvasInv.getContext('2d');
      const invData = new Uint8ClampedArray(binary);
      for (let p=0;p<invData.length;p+=4){ const k = invData[p]===0?255:0; invData[p]=invData[p+1]=invData[p+2]=k; invData[p+3]=255; }
      ctxI.putImageData(new ImageData(invData, w, h), 0, 0);
      const invBlob = await new Promise(res => canvasInv.toBlob(res, 'image/png', 0.95));

      URL.revokeObjectURL(img.src);
      return { blobs: [binBlob || file, invBlob || file], size: {w,h} };
    } catch (_) {
      return { blobs: [file], size: {w:0,h:0} };
    }
  }

  async function recognize(file, script, onProgress) {
    await load();
    const prep = await preprocess(file);
    const { blobs, size } = prep;
    const base = langForScript(script || 'devanagari');
    const combos = [ base === 'eng' ? 'eng' : `${base}+eng`, base, 'eng' ];
    const { createWorker } = global.Tesseract;
    const worker = await createWorker({
      logger: (m)=> onProgress && onProgress(m),
      workerPath: WORKER_PATH,
      corePath: CORE_PATH,
      langPath: LANG_PATH
    });
    try {
      await worker.load();
      // Choose PSM based on aspect ratio: wide images -> single line
      const psm = (size.w && size.h && (size.w/size.h > 2.2)) ? 7 : 6;
      for (const langCombo of combos) {
        try {
          onProgress && onProgress({ status: 'loading ' + langCombo, progress: 0 });
          await worker.loadLanguage(langCombo);
          await worker.initialize(langCombo);
          await worker.setParameters({
            tessedit_pageseg_mode: psm,
            preserve_interword_spaces: '1',
            user_defined_dpi: '300'
          });
          for (const blob of blobs) {
            const { data } = await worker.recognize(blob);
            const txt = (data && data.text) ? data.text.trim() : '';
            const conf = (data && data.confidence != null) ? data.confidence : 0;
            if (txt && conf >= 40) return txt;
            if (txt && !txt.match(/^\s*$/)) return txt;
          }
        } catch (e) {
          // try next language combo
        }
      }
      return '';
    } finally {
      await worker.terminate();
    }
  }

  // Auto script attempts if caller wants full auto
  async function recognizeSmart(file, preferredScript, onProgress) {
    const order = preferredScript && preferredScript !== 'auto'
      ? [preferredScript, 'devanagari', 'gurmukhi', 'telugu', 'malayalam']
      : ['devanagari', 'gurmukhi', 'telugu', 'malayalam'];
    for (const sc of order) {
      const text = await recognize(file, sc, onProgress);
      if (text && text.trim()) return text;
    }
    // final fallback
    return recognize(file, 'devanagari', onProgress);
  }

  global.OCR = { load, recognize, recognizeSmart };
})(window);
