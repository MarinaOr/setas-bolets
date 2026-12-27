/* Gulets — lógica principal de la aplicación */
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
  const DIMS = ['species', 'location', 'area', 'campaign', 'campaignYear', 'season', 'month', 'year', 'edibility'];
  const METRICS = ['weight', 'outings'];   // ja no es compten unitats, només el pes
  const TYPES = ['bar', 'hbar', 'donut', 'pie', 'line'];

  /* ------------------------------------------------------------------ */
  /* Estado                                                               */
  /* ------------------------------------------------------------------ */
  /*
   * Modos:
   *   'loading'  cargando / comprobando la sesión
   *   'local'    sin Firebase configurado: datos solo en este dispositivo
   *   'login'    Firebase configurado y sin sesión: pantalla de acceso
   *   'cloud'    sesión iniciada: datos del usuario en Firestore (sincronizados)
   *   'error'    no se pudo cargar Firebase
   */
  let mode = 'loading';
  let cloud = null;   // API de js/cloud.js
  let user = null;    // { uid, email, name }
  let fatalMsg = '';
  let authMode = 'signin';
  let viewing = null;      // amigo cuyos datos se están viendo (solo lectura): { uid, name, email, locations }
  let ownState = null;     // mis datos mientras veo los de un amigo
  let myViewers = [];      // con quién comparto mis datos
  let sharedWithMe = [];   // quién comparte sus datos conmigo
  let inbox = [];          // ubicacions i receptes rebudes dels amics
  let state; // se inicializa al arrancar (ver "Arranque")
  const UI_FIELDS = ['tab', 'dash', 'recYear', 'catalogTab', 'lastLocationId', 'plateTab', 'dashView', 'mapMetric'];

  function defaultState() {
    const saved = readLocal(STORE_KEY);
    const lang = (saved && saved.lang) || ((navigator.language || 'es').toLowerCase().startsWith('ca') ? 'ca' : 'es');
    return {
      v: 1,
      lang,
      theme: (saved && saved.theme) || 'auto',
      weightUnit: 'kg',
      geoSuggest: true,    // suggerir nom i zona de les ubicacions (OpenStreetMap)
      campaigns: defaultCampaigns(lang), // temporadas personalizadas
      plateSel: null,      // bolets seleccionats a "Al Plat" (null = els que he collit)
      plateTab: 'props',
      tab: 'records',
      species: PREDEFINED_SPECIES.map(s => ({ ...s, builtin: true, hidden: false })),
      locations: [],
      outings: [],
      recipes: [],         // recetas propias
      widgets: DEFAULT_WIDGETS.map(w => ({ ...w })),
      dash: { year: '', campaign: '', month: '', location: '', species: '' },
      dashView: 'charts',  // 'charts' | 'map'
      mapMetric: 'weight',
      recYear: '',
      catalogTab: 'species'
    };
  }

  // Les unitats s'han eliminat: els gràfics que les feien servir passen a pes
  function migrateWidgets(ws) {
    return ws.map(w => (w.metric === 'units' || !w.metric ? { ...w, metric: 'weight' } : w));
  }

  function readLocal(key) {
    try { const s = JSON.parse(localStorage.getItem(key)); return s && typeof s === 'object' ? s : null; }
    catch (e) { return null; }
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
    out.widgets = migrateWidgets(Array.isArray(s.widgets) ? s.widgets : d.widgets);
    if (!METRICS.includes(out.mapMetric)) out.mapMetric = 'weight';
    out.recipes = Array.isArray(s.recipes) ? s.recipes : [];
    return out;
  }

  const uiKey = () => `${STORE_KEY}.ui.${user.uid}`;
  const unsyncedKey = () => `${STORE_KEY}.unsynced.${user.uid}`;

  function save() {
    if (viewing) return;   // datos de un amigo: solo lectura, nunca se guardan
    try {
      if (mode === 'cloud') {
        const ui = {};
        UI_FIELDS.forEach(k => { ui[k] = state[k]; });
        localStorage.setItem(uiKey(), JSON.stringify(ui));
        cloud.write(toCloud(state));
      } else if (mode === 'local') {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
      }
    } catch (e) { toast('⚠ ' + t('settings.saveErr')); console.error(e); }
  }

  /* ---------- Conversión estado <-> nube ---------- */
  function isPristine(s) {
    const p = PREDEFINED_SPECIES.find(x => x.id === s.id);
    return !!(s.builtin && p && !s.hidden && p.es === s.es && p.ca === s.ca && p.sci === s.sci && p.ed === s.ed);
  }
  function toCloud(st) {
    return {
      prefs: { lang: st.lang, theme: st.theme, weightUnit: st.weightUnit, widgets: st.widgets, campaigns: st.campaigns, geoSuggest: st.geoSuggest !== false, plateSel: Array.isArray(st.plateSel) ? st.plateSel : null },
      outings: st.outings,
      recipes: st.recipes || [],
      locations: st.locations,
      species: st.species.filter(s => !isPristine(s)) // solo especies propias o editadas
    };
  }
  function fromCloud(data) {
    const p = data.prefs || {};
    const stored = new Map(data.species.map(s => [s.id, s]));
    const species = PREDEFINED_SPECIES.map(x => stored.get(x.id) || { ...x, builtin: true, hidden: false });
    data.species.forEach(s => { if (!PREDEFINED_SPECIES.some(x => x.id === s.id)) species.push(s); });
    return {
      lang: p.lang || state.lang,
      theme: p.theme || state.theme,
      weightUnit: p.weightUnit || 'kg',
      geoSuggest: p.geoSuggest !== false,
      campaigns: Array.isArray(p.campaigns) ? p.campaigns : defaultCampaigns(p.lang || state.lang),
      plateSel: Array.isArray(p.plateSel) ? p.plateSel : null,
      widgets: migrateWidgets(Array.isArray(p.widgets) ? p.widgets : DEFAULT_WIDGETS.map(w => ({ ...w }))),
      species,
      locations: data.locations,
      outings: data.outings,
      recipes: data.recipes || []
    };
  }
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function signature(st) {
    const byId = arr => arr.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const c = toCloud(st);
    return stable({ prefs: c.prefs, outings: byId(c.outings), locations: byId(c.locations), species: byId(c.species), recipes: byId(c.recipes) });
  }

  /* Datos recibidos de la nube (carga inicial y cambios desde otros dispositivos) */
  function onCloudData(data) {
    const next = fromCloud(data);
    if (mode !== 'cloud') {
      // Carga inicial: estado del usuario + preferencias de interfaz de este dispositivo
      const ui = readLocal(uiKey()) || {};
      const base = defaultState();
      state = { ...base, ...next };
      UI_FIELDS.forEach(k => { if (ui[k] !== undefined) state[k] = ui[k]; });
      state.dash = { ...base.dash, ...(ui.dash || {}) };
      mode = 'cloud';
      // Cambios que no llegaron a confirmarse en la nube la última vez: se recuperan y se reenvían
      const unsynced = readLocal(unsyncedKey());
      if (unsynced) { mergeData(state, unsynced, true); toast(t('sync.recovered')); }
      purgeDemo(state);
      save();
      offerLocalImport();
      render();
      setTimeout(fixPendingNames, 4000);
      return;
    }
    if (syncFailed) return;   // no pisar cambios locales que aún no se han podido guardar
    const target = viewing ? ownState : state;
    if (signature({ ...target, ...next }) !== signature(target)) {
      Object.assign(target, next);
      if (!viewing) render();
    }
  }

  /* Fusiona datos por id. preferIncoming: en caso de conflicto gana "data" */
  function mergeData(st, data, preferIncoming) {
    const merge = (a, b) => {
      const m = new Map((a || []).map(x => [x.id, x]));
      (b || []).forEach(x => { if (preferIncoming || !m.has(x.id)) m.set(x.id, x); });
      return [...m.values()];
    };
    st.outings = merge(st.outings, data.outings);
    st.locations = merge(st.locations, data.locations);
    st.recipes = merge(st.recipes, data.recipes);
    st.species = merge(st.species, (data.species || []).filter(x => !isPristine(x)));
    if (preferIncoming && data.prefs) Object.assign(st, fromCloud({ prefs: data.prefs, species: [], locations: st.locations, outings: st.outings, recipes: st.recipes }), { species: st.species });
  }

  /* Datos guardados en este dispositivo sin cuenta que aún no están en la cuenta */
  function localOnlyData() {
    const local = readLocal(STORE_KEY);
    if (!local) return null;
    const l = normalize(local);
    purgeDemo(l);
    const has = (arr, id) => arr.some(x => x.id === id);
    const out = {
      outings: l.outings.filter(x => !has(state.outings, x.id)),
      locations: l.locations.filter(x => !has(state.locations, x.id)),
      recipes: l.recipes.filter(x => !has(state.recipes, x.id)),
      species: l.species.filter(x => !isPristine(x) && !state.species.some(y => y.id === x.id && !isPristine(y)))
    };
    out.n = out.outings.length + out.locations.length + out.recipes.length + out.species.length;
    return out.n ? out : null;
  }
  function uploadLocalData() {
    const extra = localOnlyData();
    if (!extra) return 0;
    mergeData(state, extra, false);   // en caso de conflicto se queda lo que ya hay en la cuenta
    save();
    return extra.n;
  }
  /* Al entrar: ofrece añadir a la cuenta lo que había en el dispositivo (una vez por cuenta) */
  function offerLocalImport() {
    const flag = `${STORE_KEY}.imported.${user.uid}`;
    if (localStorage.getItem(flag)) return;
    const extra = localOnlyData();
    localStorage.setItem(flag, '1');
    if (!extra) return;
    confirmBox(t('auth.importLocal', { n: extra.outings.length, m: extra.n }), { title: t('auth.importLocalTitle'), ok: t('common.add'), cancel: t('common.notNow'), danger: false })
      .then(yes => { if (yes) { toast(t('settings.uploadLocalDone', { n: uploadLocalData() })); render(); } });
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
    // valores por defecto: unidad de peso elegida y meses de la temporada micológica
    return s.replace('{u}', wUnit());
  }
  const lower = s => s.charAt(0).toLocaleLowerCase(locale()) + s.slice(1);

  /* Unidad de peso: los datos se guardan siempre en kg; solo cambia cómo se muestran e introducen */
  const wUnit = () => (state.weightUnit === 'g' ? 'g' : 'kg');
  const wFactor = () => (wUnit() === 'g' ? 1000 : 1);
  const fmtInt = v => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v || 0);
  // valor ya convertido a la unidad elegida
  const fmtWDisp = v => wUnit() === 'g'
    ? fmtInt(v) + ' g'
    : new Intl.NumberFormat(locale(), { maximumFractionDigits: (v || 0) < 10 ? 2 : (v || 0) < 100 ? 1 : 0 }).format(v || 0) + ' kg';
  // valor en kg (como se guarda)
  const fmtW = kg => fmtWDisp((kg || 0) * wFactor());
  const fmtMetric = metric => metric === 'weight' ? fmtWDisp : fmtInt;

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
  /* Estaciones del año (fijas, según el calendario) */
  function fmtDateLong(iso) {   // «30 de novembre de 2026»
    const { y, m, d } = parseDate(iso);
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d));
  }
  function seasonOf(m) {
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  /*
   * Temporadas personalizadas (Ajustes): nombre + mes de inicio y de fin.
   * Pueden cruzar el cambio de año (p. ej. noviembre–febrero) y no pueden solaparse.
   * Los meses que no están en ninguna temporada cuentan como "Fuera de temporada".
   */
  const NO_CAMPAIGN = '__none';
  function defaultCampaigns(lang) {
    return lang === 'ca'
      ? [{ id: 'c-autumn', name: 'Temporada de tardor', start: 9, end: 12 }, { id: 'c-spring', name: 'Temporada de primavera', start: 3, end: 6 }]
      : [{ id: 'c-autumn', name: 'Temporada de otoño', start: 9, end: 12 }, { id: 'c-spring', name: 'Temporada de primavera', start: 3, end: 6 }];
  }
  const campaigns = () => (Array.isArray(state.campaigns) ? state.campaigns : []);
  function campaignMonths(c) {
    const out = [];
    let m = +c.start;
    for (let i = 0; i < 12; i++) { out.push(m); if (m === +c.end) break; m = (m % 12) + 1; }
    return out;
  }
  const campaignFor = m => campaigns().find(c => campaignMonths(c).includes(m)) || null;
  function campaignOf(y, m) { const c = campaignFor(m); return c ? c.id : NO_CAMPAIGN; }
  function campaignYearOf(y, m) {
    const c = campaignFor(m);
    if (!c) return NO_CAMPAIGN;
    return c.id + '|' + (m >= +c.start ? y : y - 1); // si cruza el año, cuenta el año de inicio
  }
  function validateCampaigns(list) {
    if (list.some(c => !c.name.trim())) return 'settings.campErrName';
    const used = new Set();
    for (const c of list) for (const m of campaignMonths(c)) { if (used.has(m)) return 'settings.campErrOverlap'; used.add(m); }
    return '';
  }
  const campIdx = id => { const i = campaigns().findIndex(c => c.id === id); return i < 0 ? 999 : i; };
  function cmpCampaignKeys(dim) {
    return (a, b) => {
      if (dim === 'campaignYear') {
        const [ia, ya] = a.split('|'), [ib, yb] = b.split('|');
        return (+ya || 99999) - (+yb || 99999) || campIdx(ia) - campIdx(ib);
      }
      return campIdx(a) - campIdx(b);
    };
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
    // a la capa superior del navegador: si no, queda tapat per les fitxes obertes (dialog)
    if (el.showPopover) {
      el.popover = 'manual';
      try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch (e) { /* navegador antic */ }
    }
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      el.classList.remove('show');
      try { if (el.hidePopover) el.hidePopover(); } catch (e) { /* ja tancat */ }
    }, Math.max(2200, String(msg).length * 55));
  }

  /* Registros "planos" (una fila por especie y salida) */
  function flatRecords() {
    const out = [];
    state.outings.forEach(o => {
      const { y, m } = parseDate(o.date);
      o.items.forEach(it => out.push({
        outingId: o.id, date: o.date, y, m,
        locationId: o.locationId, speciesId: it.speciesId,
        weight: +it.weight || 0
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
      case 'campaignYear': return campaignYearOf(r.y, r.m);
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
      case 'location': { const l = locationById(key); return l ? l.name : noLocLabel(); }
      case 'area': return key || t('common.noArea');
      case 'season': return t('season.' + key);
      case 'month': return MONTHS[state.lang][+key - 1];
      case 'edibility': return t('ed.' + key);
      case 'campaign': {
        if (key === NO_CAMPAIGN) return t('season.none');
        const c = campaigns().find(x => x.id === key);
        return c ? c.name : '?';
      }
      case 'campaignYear': {
        if (key === NO_CAMPAIGN) return t('season.none');
        const [id, sy] = key.split('|');
        const c = campaigns().find(x => x.id === id);
        if (!c) return '?';
        return `${c.name} ${+c.start > +c.end ? `${sy}-${String((+sy + 1) % 100).padStart(2, '0')}` : sy}`;
      }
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
      map.set(key, (map.get(key) || 0) + r.weight * wFactor());
    }
  }

  /* Asignación de colores fija por entidad (según totales globales, no filtrados) */
  function colorAssign(dim) {
    const all = flatRecords();
    const totals = new Map();
    all.forEach(r => { const k = dimKey(r, dim); totals.set(k, (totals.get(k) || 0) + r.weight + 1e-6); });
    let keys = Array.from(totals.keys());
    if (ORDERED_DIMS[dim] && keys.length <= 8) {
      keys.sort((a, b) => ORDERED_DIMS[dim].indexOf(a) - ORDERED_DIMS[dim].indexOf(b));
    } else if ((dim === 'campaign' || dim === 'campaignYear') && keys.length <= 8) {
      keys.sort(cmpCampaignKeys(dim));
    } else if (dim === 'year' && keys.length <= 8) {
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
    if (dim === 'campaign') {
      if (!fillZeros) return keys.slice().sort(cmpCampaignKeys(dim));
      return campaigns().map(c => c.id).concat(keys.includes(NO_CAMPAIGN) ? [NO_CAMPAIGN] : []);
    }
    if (dim === 'campaignYear') return keys.slice().sort(cmpCampaignKeys(dim));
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
      const fill = (type === 'bar' || type === 'line') && !!(ORDERED_DIMS[dim] || dim === 'year' || dim === 'campaign');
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
    const fill = (type === 'bar' || type === 'line') && !!(ORDERED_DIMS[dim] || dim === 'year' || dim === 'campaign');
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
    const ready = mode === 'local' || mode === 'cloud';
    updateSyncIcon();
    $('#tabbar').hidden = !ready;
    $$('#tabbar button').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === state.tab);
      b.hidden = !!viewing && !['records', 'dashboard', 'catalog'].includes(b.dataset.tab);
    });
    $('#fab').hidden = !ready || !!viewing || !(state.tab === 'records' || state.tab === 'dashboard');
    const fb = $('#friendsBtn');
    fb.hidden = mode !== 'cloud';
    fb.classList.toggle('on', state.tab === 'friends');
    fb.setAttribute('aria-label', t('friends.title'));
    fb.title = t('friends.title');
    const badge = $('.fr-badge', fb);
    badge.textContent = inbox.length > 9 ? '9+' : String(inbox.length);
    badge.hidden = !inbox.length;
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
    if (mode === 'loading' || mode === 'login' || mode === 'error') {
      v.className = 'view view-auth';
      if (mode === 'loading') v.innerHTML = `<div class="loading"><div class="spinner"></div><p class="muted">${t('auth.loading')}</p></div>`;
      else if (mode === 'error') renderFatal(v);
      else renderLogin(v);
      return;
    }
    v.className = 'view view-' + state.tab;
    switch (state.tab) {
      case 'dashboard': renderDashboard(v); break;
      case 'catalog': renderCatalog(v); break;
      case 'settings': renderSettings(v); break;
      case 'plate': renderPlate(v); break;
      case 'friends': renderFriends(v); break;
      default: renderRecords(v);
    }
    updateInboxBanner();
  }
  /* Avís a dalt de qualsevol pantalla quan un amic t'ha enviat alguna cosa */
  function updateInboxBanner() {
    const old = $('#inboxBanner');
    if (old) old.remove();
    if (mode !== 'cloud' || viewing || state.tab === 'friends' || !inbox.length) return;
    const b = document.createElement('div');
    b.className = 'banner';
    b.id = 'inboxBanner';
    b.innerHTML = `<p>📥 ${inboxText(inbox)}</p><button class="btn small primary" type="button">${t('friends.see')}</button>`;
    $('button', b).onclick = () => go('friends');
    $('#view').prepend(b);
  }
  const inboxText = items => (items.length === 1
    ? t(items[0].type === 'location' ? 'friends.gotLocation' : 'friends.gotRecipe', { n: esc(items[0].fromName || items[0].fromEmail || '?') })
    : t('friends.gotMany', { n: items.length }));

  /* ------------------------------------------------------------------ */
  /* Vista: acceso (iniciar sesión / crear cuenta)                        */
  /* ------------------------------------------------------------------ */
  function authError(e) {
    const code = (e && e.code) || '';
    const key = 'auth.err.' + code.replace('auth/', '');
    const msg = t(key);
    return msg === key ? t('auth.err.generic') + (code ? ` (${code})` : '') : msg;
  }

  function renderLogin(v) {
    const signup = authMode === 'signup';
    v.innerHTML = `
      <section class="auth">
        <img src="icons/icon.svg" alt="" class="auth-logo">
        <h2>${t('app.title')}</h2>
        <p class="muted">${t('auth.subtitle')}</p>
        <form class="card pad" id="authForm" novalidate>
          <div class="seg tabs2">
            <button class="seg-btn ${!signup ? 'on' : ''}" data-am="signin" type="button">${t('auth.signin')}</button>
            <button class="seg-btn ${signup ? 'on' : ''}" data-am="signup" type="button">${t('auth.signup')}</button>
          </div>
          ${signup ? `<label class="f"><span>${t('auth.name')}</span><input name="name" autocomplete="name"></label>` : ''}
          <label class="f"><span>${t('auth.email')}</span><input name="email" type="email" autocomplete="email" inputmode="email" required></label>
          <label class="f"><span>${t('auth.password')}</span><input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="6" required></label>
          ${signup ? `<p class="muted small">${t('auth.passwordHint')}</p>` : ''}
          <p class="err" id="authErr" hidden></p>
          <button class="btn primary block" type="submit" id="authOk">${signup ? t('auth.signupBtn') : t('auth.signinBtn')}</button>
          ${!signup ? `<button class="btn ghost block small" type="button" id="forgot">${t('auth.forgot')}</button>` : ''}
        </form>
        <div class="or"><span>${t('auth.or')}</span></div>
        <button class="btn ghost block google" type="button" id="google">
          <svg viewBox="0 0 24 24" aria-hidden="true" class="g-logo"><path fill="#4285F4" stroke="none" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" stroke="none" d="M12 23c3 0 5.5-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" stroke="none" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.2a11 11 0 0 0 0 9.8z"/><path fill="#EA4335" stroke="none" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>
          ${t('auth.google')}
        </button>
      </section>`;
    const form = $('#authForm', v);
    const err = $('#authErr', v);
    const fail = e => { err.textContent = typeof e === 'string' ? e : authError(e); err.hidden = false; $('#authOk', v).disabled = false; };
    $$('[data-am]', v).forEach(b => b.onclick = () => { authMode = b.dataset.am; render(); });
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      err.hidden = true;
      const email = form.email.value.trim(), pw = form.password.value;
      if (!email || !pw) return fail(t('auth.err.missing-fields'));
      $('#authOk', v).disabled = true;
      try {
        if (signup) await cloud.signUp(form.name.value.trim(), email, pw);
        else await cloud.signIn(email, pw);
      } catch (e) { fail(e); }
    });
    if (!signup) $('#forgot', v).onclick = async () => {
      const email = form.email.value.trim();
      if (!email) return fail(t('auth.err.need-email'));
      try { await cloud.reset(email); toast(t('auth.resetSent')); } catch (e) { fail(e); }
    };
    $('#google', v).onclick = async () => {
      err.hidden = true;
      try { await cloud.google(); } catch (e) { if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') fail(e); }
    };
  }

  function renderFatal(v) {
    v.innerHTML = `<section class="empty"><h2>${t('auth.fatalTitle')}</h2><p>${t('auth.fatalText')}</p>
      <p class="muted small">${esc(fatalMsg)}</p>
      <button class="btn primary" type="button" id="retry">${t('auth.retry')}</button></section>`;
    $('#retry', v).onclick = () => location.reload();
  }

  /* ------------------------------------------------------------------ */
  /* Vista: salidas                                                       */
  /* ------------------------------------------------------------------ */
  const BACKUP_DAYS = 30;
  const needsBackup = () => mode === 'local' && state.outings.length > 0 && Date.now() - (state.lastBackup || 0) > BACKUP_DAYS * 864e5;

  function renderRecords(v) {
    const outings = state.outings.slice().sort((a, b) => b.date.localeCompare(a.date));
    if (!outings.length) {
      v.innerHTML = peopleChipsHTML() + (viewing
        ? `<section class="empty"><p>${t('share.emptyFriend', { n: esc(personName(viewing)) })}</p></section>`
        : `
        <section class="empty">
          <div class="empty-illu" aria-hidden="true"><img src="icons/icon.svg" alt=""></div>
          <h2>${t('records.empty.title')}</h2>
          <p>${t('records.empty.text')}</p>
        </section>`);
      wirePeople(v);
      return;
    }
    const years = Array.from(new Set(outings.map(o => o.date.slice(0, 4)))).sort().reverse();
    if (state.recYear && !years.includes(state.recYear)) state.recYear = '';
    const shown = state.recYear ? outings.filter(o => o.date.startsWith(state.recYear)) : outings;

    let html = peopleChipsHTML();
    html += needsBackup() ? `<div class="banner"><p>💾 ${t('backup.reminder')}</p><button class="btn small primary" id="backupNow" type="button">${t('backup.now')}</button></div>` : '';
    html += `<div class="chips" role="tablist">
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
      const kg = o.items.reduce((a, i) => a + (+i.weight || 0), 0);
      html += `<button class="card outing" data-id="${o.id}" type="button">
        <div class="outing-top">
          <span class="outing-date">${fmtDate(o.date)}</span>
          <span class="outing-tot">${kg ? fmtW(kg) : ''}</span>
        </div>
        <div class="outing-loc">${esc(loc ? loc.name : noLocLabel())}${loc && loc.area ? ` <span class="muted">· ${esc(loc.area)}</span>` : ''}</div>
        <div class="tags">${o.items.map(i => `<span class="tag">${esc(spName(speciesById(i.speciesId)))}${i.weight ? ` <b>${fmtW(i.weight)}</b>` : ''}</span>`).join('')}</div>
        ${o.notes ? `<div class="outing-notes">${esc(o.notes)}</div>` : ''}
      </button>`;
    });
    v.innerHTML = html;
    $$('.chip[data-year]', v).forEach(b => b.onclick = () => { state.recYear = b.dataset.year; save(); render(); });
    if ($('#backupNow', v)) $('#backupNow', v).onclick = () => { exportJSON(); render(); };
    $$('.outing', v).forEach(b => b.onclick = () => (viewing ? openOutingReadOnly(b.dataset.id) : openOuting(b.dataset.id)));
    wirePeople(v);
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
  /*
   * Finestra de confirmació pròpia (substitueix window.confirm). Retorna una promesa amb true/false.
   * Per defecte és per eliminar: títol «Estàs segur que vols eliminar?» i botó «Elimina».
   */
  function confirmBox(msg, opts = {}) {
    const title = opts.title || t('common.confirmDeleteTitle');
    const ok = opts.ok || t('common.delete');
    const danger = opts.danger !== false;
    return new Promise(resolve => {
      const dlg = openSheet(title, `<p class="confirm-msg">${esc(msg)}</p>`,
        `<span class="spacer"></span>
         <button type="button" class="btn ghost" data-close>${esc(opts.cancel || t('common.cancel'))}</button>
         <button type="submit" class="btn ${danger ? 'danger-solid' : 'primary'}">${esc(ok)}</button>`);
      dlg.classList.add('confirm');
      let answered = false;
      $('form', dlg).addEventListener('submit', ev => { ev.preventDefault(); answered = true; dlg.close(); resolve(true); });
      dlg.addEventListener('close', () => { if (!answered) resolve(false); });
    });
  }

  /* ---------- Salida (nueva / editar) ---------- */
  function openOuting(id) {
    const existing = id ? state.outings.find(o => o.id === id) : null;
    const o = existing ? JSON.parse(JSON.stringify(existing)) : {
      id: uid(), date: todayISO(), locationId: state.lastLocationId || '', notes: '', items: [{ speciesId: '', weight: '' }]
    };
    if (!o.items.length) o.items.push({ speciesId: '', weight: '' });

    const locOptions = () => `<option value="">${t('outing.chooseLocation')}</option>` +
      sortedLocations().map(l => `<option value="${l.id}" ${l.id === o.locationId ? 'selected' : ''}>${esc(l.name)}${l.area ? ' · ' + esc(l.area) : ''}</option>`).join('');
    const usedIds = o.items.map(i => i.speciesId);
    const spOptions = sel => `<option value="">${t('outing.chooseSpecies')}</option>` +
      sortedSpecies(false, usedIds).map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(spName(s))}</option>`).join('');
    const rowHTML = it => `
      <div class="item-row">
        <label class="f grow"><span>${t('outing.species')}</span><select name="sp">${spOptions(it.speciesId)}</select></label>
        <div class="item-nums">
          <label class="f"><span>${t('outing.weight')}</span><input name="weight" type="number" inputmode="decimal" min="0" step="${wUnit() === 'g' ? '1' : '0.01'}" value="${!(+it.weight) ? '' : +(it.weight * wFactor()).toFixed(3)}"></label>
          <button type="button" class="icon-btn rm-row" aria-label="${t('outing.removeRow')}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg></button>
        </div>
      </div>`;

    const body = `
      <label class="f"><span>${t('outing.date')}</span><input name="date" type="date" value="${o.date}" required></label>
      <div class="f">
        <span>${t('outing.location')}</span>
        <select name="loc">${locOptions()}</select>
        <div class="row-inline loc-actions">
          <button type="button" class="btn small ghost" id="hereBtn">${t('outing.here')}</button>
          <button type="button" class="btn small ghost" id="photoLocBtn">${t('photo.btn')}</button>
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

    const wireRows = () => $$('.rm-row', items).forEach(b => b.onclick = async () => {
      const row = b.closest('.item-row');
      const sp = speciesById($('select', row).value);
      const hasData = !!(sp || $('[name=weight]', row).value);
      if (hasData && !(await confirmBox(t('outing.removeRowConfirm', { n: sp ? spName(sp) : t('outing.species').toLowerCase() })))) return;
      if ($$('.item-row', items).length > 1) row.remove();
      else $$('input,select', row).forEach(i => (i.value = ''));
    });
    wireRows();
    $('#addRow', dlg).onclick = () => {
      items.insertAdjacentHTML('beforeend', rowHTML({ speciesId: '', weight: '' }));
      wireRows();
      $$('.item-row select', items).pop().focus();
    };
    let createdLocation = null;   // ubicació creada des d'aquest formulari
    const useLocation = loc => {
      if (!state.outings.some(x => x.locationId === loc.id) && !existing) createdLocation = loc;
      o.locationId = loc.id;
      form.loc.innerHTML = locOptions();
      form.loc.value = loc.id;
    };
    $('#newLocBtn', dlg).onclick = () => openLocation(null, useLocation);
    $('#photoLocBtn', dlg).onclick = () => addLocationFromPhoto(useLocation);
    $('#hereBtn', dlg).onclick = async () => {
      let p;
      try { p = await getPosition(); } catch (e) { gpsFail(e); return; }
      const near = nearestLocation(p.lat, p.lng, NEAR_M);
      if (near) { useLocation(near.loc); toast(t('location.nearbySelected', { n: near.loc.name, d: Math.round(near.d) })); return; }
      openLocation(null, useLocation, { lat: p.lat.toFixed(5), lng: p.lng.toFixed(5) });
    };
    if (existing) $('#del', dlg).onclick = async () => {
      const loc = locationById(o.locationId);
      if (!(await confirmBox(t('outing.deleteConfirm', { d: fmtDateLong(o.date), l: loc ? loc.name : noLocLabel() })))) return;
      state.outings = state.outings.filter(x => x.id !== o.id);
      save(); dlg.close(); toast(t('common.deleted')); render();
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const err = $('#err', dlg);
      const date = form.date.value;
      const loc = form.loc.value;
      const all = $$('.item-row', items).map(r => ({
        speciesId: $('select', r).value,
        weight: $('[name=weight]', r).value === '' ? 0 : Math.max(0, +(+$('[name=weight]', r).value / wFactor()).toFixed(4))
      }));
      const rows = all.filter(r => r.speciesId && r.weight > 0);
      const fail = m => { err.textContent = m; err.hidden = false; };
      const noMushrooms = !all.some(r => r.speciesId || r.weight > 0);
      // Ubicació nova sense cap bolet: es queda la ubicació al catàleg i no es crea la sortida
      if (!existing && noMushrooms && createdLocation && loc === createdLocation.id) {
        dlg.close(); toast(t('outing.locSavedNoOuting', { n: createdLocation.name })); render();
        return;
      }
      if (!date) return fail(t('outing.errDate'));
      if (!loc) return fail(t('outing.errLocation'));
      if (all.some(r => r.speciesId && !(r.weight > 0))) return fail(t('outing.errWeight'));
      if (!rows.length) return fail(t('outing.errRows'));
      const rec = { id: o.id, date, locationId: loc, notes: form.notes.value.trim(), items: rows };
      const idx = state.outings.findIndex(x => x.id === o.id);
      if (idx >= 0) state.outings[idx] = rec; else state.outings.push(rec);
      state.lastLocationId = loc;
      save(); dlg.close(); toast(t('common.saved')); render();
    });
  }

  /* ---------- Catálogo: elegir qué especies se muestran ---------- */
  function openCatalogSpeciesPicker() {
    const collected = new Set(flatRecords().map(r => r.speciesId));
    const byName = (a, b) => spName(a).localeCompare(spName(b), locale());
    const mine = state.species.filter(s => collected.has(s.id)).sort(byName);
    const others = state.species.filter(s => !collected.has(s.id)).sort(byName);
    const item = s => `<li data-q="${esc((s.es + ' ' + s.ca + ' ' + s.sci).toLowerCase())}"><label class="pick-item">
        <input type="checkbox" value="${esc(s.id)}" ${s.hidden ? '' : 'checked'}>
        ${thumbHTML(s, 'sm')}
        <span class="li-main"><span class="li-title">${esc(spName(s))}</span>
          <span class="li-sub">${s.sci ? `<i>${esc(s.sci)}</i>` : ''}</span></span>
      </label></li>`;
    const body = `
      <p class="muted small">${t('catalog.pickHint')}</p>
      <div class="row-inline">
        <button type="button" class="btn small ghost" data-quick="mine">${t('catalog.quickMine')}</button>
        <button type="button" class="btn small ghost" data-quick="all">${t('catalog.quickAll')}</button>
        <button type="button" class="btn small ghost" data-quick="none">${t('catalog.quickNone')}</button>
      </div>
      <input type="search" id="cpSearch" placeholder="${t('common.search')}" class="pk-search">
      ${mine.length ? `<h4 class="pick-group">${t('catalog.groupMine')}</h4><ul class="list pick-list">${mine.map(item).join('')}</ul>` : ''}
      <h4 class="pick-group">${mine.length ? t('catalog.groupOthers') : t('catalog.groupAll')}</h4>
      <ul class="list pick-list">${others.map(item).join('')}</ul>`;
    const foot = `<span class="muted small" id="cpCount"></span><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(t('catalog.pickerTitle'), body, foot);
    const boxes = $$('input[type=checkbox]', dlg);
    const count = () => { $('#cpCount', dlg).textContent = `${boxes.filter(b => b.checked).length}/${boxes.length}`; };
    boxes.forEach(b => b.onchange = count);
    count();
    $$('[data-quick]', dlg).forEach(b => b.onclick = () => {
      const q = b.dataset.quick;
      boxes.forEach(x => { x.checked = q === 'all' || (q === 'mine' && collected.has(x.value)); });
      count();
    });
    $('#cpSearch', dlg).oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      $$('.pick-list li', dlg).forEach(li => { li.hidden = q && !li.dataset.q.includes(q); });
      $$('.pick-group', dlg).forEach(h => { const ul = h.nextElementSibling; h.hidden = !!q && ![...ul.children].some(li => !li.hidden); });
    };
    $('form', dlg).addEventListener('submit', ev => {
      ev.preventDefault();
      const on = new Set(boxes.filter(b => b.checked).map(b => b.value));
      state.species = state.species.map(s => (s.hidden === !on.has(s.id) ? s : { ...s, hidden: !on.has(s.id) }));
      save(); dlg.close(); toast(t('common.saved')); render();
    });
    loadThumbs(dlg);
  }

  /* ---------- Ubicación ---------- */
  function openLocation(id, onSaved, prefill) {
    const existing = id ? locationById(id) : null;
    const l = existing ? { ...existing } : { id: uid(), name: '', area: '', lat: '', lng: '', ...(prefill || {}) };
    const used = existing && state.outings.some(o => o.locationId === id);
    const body = `
      <label class="f"><span>${t('location.name')}</span><input name="name" value="${esc(l.name)}" placeholder="${t('location.namePh')}" required>
        <small class="muted geo-note" id="geoNote" hidden></small></label>
      <label class="f"><span>${t('location.area')} <i class="muted">(${t('common.optional')})</i></span><input name="area" value="${esc(l.area || '')}" placeholder="${t('location.areaPh')}" list="areaList"></label>
      <datalist id="areaList">${Array.from(new Set(state.locations.map(x => x.area).filter(Boolean))).map(a => `<option value="${esc(a)}">`).join('')}</datalist>
      <div class="f"><span>${t('location.coords')} <i class="muted">(${t('common.optional')})</i></span>
        <div class="map-search" role="search">
          <input type="search" id="mapQ" placeholder="${t('location.searchPh')}" autocomplete="off" enterkeyhint="search">
          <button type="button" class="btn small primary" id="mapGo">${t('location.search')}</button>
        </div>
        <ul class="list map-results" id="mapResults" hidden></ul>
        <div id="locMap" class="mini-map" role="application" aria-label="${t('dash.viewMap')}"></div>
        <small class="muted">${t('location.mapHint')}</small>
        <div class="row-inline">
          <input name="lat" type="number" step="any" inputmode="decimal" placeholder="Lat" value="${esc(l.lat)}">
          <input name="lng" type="number" step="any" inputmode="decimal" placeholder="Lng" value="${esc(l.lng)}">
        </div>
        <div class="row-inline">
          <button type="button" class="btn small ghost" id="gps">📍 ${t('location.gps')}</button>
          <button type="button" class="btn small ghost" id="photoCoords">${t('photo.btn')}</button>
          <button type="button" class="btn small ghost" id="clearCoords">${t('location.clearCoords')}</button>
          <a class="btn small ghost" id="gmaps" target="_blank" rel="noopener" hidden>${t('location.openMap')}</a>
        </div>
      </div>
      ${existing && mode === 'cloud' ? `<button type="button" class="btn ghost block" id="shareLoc">${t('friends.shareBtn')}</button>` : ''}
      <p class="err" id="err" hidden></p>`;
    const foot = `
      ${existing ? `<button type="button" class="btn danger ghost" id="del">${t('common.delete')}</button>` : ''}
      <span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('location.edit') : t('location.new'), body, foot);
    const form = $('form', dlg);

    // --- mapa sincronitzat amb les coordenades
    let map = null, marker = null;
    const getLL = () => {
      const a = parseFloat(form.lat.value), b = parseFloat(form.lng.value);
      return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null;
    };
    const updateLink = () => {
      const ll = getLL(), a = $('#gmaps', dlg);
      a.hidden = !ll;
      if (ll) a.href = `https://www.google.com/maps?q=${ll[0]},${ll[1]}`;
    };
    const placeMarker = pan => {
      if (!map) return;
      const ll = getLL();
      if (!ll) { if (marker) { marker.remove(); marker = null; } return; }
      if (!marker) {
        marker = window.L.marker(ll, { draggable: true, icon: pinIcon(), autoPan: true }).addTo(map);
        marker.on('dragend', () => { const p = marker.getLatLng(); setPoint(p.lat, p.lng, false); });
      } else marker.setLatLng(ll);
      if (pan) map.setView(ll, Math.max(map.getZoom(), 14));
    };
    const setPoint = (lat, lng, pan) => {
      form.lat.value = (+lat).toFixed(5);
      form.lng.value = (+lng).toFixed(5);
      placeMarker(pan);
      updateLink();
      suggestSoon();
    };
    // --- suggeriment automàtic de nom i zona
    const auto = { name: '', area: '', prov: '' };   // valors que hem omplert nosaltres (prov = nom provisional)
    const canFill = f => !form[f].value.trim() || form[f].value === auto[f];
    const fill = (f, v) => { if (v && canFill(f)) { form[f].value = v; auto[f] = v; } };
    const note = (txt) => { const n = $('#geoNote', dlg); n.textContent = txt || ''; n.hidden = !txt; };
    let geoT = null, geoSeq = 0;
    const suggestSoon = () => {
      clearTimeout(geoT);
      geoT = setTimeout(async () => {
        const ll = getLL();
        if (!ll || !dlg.open || (!canFill('name') && !canFill('area'))) return;
        const seq = ++geoSeq;
        // sense connexió o sense permís: zona de la meva ubicació més propera (no s'envia res)
        const near = nearestLocation(ll[0], ll[1], 15000);
        if (near && near.loc.area) fill('area', near.loc.area);
        // nom provisional perquè es pugui desar de seguida (sense cobertura); quan n'hi hagi
        // es canvia pel nom del lloc segons el mapa
        if (!existing && canFill('name')) { fill('name', uniqueLocName(provisionalName(), l.id)); auto.prov = form.name.value; }
        if (state.geoSuggest === false) return;
        const provNote = () => note(auto.prov && form.name.value === auto.prov ? t('location.provNote') : '');
        if (!navigator.onLine) { provNote(); return; }
        note(t('location.suggesting'));
        const sug = await suggestPlace(ll[0], ll[1]);
        if (seq !== geoSeq || !dlg.open) return;
        if (sug && (sug.name || sug.area)) {
          fill('name', uniqueLocName(sug.name, l.id));
          fill('area', sug.area);
          note(t('location.suggested'));
        } else provNote();
      }, 700);
    };
    loadLeaflet().then(L => {
      if (!dlg.open) return;
      map = L.map($('#locMap', dlg));
      addTiles(L, map);
      const others = state.locations.filter(x => x.id !== l.id && hasCoords(x));
      others.forEach(x => L.circleMarker([+x.lat, +x.lng], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#898781', fillOpacity: 0.85 })
        .addTo(map).bindTooltip(esc(x.name)));
      const ll = getLL();
      if (ll) map.setView(ll, 14);
      else if (others.length) map.fitBounds(others.map(x => [+x.lat, +x.lng]), { padding: [24, 24], maxZoom: 12 });
      else map.setView([41.7, 1.8], 7);
      placeMarker(false);
      map.on('click', e => setPoint(e.latlng.lat, e.latlng.lng, false));
      setTimeout(() => map && map.invalidateSize(), 200);
    }).catch(() => { const el = $('#locMap', dlg); el.classList.add('map-err'); el.innerHTML = `<p class="muted">${t('dash.mapLoadErr')}</p>`; });
    dlg.addEventListener('close', () => { if (map) { map.remove(); map = null; } });
    [form.lat, form.lng].forEach(i => i.addEventListener('input', () => { placeMarker(true); updateLink(); suggestSoon(); }));
    $('#gps', dlg).onclick = async () => {
      try { const p = await getPosition(); setPoint(p.lat, p.lng, true); }
      catch (e) { gpsFail(e); }
    };
    $('#photoCoords', dlg).onclick = () => openPhotoCoords(r => {
      if (r.search) { q.value = r.search; qTouched = true; runSearch(); return; }
      if (r.name && canFill('name')) form.name.value = uniqueLocName(r.name, l.id);
      setPoint(r.lat, r.lng, true);
    });
    $('#clearCoords', dlg).onclick = async () => {
      if (!getLL() || !(await confirmBox(t('location.clearCoordsConfirm')))) return;
      form.lat.value = ''; form.lng.value = ''; placeMarker(false); updateLink();
    };
    updateLink();
    if (!existing && getLL()) suggestSoon();
    if ($('#shareLoc', dlg)) $('#shareLoc', dlg).onclick = () => shareWithFriends({ type: 'location', data: { name: l.name, area: l.area || '', lat: l.lat || '', lng: l.lng || '' } }, l.name);

    // --- cercar un lloc pel nom (OpenStreetMap)
    const q = $('#mapQ', dlg), results = $('#mapResults', dlg);
    let qTouched = false;
    const mirror = () => {   // el cercador s'omple amb el nom i la zona mentre no l'hagis tocat
      if (qTouched) return;
      q.value = [form.name.value.trim(), form.area.value.trim()].filter(Boolean).join(', ');
    };
    q.addEventListener('input', () => { qTouched = true; });
    form.name.addEventListener('input', mirror);
    form.area.addEventListener('input', mirror);
    if (!getLL()) mirror();
    const runSearch = async () => {
      const text = q.value.trim();
      if (!text) { q.focus(); return; }
      results.hidden = false;
      results.innerHTML = `<li class="muted small pad-li">${t('location.searching')}</li>`;
      let list;
      try { list = await searchPlaces(text, map); }
      catch (e) { results.innerHTML = `<li class="muted small pad-li">${t('location.searchErr')}</li>`; return; }
      if (!dlg.open) return;
      if (!list.length) { results.innerHTML = `<li class="muted small pad-li">${t('location.noResults')}</li>`; return; }
      results.innerHTML = list.map((r, i) => `<li><button type="button" class="list-item" data-res="${i}">
          <span class="pin" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></span>
          <span class="li-main"><span class="li-title">${esc(r.name)}</span><span class="li-sub">${esc(r.sub)}</span></span>
        </button></li>`).join('');
      $$('[data-res]', results).forEach(b => b.onclick = () => {
        const r = list[+b.dataset.res];
        // nom i zona del lloc triat, només als camps buits o encara suggerits
        if (canFill('name')) { form.name.value = uniqueLocName(r.name, l.id); auto.name = ''; }
        if (r.area && canFill('area')) { form.area.value = r.area; auto.area = ''; }
        clearTimeout(geoT); geoSeq++;          // no cal el suggeriment per coordenades
        form.lat.value = (+r.lat).toFixed(5);
        form.lng.value = (+r.lng).toFixed(5);
        placeMarker(false);
        if (map) map.setView([+r.lat, +r.lng], r.zoom);
        updateLink();
        note('');
        results.hidden = true;
      });
    };
    $('#mapGo', dlg).onclick = runSearch;
    if (prefill && prefill.search) { q.value = prefill.search; qTouched = true; runSearch(); }
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });

    if (existing) $('#del', dlg).onclick = async () => {
      if (await deleteLocation(id)) dlg.close();
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const name = form.name.value.trim();
      if (!name) { const e = $('#err', dlg); e.textContent = t('location.errName'); e.hidden = false; return; }
      const ll = getLL();
      const rec = { id: l.id, name, area: form.area.value.trim(), lat: ll ? form.lat.value : '', lng: ll ? form.lng.value : '' };
      // nom provisional (sense cobertura): es canviarà sol pel nom del lloc quan hi hagi connexió
      if (ll && state.geoSuggest !== false && ((auto.prov && name === auto.prov) || (l.pendingName && name === l.name))) rec.pendingName = true;
      const idx = state.locations.findIndex(x => x.id === l.id);
      if (idx >= 0) state.locations[idx] = rec; else state.locations.push(rec);
      save(); dlg.close(); toast(t('common.saved'));
      if (onSaved) onSaved(rec); else render();
    });
  }

  /* ---------- Nom i zona a partir de les coordenades (OpenStreetMap / Nominatim) ---------- */
  // S'envia només una posició aproximada (3 decimals ≈ 100 m), com a màxim 1 consulta per segon, i es desa a la memòria.
  const geoCache = new Map();
  let geoLast = 0;
  async function suggestPlace(lat, lng) {
    const la = (+lat).toFixed(3), lo = (+lng).toFixed(3);
    const key = `${state.lang}:${la},${lo}`;
    if (geoCache.has(key)) return geoCache.get(key);
    if (!navigator.onLine) return null;
    const waitMs = Math.max(0, geoLast + 1100 - Date.now());
    if (waitMs) await new Promise(r => setTimeout(r, waitMs));
    geoLast = Date.now();
    try {
      const q = new URLSearchParams({ format: 'jsonv2', lat: la, lon: lo, zoom: '14', addressdetails: '1', 'accept-language': state.lang });
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);   // amb poca cobertura no s'espera més
      const r = await fetch('https://nominatim.openstreetmap.org/reverse?' + q, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
      if (!r.ok) return null;
      const j = await r.json();
      const a = (j && j.address) || {};
      // lloc més proper: primer els petits (mas, paratge, veïnat), després el poble
      const small = a.isolated_dwelling || a.locality || a.hamlet || a.neighbourhood || a.quarter || '';
      const town = a.village || a.town || a.city || a.municipality || '';
      const res = {
        name: small || (town ? t('location.nearPlace', { n: town }) : ''),
        area: a.county || a.state_district || a.province || ''
      };
      geoCache.set(key, res);
      return res;
    } catch (e) { return null; }   // sense connexió
  }
  /* Cerca de llocs pel nom (Nominatim). Prioritza la zona que es veu al mapa i la península. */
  async function searchPlaces(text, map) {
    const waitMs = Math.max(0, geoLast + 1100 - Date.now());
    if (waitMs) await new Promise(r => setTimeout(r, waitMs));
    geoLast = Date.now();
    const p = { format: 'jsonv2', q: text, limit: '8', addressdetails: '1', countrycodes: 'es,ad,fr,pt', 'accept-language': state.lang };
    if (map) {
      const b = map.getBounds().pad(2);
      p.viewbox = [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].map(x => x.toFixed(3)).join(',');
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);   // si triga massa, es mostra l'error
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams(p), { signal: ctrl.signal }).finally(() => clearTimeout(timer));
    if (!r.ok) throw new Error('search');
    const list = await r.json();
    return list.map(x => {
      const a = x.address || {};
      const name = x.name || (x.display_name || '').split(',')[0];
      const town = a.village || a.town || a.city || a.municipality || '';
      const area = a.county || a.state_district || a.province || '';
      const zoom = ['peak', 'hamlet', 'isolated_dwelling', 'locality', 'wood', 'forest', 'spring', 'saddle'].includes(x.type) ? 15
        : ['village', 'town', 'suburb'].includes(x.type) ? 13 : 11;
      return { name, area, lat: x.lat, lng: x.lon, zoom, sub: [x.type && t('place.' + x.type) !== 'place.' + x.type ? t('place.' + x.type) : '', town !== name ? town : '', area].filter(Boolean).join(' · ') };
    });
  }
  function provisionalName() {
    const d = new Date();
    return t('location.provName', {
      d: d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }),
      h: d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })
    });
  }
  /* Ubicacions desades sense cobertura amb nom provisional: quan torna la connexió, nom i zona segons el mapa */
  let fixingNames = false;
  async function fixPendingNames() {
    if (fixingNames || viewing || !['local', 'cloud'].includes(mode) || state.geoSuggest === false || !navigator.onLine) return;
    const st = state;
    const list = st.locations.filter(l => l.pendingName && hasCoords(l));
    if (!list.length) return;
    fixingNames = true;
    let changed = 0;
    try {
      for (const l of list) {
        const sug = await suggestPlace(l.lat, l.lng);
        if (state !== st || viewing) return;           // ha canviat l'usuari o la vista
        if (!sug) break;                                 // encara sense connexió
        const cur = st.locations.find(x => x.id === l.id);
        if (!cur || !cur.pendingName || cur.name !== l.name) continue;   // l'has canviat mentrestant
        const upd = { ...cur };
        delete upd.pendingName;
        if (sug.name) upd.name = uniqueLocName(sug.name, cur.id);
        if (!upd.area && sug.area) upd.area = sug.area;
        st.locations = st.locations.map(x => (x.id === cur.id ? upd : x));
        changed++;
      }
    } finally { fixingNames = false; }
    if (changed && state === st && !viewing) {
      save();
      toast(t(changed === 1 ? 'location.namesFixed1' : 'location.namesFixed', { n: changed }));
      if (['catalog', 'records'].includes(state.tab) && !document.querySelector('dialog[open]')) render();
    }
  }
  window.addEventListener('online', () => setTimeout(fixPendingNames, 2000));
  function uniqueLocName(name, selfId) {
    if (!name) return '';
    const taken = new Set(state.locations.filter(x => x.id !== selfId).map(x => x.name.trim().toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; i < 100; i++) { const c = `${name} (${i})`; if (!taken.has(c.toLowerCase())) return c; }
    return name;
  }

  /* Elimina una ubicació (amb confirmació). Les sortides que la feien servir queden sense ubicació. */
  async function deleteLocation(id) {
    const l = locationById(id);
    if (!l) return false;
    const n = state.outings.filter(o => o.locationId === id).length;
    const msg = n ? t('location.deleteUsed', { n: l.name, c: n }) : t('location.deleteConfirm', { n: l.name });
    if (!(await confirmBox(msg))) return false;
    state.locations = state.locations.filter(x => x.id !== id);
    if (n) state.outings = state.outings.map(o => (o.locationId === id ? { ...o, locationId: '' } : o));
    if (state.dash.location === id) state.dash.location = '';
    if (state.lastLocationId === id) state.lastLocationId = '';
    save(); toast(t('common.deleted')); render();
    return true;
  }

  /* ---------- GPS i proximitat ---------- */
  /*
   * El GPS funciona sense cobertura mòbil (només fa servir els satèl·lits), però al bosc i sense dades
   * pot trigar uns minuts a trobar-los. Es mostra el progrés i la precisió, i es pot fer servir la
   * millor posició obtinguda fins al moment.
   */
  const GPS_GOOD_M = 25, GPS_MAX_MS = 180000;
  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject({ code: -1 }); return; }
      let best = null, done = false, watchId = null, tick = null;
      const t0 = Date.now();
      const dlg = openSheet(t('gps.title'), `
        <div class="gps-box">
          <div class="gps-anim" aria-hidden="true"><span></span></div>
          <p class="gps-state" id="gpsState" aria-live="polite">${t('gps.searching')}</p>
          <p class="muted small" id="gpsTime"></p>
          <p class="muted small">${t('gps.hint')}</p>
        </div>`,
        `<span class="spacer"></span>
         <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
         <button type="submit" class="btn primary" id="gpsUse" disabled>${t('gps.use')}</button>`);
      dlg.classList.add('confirm');
      const finish = (ok, val) => {
        if (done) return;
        done = true;
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        clearInterval(tick);
        if (dlg.open) dlg.close();
        if (ok) resolve(val); else reject(val);
      };
      const show = () => {
        if (done) return;
        $('#gpsTime', dlg).textContent = t('gps.elapsed', { s: Math.round((Date.now() - t0) / 1000) });
        if (best) {
          $('#gpsState', dlg).textContent = t('gps.accuracy', { m: Math.round(best.acc) });
          $('#gpsUse', dlg).disabled = false;
        }
        if (Date.now() - t0 > GPS_MAX_MS) { if (best) finish(true, best); else finish(false, { code: 3 }); }
      };
      tick = setInterval(show, 1000);
      $('form', dlg).addEventListener('submit', ev => { ev.preventDefault(); if (best) finish(true, best); });
      dlg.addEventListener('close', () => finish(false, { code: 'cancel' }));
      watchId = navigator.geolocation.watchPosition(p => {
        const fix = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 9999 };
        if (!best || fix.acc <= best.acc) best = fix;
        show();
        if (best.acc <= GPS_GOOD_M) setTimeout(() => finish(true, best), 700);
      }, e => {
        if (e.code === 1) finish(false, e);   // sense permís; si només tarda, es continua esperant
      }, { enableHighAccuracy: true, maximumAge: 30000, timeout: GPS_MAX_MS });
    });
  }
  const gpsErrText = e => (e && e.code === 'cancel' ? '' : t(e && e.code === 1 ? 'location.gpsDenied' : e && e.code === 3 ? 'gps.noSignal' : 'location.gpsErr'));
  const gpsFail = e => { const m = gpsErrText(e); if (m) toast(m); };
  function distanceM(lat1, lng1, lat2, lng2) {
    const R = 6371000, rad = x => x * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  function nearestLocation(lat, lng, maxM) {
    let best = null;
    state.locations.filter(hasCoords).forEach(l => {
      const d = distanceM(lat, lng, +l.lat, +l.lng);
      if (d <= maxM && (!best || d < best.d)) best = { loc: l, d };
    });
    return best;
  }
  const NEAR_M = 300;   // a menys d'aquesta distància es considera la mateixa ubicació

  /* Crea una ubicació on sóc ara (o proposa la que ja hi ha a prop) */
  async function addLocationHere(onSaved) {
    let p;
    try { p = await getPosition(); } catch (e) { gpsFail(e); return; }
    const near = nearestLocation(p.lat, p.lng, NEAR_M);
    if (near) { toast(t('location.nearbyExists', { n: near.loc.name })); openLocation(near.loc.id, onSaved); return; }
    openLocation(null, onSaved, { lat: p.lat.toFixed(5), lng: p.lng.toFixed(5) });
  }

  /* ---------- Ubicació des d'una foto (llibre, cartell, captura de Google Maps) ---------- */
  function addLocationFromPhoto(onSaved, file) {
    openPhotoCoords(r => openLocation(null, onSaved, r.search ? { search: r.search }
      : { lat: r.lat.toFixed(5), lng: r.lng.toFixed(5), name: uniqueLocName(r.name, null) }), file);
  }
  /* onPick rep { lat, lng, name } o bé { search } si només s'ha trobat el nom d'un lloc */
  function openPhotoCoords(onPick, file) {
    const body = `
      <p class="muted small">${t('photo.intro')}</p>
      <div class="row-inline photo-btns">
        <label class="btn primary grow">📷 ${t('photo.take')}<input type="file" accept="image/*" capture="environment" id="phCam"></label>
        <label class="btn ghost grow">🖼️ ${t('photo.pick')}<input type="file" accept="image/*" id="phPick"></label>
      </div>
      <div class="photo-wrap" id="phWrap" hidden><img id="phImg" class="photo-prev" alt="${t('photo.preview')}"><span class="photo-band" id="phBand" hidden></span></div>
      <p class="muted small" id="phTap" hidden>👆 ${t('photo.tap')}</p>
      <p class="small" id="phStatus" role="status" aria-live="polite" hidden></p>
      <label class="f"><span>${t('location.coords')}</span>
        <input name="coords" autocomplete="off" spellcheck="false" placeholder="42°07'32.1&quot;N 1°13'55.2&quot;E"></label>
      <p class="small photo-res" id="phRes" aria-live="polite"></p>
      <ul class="list" id="phList" hidden></ul>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary" id="phUse" disabled>${t('photo.use')}</button>`;
    const dlg = openSheet(t('photo.title'), body, foot);
    const form = $('form', dlg), img = $('#phImg', dlg), res = $('#phRes', dlg), use = $('#phUse', dlg), list = $('#phList', dlg);
    let cur = null, run = 0, seq = 0, url = '', place = '';   // place: nom llegit a la foto
    const say = m => { const p = $('#phStatus', dlg); p.textContent = m || ''; p.hidden = !m; };
    const show = r => {
      cur = r;
      use.disabled = !r;
      const far = r && !Coords.isNear(r);
      res.textContent = !r ? '' : `📍 ${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}${far ? ' · ⚠ ' + t('photo.far') : ''}`;
    };
    // el codi curt de Google Maps («46GJ+6Q Gavarra») necessita saber on és el poble
    const fromPlus = async p => {
      const mine = ++seq;
      let ref = null;
      if (p.code.indexOf('+') === 4) {
        if (!p.place) { show(null); res.textContent = t('photo.plusNoPlace'); return; }
        res.textContent = t('location.searching');
        try { const l = await searchPlaces(p.place); if (l.length) ref = { lat: +l[0].lat, lng: +l[0].lng }; } catch (e) { /* sense connexió */ }
        if (mine !== seq || !dlg.open) return;
      }
      const c = Coords.decodePlus(p.code, ref);
      show(c && { ...c, name: '' });
      if (!c) res.textContent = t('photo.plusErr', { n: p.place });
    };
    const readField = name => {
      seq++;
      const txt = form.coords.value, c = Coords.parse(txt)[0];
      if (c) { show({ ...c, name: c.name || name || '' }); return; }
      show(null);
      const p = Coords.plusCodes(txt)[0];
      if (p) fromPlus(p); else if (txt.trim()) res.textContent = t('photo.badText');
    };
    let typing = null;
    form.coords.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => readField(place), 500); });
    const setList = (items, onTap) => {
      list.hidden = !items.length;
      list.innerHTML = items.map((x, i) => `<li><button type="button" class="list-item" data-i="${i}"><span class="li-main"><span class="li-title">${esc(x)}</span></span></button></li>`).join('');
      $$('[data-i]', list).forEach(b => b.onclick = () => onTap(+b.dataset.i));
    };
    const done = r => { dlg.close(); onPick(r); };
    const read = async (file, focus) => {
      if (!file && !focus) return;
      const mine = ++run;
      form.coords.value = ''; place = ''; readField(''); setList([]);
      say('⏳ ' + t('photo.loading'));
      $('#phBand', dlg).hidden = !focus;
      if (file) {
        $('#phWrap', dlg).hidden = $('#phTap', dlg).hidden = true;
        // es copia a la memòria: el fitxer temporal de la càmera pot desaparèixer mentre es llegeix
        let buf = null;
        try { buf = await file.arrayBuffer(); } catch (e) { console.warn(e); }
        if (mine !== run || !dlg.open) return;
        if (!buf || !buf.byteLength) { say('⚠ ' + t('photo.cantOpen')); return; }
        const isHeic = /ftyp(hei|hev|mif1|msf1)/.test(String.fromCharCode(...new Uint8Array(buf.slice(4, 12))));
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob([buf], { type: file.type || 'image/jpeg' }));
        const ok = await new Promise(r => { img.onload = () => r(true); img.onerror = () => r(false); img.src = url; });
        if (mine !== run || !dlg.open) return;
        if (!ok) { say('⚠ ' + t(isHeic ? 'photo.heic' : 'photo.badImage')); return; }
        $('#phWrap', dlg).hidden = $('#phTap', dlg).hidden = false;
      }
      const stale = () => mine !== run || !dlg.open;
      let out;
      try { out = await Coords.readImage(url, { onStep: (i, n) => { if (!stale()) say('⏳ ' + t('photo.reading', { i, n })); }, cancelled: stale, focus }); }
      catch (e) {
        if (stale()) return;
        console.error(e);
        say('⚠ ' + t(e.message === 'image' ? 'photo.badImage' : e.message === 'ocr-load' ? 'photo.needNet' : 'photo.failed', { e: String(e.message || e).slice(0, 80) }));
        return;
      }
      if (!out || stale()) return;
      const found = out.coords.length ? out.coords : out.plus;
      if (found.length) {
        const pick = i => { form.coords.value = found[i].raw; place = found[i].name || ''; readField(place); };
        say('✓ ' + t(found.length > 1 ? 'photo.foundMany' : 'photo.found'));
        if (found.length > 1) setList(found.map(f => [f.name || f.place, f.raw].filter(Boolean).join(' · ')), pick);
        pick(0);
      } else if (out.lines.length) {
        say(t('photo.onlyNames'));
        setList(out.lines.slice(0, 8), i => done({ search: out.lines[i] }));
      } else say('⚠ ' + t('photo.nothing'));
    };
    ['#phCam', '#phPick'].forEach(k => {
      const inp = $(k, dlg);
      inp.onclick = () => { inp.value = ''; };       // permet tornar a triar la mateixa foto
      inp.onchange = () => read(inp.files[0]);
    });
    // tocar la foto on hi ha les coordenades: només es llegeix aquella franja, ampliada
    img.onclick = ev => {
      const b = img.getBoundingClientRect(), k = Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k, x = (ev.clientX - b.left - (b.width - w) / 2) / w, y = (ev.clientY - b.top - (b.height - h) / 2) / h;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const bh = Math.min(h, Math.max(w, h) * 0.2), band = $('#phBand', dlg);
      Object.assign(band.style, { left: (b.width - w) / 2 + 'px', width: w + 'px', height: bh + 'px', top: (b.height - h) / 2 + Math.min(h - bh, Math.max(0, y * h - bh / 2)) + 'px' });
      read(null, { x, y });
    };
    dlg.addEventListener('close', () => { run++; if (url) URL.revokeObjectURL(url); });
    form.addEventListener('submit', ev => { ev.preventDefault(); if (cur) done(cur); });
    if (file) read(file);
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
    if (canDelete) $('#del', dlg).onclick = async () => {
      if (!(await confirmBox(t('species.deleteConfirm', { n: spName(s) })))) return;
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
      (!f.campaign || campaignOf(r.y, r.m) === f.campaign) &&
      (!f.month || String(r.m) === f.month) &&
      (!f.location || r.locationId === f.location) &&
      (!f.species || r.speciesId === f.species));
  }

  function renderDashboard(v) {
    const all = flatRecords();
    if (!all.length) {
      v.innerHTML = peopleChipsHTML() + `<section class="empty"><h2>${t('dash.title')}</h2><p>${viewing ? t('share.emptyFriend', { n: esc(personName(viewing)) }) : t('dash.empty')}</p></section>`;
      wirePeople(v);
      return;
    }
    const f = state.dash;
    if (f.location && !locationById(f.location)) f.location = '';
    const mapView = state.dashView === 'map';
    const years = Array.from(new Set(all.map(r => String(r.y)))).sort().reverse();
    const usedSp = new Set(all.map(r => r.speciesId));
    const usedLoc = new Set(all.map(r => r.locationId));
    const sel = (name, label, opts, cur) => `
      <label class="f compact"><span>${label}</span><select data-filter="${name}">
        ${opts.map(([val, txt]) => `<option value="${esc(val)}" ${val === cur ? 'selected' : ''}>${esc(txt)}</option>`).join('')}
      </select></label>`;

    const recs = filteredRecords();
    const kg = recs.reduce((a, r) => a + r.weight, 0);
    const outings = new Set(recs.map(r => r.outingId)).size;
    const species = new Set(recs.map(r => r.speciesId)).size;

    v.innerHTML = peopleChipsHTML() + `
      <div class="seg tabs2">
        <button class="seg-btn ${!mapView ? 'on' : ''}" data-dv="charts" type="button">${t('dash.viewCharts')}</button>
        <button class="seg-btn ${mapView ? 'on' : ''}" data-dv="map" type="button">${t('dash.viewMap')}</button>
      </div>
      <div class="filters">
        ${sel('year', t('dim.year'), [['', t('common.all')], ...years.map(y => [y, y])], f.year)}
        ${sel('campaign', t('dim.campaign'), [['', t('common.allF')], ...campaigns().map(c => [c.id, c.name]), [NO_CAMPAIGN, t('season.none')]], f.campaign)}
        ${sel('month', t('dim.month'), [['', t('common.all')], ...MONTHS_LONG[state.lang].map((m, i) => [String(i + 1), m.charAt(0).toUpperCase() + m.slice(1)])], f.month)}
        ${sel('location', t('dim.location'), [['', t('common.allF')], ...sortedLocations().filter(l => usedLoc.has(l.id)).map(l => [l.id, l.name])], f.location)}
        ${sel('species', t('dim.species'), [['', t('common.allF')], ...sortedSpecies(true).filter(s => usedSp.has(s.id)).map(s => [s.id, spName(s)])], f.species)}
      </div>
      <section class="kpis">
        <div class="kpi hero"><span class="kpi-l">${t('dash.kpi.weight')}</span><span class="kpi-v">${fmtW(kg)}</span></div>
        <div class="kpi"><span class="kpi-l">${t('dash.kpi.outings')}</span><span class="kpi-v">${fmtInt(outings)}</span></div>
        <div class="kpi"><span class="kpi-l">${t('dash.kpi.species')}</span><span class="kpi-v">${fmtInt(species)}</span></div>
      </section>
      ${mapView ? '<div id="mapBox"></div>' : `
      ${viewing ? '' : `<div class="dash-top"><button class="btn ghost small" id="addChartTop" type="button">${t('dash.addChart')}</button></div>`}
      ${!state.widgets.length ? `<section class="card pad empty-charts"><p class="muted">${t('dash.noCharts')}</p></section>` : ''}
      <div id="widgets" class="widgets"></div>
      ${viewing ? '' : `<div class="dash-actions">
        <button class="btn primary block" id="addChart" type="button">${t('dash.addChart')}</button>
        <button class="btn ghost block small" id="resetCharts" type="button">${t('dash.resetCharts')}</button>
      </div>`}`}`;

    $$('[data-filter]', v).forEach(s => s.onchange = () => { state.dash[s.dataset.filter] = s.value; save(); renderDashboard(v); });
    $$('[data-dv]', v).forEach(b => b.onclick = () => { state.dashView = b.dataset.dv; save(); renderDashboard(v); });
    wirePeople(v);
    if (mapView) { renderMapView($('#mapBox', v), recs); return; }
    if (mapInstance) { mapInstance.remove(); mapInstance = null; }
    if (!viewing) $('#addChart', v).onclick = () => openWidget(null);
    if (!viewing) $('#addChartTop', v).onclick = () => openWidget(null);
    if (!viewing) $('#resetCharts', v).onclick = async () => {
      if (!(await confirmBox(t('dash.resetConfirm'), { title: t('common.confirmTitle'), ok: t('dash.resetOk') }))) return;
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
          ${viewing ? '' : `<button class="icon-btn" data-act="edit" type="button" aria-label="${t('common.edit')}" title="${t('common.edit')}">
            <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>
          </button>
          <button class="icon-btn" data-act="delete" type="button" aria-label="${t('dash.deleteChart')}" title="${t('dash.deleteChart')}">
            <svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg>
          </button>`}
        </header>
        <div class="widget-body"></div>`;
      wrap.appendChild(card);
      $('[data-act=table]', card).onclick = () => { w.asTable = !w.asTable; save(); renderDashboard(v); };
      if (!viewing) $('[data-act=edit]', card).onclick = () => openWidget(w.id);
      if (!viewing) $('[data-act=delete]', card).onclick = async () => {
        if (!(await confirmBox(t('dash.deleteChartConfirm', { n: widgetTitle(w) })))) return;
        state.widgets = state.widgets.filter(x => x.id !== w.id);
        save(); toast(t('common.deleted')); renderDashboard(v);
      };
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
    const w = existing ? { ...existing } : { id: 'w-' + uid(), type: 'bar', dim: 'species', breakdown: '', metric: 'weight', title: '' };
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
      $('#del', dlg).onclick = async () => {
        if (!(await confirmBox(t('dash.deleteChartConfirm', { n: widgetTitle(w) })))) return;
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
    if (catalogMap) { catalogMap.remove(); catalogMap = null; }
    if (viewing) { renderFriendCatalog(v); return; }
    const tab = state.catalogTab;
    const recs = flatRecords();
    let html = `<div class="seg tabs2">
      <button class="seg-btn ${tab === 'species' ? 'on' : ''}" data-ct="species" type="button">${t('catalog.species')}</button>
      <button class="seg-btn ${tab === 'locations' ? 'on' : ''}" data-ct="locations" type="button">${t('catalog.locations')}</button>
    </div>`;
    if (tab === 'species') {
      const picked = new Map();
      recs.forEach(r => picked.set(r.speciesId, (picked.get(r.speciesId) || 0) + r.weight));
      const other = state.lang === 'ca' ? 'es' : 'ca';
      const shown = sortedSpecies(false);
      html += `<div class="row-inline between">
        <input type="search" id="spSearch" placeholder="${t('common.search')}" class="grow">
        <button class="btn small ghost" id="pickCatSp" type="button">${t('catalog.chooseSpecies')} <span class="muted">(${shown.length}/${state.species.length})</span></button>
      </div>
      <ul class="list" id="spList">
        ${shown.map(s => `
          <li><button class="list-item" data-id="${s.id}" type="button" data-q="${esc((s.es + ' ' + s.ca + ' ' + s.sci).toLowerCase())}">
            ${thumbHTML(s)}
            <span class="li-main">
              <span class="li-title">${esc(spName(s))}${!s.builtin ? ` <span class="badge">${t('catalog.custom')}</span>` : ''}</span>
              <span class="li-sub">${s.sci ? `<i>${esc(s.sci)}</i> · ` : ''}${esc(s[other] || '')}</span>
            </span>
            <span class="li-side">${picked.get(s.id) ? t('catalog.picked', { n: fmtW(picked.get(s.id)) }) : ''}</span>
          </button></li>`).join('')}
      </ul>
      <button class="btn primary block" id="addSp" type="button">${t('catalog.addSpecies')}</button>
      <p class="muted small legend-ed">${['exc', 'good', 'caut', 'unk'].map(e => `<span><span class="ed-dot ed-${e}"></span>${t('ed.' + e)}</span>`).join('')}</p>`;
    } else {
      const counts = new Map();
      state.outings.forEach(o => counts.set(o.locationId, (counts.get(o.locationId) || 0) + 1));
      const locs = sortedLocations();
      html += `<button class="btn primary block" id="addHere" type="button">${t('catalog.addHere')}</button>
        <button class="btn ghost block" id="addPhoto" type="button">${t('photo.addBtn')}</button>`;
      if (locs.some(hasCoords)) html += `<div id="locsMap" class="map locs-map" role="region" aria-label="${t('catalog.locations')}"></div>`;
      html += locs.length ? `<ul class="list">${locs.map(l => `
        <li class="row-del"><button class="list-item" data-loc="${l.id}" type="button">
          <span class="pin" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></span>
          <span class="li-main">
            <span class="li-title">${esc(l.name)}</span>
            <span class="li-sub">${esc(l.area || '')}${l.lat && l.lng ? `${l.area ? ' · ' : ''}${(+l.lat).toFixed(3)}, ${(+l.lng).toFixed(3)}` : ''}</span>
          </span>
          <span class="li-side">${counts.get(l.id) ? t(counts.get(l.id) === 1 ? 'records.count1' : 'records.count', { n: counts.get(l.id) }) : ''}</span>
        </button>
        <button class="icon-btn del-x" data-delloc="${l.id}" type="button" aria-label="${t('common.delete')} ${esc(l.name)}" title="${t('common.delete')}">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button></li>`).join('')}</ul>` : `<p class="muted">${t('catalog.noLocations')}</p>`;
      html += `<button class="btn ghost block" id="addLoc" type="button">${t('catalog.addLocation')}</button>
        <button class="btn ghost block" id="impLoc" type="button">⇪ ${t('catalog.importLocations')}</button>
        <input type="file" id="locFile" hidden>
        <p class="muted small">${t('catalog.importHint')}</p>
        <button class="btn ghost block" id="offMaps" type="button">🗺️ ${t('offline.title')}</button>`;
    }
    v.innerHTML = html;
    $$('[data-ct]', v).forEach(b => b.onclick = () => { state.catalogTab = b.dataset.ct; save(); render(); });
    if (tab === 'species') {
      $$('[data-id]', v).forEach(b => b.onclick = () => openSpeciesDetail(b.dataset.id));
      loadThumbs(v);
      $('#addSp', v).onclick = () => openSpecies(null);
      $('#pickCatSp', v).onclick = openCatalogSpeciesPicker;
      $('#spSearch', v).oninput = e => {
        const q = e.target.value.trim().toLowerCase();
        $$('#spList li', v).forEach(li => { li.hidden = q && !$('button', li).dataset.q.includes(q); });
      };
    } else {
      $$('[data-loc]', v).forEach(b => b.onclick = () => openLocation(b.dataset.loc));
      $$('[data-delloc]', v).forEach(b => b.onclick = () => deleteLocation(b.dataset.delloc));
      $('#addLoc', v).onclick = () => openLocation(null);
      $('#addHere', v).onclick = () => addLocationHere();
      $('#addPhoto', v).onclick = () => addLocationFromPhoto();
      renderLocationsMap($('#locsMap', v));
      $('#impLoc', v).onclick = () => $('#locFile', v).click();
      $('#locFile', v).onchange = e => { importLocationsFile(e.target.files[0]); e.target.value = ''; };
      $('#offMaps', v).onclick = openOfflineMaps;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Vista: ajustes                                                       */
  /* ------------------------------------------------------------------ */
  const monthOptions = sel => MONTHS_LONG[state.lang].map((m, i) => `<option value="${i + 1}" ${+sel === i + 1 ? 'selected' : ''}>${esc(m)}</option>`).join('');
  const campRowHTML = c => `
    <div class="camp-row" data-id="${esc(c.id)}">
      <input class="camp-name" value="${esc(c.name)}" placeholder="${t('settings.campaignNamePh')}" aria-label="${t('settings.campaignName')}">
      <div class="camp-months">
        <label class="f compact"><span>${t('settings.from')}</span><select class="camp-start">${monthOptions(c.start)}</select></label>
        <label class="f compact"><span>${t('settings.to')}</span><select class="camp-end">${monthOptions(c.end)}</select></label>
        <button class="icon-btn camp-del" type="button" aria-label="${t('common.delete')}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg></button>
      </div>
    </div>`;

  function renderSettings(v) {
    const nRecs = state.outings.reduce((a, o) => a + o.items.length, 0);
    v.innerHTML = `
      ${mode === 'cloud' ? `
      <section class="card pad account">
        <div class="avatar" aria-hidden="true">${esc((user.name || user.email || '?').trim().charAt(0).toUpperCase())}</div>
        <div class="grow">
          <div class="li-title">${esc(user.name || user.email)}</div>
          ${user.name ? `<div class="muted small">${esc(user.email)}</div>` : ''}
          <div class="muted small sync-text" id="syncText">${syncText()}</div>
        </div>
        <button class="btn ghost small" id="signOut" type="button">${t('auth.signout')}</button>
      </section>
      ${localOnlyData() ? `<section class="card pad"><p class="small">${t('settings.uploadLocalHint', { n: localOnlyData().n })}</p>
        <button class="btn primary block" id="uploadLocal" type="button">${t('settings.uploadLocal')}</button></section>` : ''}
      <section class="card pad">
        <h3>👥 ${t('friends.title')}</h3>
        <p class="muted small">${t('friends.settingsHint')}</p>
        <button class="btn ghost block" id="goFriends" type="button">${t('friends.open')}</button>
      </section>` : ''}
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
        <h3>${t('settings.weightUnit')}</h3>
        <div class="seg tabs2">
          <button class="seg-btn ${wUnit() === 'kg' ? 'on' : ''}" data-wunit="kg" type="button">${t('settings.unitKg')}</button>
          <button class="seg-btn ${wUnit() === 'g' ? 'on' : ''}" data-wunit="g" type="button">${t('settings.unitG')}</button>
        </div>
        <h3>${t('settings.geoSuggestTitle')}</h3>
        <label class="check wrap"><input type="checkbox" id="geoSuggest" ${state.geoSuggest !== false ? 'checked' : ''}> <span>${t('settings.geoSuggest')}</span></label>
        <p class="muted small">${t('settings.geoSuggestHint')}</p>
      </section>
      <section class="card pad">
        <h3>🗺️ ${t('offline.title')}</h3>
        <p class="muted small">${t('offline.settingsHint')}</p>
        <button class="btn ghost block" id="offMapsS" type="button">${t('offline.open')}</button>
      </section>
      <section class="card pad">
        <h3>${t('settings.campaigns')}</h3>
        <p class="muted small">${t('settings.campaignsHint')}</p>
        <div id="campList">${campaigns().map(campRowHTML).join('')}</div>
        <button class="btn ghost small" id="addCamp" type="button">${t('settings.addCampaign')}</button>
        <p class="err" id="campErr" hidden></p>
        <div class="row-inline"><span class="spacer"></span><button class="btn primary" id="saveCamps" type="button">${t('settings.saveCampaigns')}</button></div>
      </section>
      <section class="card pad">
        <h3>${t('settings.data')}</h3>
        <p class="muted small">${t(mode === 'cloud' ? 'settings.dataInfoCloud' : 'settings.dataInfo')}</p>
        ${storagePersisted === null ? '' : `<p class="small">${storagePersisted ? '✓ ' + t('settings.persistOn') : '⚠ ' + t('settings.persistOff')}</p>`}
        ${state.lastBackup ? `<p class="muted small">${t('backup.last', { d: new Date(state.lastBackup).toLocaleDateString(locale()) })}</p>` : ''}
        <p class="small">${t('settings.stats', { r: fmtInt(nRecs), l: fmtInt(state.locations.length), s: fmtInt(state.species.length) })}</p>
        <div class="stack">
          <button class="btn ghost block" id="expJson" type="button">${t('settings.exportJson')}</button>
          <button class="btn ghost block" id="expCsv" type="button">${t('settings.exportCsv')}</button>
          <button class="btn ghost block" id="imp" type="button">${t('settings.import')}</button>
          <input type="file" id="impFile" accept="application/json,.json" hidden>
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
    $$('[data-wunit]', v).forEach(b => b.onclick = () => { state.weightUnit = b.dataset.wunit; save(); render(); });
    $('#geoSuggest', v).onchange = e => { state.geoSuggest = e.target.checked; save(); toast(t('common.saved')); };
    const wireCampRows = () => $$('.camp-del', v).forEach(b => b.onclick = async () => {
      const row = b.closest('.camp-row');
      const name = $('.camp-name', row).value.trim();
      if (!(await confirmBox(t('settings.campDeleteConfirm', { n: name || '—' })))) return;
      row.remove();
    });
    wireCampRows();
    $('#addCamp', v).onclick = () => {
      const used = new Set();
      $$('.camp-row', v).forEach(r => campaignMonths({ start: +$('.camp-start', r).value, end: +$('.camp-end', r).value }).forEach(m => used.add(m)));
      const free = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find(m => !used.has(m)) || 1;
      $('#campList', v).insertAdjacentHTML('beforeend', campRowHTML({ id: 'c-' + uid(), name: '', start: free, end: free }));
      wireCampRows();
      $$('.camp-name', v).pop().focus();
    };
    $('#offMapsS', v).onclick = openOfflineMaps;
    $('#saveCamps', v).onclick = () => {
      const list = $$('.camp-row', v).map(r => ({
        id: r.dataset.id, name: $('.camp-name', r).value.trim(),
        start: +$('.camp-start', r).value, end: +$('.camp-end', r).value
      }));
      const err = validateCampaigns(list);
      const e = $('#campErr', v);
      e.hidden = !err;
      if (err) { e.textContent = t(err); return; }
      state.campaigns = list;
      if (state.dash.campaign && state.dash.campaign !== NO_CAMPAIGN && !list.some(c => c.id === state.dash.campaign)) state.dash.campaign = '';
      save(); render(); toast(t('common.saved'));
    };
    if (mode === 'cloud') {
      $('#signOut', v).onclick = async () => {
        if (cloud.hasPending() && !(await confirmBox(t('sync.signoutPending'), { title: t('common.confirmTitle'), ok: t('auth.signout') }))) return;
        cloud.signOut();
      };
      if ($('#uploadLocal', v)) $('#uploadLocal', v).onclick = () => { toast(t('settings.uploadLocalDone', { n: uploadLocalData() })); render(); };
      $('#goFriends', v).onclick = () => go('friends');
    }
    $('#expJson', v).onclick = exportJSON;
    $('#expCsv', v).onclick = exportCSV;
    $('#imp', v).onclick = () => $('#impFile', v).click();
    $('#impFile', v).onchange = e => importJSON(e.target.files[0]);
    $('#wipe', v).onclick = async () => {
      if (!(await confirmBox(t('settings.wipeConfirm')))) return;
      const keep = { lang: state.lang, theme: state.theme, weightUnit: state.weightUnit };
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
  /* Wikipedia: foto y descripción de cada especie                        */
  /* ------------------------------------------------------------------ */
  const WIKI_KEY = STORE_KEY + '.wiki';
  let wikiCache = readLocal(WIKI_KEY) || {};
  const wikiPending = {};
  const wikiTitle = sp => ((SPECIES_INFO[sp.id] || {}).wiki || sp.sci || '').trim();

  function wikiSummary(sp) {
    const title = wikiTitle(sp);
    if (!title) return Promise.resolve(null);
    const lang = state.lang;
    const key = lang + ':' + title;
    if (wikiCache[key] !== undefined) return Promise.resolve(wikiCache[key]);
    if (wikiPending[key]) return wikiPending[key];
    const order = lang === 'ca' ? ['ca', 'es', 'en'] : ['es', 'ca', 'en'];
    wikiPending[key] = (async () => {
      let res = null;
      for (const l of order) {
        let j;
        try {
          const r = await fetch(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
          if (r.status === 404) continue;
          if (!r.ok) return null;          // error temporal: no se guarda
          j = await r.json();
        } catch (e) { return null; }       // sin conexión: no se guarda
        if (j.type === 'disambiguation') continue;
        const thumb = j.thumbnail && j.thumbnail.source;
        if (!res) {
          res = { lang: l, extract: j.extract || '', url: j.content_urls && j.content_urls.desktop ? j.content_urls.desktop.page : '', thumb: thumb || '' };
        } else if (!res.thumb && thumb) {
          res.thumb = thumb;
        }
        if (res.thumb && res.extract) break;
      }
      wikiCache[key] = res;
      try { localStorage.setItem(WIKI_KEY, JSON.stringify(wikiCache)); } catch (e) { /* lleno */ }
      return res;
    })().finally(() => { delete wikiPending[key]; });
    return wikiPending[key];
  }
  const bigImg = url => url.replace(/\/(\d+)px-/, '/500px-'); // mides estàndard de Wikimedia

  // Miniaturas con carga diferida: <span class="thumb" data-thumb="<speciesId>">
  let thumbObserver = null;
  function loadThumbs(root) {
    const els = $$('[data-thumb]', root);
    if (!els.length) return;
    const load = el => {
      const sp = speciesById(el.dataset.thumb);
      if (!sp) return;
      wikiSummary(sp).then(w => {
        if (w && w.thumb) { el.style.backgroundImage = `url("${w.thumb}")`; el.classList.add('has-img'); }
      });
    };
    if (!('IntersectionObserver' in window)) { els.forEach(load); return; }
    if (thumbObserver) thumbObserver.disconnect();
    thumbObserver = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { thumbObserver.unobserve(en.target); load(en.target); }
    }), { rootMargin: '200px' });
    els.forEach(el => thumbObserver.observe(el));
  }
  const thumbHTML = (sp, cls = '') => `<span class="thumb ${cls}" data-thumb="${esc(sp.id)}" aria-hidden="true"><span class="ed-dot ed-${esc(sp.ed || 'unk')}"></span></span>`;

  function monthsHTML(months) {
    if (!months || !months.length) return '';
    return `<div class="months">${MONTHS[state.lang].map((m, i) =>
      `<span class="${months.includes(i + 1) ? 'on' : ''}">${esc(m.slice(0, 3))}</span>`).join('')}</div>`;
  }

  /* ---------- Ficha de especie ---------- */
  function openSpeciesDetail(id) {
    const s = speciesById(id);
    if (!s) return;
    const info = SPECIES_INFO[id] || {};
    const other = state.lang === 'ca' ? 'es' : 'ca';
    const recs = flatRecords().filter(r => r.speciesId === id);
    const kg = recs.reduce((a, r) => a + r.weight, 0);
    const outs = new Set(recs.map(r => r.outingId)).size;
    const byLoc = new Map();
    recs.forEach(r => byLoc.set(r.locationId, (byLoc.get(r.locationId) || 0) + r.weight));
    const best = [...byLoc.entries()].sort((a, b) => b[1] - a[1])[0];
    const bestLoc = best && locationById(best[0]);

    const body = `
      <div class="sp-hero" id="spHero"><span class="sp-ph" aria-hidden="true"></span></div>
      <p class="sp-sub">${s.sci ? `<i>${esc(s.sci)}</i>` : ''}${s[other] && s[other] !== spName(s) ? ` · ${esc(s[other])}` : ''}</p>
      <p class="sp-ed"><span class="ed-dot ed-${esc(s.ed)}"></span> ${t('ed.' + s.ed)}</p>
      ${info.months && info.months.length ? `<h4>${t('sp.season')}</h4>${monthsHTML(info.months)}` : ''}
      ${info.warn ? `<div class="warn"><b>⚠ ${t('sp.warning')}</b><p>${t('warn.' + info.warn)}</p></div>` : ''}
      ${wikiTitle(s) ? `<h4>${t('sp.description')}</h4><p id="spDesc" class="muted">${t('sp.loading')}</p><p class="small" id="spSrc" hidden></p>` : ''}
      <h4>${t('sp.yours')}</h4>
      <p>${recs.length ? t('sp.yoursText', { kg: fmtW(kg), o: fmtInt(outs) }) : `<span class="muted">${t('sp.noneYet')}</span>`}</p>
      ${bestLoc ? `<p class="muted small">${t('sp.bestSpot', { l: esc(bestLoc.name) })}</p>` : ''}`;
    const foot = `
      <button type="button" class="btn ghost" id="spEdit">${t('common.edit')}</button>
      <span class="spacer"></span>
      <button type="button" class="btn primary" data-close>${t('common.close')}</button>`;
    const dlg = openSheet(spName(s), body, foot);
    $('#spEdit', dlg).onclick = () => { dlg.close(); openSpecies(id); };
    wikiSummary(s).then(w => {
      if (!dlg.open) return;
      const desc = $('#spDesc', dlg), src = $('#spSrc', dlg);
      if (w && w.thumb) {
        const img = new Image();
        img.alt = spName(s);
        img.onload = () => { const h = $('#spHero', dlg); if (h) { h.innerHTML = ''; h.appendChild(img); h.classList.add('has-img'); } };
        img.onerror = () => { if (img.src !== w.thumb) img.src = w.thumb; };
        img.src = bigImg(w.thumb);
      }
      if (!desc) return;
      if (w && w.extract) {
        desc.textContent = w.extract;
        desc.classList.remove('muted');
        if (w.url) { src.innerHTML = `<a href="${esc(w.url)}" target="_blank" rel="noopener">${t('sp.readMore')} ↗</a> · <span class="muted">${t('sp.source')}</span>`; src.hidden = false; }
      } else {
        desc.textContent = t('sp.noInfo');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Vista: Al Plat (propiedades y recetas de los bolets seleccionados)   */
  /* ------------------------------------------------------------------ */
  function plateSelection() {
    const ids = Array.isArray(state.plateSel)
      ? state.plateSel
      : [...new Set(flatRecords().map(r => r.speciesId))]; // por defecto: los que he recogido
    return ids.map(speciesById).filter(Boolean)
      .sort((a, b) => spName(a).localeCompare(spName(b), locale()));
  }
  /* Recetas: predefinidas (es/ca) + propias del usuario (un solo idioma) */
  const allRecipes = () => RECIPES.concat((state.recipes || []).map(r => ({ ...r, custom: true })));
  const recipeText = r => (r.custom ? r : (r[state.lang] || r.es));
  // receptes d'un bolet concret: només les que el porten com a ingredient principal (no les de bolets variats)
  const recipesFor = id => allRecipes().filter(r => !r.mixed && (r.species || []).includes(id));
  function recipeMeta(r, tag = 'span') {
    const parts = [];
    if (+r.time) parts.push(`⏱ ${t('recipe.time', { n: r.time })}`);
    if (+r.serves) parts.push(`🍽 ${t('recipe.serves', { n: r.serves })}`);
    return parts.length ? `<${tag} class="recipe-meta">${parts.join(' · ')}</${tag}>` : '';
  }
  const tagList = (prefix, arr) => (arr || []).map(k => `<span class="tag soft">${t(prefix + k)}</span>`).join('');

  function renderPlate(v) {
    const sub = state.plateTab === 'recipes' ? 'recipes' : 'props';
    const sel = plateSelection();
    let html = `
      <div class="seg tabs2">
        <button class="seg-btn ${sub === 'props' ? 'on' : ''}" data-pt="props" type="button">${t('plate.props')}</button>
        <button class="seg-btn ${sub === 'recipes' ? 'on' : ''}" data-pt="recipes" type="button">${t('plate.recipes')}</button>
      </div>
      <button class="sel-bar" id="pickSp" type="button">
        <span class="sel-icons">${sel.slice(0, 4).map(s => thumbHTML(s, 'xs')).join('')}</span>
        <span class="grow">${sel.length ? t(sel.length === 1 ? 'plate.selected1' : 'plate.selected', { n: sel.length }) : t('plate.noneSelected')}</span>
        <span class="sel-edit">${t('plate.choose')}</span>
      </button>
      ${sub === 'recipes' ? `<div class="row-inline recipe-actions">
        <button class="btn primary grow" id="newRecipe" type="button">${t('recipe.add')}</button>
        <button class="btn ghost grow" id="importRecipe" type="button">${t('recipe.importBtn')}</button>
      </div>` : ''}`;

    if (!sel.length && sub === 'props') {
      html += `<section class="empty"><p>${t('plate.empty')}</p>
        <button class="btn primary" id="pickSp2" type="button">${t('plate.choose')}</button></section>`;
    } else if (sub === 'props') {
      html += `
        <details class="card pad nutri">
          <summary><b>${t('nutri.title')}</b> <span class="muted small">${t('nutri.per100')}</span></summary>
          <table class="data-table nutri-table">
            ${['energy', 'water', 'protein', 'carbs', 'fiber', 'fat'].map(k => `<tr><th>${t('nutri.' + k)}</th><td>${t('nutri.' + k + 'V')}</td></tr>`).join('')}
          </table>
          <p class="small">${t('nutri.micro')}</p>
          <p class="muted small">${t('nutri.note')}</p>
        </details>`;
      sel.forEach(s => {
        const c = CULINARY[s.id];
        const nRec = recipesFor(s.id).length;
        html += `<article class="card pad plate-card">
          <header class="plate-head" data-sp="${esc(s.id)}">
            ${thumbHTML(s)}
            <span class="grow"><span class="li-title">${esc(spName(s))}</span>
              <span class="li-sub">${s.sci ? `<i>${esc(s.sci)}</i>` : ''}</span></span>
            <span class="chev" aria-hidden="true">›</span>
          </header>
          ${c ? `
            <dl class="props">
              <dt>${t('plate.flavor')}</dt><dd>${tagList('tag.', c.flavor)}</dd>
              <dt>${t('plate.texture')}</dt><dd>${tagList('tag.', c.texture)}</dd>
              ${c.uses.length ? `<dt>${t('plate.uses')}</dt><dd>${tagList('use.', c.uses)}</dd>` : ''}
              ${c.keep.length ? `<dt>${t('plate.keep')}</dt><dd>${tagList('keep.', c.keep)}</dd>` : ''}
            </dl>
            ${c.note ? `<p class="plate-note">💡 ${t('note.' + c.note)}</p>` : ''}
            ${c.nut ? `<p class="plate-note">🥗 ${t('nut.' + c.nut)}</p>` : ''}
          ` : `<p class="muted small">${t('plate.noInfo')}</p>`}
          ${nRec ? `<button class="btn ghost small" data-goto-recipes type="button">${t(nRec === 1 ? 'plate.seeRecipes1' : 'plate.seeRecipes', { n: nRec })} →</button>` : ''}
        </article>`;
      });
    } else {
      const card = r => {
        const R = recipeText(r);
        return `<button class="card recipe-card" data-recipe="${esc(r.id)}" type="button">
          <span class="li-title">${esc(R.title)}${r.custom ? ` <span class="badge">${t('recipe.custom')}</span>` : ''}</span>
          ${R.intro ? `<span class="li-sub">${esc(R.intro)}</span>` : ''}
          ${r.custom && !r.mixed ? `<span class="li-sub">🍄 ${esc((r.species || []).map(speciesById).filter(Boolean).map(spName).join(', ') || t('recipe.noSpecies'))}</span>` : ''}
          ${recipeMeta(r)}
        </button>`;
      };
      if (!sel.length) html += `<p class="muted small">${t('plate.empty')}</p>`;
      sel.forEach(s => {
        const rs = recipesFor(s.id);
        html += `<section class="plate-group">
          <h3 class="plate-gh" data-sp="${esc(s.id)}">${thumbHTML(s, 'sm')} ${esc(spName(s))} <span class="muted small">· ${rs.length}</span></h3>
          ${rs.length ? rs.map(card).join('') : `<p class="muted small">${t('plate.noRecipes')}</p>`}
        </section>`;
      });
      // receptes amb bolets variats: no són d'una espècie concreta
      const mixed = allRecipes().filter(r => r.mixed);
      if (mixed.length) {
        html += `<section class="plate-group">
          <h3 class="plate-gh mixed">🍄 ${t('plate.mixed')} <span class="muted small">· ${mixed.length}</span></h3>
          ${mixed.map(card).join('')}
        </section>`;
      }
      // receptes pròpies de bolets que ara no estan seleccionats (o que ja no existeixen): que no desapareguin
      const selIds = new Set(sel.map(s => s.id));
      const rest = allRecipes().filter(r => r.custom && !r.mixed && !(r.species || []).some(id => selIds.has(id)));
      if (rest.length) {
        html += `<section class="plate-group">
          <h3 class="plate-gh mixed">📒 ${t('plate.otherMine')} <span class="muted small">· ${rest.length}</span></h3>
          ${rest.map(card).join('')}
        </section>`;
      }
    }
    v.innerHTML = html;
    $$('[data-pt]', v).forEach(b => b.onclick = () => { state.plateTab = b.dataset.pt; save(); render(); });
    $('#pickSp', v).onclick = openSpeciesPicker;
    if ($('#newRecipe', v)) $('#newRecipe', v).onclick = () => openRecipeEditor(null);
    if ($('#importRecipe', v)) $('#importRecipe', v).onclick = openRecipeImport;
    if ($('#pickSp2', v)) $('#pickSp2', v).onclick = openSpeciesPicker;
    $$('[data-sp]', v).forEach(h => h.onclick = () => openSpeciesDetail(h.dataset.sp));
    $$('[data-recipe]', v).forEach(b => b.onclick = () => openRecipe(b.dataset.recipe));
    $$('[data-goto-recipes]', v).forEach(b => b.onclick = () => {
      const id = b.closest('.plate-card').querySelector('[data-sp]').dataset.sp;
      state.plateTab = 'recipes'; save(); render();
      const target = $(`.plate-gh[data-sp="${CSS.escape(id)}"]`);
      if (target) target.scrollIntoView({ block: 'start' });
    });
    loadThumbs(v);
  }

  /* ---------- Selector de bolets (solo se muestran los elegidos) ---------- */
  function openSpeciesPicker() {
    const chosen = new Set(plateSelection().map(s => s.id));
    const collected = new Set(flatRecords().map(r => r.speciesId));
    const list = sortedSpecies(true).filter(s => s.id !== 'other');
    const body = `
      <div class="row-inline">
        <button type="button" class="btn small ghost" data-quick="mine">${t('plate.mine')}</button>
        <button type="button" class="btn small ghost" data-quick="all">${t('plate.all')}</button>
        <button type="button" class="btn small ghost" data-quick="none">${t('plate.none')}</button>
      </div>
      <input type="search" id="pkSearch" placeholder="${t('common.search')}" class="pk-search">
      <ul class="list pick-list">
        ${list.map(s => `<li data-q="${esc((s.es + ' ' + s.ca + ' ' + s.sci).toLowerCase())}">
          <label class="pick-item">
            <input type="checkbox" value="${esc(s.id)}" ${chosen.has(s.id) ? 'checked' : ''}>
            ${thumbHTML(s, 'sm')}
            <span class="li-main"><span class="li-title">${esc(spName(s))}</span>
              <span class="li-sub">${s.sci ? `<i>${esc(s.sci)}</i>` : ''}${collected.has(s.id) ? ` · ${t('plate.collected')}` : ''}</span></span>
          </label></li>`).join('')}
      </ul>`;
    const foot = `<span class="muted small" id="pkCount"></span><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(t('plate.choose'), body, foot);
    const boxes = $$('input[type=checkbox]', dlg);
    const count = () => { $('#pkCount', dlg).textContent = t('plate.selected', { n: boxes.filter(b => b.checked).length }); };
    boxes.forEach(b => b.onchange = count);
    count();
    $$('[data-quick]', dlg).forEach(b => b.onclick = () => {
      const q = b.dataset.quick;
      boxes.forEach(x => { x.checked = q === 'all' || (q === 'mine' && collected.has(x.value)); });
      count();
    });
    $('#pkSearch', dlg).oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      $$('.pick-list li', dlg).forEach(li => { li.hidden = q && !li.dataset.q.includes(q); });
    };
    $('form', dlg).addEventListener('submit', ev => {
      ev.preventDefault();
      state.plateSel = boxes.filter(b => b.checked).map(b => b.value);
      save(); dlg.close(); render();
    });
    loadThumbs(dlg);
  }

  /* ---------- Receta ---------- */
  function openRecipe(id) {
    const r = allRecipes().find(x => x.id === id);
    if (!r) return;
    const R = recipeText(r);
    const ings = (R.ingredients || []).filter(Boolean), steps = (R.steps || []).filter(Boolean);
    const srcHost = r.source ? (() => { try { return new URL(r.source).hostname.replace(/^www\./, ''); } catch (e) { return ''; } })() : '';
    const body = `
      ${r.image ? `<div class="recipe-img"><img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
      ${R.intro ? `<p class="muted">${esc(R.intro)}</p>` : ''}
      ${recipeMeta(r, 'p')}
      ${srcHost ? `<p class="small">${t('recipe.source')}: <a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(srcHost)} ↗</a></p>` : ''}
      <h4>${t('recipe.species')}</h4>
      ${r.mixed ? `<p class="small">${t((r.suggested || []).length ? 'recipe.mixedHint' : 'plate.mixed')}</p>` : ''}
      <div class="tags">${(r.mixed ? (r.suggested || []) : (r.species || [])).map(sid => { const s = speciesById(sid); return s ? `<button type="button" class="tag tag-btn" data-sp="${esc(sid)}">${esc(spName(s))}</button>` : ''; }).join('')}</div>
      ${ings.length ? `<h4>${t('recipe.ingredients')}</h4><ul class="ingredients">${ings.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      ${steps.length ? `<h4>${t('recipe.steps')}</h4><ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      <p class="plate-note">💡 ${t('recipe.tip')}</p>
      ${mode === 'cloud' ? `<button type="button" class="btn ghost block" id="shareRecipe">${t('friends.shareBtn')}</button>` : ''}`;
    const foot = r.custom
      ? `<button type="button" class="btn danger ghost" id="rDel">${t('common.delete')}</button>
         <span class="spacer"></span>
         <button type="button" class="btn ghost" id="rEdit">${t('common.edit')}</button>
         <button type="button" class="btn primary" data-close>${t('common.close')}</button>`
      : `<span class="spacer"></span><button type="button" class="btn primary" data-close>${t('common.close')}</button>`;
    const dlg = openSheet(R.title, body, foot);
    $$('[data-sp]', dlg).forEach(b => b.onclick = () => openSpeciesDetail(b.dataset.sp));
    if ($('#shareRecipe', dlg)) $('#shareRecipe', dlg).onclick = () => {
      const ids = r.species || [];
      shareWithFriends({ type: 'recipe', data: {
        title: R.title, intro: R.intro || '', time: r.time || '', serves: r.serves || '', species: ids, mixed: !!r.mixed,
        // noms dels bolets: l'amic pot no tenir les espècies que has creat tu
        speciesNames: ids.map(speciesById).filter(Boolean).map(x => ({ id: x.id, es: x.es || '', ca: x.ca || '', sci: x.sci || '' })),
        ingredients: R.ingredients || [], steps: R.steps || [], source: r.source || '', image: r.image || '',
        builtin: r.custom ? '' : r.id } }, R.title);
    };
    if (r.custom) {
      $('#rEdit', dlg).onclick = () => { dlg.close(); openRecipeEditor(id); };
      $('#rDel', dlg).onclick = async () => {
        if (!(await confirmBox(t('recipe.deleteConfirm', { n: R.title })))) return;
        state.recipes = state.recipes.filter(x => x.id !== id);
        save(); dlg.close(); toast(t('common.deleted')); render();
      };
    }
  }

  /* ------------------------------------------------------------------ */
  /* Importar una recepta d'internet                                       */
  /* ------------------------------------------------------------------ */
  // Els navegadors no deixen llegir altres webs directament (CORS); si la web no ho permet,
  // la pàgina es demana a través d'un servei intermediari públic.
  const PAGE_FETCHERS = [
    u => ({ url: u }),
    u => ({ url: 'https://api.cors.lol/?url=' + encodeURIComponent(u) }),
    u => ({ url: 'https://r.jina.ai/' + u, headers: { 'X-Return-Format': 'html' } })
  ];
  async function fetchPage(url) {
    for (const mk of PAGE_FETCHERS) {
      const req = mk(url);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        const r = await fetch(req.url, { headers: req.headers || {}, signal: ctrl.signal });
        if (!r.ok) continue;
        const html = await r.text();
        if (html && html.length > 500) return html;
      } catch (e) { /* prova el següent */ }
      finally { clearTimeout(timer); }
    }
    throw new Error('fetch');
  }

  function htmlLines(s) {
    const html = String(s || '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h\d)>/gi, '\n');
    const d = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    return (d.body.textContent || '').split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  const htmlText = s => htmlLines(s).join(' ');
  function isoMinutes(iso) {
    const m = /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i.exec(String(iso || ''));
    return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  }
  function findRecipeLD(doc) {
    const found = [];
    const collect = j => {
      if (!j || typeof j !== 'object') return;
      if (Array.isArray(j)) { j.forEach(collect); return; }
      const tp = j['@type'];
      if (tp === 'Recipe' || (Array.isArray(tp) && tp.includes('Recipe'))) found.push(j);
      if (j['@graph']) collect(j['@graph']);
      if (j.mainEntity) collect(j.mainEntity);
    };
    $$('script[type="application/ld+json"]', doc).forEach(sc => { try { collect(JSON.parse(sc.textContent)); } catch (e) { /* JSON trencat */ } });
    return found[0] || null;
  }
  function stepsFrom(ins) {
    const out = [];
    const walk = x => {
      if (!x) return;
      if (typeof x === 'string') { htmlLines(x).forEach(l => out.push(l)); return; }
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (x.itemListElement) { walk(x.itemListElement); return; }
      if (x.text) { walk(x.text); return; }
      if (x.name) walk(x.name);
    };
    walk(ins);
    return out.map(l => l.replace(/^(paso|pas|step)\s*\d+\s*[:.\-]?\s*/i, '')).filter(l => l.length > 1);
  }
  function parseRecipePage(html, url) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const meta = n => { const m = doc.querySelector(`meta[property="${n}"], meta[name="${n}"]`); return m ? m.getAttribute('content') || '' : ''; };
    const ld = findRecipeLD(doc);
    const out = { source: url, title: '', intro: '', time: '', serves: '', ingredients: [], steps: [], image: '', complete: false };
    if (ld) {
      out.title = htmlText(ld.name);
      out.intro = htmlText(ld.description).slice(0, 220);
      const mins = isoMinutes(ld.totalTime) || (isoMinutes(ld.prepTime) + isoMinutes(ld.cookTime));
      out.time = mins || '';
      const y = Array.isArray(ld.recipeYield) ? ld.recipeYield[0] : ld.recipeYield;
      const yn = parseInt(String(y || '').match(/\d+/), 10);
      out.serves = yn > 0 && yn < 100 ? yn : '';
      out.ingredients = [].concat(ld.recipeIngredient || ld.ingredients || []).map(htmlText).filter(Boolean);
      out.steps = stepsFrom(ld.recipeInstructions);
      const img = Array.isArray(ld.image) ? ld.image[0] : ld.image;
      out.image = (img && (img.url || img)) || '';
      out.complete = out.ingredients.length > 0 || out.steps.length > 0;
    }
    if (!out.title) {
      // títol de la pàgina: sense el nom de la web al final («Arròs amb bolets | La meva web»)
      out.title = htmlText(meta('og:title') || (doc.querySelector('title') || {}).textContent || '').replace(/\s+[|·–—-]\s+[^|·–—-]{2,40}$/, '');
    }
    // sense «Receta de…» / «Recepta de…» al principi
    out.title = out.title.replace(/^(receta|recepta|recipe)\s+(de|del|d['’]|for)\s*/i, '').trim();
    if (out.title) out.title = out.title.charAt(0).toUpperCase() + out.title.slice(1);
    if (!out.intro) out.intro = htmlText(meta('og:description') || meta('description')).slice(0, 220);
    if (!out.image) out.image = meta('og:image');
    if (typeof out.image !== 'string' || !/^https?:\/\//.test(out.image)) out.image = '';
    return out;
  }

  /* Detecta quins bolets porta la recepta (títol + ingredients) */
  const normWords = s => ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’'`·]/g, ' ').replace(/[^a-z0-9-]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  /* Primer els noms més llargs, i un cop trobats es treuen del text: «boletos granulados» no és un cep,
     ni «gírgola de panical» una gírgola. */
  function scanSpecies(text) {
    let hay = normWords(text);
    const words = [];
    const add = (id, kw) => { const k = normWords(kw).trim(); if (k) words.push({ id, k }); };
    Object.entries(window.SPECIES_KEYWORDS || {}).forEach(([id, kws]) => { if (speciesById(id)) kws.forEach(k => add(id, k)); });
    state.species.filter(s => !s.builtin).forEach(s => [s.es, s.ca, s.sci].filter(Boolean).forEach(k => add(s.id, k)));   // espècies pròpies
    (window.NOT_SPECIES || []).forEach(k => add('', k));
    const byWord = new Map();
    words.forEach(w => { if (!byWord.has(w.k)) byWord.set(w.k, new Set()); byWord.get(w.k).add(w.id); });
    const found = new Set();
    [...byWord.keys()].sort((a, b) => b.length - a.length).forEach(k => {
      if (!hay.includes(' ' + k + ' ')) return;
      byWord.get(k).forEach(id => { if (id) found.add(id); });
      hay = hay.split(' ' + k + ' ').join(' | ');
    });
    return { species: [...found], generic: (window.GENERIC_MUSHROOMS || []).some(k => hay.includes(' ' + k + ' ')) };
  }
  /*
   * A quin bolet va una recepta: mana el títol; si el títol no en diu cap, els ingredients.
   * Si només parla de «bolets» en general, o en barreja tres o més, va a «bolets variats».
   */
  function classifyRecipe(title, ingredients) {
    const inTitle = scanSpecies(title);
    if (inTitle.species.length) return { species: inTitle.species, mixed: false };
    const ing = scanSpecies((ingredients || []).join(' \n '));
    if (ing.species.length > 2) return { species: [], mixed: true };
    if (ing.species.length) return { species: ing.species, mixed: false };
    return { species: [], mixed: inTitle.generic || ing.generic };
  }

  function openRecipeImport() {
    const body = `
      <label class="f"><span>${t('recipe.importUrl')}</span>
        <input name="url" type="url" inputmode="url" placeholder="https://…" autocomplete="off" required></label>
      <p class="muted small">${t('recipe.importHint')}</p>
      <p class="small" id="impStatus" hidden></p>
      <p class="err" id="err" hidden></p>
      <button type="button" class="btn ghost small" id="impManual" hidden>${t('recipe.importManual')}</button>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary" id="impGo">${t('recipe.importGo')}</button>`;
    const dlg = openSheet(t('recipe.importTitle'), body, foot);
    const form = $('form', dlg);
    const status = $('#impStatus', dlg), err = $('#err', dlg), go = $('#impGo', dlg), manual = $('#impManual', dlg);
    manual.onclick = () => { const u = form.url.value.trim(); dlg.close(); openRecipeEditor(null, { source: /^https?:\/\//.test(u) ? u : '' }); };
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      err.hidden = true; manual.hidden = true;
      let url = form.url.value.trim();
      if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
      let okUrl = false;
      try { const u = new URL(url); okUrl = !/\s/.test(form.url.value.trim()) && u.hostname.includes('.') && /^https?:$/.test(u.protocol); url = u.href; } catch (e) { okUrl = false; }
      if (!okUrl) { err.textContent = t('recipe.importBadUrl'); err.hidden = false; return; }
      status.textContent = t('recipe.importLoading'); status.hidden = false; go.disabled = true;
      let rec;
      try { rec = parseRecipePage(await fetchPage(url), url); }
      catch (e) {
        status.hidden = true; go.disabled = false;
        err.textContent = t('recipe.importFail'); err.hidden = false; manual.hidden = false;
        return;
      }
      if (!dlg.open) return;
      // els bolets es busquen al títol i als ingredients (no a la descripció, que sovint cita sinònims)
      Object.assign(rec, classifyRecipe(rec.title, rec.ingredients));
      const complete = rec.complete;
      delete rec.complete;
      dlg.close();
      openRecipeEditor(null, { ...rec, imported: true });
      toast(t(complete ? (rec.species.length || rec.mixed ? 'recipe.importOk' : 'recipe.importNoSpecies') : 'recipe.importPartial'));
    });
    setTimeout(() => form.url.focus(), 50);
  }

  function showOnPlate(ids) {
    const cur = plateSelection().map(x => x.id);
    if (ids.length && !ids.some(x => cur.includes(x))) state.plateSel = cur.concat(ids[0]);
  }
  /* ---------- Editor de recetas propias ---------- */
  function openRecipeEditor(id, prefill, onSaved) {
    const existing = id ? state.recipes.find(x => x.id === id) : null;
    const preSel = plateSelection().map(s => s.id);
    const r = existing ? { ...existing } : {
      id: 'r-' + uid(), title: '', intro: '', time: '', serves: '',
      species: preSel.length === 1 ? preSel : [], ingredients: [], steps: [], source: '', image: '',
      ...(prefill || {})
    };
    const chosen = new Set(r.species || []);
    const all = sortedSpecies(true, r.species || []);
    const list = all.filter(s => chosen.has(s.id)).concat(all.filter(s => !chosen.has(s.id)));   // els triats, a dalt
    const body = `
      ${r.source ? `<p class="small muted recipe-src">${t('recipe.source')}: <a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.source)}</a></p>` : ''}
      <label class="f"><span>${t('recipe.titleField')}</span><input name="title" value="${esc(r.title)}" required></label>
      <label class="f"><span>${t('recipe.intro')} <i class="muted">(${t('common.optional')})</i></span><input name="intro" value="${esc(r.intro)}"></label>
      <div class="row-inline two">
        <label class="f grow"><span>${t('recipe.timeField')}</span><input name="time" type="number" inputmode="numeric" min="0" value="${esc(r.time)}"></label>
        <label class="f grow"><span>${t('recipe.servesField')}</span><input name="serves" type="number" inputmode="numeric" min="0" value="${esc(r.serves)}"></label>
      </div>
      <div class="f"><span>${t('recipe.species')}</span>
        <p class="small rsp-sel" id="rSpSel" aria-live="polite"></p>
        <label class="check"><input type="checkbox" name="mixed" ${r.mixed ? 'checked' : ''}> <span>🍄 ${t('recipe.mixedOpt')}</span></label>
        <input type="search" id="rSpSearch" placeholder="${t('common.search')}">
        <ul class="list pick-list compact-list">
          ${list.map(s => `<li data-q="${esc((s.es + ' ' + s.ca + ' ' + s.sci).toLowerCase())}"><label class="pick-item">
            <input type="checkbox" value="${esc(s.id)}" ${chosen.has(s.id) ? 'checked' : ''}>
            <span class="li-title">${esc(spName(s))}</span></label></li>`).join('')}
        </ul>
      </div>
      <label class="f"><span>${t('recipe.ingredients')} <i class="muted">(${t('recipe.ingredientsHint')})</i></span>
        <textarea name="ingredients" rows="5">${esc((r.ingredients || []).join('\n'))}</textarea></label>
      <label class="f"><span>${t('recipe.steps')} <i class="muted">(${t('recipe.stepsHint')})</i></span>
        <textarea name="steps" rows="6">${esc((r.steps || []).join('\n'))}</textarea></label>
      <p class="err" id="err" hidden></p>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('common.save')}</button>`;
    const dlg = openSheet(existing ? t('recipe.edit') : (r.imported ? t('recipe.importReview') : t('recipe.new')), body, foot);
    const form = $('form', dlg);
    const boxes = $$('.pick-list input', dlg);
    const showSel = () => {
      const names = boxes.filter(b => b.checked).map(b => spName(speciesById(b.value)));
      $('#rSpSel', dlg).textContent = form.mixed.checked ? t('recipe.goesTo', { n: t('plate.mixed') })
        : names.length ? t('recipe.goesTo', { n: names.join(', ') }) : t('recipe.pickSpecies');
    };
    // en una recepta nova, els bolets es marquen sols segons el títol i els ingredients, fins que els tries tu
    let touched = !!existing;
    boxes.forEach(b => b.onchange = () => { touched = true; if (b.checked) form.mixed.checked = false; showSel(); });
    form.mixed.onchange = () => { touched = true; if (form.mixed.checked) boxes.forEach(b => { b.checked = false; }); showSel(); };
    const autoPick = () => {
      if (touched) return;
      const c = classifyRecipe(form.title.value, form.ingredients.value.split('\n'));
      if (!c.species.length && !c.mixed) return;
      boxes.forEach(b => { b.checked = c.species.includes(b.value); });
      form.mixed.checked = c.mixed;
      showSel();
    };
    form.title.addEventListener('input', autoPick);
    form.ingredients.addEventListener('input', autoPick);
    showSel();
    $('#rSpSearch', dlg).oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      $$('.pick-list li', dlg).forEach(li => { li.hidden = q && !li.dataset.q.includes(q); });
    };
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const err = $('#err', dlg);
      const lines = v => v.split('\n').map(x => x.trim()).filter(Boolean);
      const rec = {
        id: r.id,
        title: form.title.value.trim(),
        intro: form.intro.value.trim(),
        time: form.time.value === '' ? '' : Math.max(0, Math.round(+form.time.value)),
        serves: form.serves.value === '' ? '' : Math.max(0, Math.round(+form.serves.value)),
        species: $$('.pick-list input:checked', dlg).map(b => b.value),
        ingredients: lines(form.ingredients.value),
        steps: lines(form.steps.value),
        source: r.source || '',
        image: r.image || ''
      };
      if (form.mixed.checked) { rec.mixed = true; rec.species = []; }
      if (!rec.title) { err.textContent = t('recipe.errTitle'); err.hidden = false; return; }
      if (!rec.species.length && !rec.mixed) { err.textContent = t('recipe.errSpecies'); err.hidden = false; return; }
      const idx = state.recipes.findIndex(x => x.id === rec.id);
      if (idx >= 0) state.recipes[idx] = rec; else state.recipes.push(rec);
      // que la receta se vea: si ninguno de sus bolets está seleccionado, se añade el primero
      showOnPlate(rec.species);
      state.plateTab = 'recipes';
      save(); dlg.close(); toast(t('common.saved')); render();
      if (onSaved) onSaved(rec);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Datos de ejemplo: ya no existen; se eliminan los que quedaran         */
  /* ------------------------------------------------------------------ */
  function purgeDemo(st) {
    const isDemo = x => x && (x.demo || String(x.id || '').startsWith('demo-'));
    let changed = false;
    // salidas de ejemplo: fuera
    const outs = st.outings.filter(o => !isDemo(o));
    if (outs.length !== st.outings.length) { st.outings = outs; changed = true; }
    // ubicaciones de ejemplo: fuera, salvo las que use alguna salida real (pasan a ser normales)
    const used = new Set(st.outings.map(o => o.locationId));
    const locs = [];
    st.locations.forEach(l => {
      if (!l.demo) { locs.push(l); return; }   // las conservadas ya no llevan la marca
      changed = true;
      if (used.has(l.id)) { const { demo, ...rest } = l; locs.push(rest); }
    });
    st.locations = locs;
    return changed;
  }

  /* ------------------------------------------------------------------ */
  /* Mapa de salidas (Leaflet + OpenStreetMap, se carga al abrirlo)        */
  /* ------------------------------------------------------------------ */
  const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
  let leafletP = null;
  let mapInstance = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletP) return leafletP;
    leafletP = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET + 'leaflet.css';
      css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
      css.crossOrigin = '';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = LEAFLET + 'leaflet.js';
      js.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
      js.crossOrigin = '';
      js.onload = () => resolve(window.L);
      js.onerror = () => { leafletP = null; js.remove(); reject(new Error('leaflet')); };
      document.head.appendChild(js);
    });
    return leafletP;
  }
  /*
   * Mapa base: topogràfic de l'IGN (camins, pistes i corbes de nivell de tot Espanya; es pot descarregar
   * per fer-lo servir sense cobertura) o OpenStreetMap. Es recorda l'elecció en aquest dispositiu.
   */
  const IGN_TPL = 'https://www.ign.es/wmts/mapa-raster?service=WMTS&request=GetTile&version=1.0.0&format=image/jpeg&layer=MTN&tilematrixset=GoogleMapsCompatible&style=default&tilematrix={z}&tilerow={y}&tilecol={x}';
  const ignUrl = (z, x, y) => IGN_TPL.replace('{z}', z).replace('{y}', y).replace('{x}', x);
  const BASE_KEY = 'gulets-basemap';
  function addTiles(L, map, only) {
    const ign = L.tileLayer(IGN_TPL, {
      maxZoom: 18, maxNativeZoom: 17,
      attribution: '&copy; <a href="https://www.ign.es" target="_blank" rel="noopener">IGN</a> (CC BY 4.0)'
    });
    if (only === 'ign') { ign.addTo(map); return; }
    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    });
    let pref = 'ign';
    try { pref = navigator.onLine ? localStorage.getItem(BASE_KEY) || 'ign' : 'ign'; } catch (e) { /* sense emmagatzematge */ }
    (pref === 'osm' ? osm : ign).addTo(map);
    L.control.layers({ [t('map.topo')]: ign, OpenStreetMap: osm }, null, { position: 'topright' }).addTo(map);
    map.on('baselayerchange', e => { try { localStorage.setItem(BASE_KEY, e.layer === osm ? 'osm' : 'ign'); } catch (err) { /* res */ } });
  }

  /* ---------- Mapes sense connexió ----------
   * Es descarreguen les tessel·les del mapa topogràfic de l'IGN de la zona visible (nivells 8 a 16, o 17
   * amb més detall) i es desen en aquest dispositiu (Cache Storage «gulets-tiles»). El service worker les
   * serveix quan no hi ha cobertura. La llista de zones es desa només en aquest dispositiu.
   */
  const TILE_CACHE = 'gulets-tiles';
  const AREAS_KEY = 'gulets-offline-areas';
  const OFF_MIN_Z = 8, OFF_MAX_TILES = 6000, TILE_KB = 22;
  const readAreas = () => { try { return JSON.parse(localStorage.getItem(AREAS_KEY)) || []; } catch (e) { return []; } };
  const writeAreas = a => { try { localStorage.setItem(AREAS_KEY, JSON.stringify(a)); } catch (e) { /* ple */ } };
  const lng2x = (lng, z) => Math.min(2 ** z - 1, Math.max(0, Math.floor((lng + 180) / 360 * 2 ** z)));
  const lat2y = (lat, z) => {
    const r = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
    return Math.min(2 ** z - 1, Math.max(0, Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * 2 ** z)));
  };
  function tileRanges(b, maxZ) {
    const out = [];
    for (let z = OFF_MIN_Z; z <= maxZ; z++) out.push({ z, x0: lng2x(b.w, z), x1: lng2x(b.e, z), y0: lat2y(b.n, z), y1: lat2y(b.s, z) });
    return out;
  }
  const countTiles = (b, maxZ) => tileRanges(b, maxZ).reduce((a, r) => a + (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1), 0);
  function areaTiles(b, maxZ) {
    const out = [];
    tileRanges(b, maxZ).forEach(r => { for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) out.push(ignUrl(r.z, x, y)); });
    return out;
  }
  const fmtMB = bytes => (bytes / 1048576).toLocaleString(locale(), { maximumFractionDigits: bytes < 10485760 ? 1 : 0 }) + ' MB';
  // esborra les tessel·les que ja no són de cap zona desada
  async function cleanTiles() {
    const keep = new Set(readAreas().flatMap(a => areaTiles(a.b, a.maxZ)));
    const cache = await caches.open(TILE_CACHE);
    const keys = await cache.keys();
    await Promise.all(keys.filter(k => !keep.has(k.url)).map(k => cache.delete(k)));
  }
  function fetchTile(u) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    return fetch(u, { mode: 'cors', signal: ctrl.signal }).finally(() => clearTimeout(timer));
  }

  function openOfflineMaps() {
    if (!('caches' in window)) { toast(t('offline.unsupported')); return; }
    let map = null, areaLayer = null, busy = null;
    const body = `
      <p class="muted small">${t('offline.intro')}</p>
      <div id="offMap" class="map off-map" role="application" aria-label="${t('offline.title')}"></div>
      <p class="small off-est" id="offEst"></p>
      <label class="f"><span>${t('offline.name')}</span><input name="aname" maxlength="60" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="detail"> <span>${t('offline.detail')}</span></label>
      <div class="off-prog" id="offProg" hidden><div class="off-bar"><span id="offBar"></span></div><p class="small" id="offProgTxt" aria-live="polite"></p></div>
      <h3>${t('offline.saved')}</h3>
      <ul class="list" id="offList"></ul>
      <p class="muted small" id="offUsage"></p>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.close')}</button>
      <button type="submit" class="btn primary" id="offGo">⬇ ${t('offline.download')}</button>`;
    const dlg = openSheet(t('offline.title'), body, foot);
    const form = $('form', dlg);
    const goBtn = $('#offGo', dlg);
    form.aname.value = t('offline.defaultName', { n: readAreas().length + 1 });

    const curBounds = () => { const b = map.getBounds(); return { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast() }; };
    const maxZ = () => (form.detail.checked ? 17 : 16);
    const estimate = () => {
      if (!map || busy) return;
      const n = countTiles(curBounds(), maxZ());
      const est = $('#offEst', dlg);
      if (n > OFF_MAX_TILES) { est.textContent = t('offline.tooBig'); est.classList.add('err-text'); goBtn.disabled = true; return; }
      est.classList.remove('err-text');
      est.textContent = t('offline.estimate', { n: fmtInt(n), mb: fmtMB(n * TILE_KB * 1024) });
      goBtn.disabled = !navigator.onLine;
      if (!navigator.onLine) est.textContent += ' · ' + t('offline.needNet');
    };
    form.detail.onchange = estimate;

    const drawAreas = () => {
      if (!map) return;
      if (areaLayer) areaLayer.remove();
      areaLayer = window.L.layerGroup(readAreas().map(a => window.L.rectangle([[a.b.s, a.b.w], [a.b.n, a.b.e]],
        { color: '#2f5d3a', weight: 2, fillOpacity: 0.08, interactive: false }))).addTo(map);
    };
    const usage = () => {
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate()
        .then(e => { const el = $('#offUsage', dlg); if (el) el.textContent = t('offline.usage', { mb: fmtMB(e.usage || 0) }); }).catch(() => {});
    };
    const renderList = () => {
      const areas = readAreas();
      const ul = $('#offList', dlg);
      ul.innerHTML = areas.length ? areas.map(a => `<li class="row-del">
          <button type="button" class="list-item" data-view="${esc(a.id)}">
            <span class="pin" aria-hidden="true">🗺️</span>
            <span class="li-main"><span class="li-title">${esc(a.name)}</span>
              <span class="li-sub">${t('offline.areaInfo', { n: fmtInt(a.tiles), mb: fmtMB(a.bytes || 0), d: new Date(a.date).toLocaleDateString(locale()) })}${a.failed ? ' · ⚠ ' + t('offline.someFailed', { n: a.failed }) : ''}</span></span>
          </button>
          <button class="icon-btn del-x" data-offdel="${esc(a.id)}" type="button" aria-label="${t('common.delete')} ${esc(a.name)}" title="${t('common.delete')}">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button></li>`).join('') : `<li class="muted small pad-li">${t('offline.none')}</li>`;
      $$('[data-view]', ul).forEach(b => b.onclick = () => {
        const a = readAreas().find(x => x.id === b.dataset.view);
        if (a && map) map.fitBounds([[a.b.s, a.b.w], [a.b.n, a.b.e]]);
      });
      $$('[data-offdel]', ul).forEach(b => b.onclick = async () => {
        const a = readAreas().find(x => x.id === b.dataset.offdel);
        if (!a || busy || !(await confirmBox(t('offline.deleteConfirm', { n: a.name })))) return;
        writeAreas(readAreas().filter(x => x.id !== a.id));
        await cleanTiles().catch(() => {});
        toast(t('common.deleted'));
        if (dlg.open) { renderList(); drawAreas(); usage(); }
      });
      usage();
    };
    renderList();

    loadLeaflet().then(L => {
      if (!dlg.open) return;
      map = L.map($('#offMap', dlg));
      addTiles(L, map, 'ign');
      const areas = readAreas();
      const pts = state.locations.filter(hasCoords).map(x => [+x.lat, +x.lng]);
      if (pts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 13 });
      else if (areas.length) { const a = areas[areas.length - 1]; map.fitBounds([[a.b.s, a.b.w], [a.b.n, a.b.e]]); }
      else map.setView([41.7, 1.8], 8);
      drawAreas();
      map.on('moveend zoomend', estimate);
      setTimeout(() => { if (map) { map.invalidateSize(); estimate(); } }, 200);
    }).catch(() => { const el = $('#offMap', dlg); el.classList.add('map-err'); el.innerHTML = `<p class="muted">${t('dash.mapLoadErr')}</p>`; goBtn.disabled = true; });
    dlg.addEventListener('close', () => { if (busy) busy.cancel = true; if (map) { map.remove(); map = null; } });

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (busy) { busy.cancel = true; return; }          // durant la descàrrega el botó fa d'«Atura»
      if (!map) return;
      const b = curBounds(), mz = maxZ();
      const urls = areaTiles(b, mz);
      if (urls.length > OFF_MAX_TILES || !navigator.onLine) { estimate(); return; }
      const name = form.aname.value.trim() || t('offline.defaultName', { n: readAreas().length + 1 });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const job = busy = { cancel: false };
      goBtn.textContent = t('offline.stop');
      $('#offProg', dlg).hidden = false;
      const bar = $('#offBar', dlg), txt = $('#offProgTxt', dlg);
      let cache;
      try { cache = await caches.open(TILE_CACHE); } catch (e) { busy = null; toast(t('offline.storageErr')); return; }
      let done = 0, failed = 0, bytes = 0, next = 0, fullErr = false;
      const progress = () => {
        bar.style.width = (100 * done / urls.length).toFixed(1) + '%';
        txt.textContent = t('offline.progress', { d: fmtInt(done), n: fmtInt(urls.length), mb: fmtMB(bytes) });
      };
      progress();
      const worker = async () => {
        while (next < urls.length && !job.cancel && !fullErr) {
          const u = urls[next++];
          try {
            const hit = await cache.match(u);
            if (hit) bytes += +(hit.headers.get('Content-Length') || TILE_KB * 1024);
            else {
              let res = await fetchTile(u).catch(() => null);
              if (!res || !res.ok) res = await fetchTile(u);   // un segon intent
              if (!res.ok) throw new Error('tile');
              const blob = await res.blob();
              bytes += blob.size;
              try {
                await cache.put(u, new Response(blob, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'image/jpeg', 'Content-Length': String(blob.size) } }));
              } catch (e) { fullErr = true; throw e; }       // dispositiu ple
            }
          } catch (e) { failed++; }
          done++;
          if (done % 5 === 0 || done === urls.length) progress();
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      progress();
      busy = null;
      if (!dlg.open && !job.cancel) { /* s'ha tancat: es desa igualment */ }
      if (job.cancel || fullErr) {
        await cleanTiles().catch(() => {});
        toast(fullErr ? t('offline.storageErr') : t('offline.cancelled'));
      } else {
        const areas = readAreas();
        areas.push({ id: uid(), name, b, maxZ: mz, tiles: urls.length - failed, bytes, failed, date: Date.now() });
        writeAreas(areas);
        toast(failed ? t('offline.doneSome', { n: failed }) : t('offline.done', { n: name }));
      }
      if (!dlg.open) return;
      goBtn.textContent = '⬇ ' + t('offline.download');
      $('#offProg', dlg).hidden = true;
      form.aname.value = t('offline.defaultName', { n: readAreas().length + 1 });
      renderList(); drawAreas(); estimate();
    });
  }
  function pinIcon() {
    return window.L.divIcon({
      className: 'pin-icon',
      html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
      iconSize: [34, 34], iconAnchor: [17, 33], tooltipAnchor: [0, -28]
    });
  }
  /* Catàleg: mapa amb totes les ubicacions; en tocar-ne una s'obre la fitxa */
  let catalogMap = null;
  function renderLocationsMap(el) {
    if (!el) return;
    loadLeaflet().then(L => {
      if (!el.isConnected) return;
      const map = catalogMap = L.map(el);
      addTiles(L, map);
      const pts = [];
      state.locations.filter(hasCoords).forEach(l => {
        const ll = [+l.lat, +l.lng];
        pts.push(ll);
        L.marker(ll, { icon: pinIcon() }).addTo(map).bindTooltip(esc(l.name)).on('click', () => (viewing ? openFriendLocation(l.id) : openLocation(l.id)));
      });
      if (pts.length === 1) map.setView(pts[0], 13); else map.fitBounds(pts, { padding: [30, 30], maxZoom: 13 });
    }).catch(() => { el.classList.add('map-err'); el.innerHTML = `<p class="muted">${t('dash.mapLoadErr')}</p>`; });
  }
  const hasCoords = l => l && l.lat !== '' && l.lng !== '' && l.lat != null && l.lng != null && isFinite(parseFloat(l.lat)) && isFinite(parseFloat(l.lng));

  function renderMapView(box, recs) {
    const metric = METRICS.includes(state.mapMetric) ? state.mapMetric : 'weight';
    const byLoc = new Map();
    recs.forEach(r => {
      if (!byLoc.has(r.locationId)) byLoc.set(r.locationId, { kg: 0, outs: new Set(), sp: new Map() });
      const a = byLoc.get(r.locationId);
      a.kg += r.weight; a.outs.add(r.outingId);
      a.sp.set(r.speciesId, (a.sp.get(r.speciesId) || 0) + r.weight);
    });
    const val = a => (metric === 'outings' ? a.outs.size : a.kg * wFactor());
    const rows = [...byLoc.entries()].map(([id, a]) => ({ loc: locationById(id), a, v: val(a) }))
      .filter(x => x.loc).sort((x, y) => y.v - x.v);
    const withC = rows.filter(x => hasCoords(x.loc));
    const noC = rows.length - withC.length;
    box.innerHTML = `
      <article class="card pad map-card">
        <div class="row-inline between map-head">
          <span class="small muted">${t('dash.mapSize')}</span>
          <div class="seg tabs2 mini">${METRICS.map(m => `<button class="seg-btn ${metric === m ? 'on' : ''}" data-mm="${m}" type="button">${t('metric.' + m)}</button>`).join('')}</div>
        </div>
        <div id="map" class="map" role="region" aria-label="${t('dash.viewMap')}"></div>
        ${noC ? `<p class="muted small">${t(noC === 1 ? 'dash.mapNoCoords1' : 'dash.mapNoCoords', { n: noC })}</p>` : ''}
        ${!withC.length ? `<p class="muted small">${t(recs.length ? 'dash.mapEmpty' : 'dash.noData')}</p>` : ''}
      </article>
      ${rows.length ? `<article class="card pad"><div class="table-scroll"><table class="data-table">
        <tr><th>${t('dim.location')}</th><th>${t('metric.weight')}</th><th>${t('metric.outings')}</th></tr>
        ${rows.map(x => `<tr><th>${esc(x.loc.name)}</th><td>${fmtW(x.a.kg)}</td><td>${fmtInt(x.a.outs.size)}</td></tr>`).join('')}
      </table></div></article>` : ''}`;
    $$('[data-mm]', box).forEach(b => b.onclick = () => { state.mapMetric = b.dataset.mm; save(); renderMapView(box, recs); });
    if (mapInstance) { mapInstance.remove(); mapInstance = null; }
    const el = $('#map', box);
    loadLeaflet().then(L => {
      if (!el.isConnected) return;
      const map = mapInstance = L.map(el);
      addTiles(L, map);
      const max = Math.max(1e-9, ...withC.map(x => x.v));
      const color = palette()[0];
      const pts = [];
      withC.forEach(x => {   // de mayor a menor: los pequeños quedan encima
        const ll = [parseFloat(x.loc.lat), parseFloat(x.loc.lng)];
        pts.push(ll);
        const top = [...x.a.sp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => esc(spName(speciesById(id)))).join(', ');
        L.circleMarker(ll, { radius: 7 + 20 * Math.sqrt(x.v / max), color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 0.72 })
          .addTo(map)
          .bindTooltip(esc(x.loc.name))
          .bindPopup(`<b>${esc(x.loc.name)}</b>${x.loc.area ? `<br>${esc(x.loc.area)}` : ''}
            <br>${fmtW(x.a.kg)} · ${t(x.a.outs.size === 1 ? 'records.count1' : 'records.count', { n: x.a.outs.size })}
            ${top ? `<br><small>${top}</small>` : ''}`);
      });
      if (pts.length === 1) map.setView(pts[0], 12);
      else if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 13 });
      else map.setView([40.4, -3.7], 5);
    }).catch(() => { el.classList.add('map-err'); el.innerHTML = `<p class="muted">${t('dash.mapLoadErr')}</p>`; });
  }

  /* ------------------------------------------------------------------ */
  /* Importar ubicaciones: KML/KMZ (Google My Maps, Earth), GPX, GeoJSON, CSV */
  /* ------------------------------------------------------------------ */
  const normKey = str => String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  function centroid(pts) {
    if (!pts.length) return null;
    return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
  }
  function childText(el, tag) {
    for (const c of el.children) if (c.localName === tag) return c.textContent.trim();
    return '';
  }
  function parseXML(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('xml');
    return doc;
  }
  function parseKML(text) {
    const doc = parseXML(text);
    return [...doc.getElementsByTagNameNS('*', 'Placemark')].map(pm => {
      const pts = [];
      [...pm.getElementsByTagNameNS('*', 'coordinates')].forEach(c => c.textContent.trim().split(/\s+/).forEach(tup => {
        const [lng, lat] = tup.split(',').map(Number);
        if (isFinite(lat) && isFinite(lng)) pts.push([lat, lng]);
      }));
      let folder = pm.parentElement;
      while (folder && folder.localName !== 'Folder') folder = folder.parentElement;
      return { name: childText(pm, 'name'), area: folder ? childText(folder, 'name') : '', c: centroid(pts) };
    });
  }
  function parseGPX(text) {
    const doc = parseXML(text);
    return [...doc.getElementsByTagNameNS('*', 'wpt'), ...doc.getElementsByTagNameNS('*', 'rtept')].map(w => ({
      name: childText(w, 'name'), area: '', c: [parseFloat(w.getAttribute('lat')), parseFloat(w.getAttribute('lon'))]
    }));
  }
  function parseGeoJSON(text) {
    const j = JSON.parse(text);
    const feats = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : [{ geometry: j, properties: {} }];
    const flat = (co, out) => { if (typeof co[0] === 'number') out.push([co[1], co[0]]); else co.forEach(x => flat(x, out)); return out; };
    return (feats || []).filter(f => f && f.geometry).map(f => {
      const p = f.properties || {};
      const pick = keys => { for (const k of Object.keys(p)) if (keys.includes(normKey(k))) return String(p[k] == null ? '' : p[k]); return ''; };
      const g = f.geometry;
      const pts = g.type === 'GeometryCollection' ? g.geometries.flatMap(x => flat(x.coordinates || [], [])) : flat(g.coordinates || [], []);
      return { name: pick(['name', 'nom', 'nombre', 'title', 'titol', 'titulo']), area: pick(['area', 'zona', 'comarca', 'region']), c: centroid(pts) };
    });
  }
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const delim = [';', '\t', ','].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const head = (rows.shift() || []).map(normKey);
    const idx = keys => head.findIndex(h => keys.includes(h));
    const iN = idx(['name', 'nom', 'nombre', 'ubicacio', 'ubicacion', 'lloc', 'lugar', 'title']);
    const iLat = idx(['lat', 'latitude', 'latitud']);
    const iLng = idx(['lon', 'lng', 'long', 'longitude', 'longitud']);
    const iA = idx(['area', 'zona', 'comarca', 'region']);
    if (iLat < 0 || iLng < 0) throw new Error('csv');
    const num = v => parseFloat(String(v || '').trim().replace(',', '.'));
    return rows.filter(r => r.length > 1).map(r => ({
      name: iN >= 0 ? (r[iN] || '').trim() : '', area: iA >= 0 ? (r[iA] || '').trim() : '', c: [num(r[iLat]), num(r[iLng])]
    }));
  }
  // KMZ = ZIP con un .kml dentro (Google My Maps lo exporta así por defecto)
  async function kmzToText(buf) {
    const dv = new DataView(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    const count = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    for (let i = 0; i < count; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nlen));
      p += 46 + nlen + xlen + clen;
      if (!/\.kml$/i.test(name)) continue;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = new Uint8Array(buf, start, csize);
      if (method === 0) return new TextDecoder().decode(data);
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    throw new Error('nokml');
  }
  function parseLocationsText(fileName, text) {
    const ext = fileName.toLowerCase().split('.').pop();
    const head = text.trim().slice(0, 400);
    if (ext === 'kml' || head.includes('<kml')) return parseKML(text);
    if (ext === 'gpx' || head.includes('<gpx')) return parseGPX(text);
    if (ext === 'geojson' || ext === 'json' || head.startsWith('{')) return parseGeoJSON(text);
    return parseCSV(text);
  }

  async function importLocationsFile(file) {
    if (!file) return;
    let list;
    // una foto o una captura: es llegeixen les coordenades de la imatge
    if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|heic|heif|gif|bmp|avif)$/i.test(file.name)) { addLocationFromPhoto(undefined, file); return; }
    let buf;
    try { buf = await file.arrayBuffer(); }
    catch (e) { console.warn(e); toast(t('import.cantOpen')); return; }   // p. ex. un fitxer de Drive que no és al mòbil
    try {
      const sig = new Uint8Array(buf.slice(0, 2));
      const isKmz = sig[0] === 0x50 && sig[1] === 0x4b;                    // ZIP, encara que el nom no acabi en .kmz
      const text = isKmz ? await kmzToText(buf) : new TextDecoder().decode(buf);
      try { list = parseLocationsText(isKmz ? 'x.kml' : file.name, text); }
      catch (e) { list = []; }
      // un text qualsevol amb coordenades escrites
      if (!list.length && !text.includes('\u0000') && text.length < 2e6) list = Coords.parse(text).map(c => ({ name: c.name, area: '', c: [c.lat, c.lng] }));
    } catch (e) { list = []; }
    list = list
      .filter(x => x.c && isFinite(x.c[0]) && isFinite(x.c[1]) && Math.abs(x.c[0]) <= 90 && Math.abs(x.c[1]) <= 180)
      .map((x, i) => ({ name: (x.name || '').trim() || t('import.unnamed', { n: i + 1 }), area: (x.area || '').trim(), lat: x.c[0].toFixed(5), lng: x.c[1].toFixed(5) }));
    if (!list.length) {
      if (await confirmBox(t('import.badFile', { n: file.name }), { title: t('import.none'), ok: t('photo.btn'), danger: false })) addLocationFromPhoto();
      return;
    }
    const existing = new Set(state.locations.map(l => normKey(l.name)));
    const body = `
      <p>${t('import.found', { n: list.length })}</p>
      <label class="f"><span>${t('import.area')} <i class="muted">(${t('common.optional')})</i></span>
        <input id="impArea" placeholder="${t('location.areaPh')}"></label>
      <ul class="list pick-list">
        ${list.map((x, i) => {
          const dup = existing.has(normKey(x.name));
          return `<li><label class="pick-item">
            <input type="checkbox" value="${i}" ${dup ? '' : 'checked'}>
            <span class="li-main"><span class="li-title">${esc(x.name)}${dup ? ` <span class="badge">${t('import.exists')}</span>` : ''}</span>
              <span class="li-sub">${x.area ? esc(x.area) + ' · ' : ''}${x.lat}, ${x.lng}</span></span>
          </label></li>`;
        }).join('')}
      </ul>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('import.btn')}</button>`;
    const dlg = openSheet(t('import.title'), body, foot);
    $('form', dlg).addEventListener('submit', ev => {
      ev.preventDefault();
      const fallbackArea = $('#impArea', dlg).value.trim();
      const chosen = $$('.pick-list input:checked', dlg).map(b => list[+b.value]);
      chosen.forEach(x => state.locations.push({ id: uid(), name: x.name, area: x.area || fallbackArea, lat: x.lat, lng: x.lng }));
      save(); dlg.close(); toast(t('import.done', { n: chosen.length })); render();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Compartir con amigos (solo lectura)                                  */
  /* ------------------------------------------------------------------ */
  const personName = p => (p && (p.name || p.email)) || '?';
  const noLocLabel = () => (viewing && !viewing.locations ? t('share.privateLoc') : t('common.noLocation'));

  function peopleChipsHTML() {
    if (mode !== 'cloud' || !sharedWithMe.length) return '';
    return `<div class="chips people" role="tablist" aria-label="${t('share.title')}">
      <button class="chip ${!viewing ? 'on' : ''}" data-person="" type="button">👤 ${t('share.me')}</button>
      ${sharedWithMe.map(f => `<button class="chip ${viewing && viewing.uid === f.uid ? 'on' : ''}" data-person="${esc(f.uid)}" type="button">${esc(personName(f))}</button>`).join('')}
    </div>
    ${viewing ? `<p class="muted small readonly-note">👀 ${t('share.viewing', { n: esc(personName(viewing)) })} · ${t('share.readOnly')}${!viewing.locations ? ' · ' + t('share.noLocAccess') : ''}</p>` : ''}`;
  }
  function wirePeople(root) {
    $$('[data-person]', root).forEach(b => b.onclick = () => {
      const id = b.dataset.person;
      if (!id) exitFriendView();
      else { const f = sharedWithMe.find(x => x.uid === id); if (f) viewFriend(f); }
    });
  }

  async function viewFriend(f) {
    toast(t('share.loading'));
    let d;
    try { d = await cloud.readFriend(f.uid, f.locations); }
    catch (e) { console.error(e); toast(t('share.loadErr')); return; }
    if (mode !== 'cloud') return;
    if (!viewing) ownState = state;
    const stored = new Map(d.species.map(x => [x.id, x]));
    const species = PREDEFINED_SPECIES.map(x => stored.get(x.id) || { ...x, builtin: true, hidden: false });
    d.species.forEach(x => { if (!PREDEFINED_SPECIES.some(p => p.id === x.id)) species.push(x); });
    viewing = { ...f };
    // mis preferencias (idioma, gráficos, temporadas...) con los datos del amigo
    state = {
      ...ownState,
      outings: d.outings, locations: d.locations, species,
      widgets: ownState.widgets.map(w => ({ ...w })),
      dash: { ...ownState.dash, location: '', species: '' },
      recYear: '',
      tab: ['records', 'dashboard', 'catalog'].includes(ownState.tab) ? ownState.tab : 'records'
    };
    render();
    window.scrollTo(0, 0);
  }
  function exitFriendView() {
    if (!viewing) return;
    const tab = state.tab;
    state = ownState;
    state.tab = tab;
    ownState = null;
    viewing = null;
    render();
  }

  function openOutingReadOnly(id) {
    const o = state.outings.find(x => x.id === id);
    if (!o) return;
    const loc = locationById(o.locationId);
    const body = `
      <p class="muted">${esc(personName(viewing))} · ${t('share.readOnly')}</p>
      <h4>${t('outing.location')}</h4>
      <p>${esc(loc ? loc.name : noLocLabel())}${loc && loc.area ? ` <span class="muted">· ${esc(loc.area)}</span>` : ''}</p>
      <h4>${t('outing.species')}</h4>
      <ul class="ingredients">${o.items.map(i => `<li>${esc(spName(speciesById(i.speciesId)))}${i.weight ? ` — ${fmtW(i.weight)}` : ''}</li>`).join('')}</ul>
      ${o.notes ? `<h4>${t('outing.notes')}</h4><p>${esc(o.notes)}</p>` : ''}`;
    openSheet(fmtDate(o.date), body, `<span class="spacer"></span><button type="button" class="btn primary" data-close>${t('common.close')}</button>`);
  }

  /* ------------------------------------------------------------------ */
  /* Amics: pantalla, safata d'entrada i enviar ubicacions/receptes       */
  /* ------------------------------------------------------------------ */
  function renderFriends(v) {
    if (mode !== 'cloud' || !cloud || !cloud.watchShares) { v.innerHTML = ''; return; }
    const verified = cloud.emailVerified();
    const fmtWhen = ms => (ms ? new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(ms)) : '');
    const itemName = it => (it.type === 'location' ? (it.data && it.data.name) : (it.data && it.data.title)) || '?';
    const mineIds = new Set(myViewers.map(f => f.uid));
    const withMeIds = new Set(sharedWithMe.map(f => f.uid));
    v.innerHTML = `
      <h2 class="page-title">👥 ${t('friends.title')}</h2>
      ${verified ? '' : `<div class="banner col"><p>${t('share.verifyNeeded')}</p>
        <div class="row-inline"><button class="btn small primary" id="sendVerify" type="button">${t('share.sendVerify')}</button>
        <button class="btn small ghost" id="checkVerify" type="button">${t('share.checkVerify')}</button></div></div>`}

      ${inbox.length ? `<section class="card pad">
        <h3>📥 ${t('friends.inbox')} <span class="badge">${inbox.length}</span></h3>
        <ul class="list">${inbox.map(it => `
          <li class="share-row inbox-row">
            <span class="inbox-icon" aria-hidden="true">${it.type === 'location' ? '📍' : '🍽'}</span>
            <span class="li-main"><span class="li-title">${esc(itemName(it))}</span>
              <span class="li-sub">${t(it.type === 'location' ? 'friends.typeLocation' : 'friends.typeRecipe')} · ${t('friends.from', { n: esc(it.fromName || it.fromEmail || '?') })} · ${fmtWhen(it.createdAt)}</span></span>
            <button class="btn small primary" data-accept="${esc(it.id)}" type="button">${t('friends.accept')}</button>
            <button class="icon-btn" data-discard="${esc(it.id)}" type="button" aria-label="${t('friends.discard')}" title="${t('friends.discard')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          </li>`).join('')}</ul>
      </section>` : ''}

      <section class="card pad share">
        <h3>${t('friends.mine')}</h3>
        <p class="muted small">${t('share.hint')}</p>
        ${myViewers.length ? `<ul class="list">${myViewers.map(f => `
          <li class="share-row">
            <span class="avatar sm" aria-hidden="true">${esc(personName(f).charAt(0).toUpperCase())}</span>
            <span class="li-main"><span class="li-title">${esc(personName(f))}</span>${f.name && f.email ? `<span class="li-sub">${esc(f.email)}</span>` : ''}
              <label class="check small"><input type="checkbox" data-locacc="${esc(f.uid)}" ${f.locations ? 'checked' : ''}> ${t('share.locations')}</label></span>
            ${withMeIds.has(f.uid) ? `<button class="btn small ghost" data-viewfriend="${esc(f.uid)}" type="button">${t('friends.viewProfile')}</button>` : ''}
            <button class="icon-btn" data-unshare="${esc(f.uid)}" type="button" aria-label="${t('common.delete')}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3"/></svg></button>
          </li>`).join('')}</ul>` : `<p class="muted small">${t('share.noneMine')}</p>`}
        <div class="row-inline share-add">
          <input type="email" id="shareEmail" inputmode="email" autocomplete="off" placeholder="${t('share.emailPh')}">
          <button class="btn primary" id="shareAdd" type="button">${t('friends.add')}</button>
        </div>
      </section>

      <section class="card pad share">
        <h3>${t('share.withMe')}</h3>
        ${sharedWithMe.length ? `<ul class="list">${sharedWithMe.map(f => `
          <li class="share-row">
            <span class="avatar sm" aria-hidden="true">${esc(personName(f).charAt(0).toUpperCase())}</span>
            <span class="li-main"><span class="li-title">${esc(personName(f))}</span><span class="li-sub">${f.locations ? t('share.withLocations') : t('share.noLocAccess')}</span></span>
            <button class="btn small primary" data-viewfriend="${esc(f.uid)}" type="button">${t('friends.viewProfile')}</button>
            ${!mineIds.has(f.uid) && f.email ? `<button class="btn small ghost" data-shareback="${esc(f.email)}" type="button">${t('friends.shareBack')}</button>` : ''}
          </li>`).join('')}</ul>` : `<p class="muted small">${t('share.noneWithMe')}</p>`}
      </section>`;

    const busy = (btn, on) => { if (btn) btn.disabled = on; };
    if ($('#sendVerify', v)) $('#sendVerify', v).onclick = async () => {
      try { await cloud.sendVerification(); toast(t('share.verifySent')); } catch (e) { toast(shareErr(e)); }
    };
    if ($('#checkVerify', v)) $('#checkVerify', v).onclick = async () => {
      try { const ok = await cloud.refreshVerification(); toast(t(ok ? 'share.verifiedOk' : 'share.notVerified')); if (ok) render(); }
      catch (e) { toast(shareErr(e)); }
    };
    const addFriend = async (email, btn) => {
      busy(btn, true);
      try { const f = await cloud.addViewer(email); toast(t('share.added', { n: f.name || email })); if ($('#shareEmail', v)) $('#shareEmail', v).value = ''; }
      catch (err) { toast(shareErr(err)); }
      busy(btn, false);
    };
    $('#shareAdd', v).onclick = e => { const email = $('#shareEmail', v).value.trim(); if (email) addFriend(email, e.target); };
    $$('[data-shareback]', v).forEach(b => b.onclick = () => addFriend(b.dataset.shareback, b));
    $$('[data-unshare]', v).forEach(b => b.onclick = async () => {
      const f = myViewers.find(x => x.uid === b.dataset.unshare);
      if (!f || !(await confirmBox(t('share.unshareConfirm', { n: personName(f) }), { ok: t('share.unshareOk') }))) return;
      try { await cloud.removeViewer(f.uid); toast(t('share.removed', { n: personName(f) })); } catch (e) { toast(shareErr(e)); }
    });
    $$('[data-locacc]', v).forEach(c => c.onchange = async () => {
      try { await cloud.setLocationAccess(c.dataset.locacc, c.checked); toast(t('common.saved')); }
      catch (e) { c.checked = !c.checked; toast(shareErr(e)); }
    });
    $$('[data-viewfriend]', v).forEach(b => b.onclick = () => {
      const f = sharedWithMe.find(x => x.uid === b.dataset.viewfriend);
      if (f) { state.tab = 'dashboard'; viewFriend(f); }
    });
    $$('[data-accept]', v).forEach(b => b.onclick = () => { const it = inbox.find(x => x.id === b.dataset.accept); if (it) acceptInboxItem(it); });
    $$('[data-discard]', v).forEach(b => b.onclick = async () => {
      const it = inbox.find(x => x.id === b.dataset.discard);
      if (!it) return;
      const name = (it.type === 'location' ? it.data && it.data.name : it.data && it.data.title) || '?';
      if (!(await confirmBox(t('friends.discardConfirm', { n: name }), { ok: t('friends.discard') }))) return;
      try { await cloud.deleteInboxItem(it.id); } catch (e) { toast(shareErr(e)); }
    });
  }

  /* Bolets d'una recepta rebuda: pel codi, pel nom (espècies pròpies de l'amic) o pel text de la recepta */
  function receivedSpecies(d) {
    const key = x => normWords(x).trim();
    const ids = new Set();
    (d.species || []).forEach(id => {
      if (speciesById(id)) { ids.add(id); return; }
      const info = (d.speciesNames || []).find(x => x.id === id);
      if (!info) return;
      const names = [info.es, info.ca, info.sci].filter(Boolean).map(key);
      const same = state.species.find(s => [s.es, s.ca, s.sci].filter(Boolean).some(n => names.includes(key(n))));
      if (same) ids.add(same.id);
    });
    if (ids.size) return { species: [...ids], mixed: false };
    return d.mixed ? { species: [], mixed: true } : classifyRecipe(d.title, d.ingredients);
  }
  /* Afegir al meu catàleg una ubicació o recepta rebuda */
  const accepting = new Set();
  async function acceptInboxItem(it) {
    if (accepting.has(it.id)) return;      // doble toc
    const d = it.data || {};
    const finish = async () => {
      accepting.add(it.id);
      try { await cloud.deleteInboxItem(it.id); } catch (e) { console.warn(e); accepting.delete(it.id); }
    };
    if (it.type === 'location') {
      const loc = { id: uid(), name: uniqueLocName(d.name || '?', null), area: d.area || '', lat: d.lat || '', lng: d.lng || '' };
      state.locations.push(loc);
      save();
      toast(t('friends.acceptedLoc', { n: loc.name }));
      return finish();
    }
    // recepta que ja ve amb l'app: no se'n fa una còpia, només es mostra
    const own = d.builtin && RECIPES.find(r => r.id === d.builtin);
    const rec = own || {
      id: 'r-' + uid(), title: d.title || '', intro: d.intro || '', time: d.time || '', serves: d.serves || '',
      ingredients: d.ingredients || [], steps: d.steps || [], source: d.source || '', image: d.image || '', ...receivedSpecies(d)
    };
    if (!own && (!rec.title || (!rec.species.length && !rec.mixed))) {
      // falta el bolet: que el triï. No s'esborra de la safata fins que es desa.
      openRecipeEditor(null, { ...rec, imported: true }, finish);
      return;
    }
    if (!own) state.recipes.push(rec);
    showOnPlate(rec.mixed ? [] : rec.species || []);
    state.plateTab = 'recipes';
    go('plate');
    openRecipe(rec.id);
    toast(t(own ? 'friends.alreadyHave' : 'friends.acceptedRecipe', { n: recipeText({ ...rec, custom: !own }).title }));
    return finish();
  }

  /* Triar amics i enviar-los una ubicació o una recepta */
  async function shareWithFriends(item, name) {
    if (mode !== 'cloud' || !cloud || !cloud.sendToFriend) return;
    // amics en qualsevol dels dos sentits: els que he afegit jo i els que m'han afegit a mi
    const people = myViewers.concat(sharedWithMe.filter(f => !myViewers.some(m => m.uid === f.uid)));
    if (!people.length) {
      if (await confirmBox(t('friends.noFriendsYet'), { title: t('friends.pickTitle'), ok: t('friends.open'), danger: false })) {
        $$('dialog[open]', document).forEach(d => d.close());
        go('friends');
      }
      return;
    }
    const body = `
      <p class="small">${t('friends.pickHint', { n: esc(name || '') })}</p>
      <ul class="list pick-list">${people.map(f => `<li><label class="pick-item">
        <input type="checkbox" value="${esc(f.uid)}" ${people.length === 1 ? 'checked' : ''}>
        <span class="avatar sm" aria-hidden="true">${esc(personName(f).charAt(0).toUpperCase())}</span>
        <span class="li-main"><span class="li-title">${esc(personName(f))}</span>${f.name && f.email ? `<span class="li-sub">${esc(f.email)}</span>` : ''}</span>
      </label></li>`).join('')}</ul>
      <p class="err" id="err" hidden></p>`;
    const foot = `<span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>${t('common.cancel')}</button>
      <button type="submit" class="btn primary">${t('friends.send')}</button>`;
    const dlg = openSheet(t('friends.pickTitle'), body, foot);
    $('form', dlg).addEventListener('submit', async ev => {
      ev.preventDefault();
      const err = $('#err', dlg), btn = $('button[type=submit]', dlg);
      const picked = $$('.pick-list input:checked', dlg);
      if (!picked.length) { err.textContent = t('friends.pickNone'); err.hidden = false; return; }
      err.hidden = true;
      btn.disabled = true;
      btn.textContent = t('friends.sending');
      // sense connexió l'enviament queda desat al dispositiu i surt sol: no es deixa la finestra esperant
      const wait = new Promise(r => setTimeout(() => r('queued'), 10000));
      const res = await Promise.all(picked.map(b => Promise.race([cloud.sendToFriend(b.value, item).then(() => 'ok'), wait])
        .catch(e => { console.error(e); return (e && e.code) || 'error'; })));
      const failed = res.filter(x => x !== 'ok' && x !== 'queued');
      if (failed.length) {
        // els que ja han sortit es desmarquen, perquè en tornar-ho a provar no els arribi dues vegades
        picked.forEach((b, i) => { if (res[i] === 'ok' || res[i] === 'queued') b.checked = false; });
        const who = picked.filter((b, i) => failed.includes(res[i])).map(b => personName(people.find(p => p.uid === b.value))).join(', ');
        err.textContent = t(failed.includes('permission-denied') ? 'friends.sendDenied' : 'friends.sendErr', { n: who, c: failed[0] });
        err.hidden = false;
        btn.disabled = false;
        btn.textContent = t('friends.send');
        return;
      }
      dlg.close();
      toast(res.includes('queued') ? t('friends.queued') : t(res.length === 1 ? 'friends.sent1' : 'friends.sent', { n: res.length }));
    });
  }

  /* Catàleg d'un amic: només les seves ubicacions, de només lectura */
  function renderFriendCatalog(v) {
    const name = esc(personName(viewing));
    const locs = sortedLocations();
    const counts = new Map();
    state.outings.forEach(o => counts.set(o.locationId, (counts.get(o.locationId) || 0) + 1));
    let html = peopleChipsHTML() + `<h3 class="page-title small-title">📍 ${t('catalog.locations')} · ${name}</h3>`;
    if (!viewing.locations) html += `<p class="muted">${t('friends.noLocations', { n: name })}</p>`;
    else {
      if (locs.some(hasCoords)) html += `<div id="locsMap" class="map locs-map" role="region" aria-label="${t('catalog.locations')}"></div>`;
      html += locs.length ? `<ul class="list">${locs.map(l => `
        <li><button class="list-item" data-floc="${esc(l.id)}" type="button">
          <span class="pin" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg></span>
          <span class="li-main"><span class="li-title">${esc(l.name)}</span><span class="li-sub">${esc(l.area || '')}</span></span>
          <span class="li-side">${counts.get(l.id) ? t(counts.get(l.id) === 1 ? 'records.count1' : 'records.count', { n: counts.get(l.id) }) : ''}</span>
        </button></li>`).join('')}</ul>` : `<p class="muted">${t('catalog.noLocations')}</p>`;
    }
    v.innerHTML = html;
    wirePeople(v);
    $$('[data-floc]', v).forEach(b => b.onclick = () => openFriendLocation(b.dataset.floc));
    renderLocationsMap($('#locsMap', v));
  }
  function openFriendLocation(id) {
    const l = locationById(id);
    if (!l) return;
    const n = state.outings.filter(o => o.locationId === id).length;
    const ll = hasCoords(l) ? [+l.lat, +l.lng] : null;
    const body = `
      <p class="muted">${esc(personName(viewing))} · ${t('share.readOnly')}</p>
      ${l.area ? `<p><b>${t('location.area')}:</b> ${esc(l.area)}</p>` : ''}
      ${ll ? `<div id="flMap" class="mini-map"></div><p class="small">${ll[0].toFixed(5)}, ${ll[1].toFixed(5)} · <a href="https://www.google.com/maps?q=${ll[0]},${ll[1]}" target="_blank" rel="noopener">${t('location.openMap')} ↗</a></p>` : ''}
      ${n ? `<p class="small">${t(n === 1 ? 'records.count1' : 'records.count', { n })}</p>` : ''}
      <button type="button" class="btn primary block" id="copyLoc">${t('friends.addToMine')}</button>`;
    const dlg = openSheet(l.name, body, `<span class="spacer"></span><button type="button" class="btn ghost" data-close>${t('common.close')}</button>`);
    let map = null;
    if (ll) loadLeaflet().then(L => {
      if (!dlg.open) return;
      map = L.map($('#flMap', dlg));
      addTiles(L, map);
      L.marker(ll, { icon: pinIcon() }).addTo(map);
      map.setView(ll, 14);
      setTimeout(() => map && map.invalidateSize(), 200);
    }).catch(() => {});
    dlg.addEventListener('close', () => { if (map) { map.remove(); map = null; } });
    $('#copyLoc', dlg).onclick = () => {
      // es desa a les MEVES ubicacions (no a les de l'amic, que són de només lectura)
      const taken = new Set(ownState.locations.map(x => x.name.trim().toLowerCase()));
      let nm = l.name, i = 2;
      while (taken.has(nm.toLowerCase())) nm = `${l.name} (${i++})`;
      ownState.locations.push({ id: uid(), name: nm, area: l.area || '', lat: l.lat || '', lng: l.lng || '' });
      if (mode === 'cloud') cloud.write(toCloud(ownState));
      dlg.close();
      toast(t('friends.addedToMine', { n: nm }));
    };
  }

  function shareErr(e) {
    const c = (e && e.code) || '';
    if (c === 'share/not-found') return t('share.errNotFound');
    if (c === 'share/self') return t('share.errSelf');
    return t('share.err') + (c ? ` (${c})` : '');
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
    state.lastBackup = Date.now();
    save();
    const data = { app: 'gulets', version: APP_VERSION, exported: new Date().toISOString(),
      species: state.species, locations: state.locations, outings: state.outings, widgets: state.widgets, recipes: state.recipes };
    download(`gulets-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  }
  function exportCSV() {
    const dec = v => String(v).replace('.', ',');
    const q = s => `"${String(s == null ? '' : s).replace(/"/g, '""')}"`;
    const head = state.lang === 'ca'
      ? ['Data', 'Ubicació', 'Zona', 'Espècie', 'Nom científic', 'Pes (' + wUnit() + ')', 'Notes']
      : ['Fecha', 'Ubicación', 'Zona', 'Especie', 'Nombre científico', 'Peso (' + wUnit() + ')', 'Notas'];
    const lines = [head.map(q).join(';')];
    state.outings.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(o => {
      const l = locationById(o.locationId);
      o.items.forEach(it => {
        const s = speciesById(it.speciesId);
        lines.push([o.date, l ? l.name : '', l ? l.area : '', spName(s), s ? s.sci : '', dec(+((it.weight || 0) * wFactor()).toFixed(3)), o.notes].map(q).join(';'));
      });
    });
    download(`gulets-${todayISO()}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }
  function importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const d = JSON.parse(reader.result);
        if (!d || !Array.isArray(d.outings) || !Array.isArray(d.locations)) throw new Error('bad');
        if (!(await confirmBox(t('settings.importConfirm'), { title: t('common.confirmTitle'), ok: t('common.continue') }))) return;
        state = normalize({ ...state, species: d.species, locations: d.locations, outings: d.outings, widgets: d.widgets || state.widgets, recipes: d.recipes || state.recipes });
        save(); toast(t('settings.importOk')); render();
      } catch (e) { toast(t('settings.importErr')); }
    };
    reader.readAsText(file);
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

  const ready = () => mode === 'local' || mode === 'cloud';
  let resizeT;
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      if (ready() && state.tab === 'dashboard' && window.innerWidth !== lastW) { lastW = window.innerWidth; renderDashboard($('#view')); }
    }, 200);
  });
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.theme === 'auto') render(); });

  /* API usada por js/cloud.js para arrancar la app en el modo adecuado */
  let syncErrShown = false;
  let syncFailed = false;
  let syncState = 'synced';
  let retryT = null;
  const SYNC_ICONS = {
    synced: '<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
    pending: '<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18z"/><path d="M12 16v-5M10 13l2-2 2 2"/>',
    error: '<path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18z"/><path d="M12 11v2.5M12 15.5v.01"/>'
  };
  function syncText() { return t('sync.' + syncState); }
  function updateSyncIcon() {
    const b = document.getElementById('syncBtn');
    if (!b) return;
    b.hidden = mode !== 'cloud';
    b.className = 'sync-btn sync-' + syncState;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${SYNC_ICONS[syncState] || SYNC_ICONS.synced}</svg>`;
    b.title = syncText();
    b.setAttribute('aria-label', syncText());
  }
  $('#syncBtn').onclick = () => toast(syncText());
  $('#friendsBtn').onclick = () => { if (viewing) exitFriendView(); go('friends'); };

  /* Pide al navegador que no borre los datos de la app aunque le falte espacio */
  let storagePersisted = null;
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted()
      .then(p => p || navigator.storage.persist())
      .then(p => { storagePersisted = !!p; if ((mode === 'local' || mode === 'cloud') && state.tab === 'settings') render(); })
      .catch(() => {});
  }

  window.App = {
    loading() { mode = 'loading'; render(); },
    startLocal() {
      mode = 'local';
      state = normalize(readLocal(STORE_KEY) || {});
      if (purgeDemo(state)) save();
      render();
      setTimeout(fixPendingNames, 4000);
    },
    showLogin(api) {
      mode = 'login';
      cloud = api;
      user = null;
      viewing = null; ownState = null; myViewers = []; sharedWithMe = []; inbox = [];
      document.querySelectorAll('dialog').forEach(d => d.close());
      render();
    },
    signedIn(u, api) {
      user = u;
      cloud = api;
      mode = 'loading';
      render();
      api.subscribe(onCloudData);
      if (api.watchInbox) api.watchInbox(items => {
        const before = new Set(inbox.map(x => x.id));
        const fresh = items.filter(x => !before.has(x.id));
        inbox = items;
        applyChrome();
        if (mode !== 'cloud' || viewing) return;
        if (state.tab === 'friends') render(); else updateInboxBanner();
        if (fresh.length) toast('📥 ' + (fresh.length === 1
          ? t(fresh[0].type === 'location' ? 'friends.gotLocation' : 'friends.gotRecipe', { n: fresh[0].fromName || fresh[0].fromEmail || '?' })
          : t('friends.gotMany', { n: fresh.length })));
      });
      if (api.watchShares) api.watchShares(
        list => { myViewers = list; if (mode === 'cloud' && ['settings', 'friends'].includes(state.tab) && !viewing) render(); },
        list => {
          sharedWithMe = list;
          if (viewing) {
            const still = list.find(f => f.uid === viewing.uid);
            if (!still) { exitFriendView(); return; }
            if (still.locations !== viewing.locations) { viewFriend(still); return; }
          }
          if (mode === 'cloud' && ['records', 'dashboard', 'settings', 'friends'].includes(state.tab)) render();
        });
    },
    fatal(msg) { mode = 'error'; fatalMsg = msg; render(); },
    syncStatus(s) {
      syncState = s;
      updateSyncIcon();
      const el = document.getElementById('syncText');
      if (el) el.textContent = syncText();
    },
    syncOk() {
      if (!syncFailed) return;
      syncFailed = false;
      syncErrShown = false;
      clearTimeout(retryT);
      if (user) localStorage.removeItem(unsyncedKey());
    },
    syncError(e) {
      syncFailed = true;
      // copia local de seguridad de lo que no se ha podido guardar, hasta que se confirme
      if (user && mode === 'cloud') { try { localStorage.setItem(unsyncedKey(), JSON.stringify(toCloud(state))); } catch (err) { /* lleno */ } }
      if (!syncErrShown) { syncErrShown = true; toast(t('sync.error') + (e && e.code ? ` (${e.code})` : '')); }
      clearTimeout(retryT);
      retryT = setTimeout(retrySync, 30000);
    }
  };
  function retrySync() {
    if (mode === 'cloud' && syncFailed) cloud.write(toCloud(state));
  }
  window.addEventListener('online', retrySync);
  state = defaultState();
  render(); // pantalla de carga hasta que cloud.js decida el modo

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // L'app s'obre des de la còpia del dispositiu (encara que no hi hagi cobertura). Quan hi ha una
    // versió nova, el service worker la baixa en segon pla i aquí es recarrega si no s'està editant res.
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; }
      if (!document.querySelector('dialog[open]')) location.reload();
      else toast(t('app.updated'));
    });
  }
})();
