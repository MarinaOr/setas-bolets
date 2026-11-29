/* Setas · Bolets — lógica principal de la aplicación */
(function () {
  'use strict';

  const STORE_KEY = 'setas-bolets.v1';
  const APP_VERSION = '1.0.0';

  /* Paleta categórica validada (claro / oscuro) */
  const PALETTE = {
    light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
    dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767']
  };
  const OTHER_COLOR = '#898781';
  const OTHER = '__other';

  const ORDERED_DIMS = {
    season: ['spring', 'summer', 'autumn', 'winter'],
    edibility: ['exc', 'good', 'caut', 'unk'],
    month: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
  };
  const DIMS = ['species', 'location', 'area', 'season', 'campaign', 'month', 'year', 'edibility'];
  const METRICS = ['units', 'weight', 'outings'];
  const TYPES = ['bar', 'hbar', 'donut', 'pie', 'line'];

  /* ------------------------------------------------------------------ */
  /* Estado                                                               */
  /* ------------------------------------------------------------------ */
  let state = load();

  function defaultState() {
    const lang = (navigator.language || 'es').toLowerCase().startsWith('ca') ? 'ca' : 'es';
    return {
      v: 1,
      lang,
      theme: 'auto',
      tab: 'records',
      species: PREDEFINED_SPECIES.map(s => ({ ...s, builtin: true, hidden: false })),
      locations: [],
      outings: [],
      widgets: DEFAULT_WIDGETS.map(w => ({ ...w })),
      dash: { year: '', season: '', location: '', species: '' },
      recYear: '',
      catalogTab: 'species',
      showHidden: false
    };
  }

  function load() {
    let s;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') return defaultState();
    return normalize(s);
  }

  function normalize(s) {
    const d = defaultState();
    const out = { ...d, ...s };
    out.dash = { ...d.dash, ...(s.dash || {}) };
    out.species = Array.isArray(s.species) ? s.species : d.species;
    // Añade especies predefinidas nuevas (versiones futuras) sin tocar las editadas
    const have = new Set(out.species.map(x => x.id));
    PREDEFINED_SPECIES.forEach(p => { if (!have.has(p.id)) out.species.push({ ...p, builtin: true, hidden: false }); });
    out.locations = Array.isArray(s.locations) ? s.locations : [];
    out.outings = Array.isArray(s.outings) ? s.outings : [];
    out.widgets = Array.isArray(s.widgets) ? s.widgets : d.widgets;
    return out;
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('⚠ ' + e.message); }
  }

  /* ------------------------------------------------------------------ */
  /* Utilidades                                                           */
  /* ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const locale = () => (state.lang === 'ca' ? 'ca-ES' : 'es-ES');

  function t(key, params) {
    let s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.es[key] || key;
    if (params) Object.keys(params).forEach(k => { s = s.replace('{' + k + '}', params[k]); });
    return s;
  }
  const lower = s => s.charAt(0).toLocaleLowerCase(locale()) + s.slice(1);

  const fmtInt = v => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v || 0);
  const fmtKg = v => new Intl.NumberFormat(locale(), { maximumFractionDigits: (v || 0) < 10 ? 2 : (v || 0) < 100 ? 1 : 0 }).format(v || 0) + ' kg';
  const fmtMetric = metric => metric === 'weight' ? fmtKg : fmtInt;

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function parseDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d };
  }
  function fmtDate(iso) {
    const { y, m, d } = parseDate(iso);
    const wd = WEEKDAYS[state.lang][new Date(y, m - 1, d).getDay()];
    return `${wd} ${d} ${MONTHS[state.lang][m - 1].toLowerCase()} ${y}`;
  }
  function seasonOf(m) {
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }
  function campaignOf(y, m) {
    const start = m >= 9 ? y : y - 1;
    return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
  }

  const speciesById = id => state.species.find(s => s.id === id);
  const locationById = id => state.locations.find(l => l.id === id);
  function spName(sp) {
    if (!sp) return '?';
    return sp[state.lang] || sp.es || sp.ca || sp.sci || '?';
  }
  function sortedSpecies(includeHidden, alsoIds = []) {
    return state.species
      .filter(s => includeHidden || !s.hidden || alsoIds.includes(s.id))
      .sort((a, b) => (a.id === 'other') - (b.id === 'other') || spName(a).localeCompare(spName(b), locale()));
  }
  function sortedLocations() {
    return state.locations.slice().sort((a, b) => a.name.localeCompare(b.name, locale()));
  }

  function isDark() {
    if (state.theme === 'dark') return true;
    if (state.theme === 'light') return false;
    return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  }
  const palette = () => (isDark() ? PALETTE.dark : PALETTE.light);

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  /* Registros "planos" (una fila por especie y salida) */
  function flatRecords() {
    const out = [];
    state.outings.forEach(o => {
      const { y, m } = parseDate(o.date);
      o.items.forEach(it => out.push({
        outingId: o.id, date: o.date, y, m,
        locationId: o.locationId, speciesId: it.speciesId,
        count: +it.count || 0, weight: +it.weight || 0
      }));
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Dimensiones y agregación                                             */
  /* ------------------------------------------------------------------ */
  function dimKey(r, dim) {
    switch (dim) {
      case 'species': return r.speciesId;
      case 'location': return r.locationId || '';
      case 'area': { const l = locationById(r.locationId); return (l && l.area && l.area.trim()) || ''; }
      case 'season': return seasonOf(r.m);
      case 'campaign': return campaignOf(r.y, r.m);
      case 'month': return String(r.m);
      case 'year': return String(r.y);
      case 'edibility': { const s = speciesById(r.speciesId); return (s && s.ed) || 'unk'; }
    }
    return '';
  }

  function dimLabel(dim, key) {
    if (key === OTHER) return t('common.other');
    switch (dim) {
      case 'species': return spName(speciesById(key));
      case 'location': { const l = locationById(key); return l ? l.name : t('common.noLocation'); }
      case 'area': return key || t('common.noArea');
      case 'season': return t('season.' + key);
      case 'month': return MONTHS[state.lang][+key - 1];
      case 'edibility': return t('ed.' + key);
      default: return key;
    }
  }

  function metricValue(acc, metric) {
    return metric === 'outings' ? acc.size : acc;
  }
  function addTo(map, key, r, metric) {
    if (metric === 'outings') {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(r.outingId);
    } else {
      map.set(key, (map.get(key) || 0) + (metric === 'weight' ? r.weight : r.count));
    }
  }

  /* Asignación de colores fija por entidad (según totales globales, no filtrados) */
  function colorAssign(dim) {
    const all = flatRecords();
    const totals = new Map();
    all.forEach(r => { const k = dimKey(r, dim); totals.set(k, (totals.get(k) || 0) + r.count + r.weight); });
    let keys = Array.from(totals.keys());
    if (ORDERED_DIMS[dim] && keys.length <= 8) {
      keys.sort((a, b) => ORDERED_DIMS[dim].indexOf(a) - ORDERED_DIMS[dim].indexOf(b));
    } else if ((dim === 'year' || dim === 'campaign') && keys.length <= 8) {
      keys.sort();
    } else {
      keys.sort((a, b) => totals.get(b) - totals.get(a));
    }
    const kept = keys.length <= 8 ? keys : keys.slice(0, 7);
    const pal = palette();
    const map = new Map();
    kept.forEach((k, i) => map.set(k, pal[i]));
    return map; // claves no presentes => "Otros"
  }

  function orderKeys(dim, keys, values, fillZeros) {
    if (ORDERED_DIMS[dim]) {
      const base = fillZeros ? ORDERED_DIMS[dim] : ORDERED_DIMS[dim].filter(k => keys.includes(k));
      return base;
    }
    if (dim === 'year') {
      const ys = keys.map(Number).sort((a, b) => a - b);
      if (!ys.length) return [];
      if (!fillZeros) return ys.map(String);
      const out = [];
      for (let y = ys[0]; y <= ys[ys.length - 1]; y++) out.push(String(y));
      return out;
    }
    if (dim === 'campaign') return keys.slice().sort();
    return keys.slice().sort((a, b) => (values.get(b) || 0) - (values.get(a) || 0));
  }

  function buildChartSpec(widget, recs) {
    const { dim, metric, type } = widget;
    const circular = type === 'donut' || type === 'pie';
    const breakdown = circular ? '' : (widget.breakdown || '');
    const fmt = fmtMetric(metric);
    const pal = palette();

    if (!breakdown) {
      let colors = null;
      let keyFn = r => dimKey(r, dim);
      if (circular) {
        colors = colorAssign(dim);
        keyFn = r => { const k = dimKey(r, dim); return colors.has(k) ? k : OTHER; };
      }
      const acc = new Map();
      recs.forEach(r => addTo(acc, keyFn(r), r, metric));
      const vals = new Map(Array.from(acc, ([k, v]) => [k, metricValue(v, metric)]));
      const fill = (type === 'bar' || type === 'line') && !!(ORDERED_DIMS[dim] || dim === 'year');
      let keys = orderKeys(dim, Array.from(vals.keys()).filter(k => k !== OTHER), vals, fill);
      if (circular) {
        keys = keys.filter(k => vals.get(k) > 0);
        if (vals.get(OTHER) > 0) keys.push(OTHER);
      }
      return {
        type, fmt, lang: state.lang,
        labels: keys.map(k => dimLabel(dim, k)),
        series: [{ name: t('metric.' + metric), color: pal[0], data: keys.map(k => vals.get(k) || 0) }],
        sliceColors: circular ? keys.map(k => (k === OTHER ? OTHER_COLOR : colors.get(k))) : null,
        totalLabel: t('metric.' + metric),
        totalName: t('dash.total')
      };
    }

    // Con desglose: una serie por grupo (máx. 7 + "Otros")
    const colors = colorAssign(breakdown);
    const bKey = r => { const k = dimKey(r, breakdown); return colors.has(k) ? k : OTHER; };
    const outer = new Map();
    const totalsAcc = new Map();
    recs.forEach(r => {
      const k = dimKey(r, dim);
      if (!outer.has(k)) outer.set(k, new Map());
      addTo(outer.get(k), bKey(r), r, metric);
      addTo(totalsAcc, k, r, metric);
    });
    const totals = new Map(Array.from(totalsAcc, ([k, v]) => [k, metricValue(v, metric)]));
    const fill = (type === 'bar' || type === 'line') && !!(ORDERED_DIMS[dim] || dim === 'year');
    const keys = orderKeys(dim, Array.from(outer.keys()), totals, fill);
    const present = new Set();
    outer.forEach(m => m.forEach((_, bk) => present.add(bk)));
    const bkeys = Array.from(colors.keys()).filter(k => present.has(k));
    if (present.has(OTHER)) bkeys.push(OTHER);
    return {
      type, fmt, lang: state.lang,
      labels: keys.map(k => dimLabel(dim, k)),
      series: bkeys.map(bk => ({
        name: dimLabel(breakdown, bk),
        color: bk === OTHER ? OTHER_COLOR : colors.get(bk),
        data: keys.map(k => { const m = outer.get(k); return m && m.has(bk) ? metricValue(m.get(bk), metric) : 0; })
      })),
      totalLabel: t('metric.' + metric),
      totalName: t('dash.total')
    };
  }

  function widgetTitle(w) {
    if (w.title) return w.title;
    const m = t('metric.' + w.metric);
    const d = lower(t('dim.' + w.dim));
    const circular = w.type === 'donut' || w.type === 'pie';
    if (w.breakdown && !circular) return t('chart.byBy', { m, d, b: lower(t('dim.' + w.breakdown)) });
    return t('chart.by', { m, d });
  }

  /* ------------------------------------------------------------------ */
  /* Navegación y estructura                                              */
  /* ------------------------------------------------------------------ */
  function applyChrome() {
    document.documentElement.lang = state.lang;
    document.documentElement.dataset.theme = state.theme === 'auto' ? '' : state.theme;
    if (state.theme === 'auto') delete document.documentElement.dataset.theme;
    $('#appTitle').textContent = t('app.title');
    document.title = t('app.title');
    $('#langBtn').textContent = state.lang.toUpperCase();
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === state.tab));
    $('#fab').hidden = !(state.tab === 'records' || state.tab === 'dashboard');
    $('#fab').setAttribute('aria-label', t('outing.new'));
  }

  function go(tab) {
    state.tab = tab;
    save();
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    applyChrome();
    const v = $('#view');
    v.className = 'view view-' + state.tab;
    switch (state.tab) {
      case 'dashboard': renderDashboard(v); break;
      case 'catalog': renderCatalog(v); break;
      case 'settings': renderSettings(v); break;
      default: renderRecords(v);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Vista: salidas                                                       */
  /* ------------------------------------------------------------------ */
  function renderRecords(v) {
    const outings = state.outings.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (!outings.length) {
      v.innerHTML = `
        <section class="empty">
          <div class="empty-illu" aria-hidden="true"><img src="icons/icon.svg" alt=""></div>
          <h2>${t('records.empty.title')}</h2>
          <p>${t('records.empty.text')}</p>
          <button class="btn ghost" id="demoBtn" type="button">${t('records.demo')}</button>
        </section>`;
      $('#demoBtn').onclick = () => { loadDemo(); toast(t('settings.demoLoaded')); render(); };
      return;
    }
    const years = Array.from(new Set(outings.map(o => o.date.slice(0, 4)))).sort().reverse();
    if (state.recYear && !years.includes(state.recYear)) state.recYear = '';
    const shown = state.recYear ? outings.filter(o => o.date.startsWith(state.recYear)) : outings;

    let html = `<div class="chips" role="tablist">
      <button class="chip ${!state.recYear ? 'on' : ''}" data-year="">${t('common.all')}</button>
      ${years.map(y => `<button class="chip ${state.recYear === y ? 'on' : ''}" data-year="${y}">${y}</button>`).join('')}
    </div>
    <p class="muted small">${t(shown.length === 1 ? 'records.count1' : 'records.count', { n: fmtInt(shown.length) })}</p>`;

    let lastMonth = '';
    shown.forEach(o => {
      const ym = o.date.slice(0, 7);
      if (ym !== lastMonth) {
        const { y, m } = parseDate(o.date);
        html += `<h3 class="month-h">${MONTHS_LONG[state.lang][m - 1]} ${y}</h3>`;
        lastMonth = ym;
      }
      const loc = locationById(o.locationId);
      const units = o.items.reduce((a, i) => a + (+i.count || 0), 0);
      const kg = o.items.reduce((a, i) => a + (+i.weight || 0), 0);
      html += `<button class="card outing" data-id="${o.id}" type="button">
        <div class="outing-top">
          <span class="outing-date">${fmtDate(o.date)}</span>
          <span class="outing-tot">${units ? fmtInt(units) + ' ' + t('records.units') : ''}${units && kg ? ' · ' : ''}${kg ? fmtKg(kg) : ''}</span>
        </div>
        <div class="outing-loc">${esc(loc ? loc.name : t('common.noLocation'))}${loc && loc.area ? ` <span class="muted">· ${esc(loc.area)}</span>` : ''}</div>
        <div class="tags">${o.items.map(i => `<span class="tag">${esc(spName(speciesById(i.speciesId)))}${i.count ? ` <b>${fmtInt(i.count)}</b>` : ''}${i.weight ? ` <b>${fmtKg(i.weight)}</b>` : ''}</span>`).join('')}</div>
        ${o.notes ? `<div class="outing-notes">${esc(o.notes)}</div>` : ''}
      </button>`;
    });
    v.innerHTML = html;
    $$('.chip[data-year]', v).forEach(b => b.onclick = () => { state.recYear = b.dataset.year; save(); render(); });
    $$('.outing', v).forEach(b => b.onclick = () => openOuting(b.dataset.id));
  }

  /* ------------------------------------------------------------------ */
  /* Hojas (diálogos)                                                     */
  /* ------------------------------------------------------------------ */
  function openSheet(title, bodyHTML, footHTML) {
    const dlg = document.createElement('dialog');
    dlg.className = 'sheet';
    dlg.innerHTML = `
      <form method="dialog" class="sheet-inner" novalidate>
        <header class="sheet-head">
          <h2>${esc(title)}</h2>
          <button type="button" class="icon-btn" data-close aria-label="${t('common.close')}">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </header>
        <div class="sheet-body">${bodyHTML}</div>
        <footer class="sheet-foot">${footHTML}</footer>
      </form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => dlg.remove());
    $$('[data-close]', dlg).forEach(b => b.onclick = () => dlg.close());
    dlg.showModal();
    return dlg;
  }
  function confirmBox(msg) { return window.confirm(msg); }

  /* ---------- Salida (nueva / editar) ---------- */
  function openOuting(id) {
    const existing = id ? state.outings.find(o => o.id === id) : null;
    const o = existing ? JSON.parse(JSON.stringify(existing)) : {
      id: uid(), date: todayISO(), locationId: state.lastLocationId || '', notes: '', items: [{ speciesId: '', count: '', weight: '' }]
    };
    if (!o.items.length) o.items.push({ speciesId: '', count: '', weight: '' });

    const locOptions = () => `<option value="">${t('outing.chooseLocation')}</option>` +
      sortedLocations().map(l => `<option value="${l.id}" ${l.id === o.locationId ? 'selected' : ''}>${esc(l.name)}${l.area ? ' · ' + esc(l.area) : ''}</option>`).join('');
    const usedIds = o.items.map(i => i.speciesId);
    const spOptions = sel => `<option value="">${t('outing.chooseSpecies')}</option>` +
      sortedSpecies(false, usedIds).map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(spName(s))}</option>`).join('');
    const rowHTML = it => `
      <div class="item-row">
        <label class="f grow"><span>${t('outing.species')}</span><select name="sp">${spOptions(it.speciesId)}</select></label>
        <div class="item-nums">
          <label class="f"><span>${t('outing.count')}</span><input name="count" type="number" inputmode="numeric" min="0" step="1" value="${esc(it.count)}"></label>
          <label class="f"><span>${t('outing.weight')}</span><input name="weight" type="number" inputmode="decimal" min="0" step="0.01" value="${esc(it.weight)}"></label>
          <button type="button" class="icon-btn rm-row" aria-label="${t('outing.removeRow')}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg></button>
        </div>
      </div>`;

    const body = `
      <label class="f"><span>${t('outing.date')}</span><input name="date" type="date" value="${o.date}" required></label>
      <div class="f">
        <span>${t('outing.location')}</span>
        <div class="row-inline">
          <select name="loc" class="grow">${locOptions()}</select>
          <button type="button" class="btn small ghost" id="newLocBtn">${t('outing.newLocation')}</button>
        </div>
      </div>
      <div id="items">${o.items.map(rowHTML).join('')}</div>
      <button type="button" class="btn ghost block" id="addRow">${t('outing.addRow')}</button>
      <label class="f"><span>${t('outing.notes')} <i class="muted">(${t('common.optional')})</i></span><textarea name="notes" rows="2" placeholder="${t('outing.notesPh')}">${esc(o.notes)}</textarea></label>
      <p class="err" id="err" hidden></p>`;
    const foot = `
      ${existing ? `<button type="button" class="btn danger ghost" id="del">${t('common.delete')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary" id="ok">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('outing.edit') : t('outing.new'), body, foot);
    const form = $('form', dlg);
    const items = $('#items', dlg);

    const wireRows = () => $$('.rm-row', items).forEach(b => b.onclick = () => {
      if ($$('.item-row', items).length > 1) b.closest('.item-row').remove();
      else $$('input,select', b.closest('.item-row')).forEach(i => (i.value = ''));
    });
    wireRows();
    $('#addRow', dlg).onclick = () => {
      items.insertAdjacentHTML('beforeend', rowHTML({ speciesId: '', count: '', weight: '' }));
      wireRows();
      $$('.item-row select', items).pop().focus();
    };
    $('#newLocBtn', dlg).onclick = () => openLocation(null, loc => {
      o.locationId = loc.id;
      form.loc.innerHTML = locOptions();
      form.loc.value = loc.id;
    });
    if (existing) $('#del', dlg).onclick = () => {
      if (!confirmBox(t('common.confirmDelete'))) return;
      state.outings = state.outings.filter(x => x.id !== o.id);
      save(); dlg.close(); toast(t('common.deleted')); render();
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const err = $('#err', dlg);
      const date = form.date.value;
      const loc = form.loc.value;
      const rows = $$('.item-row', items).map(r => ({
        speciesId: $('select', r).value,
        count: $('[name=count]', r).value === '' ? 0 : Math.max(0, Math.round(+$('[name=count]', r).value)),
        weight: $('[name=weight]', r).value === '' ? 0 : Math.max(0, +(+$('[name=weight]', r).value).toFixed(3))
      })).filter(r => r.speciesId && (r.count > 0 || r.weight > 0));
      const fail = m => { err.textContent = m; err.hidden = false; };
      if (!date) return fail(t('outing.errDate'));
      if (!loc) return fail(t('outing.errLocation'));
      if (!rows.length) return fail(t('outing.errRows'));
      const rec = { id: o.id, date, locationId: loc, notes: form.notes.value.trim(), items: rows };
      if (existing && existing.demo) rec.demo = true;
      const idx = state.outings.findIndex(x => x.id === o.id);
      if (idx >= 0) state.outings[idx] = rec; else state.outings.push(rec);
      state.lastLocationId = loc;
      save(); dlg.close(); toast(t('common.saved')); render();
    });
  }

  /* ---------- Ubicación ---------- */
  function openLocation(id, onSaved) {
    const existing = id ? locationById(id) : null;
    const l = existing ? { ...existing } : { id: uid(), name: '', area: '', lat: '', lng: '' };
    const used = existing && state.outings.some(o => o.locationId === id);
    const body = `
      <label class="f"><span>${t('location.name')}</span><input name="name" value="${esc(l.name)}" placeholder="${t('location.namePh')}" required></label>
      <label class="f"><span>${t('location.area')} <i class="muted">(${t('common.optional')})</i></span><input name="area" value="${esc(l.area || '')}" placeholder="${t('location.areaPh')}" list="areaList"></label>
      <datalist id="areaList">${Array.from(new Set(state.locations.map(x => x.area).filter(Boolean))).map(a => `<option value="${esc(a)}">`).join('')}</datalist>
      <div class="f"><span>${t('location.coords')} <i class="muted">(${t('common.optional')})</i></span>
        <div class="row-inline">
          <input name="lat" type="number" step="any" inputmode="decimal" placeholder="Lat" value="${esc(l.lat)}">
          <input name="lng" type="number" step="any" inputmode="decimal" placeholder="Lng" value="${esc(l.lng)}">
        </div>
        <div class="row-inline">
          <button type="button" class="btn small ghost" id="gps">${t('location.gps')}</button>
          ${l.lat && l.lng ? `<a class="btn small ghost" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${+l.lat},${+l.lng}">${t('location.openMap')}</a>` : ''}
        </div>
      </div>
      <p class="err" id="err" hidden></p>`;
    const foot = `
      ${existing ? `<button type="button" class="btn danger ghost" id="del">${t('common.delete')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('location.edit') : t('location.new'), body, foot);
    const form = $('form', dlg);
    $('#gps', dlg).onclick = () => {
      if (!navigator.geolocation) return toast(t('location.gpsErr'));
      toast(t('location.gpsWait'));
      navigator.geolocation.getCurrentPosition(
        p => { form.lat.value = p.coords.latitude.toFixed(5); form.lng.value = p.coords.longitude.toFixed(5); },
        () => toast(t('location.gpsErr')),
        { enableHighAccuracy: true, timeout: 15000 }
      );
    };
    if (existing) $('#del', dlg).onclick = () => {
      if (used) return toast(t('location.inUse'));
      if (!confirmBox(t('common.confirmDelete'))) return;
      state.locations = state.locations.filter(x => x.id !== id);
      save(); dlg.close(); toast(t('common.deleted')); render();
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const name = form.name.value.trim();
      if (!name) { const e = $('#err', dlg); e.textContent = t('location.errName'); e.hidden = false; return; }
      const rec = { id: l.id, name, area: form.area.value.trim(), lat: form.lat.value, lng: form.lng.value };
      if (existing && existing.demo) rec.demo = true;
      const idx = state.locations.findIndex(x => x.id === l.id);
      if (idx >= 0) state.locations[idx] = rec; else state.locations.push(rec);
      save(); dlg.close(); toast(t('common.saved'));
      if (onSaved) onSaved(rec); else render();
    });
  }

  /* ---------- Especie ---------- */
  function openSpecies(id) {
    const existing = id ? speciesById(id) : null;
    const s = existing ? { ...existing } : { id: 'c-' + uid(), sci: '', es: '', ca: '', ed: 'unk', hidden: false };
    const used = existing && state.outings.some(o => o.items.some(i => i.speciesId === id));
    const body = `
      <label class="f"><span>${t('species.nameEs')}</span><input name="es" value="${esc(s.es)}"></label>
      <label class="f"><span>${t('species.nameCa')}</span><input name="ca" value="${esc(s.ca)}"></label>
      <label class="f"><span>${t('species.sci')} <i class="muted">(${t('common.optional')})</i></span><input name="sci" value="${esc(s.sci)}" class="italic"></label>
      <label class="f"><span>${t('species.edibility')}</span>
        <select name="ed">${['exc', 'good', 'caut', 'unk'].map(e => `<option value="${e}" ${s.ed === e ? 'selected' : ''}>${t('ed.' + e)}</option>`).join('')}</select>
      </label>
      <label class="check"><input type="checkbox" name="hidden" ${s.hidden ? 'checked' : ''}> <span>${t('species.hide')}</span></label>
      ${used ? `<p class="muted small">${t('species.inUse')}</p>` : ''}
      <p class="err" id="err" hidden></p>`;
    const canDelete = existing && !existing.builtin && !used;
    const foot = `
      ${canDelete ? `<button type="button" class="btn danger ghost" id="del">${t('common.delete')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('species.edit') : t('species.new'), body, foot);
    const form = $('form', dlg);
    if (canDelete) $('#del', dlg).onclick = () => {
      if (!confirmBox(t('common.confirmDelete'))) return;
      state.species = state.species.filter(x => x.id !== id);
      save(); dlg.close(); toast(t('common.deleted')); render();
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const es = form.es.value.trim(), ca = form.ca.value.trim(), sci = form.sci.value.trim();
      if (!es && !ca && !sci) { const e = $('#err', dlg); e.textContent = t('species.errName'); e.hidden = false; return; }
      const rec = { ...s, es: es || ca || sci, ca: ca || es || sci, sci, ed: form.ed.value, hidden: form.hidden.checked };
      const idx = state.species.findIndex(x => x.id === s.id);
      if (idx >= 0) state.species[idx] = rec; else state.species.push(rec);
      save(); dlg.close(); toast(t('common.saved')); render();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Vista: panel                                                         */
  /* ------------------------------------------------------------------ */
  function filteredRecords() {
    const f = state.dash;
    return flatRecords().filter(r =>
      (!f.year || String(r.y) === f.year) &&
      (!f.season || seasonOf(r.m) === f.season) &&
      (!f.location || r.locationId === f.location) &&
      (!f.species || r.speciesId === f.species));
  }

  function renderDashboard(v) {
    const all = flatRecords();
    if (!all.length) {
      v.innerHTML = `<section class="empty"><h2>${t('dash.title')}</h2><p>${t('dash.empty')}</p>
        <button class="btn ghost" id="demoBtn" type="button">${t('records.demo')}</button></section>`;
      $('#demoBtn').onclick = () => { loadDemo(); toast(t('settings.demoLoaded')); render(); };
      return;
    }
    const f = state.dash;
    const years = Array.from(new Set(all.map(r => String(r.y)))).sort().reverse();
    const usedSp = new Set(all.map(r => r.speciesId));
    const usedLoc = new Set(all.map(r => r.locationId));
    const sel = (name, label, opts, cur) => `
      <label class="f compact"><span>${label}</span><select data-filter="${name}">
        ${opts.map(([val, txt]) => `<option value="${esc(val)}" ${val === cur ? 'selected' : ''}>${esc(txt)}</option>`).join('')}
      </select></label>`;

    const recs = filteredRecords();
    const units = recs.reduce((a, r) => a + r.count, 0);
    const kg = recs.reduce((a, r) => a + r.weight, 0);
    const outings = new Set(recs.map(r => r.outingId)).size;
    const species = new Set(recs.map(r => r.speciesId)).size;

    v.innerHTML = `
      <div class="filters">
        ${sel('year', t('dim.year'), [['', t('common.all')], ...years.map(y => [y, y])], f.year)}
        ${sel('season', t('dim.season'), [['', t('common.allF')], ...ORDERED_DIMS.season.map(s => [s, t('season.' + s)])], f.season)}
        ${sel('location', t('dim.location'), [['', t('common.allF')], ...sortedLocations().filter(l => usedLoc.has(l.id)).map(l => [l.id, l.name])], f.location)}
        ${sel('species', t('dim.species'), [['', t('common.allF')], ...sortedSpecies(true).filter(s => usedSp.has(s.id)).map(s => [s.id, spName(s)])], f.species)}
      </div>
      <section class="kpis">
        <div class="kpi hero"><span class="kpi-l">${t('dash.kpi.units')}</span><span class="kpi-v">${fmtInt(units)}</span></div>
        <div class="kpi"><span class="kpi-l">${t('dash.kpi.weight')}</span><span class="kpi-v">${fmtKg(kg)}</span></div>
        <div class="kpi"><span class="kpi-l">${t('dash.kpi.outings')}</span><span class="kpi-v">${fmtInt(outings)}</span></div>
        <div class="kpi"><span class="kpi-l">${t('dash.kpi.species')}</span><span class="kpi-v">${fmtInt(species)}</span></div>
      </section>
      <div id="widgets" class="widgets"></div>
      <div class="dash-actions">
        <button class="btn primary block" id="addChart" type="button">${t('dash.addChart')}</button>
        <button class="btn ghost block small" id="resetCharts" type="button">${t('dash.resetCharts')}</button>
      </div>`;

    $$('[data-filter]', v).forEach(s => s.onchange = () => { state.dash[s.dataset.filter] = s.value; save(); renderDashboard(v); });
    $('#addChart', v).onclick = () => openWidget(null);
    $('#resetCharts', v).onclick = () => {
      if (!confirmBox(t('dash.resetConfirm'))) return;
      state.widgets = DEFAULT_WIDGETS.map(w => ({ ...w }));
      save(); renderDashboard(v);
    };

    const wrap = $('#widgets', v);
    state.widgets.forEach(w => {
      const card = document.createElement('article');
      card.className = 'card widget';
      card.innerHTML = `
        <header class="widget-head">
          <h3>${esc(widgetTitle(w))}</h3>
          <button class="icon-btn" data-act="table" type="button" aria-label="${w.asTable ? t('dash.chart') : t('dash.table')}" title="${w.asTable ? t('dash.chart') : t('dash.table')}">
            ${w.asTable
              ? '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'
              : '<svg viewBox="0 0 24 24"><path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14"/></svg>'}
          </button>
          <button class="icon-btn" data-act="edit" type="button" aria-label="${t('common.edit')}" title="${t('common.edit')}">
            <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>
          </button>
        </header>
        <div class="widget-body"></div>`;
      wrap.appendChild(card);
      $('[data-act=table]', card).onclick = () => { w.asTable = !w.asTable; save(); renderDashboard(v); };
      $('[data-act=edit]', card).onclick = () => openWidget(w.id);
      const body = $('.widget-body', card);
      if (!recs.length) { body.innerHTML = `<p class="muted">${t('dash.noData')}</p>`; return; }
      const spec = buildChartSpec(w, recs);
      spec.asTable = !!w.asTable;
      if (!spec.labels.length) { body.innerHTML = `<p class="muted">${t('dash.noData')}</p>`; return; }
      Charts.render(body, spec);
    });
  }

  /* ---------- Editor de gráfico ---------- */
  const TYPE_ICONS = {
    bar: '<path d="M5 20V11M10 20V5M15 20v-6M20 20V8"/>',
    hbar: '<path d="M4 5h9M4 10h15M4 15h6M4 20h12"/>',
    donut: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 4v4.5"/>',
    pie: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8h8"/>',
    line: '<path d="M3 17l5-6 4 3 4-7 5 5"/>'
  };
  function openWidget(id) {
    const existing = id ? state.widgets.find(w => w.id === id) : null;
    const w = existing ? { ...existing } : { id: 'w-' + uid(), type: 'bar', dim: 'species', breakdown: '', metric: 'units', title: '' };
    const body = `
      <div class="f"><span>${t('chart.type')}</span>
        <div class="seg types">${TYPES.map(ty => `
          <label class="seg-opt"><input type="radio" name="type" value="${ty}" ${w.type === ty ? 'checked' : ''}>
            <span><svg viewBox="0 0 24 24" aria-hidden="true">${TYPE_ICONS[ty]}</svg>${t('type.' + ty)}</span></label>`).join('')}
        </div>
      </div>
      <label class="f"><span>${t('chart.dimension')}</span>
        <select name="dim">${DIMS.map(d => `<option value="${d}" ${w.dim === d ? 'selected' : ''}>${t('dim.' + d)}</option>`).join('')}</select></label>
      <label class="f"><span>${t('chart.breakdown')}</span>
        <select name="breakdown"></select>
        <small class="muted">${t('chart.breakdownHint')}</small></label>
      <label class="f"><span>${t('chart.metric')}</span>
        <select name="metric">${METRICS.map(m => `<option value="${m}" ${w.metric === m ? 'selected' : ''}>${t('metric.' + m)}</option>`).join('')}</select></label>
      <label class="f"><span>${t('chart.titleField')} <i class="muted">(${t('common.optional')})</i></span>
        <input name="title" value="${esc(w.title || '')}" placeholder="${t('chart.titlePh')}"></label>
      ${existing ? `<div class="row-inline">
        <button type="button" class="btn small ghost" id="up">↑ ${t('dash.moveUp')}</button>
        <button type="button" class="btn small ghost" id="down">↓ ${t('dash.moveDown')}</button></div>` : ''}`;
    const foot = `
      ${existing ? `<button type="button" class="btn danger ghost" id="del">${t('common.delete')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('chart.edit') : t('chart.new'), body, foot);
    const form = $('form', dlg);
    const syncBreakdown = () => {
      const circular = ['donut', 'pie'].includes(form.type.value);
      const cur = form.breakdown.value || w.breakdown || '';
      form.breakdown.innerHTML = `<option value="">${t('common.none')}</option>` +
        DIMS.filter(d => d !== form.dim.value).map(d => `<option value="${d}" ${cur === d ? 'selected' : ''}>${t('dim.' + d)}</option>`).join('');
      form.breakdown.disabled = circular;
      if (circular) form.breakdown.value = '';
    };
    syncBreakdown();
    form.dim.onchange = syncBreakdown;
    $$('[name=type]', form).forEach(r => r.onchange = syncBreakdown);
    const move = delta => {
      const i = state.widgets.findIndex(x => x.id === id);
      const j = i + delta;
      if (j < 0 || j >= state.widgets.length) return;
      [state.widgets[i], state.widgets[j]] = [state.widgets[j], state.widgets[i]];
      save(); dlg.close(); render();
    };
    if (existing) {
      $('#up', dlg).onclick = () => move(-1);
      $('#down', dlg).onclick = () => move(1);
      $('#del', dlg).onclick = () => {
        if (!confirmBox(t('common.confirmDelete'))) return;
        state.widgets = state.widgets.filter(x => x.id !== id);
        save(); dlg.close(); render();
      };
    }
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const rec = { ...w, type: form.type.value, dim: form.dim.value, breakdown: form.breakdown.disabled ? '' : form.breakdown.value, metric: form.metric.value, title: form.title.value.trim() };
      const idx = state.widgets.findIndex(x => x.id === w.id);
      if (idx >= 0) state.widgets[idx] = rec; else state.widgets.push(rec);
      save(); dlg.close(); toast(t('common.saved')); render();
      if (idx < 0) setTimeout(() => { const last = $$('.widget').pop(); last && last.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Vista: catálogo                                                      */
  /* ------------------------------------------------------------------ */
  function renderCatalog(v) {
    const tab = state.catalogTab;
    const recs = flatRecords();
    let html = `<div class="seg tabs2">
      <button class="seg-btn ${tab === 'species' ? 'on' : ''}" data-ct="species" type="button">${t('catalog.species')}</button>
      <button class="seg-btn ${tab === 'locations' ? 'on' : ''}" data-ct="locations" type="button">${t('catalog.locations')}</button>
    </div>`;
    if (tab === 'species') {
      const picked = new Map();
      recs.forEach(r => picked.set(r.speciesId, (picked.get(r.speciesId) || 0) + r.count));
      const other = state.lang === 'ca' ? 'es' : 'ca';
      html += `<div class="row-inline between">
        <input type="search" id="spSearch" placeholder="${t('common.search')}" class="grow">
        <label class="check small"><input type="checkbox" id="showHidden" ${state.showHidden ? 'checked' : ''}> ${t('catalog.showHidden')}</label>
      </div>
      <ul class="list" id="spList">
        ${sortedSpecies(state.showHidden).map(s => `
          <li><button class="list-item" data-id="${s.id}" type="button" data-q="${esc((s.es + ' ' + s.ca + ' ' + s.sci).toLowerCase())}">
            <span class="ed-dot ed-${s.ed}" title="${t('ed.' + s.ed)}"></span>
            <span class="li-main">
              <span class="li-title">${esc(spName(s))}${s.hidden ? ` <span class="badge">${t('catalog.hidden')}</span>` : ''}${!s.builtin ? ` <span class="badge">${t('catalog.custom')}</span>` : ''}</span>
              <span class="li-sub">${s.sci ? `<i>${esc(s.sci)}</i> · ` : ''}${esc(s[other] || '')}</span>
            </span>
            <span class="li-side">${picked.get(s.id) ? t('catalog.picked', { n: fmtInt(picked.get(s.id)) }) : ''}</span>
          </button></li>`).join('')}
      </ul>
      <button class="btn primary block" id="addSp" type="button">${t('catalog.addSpecies')}</button>
      <p class="muted small legend-ed">${['exc', 'good', 'caut', 'unk'].map(e => `<span><span class="ed-dot ed-${e}"></span>${t('ed.' + e)}</span>`).join('')}</p>`;
    } else {
      const counts = new Map();
      state.outings.forEach(o => counts.set(o.locationId, (counts.get(o.locationId) || 0) + 1));
      const locs = sortedLocations();
      html += locs.length ? `<ul class="list">${locs.map(l => `
        <li><button class="list-item" data-loc="${l.id}" type="button">
          <span class="pin" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></span>
          <span class="li-main">
            <span class="li-title">${esc(l.name)}</span>
            <span class="li-sub">${esc(l.area || '')}${l.lat && l.lng ? `${l.area ? ' · ' : ''}${(+l.lat).toFixed(3)}, ${(+l.lng).toFixed(3)}` : ''}</span>
          </span>
          <span class="li-side">${counts.get(l.id) ? t(counts.get(l.id) === 1 ? 'records.count1' : 'records.count', { n: counts.get(l.id) }) : ''}</span>
        </button></li>`).join('')}</ul>` : `<p class="muted">${t('catalog.noLocations')}</p>`;
      html += `<button class="btn primary block" id="addLoc" type="button">${t('catalog.addLocation')}</button>`;
    }
    v.innerHTML = html;
    $$('[data-ct]', v).forEach(b => b.onclick = () => { state.catalogTab = b.dataset.ct; save(); render(); });
    if (tab === 'species') {
      $$('[data-id]', v).forEach(b => b.onclick = () => openSpecies(b.dataset.id));
      $('#addSp', v).onclick = () => openSpecies(null);
      $('#showHidden', v).onchange = e => { state.showHidden = e.target.checked; save(); render(); };
      $('#spSearch', v).oninput = e => {
        const q = e.target.value.trim().toLowerCase();
        $$('#spList li', v).forEach(li => { li.hidden = q && !$('button', li).dataset.q.includes(q); });
      };
    } else {
      $$('[data-loc]', v).forEach(b => b.onclick = () => openLocation(b.dataset.loc));
      $('#addLoc', v).onclick = () => openLocation(null);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Vista: ajustes                                                       */
  /* ------------------------------------------------------------------ */
  function renderSettings(v) {
    const hasDemo = state.outings.some(o => o.demo) || state.locations.some(l => l.demo);
    const nRecs = state.outings.reduce((a, o) => a + o.items.length, 0);
    v.innerHTML = `
      <section class="card pad">
        <h3>${t('settings.language')}</h3>
        <div class="seg tabs2">
          <button class="seg-btn ${state.lang === 'es' ? 'on' : ''}" data-lang="es" type="button">Castellano</button>
          <button class="seg-btn ${state.lang === 'ca' ? 'on' : ''}" data-lang="ca" type="button">Català</button>
        </div>
        <h3>${t('settings.theme')}</h3>
        <div class="seg tabs3">
          ${['auto', 'light', 'dark'].map(th => `<button class="seg-btn ${state.theme === th ? 'on' : ''}" data-theme-opt="${th}" type="button">${t('settings.theme' + th[0].toUpperCase() + th.slice(1))}</button>`).join('')}
        </div>
      </section>
      <section class="card pad">
        <h3>${t('settings.data')}</h3>
        <p class="muted small">${t('settings.dataInfo')}</p>
        <p class="small">${t('settings.stats', { r: fmtInt(nRecs), l: fmtInt(state.locations.length), s: fmtInt(state.species.length) })}</p>
        <div class="stack">
          <button class="btn ghost block" id="expJson" type="button">${t('settings.exportJson')}</button>
          <button class="btn ghost block" id="expCsv" type="button">${t('settings.exportCsv')}</button>
          <button class="btn ghost block" id="imp" type="button">${t('settings.import')}</button>
          <input type="file" id="impFile" accept="application/json,.json" hidden>
          ${hasDemo
            ? `<button class="btn ghost block" id="demoRm" type="button">${t('settings.demoRemove')}</button>`
            : `<button class="btn ghost block" id="demoAdd" type="button">${t('settings.demoLoad')}</button>`}
          <button class="btn danger ghost block" id="wipe" type="button">${t('settings.wipe')}</button>
        </div>
      </section>
      <section class="card pad">
        <h3>${t('settings.install')}</h3>
        <p class="muted small">${t('settings.installHint')}</p>
        <button class="btn primary block" id="installBtn" type="button" ${deferredInstall ? '' : 'hidden'}>${t('settings.install')}</button>
      </section>
      <section class="card pad">
        <h3>${t('settings.about')}</h3>
        <p class="small">${t('app.title')} · v${APP_VERSION}</p>
        <p class="muted small">⚠ ${t('settings.disclaimer')}</p>
      </section>`;
    $$('[data-lang]', v).forEach(b => b.onclick = () => { state.lang = b.dataset.lang; save(); render(); });
    $$('[data-theme-opt]', v).forEach(b => b.onclick = () => { state.theme = b.dataset.themeOpt; save(); render(); });
    $('#expJson', v).onclick = exportJSON;
    $('#expCsv', v).onclick = exportCSV;
    $('#imp', v).onclick = () => $('#impFile', v).click();
    $('#impFile', v).onchange = e => importJSON(e.target.files[0]);
    if (hasDemo) $('#demoRm', v).onclick = () => { removeDemo(); toast(t('settings.demoRemoved')); render(); };
    else $('#demoAdd', v).onclick = () => { loadDemo(); toast(t('settings.demoLoaded')); render(); };
    $('#wipe', v).onclick = () => {
      if (!confirmBox(t('settings.wipeConfirm'))) return;
      const keep = { lang: state.lang, theme: state.theme };
      state = { ...defaultState(), ...keep, tab: 'settings' };
      save(); render();
    };
    $('#installBtn', v).onclick = async () => {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      await deferredInstall.userChoice;
      deferredInstall = null;
      render();
    };
  }

  /* ------------------------------------------------------------------ */
  /* Exportar / importar                                                  */
  /* ------------------------------------------------------------------ */
  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportJSON() {
    const data = { app: 'setas-bolets', version: APP_VERSION, exported: new Date().toISOString(),
      species: state.species, locations: state.locations, outings: state.outings, widgets: state.widgets };
    download(`setas-bolets-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  }
  function exportCSV() {
    const dec = v => String(v).replace('.', ',');
    const q = s => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
    const head = state.lang === 'ca'
      ? ['Data', 'Ubicació', 'Zona', 'Espècie', 'Nom científic', 'Unitats', 'Pes (kg)', 'Notes']
      : ['Fecha', 'Ubicación', 'Zona', 'Especie', 'Nombre científico', 'Unidades', 'Peso (kg)', 'Notas'];
    const lines = [head.map(q).join(';')];
    state.outings.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(o => {
      const l = locationById(o.locationId);
      o.items.forEach(it => {
        const s = speciesById(it.speciesId);
        lines.push([o.date, l ? l.name : '', l ? l.area : '', spName(s), s ? s.sci : '', it.count || 0, dec(it.weight || 0), o.notes].map(q).join(';'));
      });
    });
    download(`setas-bolets-${todayISO()}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }
  function importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.outings) || !Array.isArray(d.locations)) throw new Error('bad');
        if (!confirmBox(t('settings.importConfirm'))) return;
        state = normalize({ ...state, species: d.species, locations: d.locations, outings: d.outings, widgets: d.widgets || state.widgets });
        save(); toast(t('settings.importOk')); render();
      } catch (e) { toast(t('settings.importErr')); }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------ */
  /* Datos de ejemplo                                                     */
  /* ------------------------------------------------------------------ */
  function loadDemo() {
    let seed = 42;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const locs = [
      { name: 'Pineda de Lladurs', area: 'Solsonès', lat: '42.0560', lng: '1.5070' },
      { name: 'Bosc del Montseny', area: 'Vallès Oriental', lat: '41.7700', lng: '2.4000' },
      { name: 'Prats de Cerdanya', area: 'Cerdanya', lat: '42.4200', lng: '1.9000' },
      { name: 'Fageda d’en Jordà', area: 'Garrotxa', lat: '42.1420', lng: '2.5150' },
      { name: 'Pinar de Navaleno', area: 'Soria', lat: '41.8330', lng: '-3.0000' }
    ].map(l => ({ ...l, id: 'demo-' + uid(), demo: true }));
    const bySeason = {
      spring: ['calocybe-gambosa', 'morchella-esculenta', 'hygrophorus-marzuolus', 'marasmius-oreades', 'pleurotus-eryngii'],
      summer: ['boletus-reticulatus', 'cantharellus-cibarius', 'amanita-caesarea', 'russula-virescens'],
      autumn: ['lactarius-sanguifluus', 'lactarius-deliciosus', 'boletus-edulis', 'boletus-pinophilus', 'cantharellus-cibarius', 'tricholoma-terreum', 'hydnum-repandum', 'macrolepiota-procera', 'boletus-aereus', 'craterellus-cornucopioides'],
      winter: ['craterellus-lutescens', 'hygrophorus-latitabundus', 'tricholoma-portentosum', 'craterellus-cornucopioides', 'lepista-nuda']
    };
    const monthsWeight = [1, 1, 2, 3, 4, 2, 1, 1, 6, 12, 10, 4]; // ene..dic
    const outs = [];
    for (let year = 2023; year <= 2026; year++) {
      for (let m = 1; m <= 12; m++) {
        if (year === 2026 && m > 11) break;
        const n = Math.round(monthsWeight[m - 1] * (0.3 + rnd() * 0.7) * (year === 2025 ? 1.3 : 1));
        for (let k = 0; k < n; k++) {
          const day = 1 + Math.floor(rnd() * 28);
          const season = seasonOf(m);
          const loc = season === 'autumn' ? pick(locs) : pick(locs.slice(0, 4));
          const nsp = 1 + Math.floor(rnd() * 3);
          const items = [];
          for (let s = 0; s < nsp; s++) {
            const sp = pick(bySeason[season]);
            if (items.some(i => i.speciesId === sp)) continue;
            const count = 1 + Math.floor(rnd() * (season === 'autumn' ? 30 : 12));
            items.push({ speciesId: sp, count, weight: +(count * (0.04 + rnd() * 0.12)).toFixed(2) });
          }
          outs.push({ id: 'demo-' + uid(), demo: true, date: `${year}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`, locationId: loc.id, notes: '', items });
        }
      }
    }
    state.locations.push(...locs);
    state.outings.push(...outs);
    save();
  }
  function removeDemo() {
    state.outings = state.outings.filter(o => !o.demo);
    const usedLoc = new Set(state.outings.map(o => o.locationId));
    state.locations = state.locations.filter(l => !l.demo || usedLoc.has(l.id));
    state.dash = { year: '', season: '', location: '', species: '' };
    save();
  }

  /* ------------------------------------------------------------------ */
  /* Arranque                                                             */
  /* ------------------------------------------------------------------ */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstall = e;
    if (state.tab === 'settings') render();
  });

  $$('#tabbar button').forEach(b => b.onclick = () => go(b.dataset.tab));
  $('#fab').onclick = () => openOuting(null);
  $('#langBtn').onclick = () => { state.lang = state.lang === 'es' ? 'ca' : 'es'; save(); render(); };

  let resizeT;
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      if (state.tab === 'dashboard' && window.innerWidth !== lastW) { lastW = window.innerWidth; renderDashboard($('#view')); }
    }, 200);
  });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.theme === 'auto') render(); });

  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
