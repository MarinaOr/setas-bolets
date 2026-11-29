/*
 * Mini librería de gráficos SVG sin dependencias (funciona sin conexión).
 * Charts.render(el, spec)
 *   spec.type    'bar' | 'hbar' | 'donut' | 'pie' | 'line'
 *   spec.labels  ['Primavera', ...]           categorías (eje)
 *   spec.series  [{ name, color, data: [] }]   una o varias series (apiladas en barras)
 *   spec.fmt     v => '1,2 kg'                formateador de valores
 *   spec.totalLabel  texto bajo el total del donut
 */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceTicks(max, count = 4) {
    if (!(max > 0)) return [0, 1];
    const raw = max / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const ticks = [];
    for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(+v.toFixed(10));
    if (ticks[ticks.length - 1] < max) ticks.push(+(ticks[ticks.length - 1] + step).toFixed(10));
    return ticks;
  }

  function compact(v, lang) {
    const loc = lang === 'ca' ? 'ca-ES' : 'es-ES';
    if (Math.abs(v) >= 10000) return new Intl.NumberFormat(loc, { notation: 'compact', maximumFractionDigits: 1 }).format(v);
    return new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(v);
  }

  // Columna con extremo de datos redondeado (4px) y base recta
  function colPath(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`;
  }
  function rowPath(x, y, w, h, r) {
    if (w <= 0) return '';
    r = Math.min(r, w, h / 2);
    return `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
  }
  function truncate(s, max) {
    s = String(s);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function legendHTML(items) {
    return `<ul class="legend">${items.map(i =>
      `<li><span class="sw" style="background:${i.color}"></span><span class="lg-name">${esc(i.name)}</span>${i.value != null ? `<span class="lg-val">${esc(i.value)}</span>` : ''}</li>`
    ).join('')}</ul>`;
  }

  function tooltipRows(rows) {
    return rows.map(r => `<div class="tt-row">${r.color ? `<span class="sw" style="background:${r.color}"></span>` : ''}<span>${esc(r.name)}</span><b>${esc(r.value)}</b></div>`).join('');
  }

  function setupTooltip(wrap) {
    const tt = document.createElement('div');
    tt.className = 'tooltip';
    tt.hidden = true;
    wrap.appendChild(tt);
    let pinned = false;
    function show(html, x, y) {
      tt.innerHTML = html;
      tt.hidden = false;
      const ww = wrap.clientWidth;
      const tw = tt.offsetWidth, th = tt.offsetHeight;
      let left = x + 12, top = y - th - 10;
      if (left + tw > ww) left = Math.max(0, x - tw - 12);
      if (top < 0) top = y + 14;
      tt.style.left = left + 'px';
      tt.style.top = top + 'px';
    }
    function hide() { if (!pinned) tt.hidden = true; }
    wrap.addEventListener('pointerleave', () => { pinned = false; hide(); });
    return { show, hide, el: tt, pin(v) { pinned = v; } };
  }

  function localXY(wrap, ev) {
    const r = wrap.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  }

  /* ---------- Columnas / barras horizontales (apiladas si hay varias series) ---------- */
  function renderBars(el, spec, horizontal) {
    const { labels, series, fmt } = spec;
    const lang = spec.lang;
    const totals = labels.map((_, i) => series.reduce((s, se) => s + (se.data[i] || 0), 0));
    const max = Math.max(...totals, 0);
    const ticks = niceTicks(max);
    const top = ticks[ticks.length - 1] || 1;
    const W = Math.max(260, el.clientWidth || 320);
    const multi = series.length > 1;
    const wrap = document.createElement('div');
    wrap.className = 'chart-wrap';
    let svg = '';

    if (!horizontal) {
      const H = 220, m = { t: 18, r: 8, b: 34, l: 40 };
      const pw = W - m.l - m.r, ph = H - m.t - m.b;
      const band = pw / labels.length;
      const bw = Math.min(24, band * 0.62);
      const y = v => m.t + ph - (v / top) * ph;
      svg += `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
      ticks.forEach(tk => {
        svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(tk)}" y2="${y(tk)}" class="${tk === 0 ? 'axis' : 'grid'}"/>`;
        svg += `<text x="${m.l - 6}" y="${y(tk) + 4}" class="tick" text-anchor="end">${compact(tk, lang)}</text>`;
      });
      const every = Math.ceil(labels.length / Math.max(1, Math.floor(pw / 46)));
      const maxChars = Math.max(3, Math.floor((band * every) / 6.5));
      labels.forEach((lab, i) => {
        const cx = m.l + band * i + band / 2;
        let acc = 0;
        series.forEach((se, si) => {
          const v = se.data[i] || 0;
          if (v <= 0) return;
          const y0 = y(acc), y1 = y(acc + v);
          acc += v;
          const isTop = series.slice(si + 1).every(s2 => !(s2.data[i] > 0));
          const gap = acc - v > 0 ? 2 : 0; // separación de 2px entre segmentos
          const h = Math.max(0, y0 - y1 - gap);
          svg += isTop
            ? `<path d="${colPath(cx - bw / 2, y1, bw, h, 4)}" style="fill:${se.color}"/>`
            : `<rect x="${cx - bw / 2}" y="${y1}" width="${bw}" height="${h}" style="fill:${se.color}"/>`;
        });
        if (!multi && totals[i] > 0 && labels.length <= 12 && band >= 26) {
          svg += `<text x="${cx}" y="${y(totals[i]) - 5}" class="val" text-anchor="middle">${esc(compact(totals[i], lang))}</text>`;
        }
        if (i % every === 0) {
          svg += `<text x="${cx}" y="${H - m.b + 16}" class="tick" text-anchor="middle">${esc(truncate(lab, maxChars))}</text>`;
        }
        svg += `<rect class="hit" data-i="${i}" x="${m.l + band * i}" y="${m.t}" width="${band}" height="${ph}"/>`;
      });
      svg += '</svg>';
    } else {
      const rowH = 30, m = { t: 6, r: 56, b: 22, l: Math.min(130, Math.max(70, W * 0.34)) };
      const H = m.t + m.b + rowH * labels.length;
      const pw = W - m.l - m.r;
      const bh = Math.min(20, rowH * 0.66);
      const x = v => m.l + (v / top) * pw;
      const maxChars = Math.floor(m.l / 6.8);
      svg += `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
      ticks.forEach(tk => {
        svg += `<line y1="${m.t}" y2="${H - m.b}" x1="${x(tk)}" x2="${x(tk)}" class="${tk === 0 ? 'axis' : 'grid'}"/>`;
        svg += `<text y="${H - 6}" x="${x(tk)}" class="tick" text-anchor="middle">${compact(tk, lang)}</text>`;
      });
      labels.forEach((lab, i) => {
        const cy = m.t + rowH * i + rowH / 2;
        let acc = 0;
        series.forEach((se, si) => {
          const v = se.data[i] || 0;
          if (v <= 0) return;
          const x0 = x(acc), x1 = x(acc + v);
          const gap = acc > 0 ? 2 : 0;
          acc += v;
          const isEnd = series.slice(si + 1).every(s2 => !(s2.data[i] > 0));
          const w = Math.max(0, x1 - x0 - gap);
          svg += isEnd
            ? `<path d="${rowPath(x0 + gap, cy - bh / 2, w, bh, 4)}" style="fill:${se.color}"/>`
            : `<rect x="${x0 + gap}" y="${cy - bh / 2}" width="${w}" height="${bh}" style="fill:${se.color}"/>`;
        });
        svg += `<text x="${m.l - 8}" y="${cy + 4}" class="cat" text-anchor="end">${esc(truncate(lab, maxChars))}</text>`;
        if (totals[i] > 0) svg += `<text x="${x(totals[i]) + 6}" y="${cy + 4}" class="val">${esc(compact(totals[i], lang))}</text>`;
        svg += `<rect class="hit" data-i="${i}" x="0" y="${m.t + rowH * i}" width="${W}" height="${rowH}"/>`;
      });
      svg += '</svg>';
    }

    wrap.innerHTML = svg;
    el.appendChild(wrap);
    if (multi) el.insertAdjacentHTML('beforeend', legendHTML(series.map(s => ({ name: s.name, color: s.color }))));

    const tt = setupTooltip(wrap);
    const handler = ev => {
      const t = ev.target.closest('.hit');
      wrap.querySelectorAll('.hit.on').forEach(h => h.classList.remove('on'));
      if (!t) return tt.hide();
      t.classList.add('on');
      const i = +t.dataset.i;
      const rows = multi
        ? series.filter(s => s.data[i] > 0).map(s => ({ name: s.name, color: s.color, value: fmt(s.data[i]) }))
            .concat([{ name: spec.totalName || 'Total', value: fmt(totals[i]) }])
        : [{ name: series[0].name, color: series[0].color, value: fmt(totals[i]) }];
      const [px, py] = localXY(wrap, ev);
      tt.show(`<div class="tt-title">${esc(labels[i])}</div>${tooltipRows(rows)}`, px, py);
    };
    wrap.addEventListener('pointermove', handler);
    wrap.addEventListener('pointerdown', handler);
  }

  /* ---------- Líneas ---------- */
  function renderLine(el, spec) {
    const { labels, series, fmt, lang } = spec;
    const max = Math.max(0, ...series.flatMap(s => s.data));
    const ticks = niceTicks(max);
    const top = ticks[ticks.length - 1] || 1;
    const W = Math.max(260, el.clientWidth || 320), H = 220;
    const m = { t: 16, r: 14, b: 34, l: 40 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const n = labels.length;
    const x = i => m.l + (n === 1 ? pw / 2 : (pw * i) / (n - 1));
    const y = v => m.t + ph - (v / top) * ph;
    const multi = series.length > 1;
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">`;
    ticks.forEach(tk => {
      svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(tk)}" y2="${y(tk)}" class="${tk === 0 ? 'axis' : 'grid'}"/>`;
      svg += `<text x="${m.l - 6}" y="${y(tk) + 4}" class="tick" text-anchor="end">${compact(tk, lang)}</text>`;
    });
    const every = Math.ceil(n / Math.max(1, Math.floor(pw / 40)));
    labels.forEach((lab, i) => {
      if (i % every === 0) svg += `<text x="${x(i)}" y="${H - m.b + 16}" class="tick" text-anchor="middle">${esc(truncate(lab, 8))}</text>`;
    });
    svg += `<line class="xhair" x1="0" x2="0" y1="${m.t}" y2="${m.t + ph}" visibility="hidden"/>`;
    series.forEach(se => {
      const pts = se.data.map((v, i) => `${x(i)},${y(v || 0)}`);
      if (!multi && n > 1) svg += `<path d="M${x(0)},${y(0)}L${pts.join('L')}L${x(n - 1)},${y(0)}Z" style="fill:${se.color};opacity:.1"/>`;
      svg += `<polyline points="${pts.join(' ')}" fill="none" style="stroke:${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    series.forEach((se, si) => {
      se.data.forEach((v, i) => {
        svg += `<circle class="dot" data-i="${i}" cx="${x(i)}" cy="${y(v || 0)}" r="4" style="fill:${se.color}" ${n > 16 ? 'visibility="hidden"' : ''}/>`;
      });
      // etiqueta del último valor (solo una serie)
      if (!multi && n > 0) {
        const lv = se.data[n - 1] || 0;
        svg += `<text x="${x(n - 1)}" y="${y(lv) - 9}" class="val" text-anchor="${n > 1 ? 'end' : 'middle'}">${esc(compact(lv, lang))}</text>`;
      }
    });
    svg += `<rect class="hit-area" x="${m.l - 10}" y="0" width="${pw + 20}" height="${H}" fill="transparent"/>`;
    svg += '</svg>';

    const wrap = document.createElement('div');
    wrap.className = 'chart-wrap';
    wrap.innerHTML = svg;
    el.appendChild(wrap);
    if (multi) el.insertAdjacentHTML('beforeend', legendHTML(series.map(s => ({ name: s.name, color: s.color }))));

    const tt = setupTooltip(wrap);
    const xh = wrap.querySelector('.xhair');
    const svgEl = wrap.querySelector('svg');
    const handler = ev => {
      const r = svgEl.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * W;
      let i = n === 1 ? 0 : Math.round(((sx - m.l) / pw) * (n - 1));
      i = Math.max(0, Math.min(n - 1, i));
      xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
      wrap.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', +d.dataset.i === i));
      const rows = series.map(s => ({ name: s.name, color: s.color, value: fmt(s.data[i] || 0) }));
      const [px, py] = localXY(wrap, ev);
      tt.show(`<div class="tt-title">${esc(labels[i])}</div>${tooltipRows(rows)}`, px, py);
    };
    wrap.addEventListener('pointermove', handler);
    wrap.addEventListener('pointerdown', handler);
    wrap.addEventListener('pointerleave', () => {
      xh.setAttribute('visibility', 'hidden');
      wrap.querySelectorAll('.dot.on').forEach(d => d.classList.remove('on'));
    });
  }

  /* ---------- Donut / circular ---------- */
  function renderDonut(el, spec, pie) {
    const { labels, fmt, lang } = spec;
    const data = spec.series[0].data;
    const colors = spec.sliceColors;
    const total = data.reduce((a, b) => a + (b || 0), 0);
    const S = 200, R = 92, r = pie ? 0 : 60, C = S / 2;
    let svg = `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" class="donut">`;
    let a0 = -Math.PI / 2;
    const pt = (a, rad) => `${C + rad * Math.cos(a)},${C + rad * Math.sin(a)}`;
    data.forEach((v, i) => {
      if (!(v > 0)) return;
      const a1 = a0 + (v / total) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      let d;
      if (v === total) {
        d = pie
          ? `M${C - R},${C}A${R},${R} 0 1 1 ${C + R},${C}A${R},${R} 0 1 1 ${C - R},${C}Z`
          : `M${C - R},${C}A${R},${R} 0 1 1 ${C + R},${C}A${R},${R} 0 1 1 ${C - R},${C}ZM${C - r},${C}A${r},${r} 0 1 0 ${C + r},${C}A${r},${r} 0 1 0 ${C - r},${C}Z`;
      } else if (pie) {
        d = `M${C},${C}L${pt(a0, R)}A${R},${R} 0 ${large} 1 ${pt(a1, R)}Z`;
      } else {
        d = `M${pt(a0, R)}A${R},${R} 0 ${large} 1 ${pt(a1, R)}L${pt(a1, r)}A${r},${r} 0 ${large} 0 ${pt(a0, r)}Z`;
      }
      svg += `<path class="slice" data-i="${i}" d="${d}" fill-rule="evenodd" style="fill:${colors[i]}"/>`;
      a0 = a1;
    });
    if (!pie) {
      svg += `<text x="${C}" y="${C + 2}" class="donut-total" text-anchor="middle">${esc(fmt(total))}</text>`;
      svg += `<text x="${C}" y="${C + 22}" class="donut-sub" text-anchor="middle">${esc(spec.totalLabel || '')}</text>`;
    }
    svg += '</svg>';

    const box = document.createElement('div');
    box.className = 'donut-box';
    const wrap = document.createElement('div');
    wrap.className = 'chart-wrap donut-wrap';
    wrap.innerHTML = svg;
    box.appendChild(wrap);
    const pct = v => total ? new Intl.NumberFormat(lang === 'ca' ? 'ca-ES' : 'es-ES', { style: 'percent', maximumFractionDigits: 0 }).format(v / total) : '';
    box.insertAdjacentHTML('beforeend', legendHTML(labels.map((l, i) => ({ name: l, color: colors[i], value: `${fmt(data[i] || 0)} · ${pct(data[i] || 0)}` }))));
    el.appendChild(box);

    const tt = setupTooltip(wrap);
    const handler = ev => {
      const t = ev.target.closest('.slice');
      wrap.querySelectorAll('.slice').forEach(s => s.classList.toggle('dim', !!t && s !== t));
      if (!t) return tt.hide();
      const i = +t.dataset.i;
      const [px, py] = localXY(wrap, ev);
      tt.show(`<div class="tt-title">${esc(labels[i])}</div>${tooltipRows([{ name: fmt(data[i]), color: colors[i], value: pct(data[i]) }])}`, px, py);
    };
    wrap.addEventListener('pointermove', handler);
    wrap.addEventListener('pointerdown', handler);
    wrap.addEventListener('pointerleave', () => wrap.querySelectorAll('.slice').forEach(s => s.classList.remove('dim')));
  }

  function tableHTML(spec) {
    const { labels, series, fmt } = spec;
    const multi = series.length > 1;
    const head = `<tr><th></th>${series.map(s => `<th>${esc(s.name)}</th>`).join('')}${multi ? `<th>${esc(spec.totalName || 'Total')}</th>` : ''}</tr>`;
    const rows = labels.map((l, i) => {
      const tot = series.reduce((a, s) => a + (s.data[i] || 0), 0);
      return `<tr><th>${esc(l)}</th>${series.map(s => `<td>${esc(fmt(s.data[i] || 0))}</td>`).join('')}${multi ? `<td><b>${esc(fmt(tot))}</b></td>` : ''}</tr>`;
    }).join('');
    return `<div class="table-scroll"><table class="data-table">${head}${rows}</table></div>`;
  }

  function render(el, spec) {
    el.innerHTML = '';
    if (spec.asTable) { el.innerHTML = tableHTML(spec); return; }
    switch (spec.type) {
      case 'hbar': return renderBars(el, spec, true);
      case 'line': return renderLine(el, spec);
      case 'donut': return renderDonut(el, spec, false);
      case 'pie': return renderDonut(el, spec, true);
      default: return renderBars(el, spec, false);
    }
  }

  window.Charts = { render, niceTicks };
})();
