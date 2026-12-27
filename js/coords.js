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
  // lletres que el lector confon amb xifres enmig d'un número: «13'S5.18» → «13'55.18»
  const LOOKS = { S: '5', s: '5', O: '0', o: '0', Q: '0', l: '1', I: '1', '|': '1', B: '8', Z: '2', z: '2' };
  const fixDigits = l => l.replace(/(?<=[\d.,'°])[SsOoQlI|BZz](?=[\d.,'°])/g, c => LOOKS[c]);
  const scan = line => scanLine(line) || scanLine(fixDigits(line));
  function scanLine(line) {
    for (const f of FORMATS) {
      const n = f.groups;
      const tries = [
        // «42… N 1… E»
        { re: `(?<![\\d.,])${f.num}\\s*([NS])(?![\\p{L}])[^\\p{L}\\d]{0,5}${f.num}\\s*([EWO])(?![\\p{L}])`, get: m => [m.slice(1, n + 1), m[n + 1], m.slice(n + 2, 2 * n + 2), m[2 * n + 2]] },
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

  // la península, les illes i els països del voltant: fora d'aquí, segurament s'ha llegit malament un número
  const isNear = c => c.lat >= 27 && c.lat <= 52 && c.lng >= -19 && c.lng <= 12;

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
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  // còpia de treball: tota la foto, o només la franja al voltant del punt que ha tocat l'usuari
  function base(img, focus) {
    const w = img.naturalWidth, h = img.naturalHeight;
    let y = 0, sh = h;
    if (focus) { sh = Math.min(h, Math.max(w, h) * 0.2); y = Math.min(h - sh, Math.max(0, focus.y * h - sh / 2)); }
    const k = Math.min((focus ? 2200 : 2600) / Math.max(w, sh), focus ? 3 : 2);
    const c = canvas(w * k, sh * k), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, y, w, sh, 0, 0, c.width, c.height);
    return c;
  }
  function draw(src, side, angle, invert) {
    const k = Math.min(1, side / Math.max(src.width, src.height)), W = src.width * k, H = src.height * k;
    const a = angle * Math.PI / 180, co = Math.abs(Math.cos(a)), si = Math.abs(Math.sin(a));
    const c = canvas(W * co + H * si, W * si + H * co), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = invert ? '#000' : '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    x.translate(c.width / 2, c.height / 2);
    x.rotate(a);
    x.drawImage(src, -W / 2, -H / 2, W, H);
    if (invert) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'difference'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    return c;
  }
  // treu les ombres: compara cada punt amb la claror mitjana del seu voltant
  function flatten(c) {
    const w = c.width, h = c.height, x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data;
    const g = new Uint8Array(w * h), sum = new Float64Array((w + 1) * (h + 1));
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    for (let yy = 0; yy < h; yy++) {
      let row = 0;
      for (let xx = 0; xx < w; xx++) { row += g[yy * w + xx]; sum[(yy + 1) * (w + 1) + xx + 1] = sum[yy * (w + 1) + xx + 1] + row; }
    }
    const r = Math.max(8, Math.round(Math.max(w, h) / 50));
    for (let yy = 0; yy < h; yy++) {
      const y0 = Math.max(0, yy - r), y1 = Math.min(h, yy + r + 1);
      for (let xx = 0; xx < w; xx++) {
        const x0 = Math.max(0, xx - r), x1 = Math.min(w, xx + r + 1);
        const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        const v = Math.max(0, Math.min(255, (g[yy * w + xx] / (mean + 1) - 0.45) / 0.47 * 255)), i = (yy * w + xx) * 4;
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  // inclinació del text: l'angle en què les línies queden més ben separades
  function skew(src, turn, invert) {
    const c = flatten(draw(src, 900, turn, invert)), w = c.width, h = c.height;
    const d = c.getContext('2d').getImageData(0, 0, w, h).data, pts = [];
    for (let i = 0; i < w * h; i++) if (d[i * 4] < 110) pts.push(i % w - w / 2, Math.floor(i / w) - h / 2);
    const step = Math.max(1, Math.floor(pts.length / 2 / 40000)) * 2, R = Math.ceil(Math.hypot(w, h) / 2) + 1;
    const score = a => {
      const s1 = Math.sin(a * Math.PI / 180), c1 = Math.cos(a * Math.PI / 180), hist = new Float64Array(2 * R + 1);
      for (let i = 0; i < pts.length; i += step) hist[Math.round(pts[i] * s1 + pts[i + 1] * c1) + R]++;
      let t = 0;
      for (let i = 1; i < hist.length; i++) t += (hist[i] - hist[i - 1]) ** 2;
      return t;
    };
    let best = 0, top = score(0) * 1.02;
    const tryAt = a => { const v = score(a); if (v > top) { top = v; best = a; } };
    for (let a = -24; a <= 24; a++) tryAt(a);
    const mid = best;
    for (let a = mid - 0.75; a <= mid + 0.75; a += 0.25) tryAt(a);
    return best;
  }
  // lletra clara sobre fons fosc (mode nocturn): el lector s'equivoca, i cal invertir els colors
  function isDark(src) {
    const d = draw(src, 64, 0), px = d.getContext('2d').getImageData(0, 0, d.width, d.height).data;
    let dark = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11 < 90) dark++;
    return dark / (px.length / 4) > 0.35;
  }
  // tal com és; redreçada i sense ombres; més gran i amb text dispers (mapes); girada; i amb els colors al revés
  const PASSES = dark => [
    { side: 1800, turn: 0, psm: '3', inv: dark },
    { side: 1800, turn: 0, psm: '3', inv: dark, fix: true },
    { side: 2600, turn: 0, psm: '11', inv: dark, fix: true },
    { side: 1800, turn: 90, psm: '3', inv: dark, fix: true },
    { side: 1800, turn: 270, psm: '3', inv: dark, fix: true },
    { side: 1800, turn: 180, psm: '3', inv: dark, fix: true },
    { side: 1800, turn: 0, psm: '3', inv: !dark, fix: true }
  ];
  /* focus: { x, y } (0–1), si l'usuari ha tocat on hi ha les coordenades.
     → { coords, plus, lines }. lines = textos llegits, del més gran al més petit (noms de llocs) */
  async function readImage(url, { onStep, cancelled, focus } = {}) {
    const img = await loadImage(url);
    let src;
    try { src = base(img, focus); } catch (e) { throw new Error('image'); }
    img.src = '';
    const passes = PASSES(isDark(src));
    let worker = null, lines = [], failed = 0, lastErr = null, odd = null;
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
        await new Promise(r => setTimeout(r));      // deixa pintar el progrés
        let data;
        try {
          await worker.setParameters({ tessedit_pageseg_mode: p.psm });
          const c = p.fix ? flatten(draw(src, p.side, p.turn + skew(src, p.turn, p.inv), p.inv)) : draw(src, p.side, p.turn, p.inv);
          data = (await worker.recognize(c)).data;
        } catch (e) { failed++; lastErr = e; continue; }   // si un intent falla, es prova el següent
        const coords = parse(data.text), plus = plusCodes(data.text);
        if (coords.some(isNear) || plus.length) return { coords: coords.filter(isNear), plus, lines: [] };
        if (coords.length && !odd) odd = coords;   // lluny de tot: es prova de llegir-ho millor
        const good = (data.lines || []).filter(l => l.confidence > 65 && (l.text.match(/\p{L}/gu) || []).length >= 4)
          .map(l => ({ text: l.text.replace(/[^\p{L}\d\s'·,.-]/gu, ' ').replace(/\s+/g, ' ').trim(), h: (l.bbox.y1 - l.bbox.y0) / p.side }));
        if (p.turn === 0) lines = lines.concat(good);
      }
    } finally { worker.terminate(); }
    if (odd) return { coords: odd, plus: [], lines: [] };
    if (failed === passes.length) throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
    const seen = new Set();
    lines = lines.sort((a, b) => b.h - a.h).map(l => l.text)
      .filter(x => { const k = x.toLowerCase(); if (seen.has(k) || x.length > 60) return false; seen.add(k); return true; });
    return { coords: [], plus: [], lines };
  }

  return { parse, plusCodes, decodePlus, isNear, readImage };
})();
