// Genera los iconos PNG de la app (sin dependencias): node tools/make-icons.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const C = { bg: [0x2f,0x5d,0x3a], shadow: [0x24,0x49,0x2d], cap: [0xc4,0x56,0x2f], cream: [0xf3,0xea,0xd8] };
// Forma en coordenadas 0..512 (igual que icons/icon.svg). Devuelve color o null.
function shape(x, y, maskable) {
  if (!maskable) { // fondo redondeado rx=112
    const r = 112, cx = Math.min(Math.max(x, r), 512 - r), cy = Math.min(Math.max(y, r), 512 - r);
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return null;
  }
  // en maskable se reduce el dibujo al 80% (zona segura)
  if (maskable) { x = 256 + (x - 256) / 0.8; y = 256 + (y - 256) / 0.8; }
  const spots = [[186,182,22],[292,150,17],[344,222,20],[246,228,13]];
  const inCap = y <= 284 && y >= 94 && (((x - 256) / 170) ** 2 + ((y - 262) / 168) ** 2 <= 1) && y <= 284;
  if (inCap) { for (const [sx, sy, sr] of spots) if ((x-sx)**2 + (y-sy)**2 <= sr*sr) return C.cream; return C.cap; }
  if (y >= 250 && y <= 408) { const t = (y - 250) / 132; const half = 42 + 14 * Math.min(t, 1); if (Math.abs(x - 256) <= half) return C.cream; }
  if (((x - 256) / 150) ** 2 + ((y - 402) / 22) ** 2 <= 1) return C.shadow;
  return C.bg;
}
function png(size, maskable) {
  const ss = 4, raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const c = shape(((px + (sx + .5) / ss) / size) * 512, ((py + (sy + .5) / ss) / size) * 512, maskable);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const o = py * (size * 4 + 1) + 1 + px * 4;
      if (a) { raw[o] = r / a; raw[o+1] = g / a; raw[o+2] = b / a; }
      raw[o+3] = Math.round(255 * a / (ss * ss));
    }
  }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const out = path.join(__dirname, '..', 'icons');
fs.writeFileSync(path.join(out, 'icon-192.png'), png(192, false));
fs.writeFileSync(path.join(out, 'icon-512.png'), png(512, false));
fs.writeFileSync(path.join(out, 'icon-maskable-512.png'), png(512, true));
// iPhone: icona quadrada sense transparència (iOS hi posa les cantonades)
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), png(180, true));
console.log('Iconos generados en', out);
