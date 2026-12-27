/*
 * Coordenades a partir d'un text o d'una foto.
 *   Coords.parse(text)    → [{ lat, lng, name, raw }]   graus/minuts/segons, graus/minuts o decimals
 *   Coords.plusCodes(text)→ [{ code, place, raw }]      codis de Google Maps («46GJ+6Q Gavarra»)
 *   Coords.readImage(...) → llegeix el text de la imatge al mateix dispositiu (Tesseract.js); la foto no s'envia enlloc
 */
window.Coords = (function () {
  /* ---------- text → coordenades ---------- */
  const SEP = '\\s*[°*.,:\'"?~^ ]{1,3}\\s*';
  const END = '\\s*[°*.,\'"?~^]{0,4}';
  const FORMATS = [
    { // 42°07'32.09" · 42.07'32.09''
      num: `(\\d{1,3})${SEP}(\\d{1,2})${SEP}(\\d{1,2}(?:[.,]\\d{1,4})?)${END}`, groups: 3,
      val: g => (+g[1] < 60 && num(g[2]) < 60 ? +g[0] + +g[1] / 60 + num(g[2]) / 3600 : NaN)
    },
    { // 42°07.535'
      num: `(\\d{1,3})\\s*[°*:'"?~^ ]{1,3}\\s*(\\d{1,2}[.,]\\d{2,5})${END}`, groups: 2,
      val: g => (num(g[1]) < 60 ? +g[0] + num(g[1]) / 60 : NaN)
    },
    { // 42.12558
      num: `(-?\\d{1,3}[.,]\\d{3,15})${END}`, groups: 1, plain: true,
      val: g => num(g[0])
    }
  ];
  function num(s) { return parseFloat(String(s).replace(',', '.')); }

  function clean(text) {
    return String(text || '')
      .replace(/[’‘′´`]/g, "'").replace(/[“”″]/g, '"').replace(/''/g, '"').replace(/[º˚]/g, '°').replace(/[−–—]/g, '-');
  }
  // el que hi ha escrit davant de les coordenades a la mateixa línia sol ser el nom del lloc
  function nameFrom(before) {
    if (/https?:|www\./i.test(before)) return '';
    const s = before.replace(/[^\p{L}\s'·-]/gu, ' ')
      .replace(/(^|\s)(coordenad\p{L}*|coord|gps|lat\p{L}*|lon\p{L}*|lng|posici\p{L}*|ubicaci\p{L}*|punt\p{L}*|wgs|etrs|n)(?=\s|$)/giu, ' ')
      .replace(/\s+/g, ' ').replace(/^[\s'·-]+|[\s'·-]+$/g, '');
    return (s.match(/\p{L}/gu) || []).length >= 3 && s.length <= 50 ? s : '';
  }
  function scan(line) {
    for (const f of FORMATS) {
      const n = f.groups;
      const tries = [
        // «42… N 1… E»
        { re: `${f.num}\\s*([NS])(?![\\p{L}])[^\\p{L}\\d]{0,5}${f.num}\\s*([EWO])(?![\\p{L}])`, get: m => [m.slice(1, n + 1), m[n + 1], m.slice(n + 2, 2 * n + 2), m[2 * n + 2]] },
        // «N 42… E 1…»
        { re: `(?<![\\p{L}])([NS])[^\\p{L}\\d-]{0,4}${f.num}[^\\p{L}\\d-]{0,5}([EWO])[^\\p{L}\\d-]{0,4}${f.num}`, get: m => [m.slice(2, n + 2), m[1], m.slice(n + 3, 2 * n + 3), m[n + 2]] }
      ];
      // «42.12558, 1.23199» · «Lat: 42.12558 Lng: 1.23199»
      if (f.plain) tries.push({ re: `(?<![\\d.,])${f.num}[^\\d-]{1,20}?${f.num}(?!\\d)`, get: m => [m.slice(1, 2), '', m.slice(2, 3), ''] });
      for (const tr of tries) {
        const m = new RegExp(tr.re, 'iu').exec(line);
        if (!m) continue;
        const [a, ha, b, hb] = tr.get(m);
        let lat = f.val(a), lng = f.val(b);
        if (/s/i.test(ha)) lat = -Math.abs(lat);
        if (/[wo]/i.test(hb)) lng = -Math.abs(lng);
        if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) continue;
        return { lat, lng, name: nameFrom(line.slice(0, m.index)), raw: m[0].trim(), end: m.index + m[0].length };
      }
    }
    return null;
  }
  function parse(text) {
    const lines = clean(text).split(/\n+/).map(x => x.trim()).filter(Boolean);
    const out = [];
    const add = r => { if (r && !out.some(o => Math.abs(o.lat - r.lat) < 1e-5 && Math.abs(o.lng - r.lng) < 1e-5)) out.push(r); };
    lines.forEach(l => { let rest = l, r; while ((r = scan(rest))) { add(r); rest = rest.slice(r.end); } });
    // latitud i longitud en dues línies seguides
    if (!out.length) for (let i = 0; i + 1 < lines.length; i++) add(scan(lines[i] + ' ' + lines[i + 1]));
    return out.map(({ lat, lng, name, raw }) => ({ lat, lng, name, raw }));
  }

  /* ---------- codis «plus» de Google Maps (Open Location Code) ---------- */
  const OLC = '23456789CFGHJMPQRVWX';
  function plusCodes(text) {
    const out = [];
    clean(text).split(/\n+/).forEach(l => {
      const m = new RegExp(`(?<![A-Z0-9])([${OLC}]{8}|[${OLC}]{4})\\s?\\+\\s?([${OLC}]{2,3})(?![A-Z0-9])[\\s,·]*([^\\n]*)`, 'i').exec(l);
      if (m) out.push({ code: (m[1] + '+' + m[2]).toUpperCase(), place: m[3].replace(/[^\p{L}\s,.'·-]/gu, ' ').replace(/\s+/g, ' ').trim(), raw: m[0].trim() });
    });
    return out;
  }
  function decodePlus(code, ref) {
    let c = code.replace('+', '');
    const short = code.indexOf('+') === 4;
    if (short) {
      if (!ref) return null;
      const la = ref.lat + 90, lo = ref.lng + 180;
      c = OLC[Math.floor(la / 20)] + OLC[Math.floor(lo / 20)] + OLC[Math.floor(la % 20)] + OLC[Math.floor(lo % 20)] + c;
    }
    let lat = -90, lng = -180, res = 400;
    for (let i = 0; i + 1 < Math.min(c.length, 10); i += 2) {
      res /= 20;
      lat += OLC.indexOf(c[i]) * res;
      lng += OLC.indexOf(c[i + 1]) * res;
    }
    lat += res / 2; lng += res / 2;
    if (short) {   // el més proper al lloc de referència
      if (lat - ref.lat > 0.5) lat -= 1; else if (ref.lat - lat > 0.5) lat += 1;
      if (lng - ref.lng > 0.5) lng -= 1; else if (ref.lng - lng > 0.5) lng += 1;
    }
    return { lat, lng };
  }

  /* ---------- foto → text ---------- */
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  let libP = null;
  function loadLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!libP) libP = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js';
      s.integrity = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => { libP = null; s.remove(); reject(new Error('ocr-load')); };
      document.head.appendChild(s);
    });
    return libP;
  }
  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image'));
      img.src = url;
    });
  }
  function draw(img, side, turn, invert) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const k = Math.min(side / Math.max(w, h), 3);
    const c = document.createElement('canvas'), W = Math.round(w * k), H = Math.round(h * k);
    c.width = turn % 180 ? H : W; c.height = turn % 180 ? W : H;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.translate(c.width / 2, c.height / 2);
    x.rotate(turn * Math.PI / 180);
    x.drawImage(img, -W / 2, -H / 2, W, H);
    if (invert) { x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(-W / 2, -H / 2, W, H); }
    return c;
  }
  // lletra clara sobre fons fosc (mode nocturn): el lector s'equivoca, i cal invertir els colors
  function isDark(img) {
    const d = draw(img, 64, 0), px = d.getContext('2d').getImageData(0, 0, d.width, d.height).data;
    let dark = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11 < 90) dark++;
    return dark / (px.length / 4) > 0.35;
  }
  // tal com és; més gran i amb text dispers (mapes); i girada, si el mòbil l'ha desada de costat
  const PASSES = dark => [{ side: 1800, turn: 0, psm: '3', inv: dark }, { side: 2600, turn: 0, psm: '11', inv: dark },
    { side: 1800, turn: 0, psm: '3', inv: !dark }, { side: 1800, turn: 90, psm: '3' }, { side: 1800, turn: 270, psm: '3' }];
  /* → { coords, plus, lines }. lines = textos llegits, del més gran al més petit (noms de llocs) */
  async function readImage(url, { onStep, cancelled } = {}) {
    const img = await loadImage(url);
    const passes = PASSES(isDark(img));
    let worker = null, lines = [];
    try {
      const T = await loadLib();
      worker = await T.createWorker('eng', 1, {
        workerPath: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
        corePath: CDN + 'tesseract.js-core@5.1.1',
        langPath: CDN + '@tesseract.js-data/eng/4.0.0_best_int',
        errorHandler: () => {}
      });
    } catch (e) { if (worker) worker.terminate(); throw new Error('ocr-load'); }
    try {
      for (let i = 0; i < passes.length; i++) {
        if (cancelled && cancelled()) return null;
        const p = passes[i];
        if (onStep) onStep(i + 1, passes.length);
        await worker.setParameters({ tessedit_pageseg_mode: p.psm });
        const { data } = await worker.recognize(draw(img, p.side, p.turn, p.inv));
        const coords = parse(data.text), plus = plusCodes(data.text);
        if (coords.length || plus.length) return { coords, plus, lines: [] };
        const good = (data.lines || []).filter(l => l.confidence > 65 && (l.text.match(/\p{L}/gu) || []).length >= 4)
          .map(l => ({ text: l.text.replace(/[^\p{L}\d\s'·,.-]/gu, ' ').replace(/\s+/g, ' ').trim(), h: (l.bbox.y1 - l.bbox.y0) / p.side }));
        if (p.turn === 0) lines = lines.concat(good);
      }
    } finally { worker.terminate(); }
    const seen = new Set();
    lines = lines.sort((a, b) => b.h - a.h).map(l => l.text)
      .filter(x => { const k = x.toLowerCase(); if (seen.has(k) || x.length > 60) return false; seen.add(k); return true; });
    return { coords: [], plus: [], lines };
  }

  return { parse, plusCodes, decodePlus, readImage };
})();
