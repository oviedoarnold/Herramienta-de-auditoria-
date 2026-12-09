/* =====================================================================
   TECNO AUDIT · Lógica de la aplicación (JavaScript vanilla ES6+)
   ===================================================================== */
(function () {
  'use strict';

  const D = window.TA_DATA;
  const S = window.TA_STORAGE;

  /* ------------------------------------------------------------------
     Estado
     ------------------------------------------------------------------ */
  let state = S.load();
  let startupWarning = '';
  if (!state) {
    if (S.hasUnreadableData()) {
      S.backupUnreadable();
      startupWarning = 'Los datos guardados no se pudieron leer. Se conservó una copia y se cargaron los datos iniciales. Puede importar un respaldo JSON.';
    }
    state = D.createInitialState();
    S.save(state);
  }

  const ui = {
    view: 'home',
    tSearch: '', tPrio: '', tOwner: '', tStatus: 'Abiertas', doneSearch: '',
    ctrlSearch: '', ctrlArea: '', ctrlResult: '',
    findSearch: '', findPriority: '', findStatus: '',
    riskCell: null,
    evSearch: '', evStatus: '',
    opinionEdit: false
  };

  /* ------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------ */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const nl2br = (v) => esc(v).replace(/\n/g, '<br>');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fmtDate = (iso) => {
    if (!iso) return '—';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : esc(iso);
  };
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fmtLongDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? parseInt(m[3], 10) + ' de ' + MONTHS[parseInt(m[2], 10) - 1] + ' de ' + m[1] : esc(iso || '—');
  };
  const pct = (v) => (v === null || v === undefined || isNaN(v)) ? '—' : v.toLocaleString('es', { maximumFractionDigits: 1 }) + ' %';
  const areaName = (id) => (D.AREAS.find((a) => a.id === id) || { name: id || '—' }).name;
  const byCode = (list, code) => list.find((x) => x.code === code);
  const asList = (v) => Array.isArray(v) ? v : (v ? [v] : []);
  const nextCode = (list, prefix, pad) => {
    let max = 0;
    list.forEach((x) => { const m = new RegExp('^' + prefix + '(\\d+)$').exec(x.code || ''); if (m) max = Math.max(max, parseInt(m[1], 10)); });
    return prefix + String(max + 1).padStart(pad || 2, '0');
  };

  const RESULT_CLS = { 'Sustentado': 'ok', 'Parcial': 'warn', 'Sin soporte suficiente': 'bad', 'Pendiente de evaluación': 'muted' };
  const PRIO_CLS = { 'Alta': 'bad', 'Media': 'warn', 'Baja': 'info' };
  const badge = (text, cls) => '<span class="badge ' + (cls || '') + '">' + esc(text) + '</span>';
  const resultBadge = (r) => badge(r, RESULT_CLS[r] || 'muted');
  const prioBadge = (p) => p ? badge(p, PRIO_CLS[p] || 'muted') : '<span class="dim">—</span>';
  const statusBadge = (s) => {
    const cls = /Cerrad|Validad|Verificad/.test(s) ? 'ok' : /proceso|Programada|validación|Implementada|tratamiento|Monitoreado|Atendida/.test(s) ? 'info' : /Descartad|Rechazad/.test(s) ? 'muted' : 'neutral';
    return badge(s || '—', cls);
  };
  const scoreOf = (result) => ({ 'Sustentado': 2, 'Parcial': 1, 'Sin soporte suficiente': 0 })[result];
  const codeChips = (codes, kind) => asList(codes).length
    ? asList(codes).map((c) => '<button class="chip-link" data-action="open-' + kind + '" data-id="' + esc(c) + '">' + esc(c) + '</button>').join(' ')
    : '<span class="dim">—</span>';

  /* ------------------------------------------------------------------
     Cálculos
     ------------------------------------------------------------------ */
  function indexOfControls(list) {
    const r = { total: list.length, sust: 0, parc: 0, sin: 0, pend: 0 };
    list.forEach((c) => {
      if (c.result === 'Sustentado') r.sust++;
      else if (c.result === 'Parcial') r.parc++;
      else if (c.result === 'Sin soporte suficiente') r.sin++;
      else r.pend++;
    });
    r.evaluated = r.sust + r.parc + r.sin;
    r.points = r.sust * 2 + r.parc;
    r.possible = r.evaluated * 2;
    r.index = r.possible ? (r.points / r.possible) * 100 : null;
    return r;
  }

  const RISK_LEVELS = [
    { max: 4, name: 'Bajo', cls: 'lv-low' },
    { max: 9, name: 'Medio', cls: 'lv-mid' },
    { max: 14, name: 'Alto', cls: 'lv-high' },
    { max: 25, name: 'Crítico', cls: 'lv-crit' }
  ];
  const levelFor = (score) => RISK_LEVELS.find((l) => score <= l.max);

  function riskInfo(r) {
    if (!r.probability || !r.impact) return { score: null, level: 'Sin calificar', cls: 'lv-none', rated: false };
    if (!String(r.justification || '').trim()) return { score: null, level: 'Requiere justificación', cls: 'lv-none', rated: false };
    const score = r.probability * r.impact;
    const l = levelFor(score);
    return { score, level: l.name, cls: l.cls, rated: true, provisional: r.rating !== 'Calificación validada' };
  }

  function parseIso(str) {
    const out = [];
    const re = /(\d+)\.(\d+)/g;
    let m;
    while ((m = re.exec(String(str || '')))) {
      const code = m[1] + '.' + m[2];
      if (D.ISO.find((i) => i.code === code) && out.indexOf(code) < 0) out.push(code);
    }
    return out;
  }

  function stats() {
    const idx = indexOfControls(state.controls);
    const areas = D.AREAS.map((a) => Object.assign({ area: a }, indexOfControls(state.controls.filter((c) => c.area === a.id))));
    const f = state.findings;
    const findings = {
      total: f.length,
      confirmed: f.filter((x) => x.type === 'Hallazgo confirmado').length,
      preliminary: f.filter((x) => x.type === 'Observación preliminar').length,
      byPriority: D.PRIORITIES.map((p) => ({ p, n: f.filter((x) => x.priority === p).length })),
      open: f.filter((x) => x.status !== 'Cerrada').length
    };
    const risks = {
      total: state.risks.length,
      byPriority: D.PRIORITIES.map((p) => ({ p, n: state.risks.filter((x) => x.priority === p).length })),
      rated: state.risks.filter((x) => riskInfo(x).rated).length
    };
    const pr = progress();
    const actions = {
      total: state.actions.length,
      byStatus: D.ACTION_STATUS.map((s) => ({ s, n: state.actions.filter((x) => x.status === s).length })),
      closed: pr.closed,
      active: pr.applicable,
      pct: pr.pct
    };
    return { idx, areas, findings, risks, actions };
  }

  /* ------------------------------------------------------------------
     Persistencia y notificaciones
     ------------------------------------------------------------------ */
  function persist(msg) {
    const ok = S.save(state);
    updateChrome();
    if (!ok) toast('No se pudo guardar en el almacenamiento local del navegador. Exporte un respaldo JSON.', 'error');
    else if (msg) toast(msg, 'ok');
  }

  function toast(msg, type) {
    const host = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + (type || '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3700);
  }

  /* Diálogos propios (sustituyen confirm/alert, que el visor web bloquea) */
  function dialog(msg, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'overlay dialog-wrap';
      wrap.innerHTML = '<div class="modal dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-msg">' +
        '<div class="modal-body"><p id="dlg-msg" class="dlg-msg">' + nl2br(msg) + '</p></div>' +
        '<footer class="modal-foot"><span></span><div class="foot-right">' +
        (o.alertOnly ? '' : '<button type="button" class="btn ghost" data-r="0">' + esc(o.cancel || 'Cancelar') + '</button>') +
        '<button type="button" class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-r="1">' + esc(o.ok || 'Aceptar') + '</button></div></footer></div>';
      document.body.appendChild(wrap);
      const done = (v) => { document.removeEventListener('keydown', onKey, true); wrap.remove(); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
      document.addEventListener('keydown', onKey, true);
      $$('[data-r]', wrap).forEach((b) => b.addEventListener('click', () => done(b.dataset.r === '1')));
      setTimeout(() => $('[data-r="1"]', wrap).focus(), 20);
    });
  }
  const ask = (msg) => dialog(msg, { ok: 'Confirmar', danger: /Eliminar|Restablecer|Reemplazar|Restaurar/.test(msg) });
  const notify = (msg) => dialog(msg, { alertOnly: true });

  /* Guardar archivo: descarga local o capacidad "downloads" del visor web.
     Si el visor no permite guardar, se ofrece copiar el contenido. */
  async function saveFile(filename, content, mime) {
    try {
      await S.download(filename, content, mime);
      toast('Archivo generado: ' + filename, 'ok');
    } catch (err) {
      const code = err && err.code;
      if (code === 'declined') { toast('Descarga cancelada.', ''); return; }
      if (code === 'rate_limited') { toast('Hay una descarga pendiente de confirmar. Intente de nuevo en unos segundos.', 'error'); return; }
      copyFallback(filename, content);
    }
  }

  function copyFallback(filename, content) {
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><header class="modal-head"><div><h2>' + esc(filename) + '</h2><p>Este visor no permite guardar archivos. Copie el contenido y péguelo en un archivo con ese nombre.</p></div>' +
      '<button type="button" class="icon-btn" data-x aria-label="Cerrar">✕</button></header><div class="modal-body"><textarea class="copy-box" readonly rows="14"></textarea></div>' +
      '<footer class="modal-foot"><span></span><div class="foot-right"><button type="button" class="btn ghost" data-x>Cerrar</button><button type="button" class="btn primary" data-copy>Copiar</button></div></footer></div>';
    $('textarea', wrap).value = content.replace(/^﻿/, '');
    document.body.appendChild(wrap);
    $$('[data-x]', wrap).forEach((b) => b.addEventListener('click', () => wrap.remove()));
    $('[data-copy]', wrap).addEventListener('click', async () => {
      const ta = $('textarea', wrap);
      try { await navigator.clipboard.writeText(ta.value); toast('Contenido copiado.', 'ok'); } catch (e) { ta.select(); toast('Seleccione el texto y use Ctrl+C.', 'error'); }
    });
  }

  /* ------------------------------------------------------------------
     Modal de formulario genérico y panel de detalle
     ------------------------------------------------------------------ */
  const normOpts = (opts) => (opts || []).map((o) => typeof o === 'object' ? o : { value: o, label: o });

  function fieldHTML(f, v) {
    const id = 'f_' + f.key;
    const req = f.required ? ' required' : '';
    let input;
    if (f.type === 'textarea') {
      input = '<textarea id="' + id + '" name="' + f.key + '" rows="' + (f.rows || 3) + '"' + req + '>' + esc(v) + '</textarea>';
    } else if (f.type === 'select') {
      input = '<select id="' + id + '" name="' + f.key + '"' + req + (f.readonly ? ' disabled' : '') + '>' +
        normOpts(f.options).map((o) => '<option value="' + esc(o.value) + '"' + (String(v === null || v === undefined ? '' : v) === String(o.value) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>';
    } else if (f.type === 'multi') {
      const sel = asList(v);
      const opts = normOpts(f.options);
      input = '<div class="checks" data-multi="' + f.key + '">' + (opts.length ? opts.map((o) =>
        '<label class="check" title="' + esc(o.title || o.label) + '"><input type="checkbox" value="' + esc(o.value) + '"' + (sel.indexOf(o.value) >= 0 ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>').join('') : '<span class="dim">Sin opciones disponibles</span>') + '</div>';
    } else {
      input = '<input id="' + id + '" name="' + f.key + '" type="' + (f.type || 'text') + '" value="' + esc(v) + '"' + req + (f.readonly ? ' readonly' : '') + (f.maxlength ? ' maxlength="' + f.maxlength + '"' : '') + '>';
    }
    return '<div class="field' + (f.full ? ' full' : '') + '"><label for="' + id + '">' + esc(f.label) + (f.required ? ' <span class="req">*</span>' : '') + '</label>' + input + (f.help ? '<small>' + esc(f.help) + '</small>' : '') + '</div>';
  }

  function closeOverlay(el) {
    if (!el) return;
    el.classList.add('closing');
    setTimeout(() => el.remove(), 160);
    document.body.classList.remove('no-scroll');
  }

  function openForm(cfg) {
    const values = cfg.values || {};
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML =
      '<form class="modal" novalidate role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<header class="modal-head"><div><h2 id="modal-title">' + esc(cfg.title) + '</h2>' + (cfg.subtitle ? '<p>' + esc(cfg.subtitle) + '</p>' : '') + '</div>' +
      '<button type="button" class="icon-btn" data-close aria-label="Cerrar">✕</button></header>' +
      '<div class="modal-body"><div class="form-error" hidden></div><div class="form-grid">' +
      cfg.fields.map((f) => fieldHTML(f, values[f.key])).join('') + '</div></div>' +
      '<footer class="modal-foot">' + (cfg.onDelete ? '<button type="button" class="btn danger ghost" data-delete>Eliminar</button>' : '<span></span>') +
      '<div class="foot-right"><button type="button" class="btn ghost" data-close>Cancelar</button><button type="submit" class="btn primary">Guardar</button></div></footer></form>';
    document.body.appendChild(wrap);
    document.body.classList.add('no-scroll');
    const form = $('form', wrap);
    const errBox = $('.form-error', wrap);
    const close = () => { closeOverlay(wrap); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    $$('[data-close]', wrap).forEach((b) => b.addEventListener('click', close));
    if (cfg.onDelete) $('[data-delete]', wrap).addEventListener('click', () => { Promise.resolve(cfg.onDelete()).then((r) => { if (r !== false) close(); }); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const vals = {};
      const missing = [];
      cfg.fields.forEach((f) => {
        if (f.type === 'multi') {
          vals[f.key] = $$('[data-multi="' + f.key + '"] input:checked', form).map((i) => i.value);
        } else {
          let v = form.elements[f.key].value;
          if (f.type !== 'textarea') v = v.trim();
          if (f.int) v = v === '' ? null : parseInt(v, 10);
          vals[f.key] = v;
        }
        if (f.required && (vals[f.key] === '' || vals[f.key] === null)) missing.push(f.label);
      });
      let err = missing.length ? 'Complete los campos obligatorios: ' + missing.join(', ') + '.' : null;
      if (!err) err = cfg.onSave(vals);
      if (err) { errBox.textContent = err; errBox.hidden = false; errBox.scrollIntoView({ block: 'nearest' }); return; }
      close();
    });
    const first = $('input:not([readonly]):not([type=checkbox]), select:not([disabled]), textarea', form);
    if (first) setTimeout(() => first.focus(), 30);
  }

  function openDrawer(title, subtitle, body, actions) {
    $$('.overlay.drawer-wrap').forEach((x) => x.remove());
    const wrap = document.createElement('div');
    wrap.className = 'overlay drawer-wrap';
    wrap.innerHTML = '<aside class="drawer" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<header class="modal-head"><div><p class="eyebrow">' + esc(subtitle || '') + '</p><h2>' + esc(title) + '</h2></div>' +
      '<button type="button" class="icon-btn" data-close aria-label="Cerrar">✕</button></header>' +
      '<div class="drawer-body">' + body + '</div>' +
      (actions ? '<footer class="modal-foot"><span></span><div class="foot-right">' + actions + '</div></footer>' : '') + '</aside>';
    document.body.appendChild(wrap);
    document.body.classList.add('no-scroll');
    const close = () => { closeOverlay(wrap); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape' && !$('.overlay:not(.drawer-wrap)')) close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
    $$('[data-close]', wrap).forEach((b) => b.addEventListener('click', close));
    $$('[data-action]', wrap).forEach((b) => b.addEventListener('click', () => { if (b.dataset.closeDrawer !== undefined) close(); }));
  }
  const closeDrawer = () => $$('.overlay.drawer-wrap').forEach((w) => closeOverlay(w));
  const dl = (rows) => '<dl class="dl">' + rows.filter(Boolean).map((r) => '<dt>' + esc(r[0]) + '</dt><dd>' + (r[2] ? r[1] : nl2br(r[1] || '—')) + '</dd>').join('') + '</dl>';

  /* ------------------------------------------------------------------
     Opciones reutilizables
     ------------------------------------------------------------------ */
  const controlOpts = () => state.controls.map((c) => ({ value: c.code, label: c.code, title: c.code + ' · ' + c.name }));
  const findingOpts = () => state.findings.map((f) => ({ value: f.code, label: f.code, title: f.code + ' · ' + f.title }));
  const areaOpts = () => D.AREAS.map((a) => ({ value: a.id, label: a.name }));
  const withEmpty = (opts, label) => [{ value: '', label: label || '— Ninguno —' }].concat(normOpts(opts));
  const scaleOpts = (labels) => [{ value: '', label: 'Sin calificar' }].concat(labels.map((l, i) => ({ value: String(i + 1), label: (i + 1) + ' · ' + l })));
  const PROB_LABELS = ['Rara', 'Improbable', 'Posible', 'Probable', 'Casi segura'];
  const IMPACT_LABELS = ['Insignificante', 'Menor', 'Moderado', 'Mayor', 'Severo'];

  /* ------------------------------------------------------------------
     Gráficos SVG / CSS
     ------------------------------------------------------------------ */
  function donut(idx) {
    const segs = [
      { n: idx.sust, color: 'var(--ok)', label: 'Sustentado' },
      { n: idx.parc, color: 'var(--warn)', label: 'Parcial' },
      { n: idx.sin, color: 'var(--bad)', label: 'Sin soporte suficiente' },
      { n: idx.pend, color: 'var(--muted-c)', label: 'Pendiente de evaluación' }
    ];
    const R = 54, C = 2 * Math.PI * R;
    let off = 0;
    const arcs = idx.total ? segs.filter((s) => s.n > 0).map((s) => {
      const len = (s.n / idx.total) * C;
      const a = '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="' + s.color + '" stroke-width="18" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"><title>' + s.label + ': ' + s.n + '</title></circle>';
      off += len;
      return a;
    }).join('') : '';
    return '<div class="donut-wrap"><svg viewBox="0 0 140 140" class="donut" role="img" aria-label="Distribución de resultados de controles">' +
      '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="var(--line)" stroke-width="18"/>' +
      '<g transform="rotate(-90 70 70)">' + arcs + '</g>' +
      '<text x="70" y="68" text-anchor="middle" class="donut-val">' + esc(pct(idx.index)) + '</text>' +
      '<text x="70" y="86" text-anchor="middle" class="donut-lbl">sustento</text></svg>' +
      '<ul class="legend">' + segs.map((s) => '<li><i style="background:' + s.color + '"></i>' + s.label + '<b>' + s.n + '</b></li>').join('') + '</ul></div>';
  }

  function hbar(label, value, max, cls, right) {
    const w = max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
    return '<div class="hbar"><div class="hbar-top"><span>' + label + '</span><b>' + right + '</b></div><div class="hbar-track"><div class="hbar-fill ' + (cls || '') + '" style="width:' + w.toFixed(1) + '%"></div></div></div>';
  }

  function areaCls(index) { return index === null ? 'muted' : index >= 80 ? 'ok' : index >= 50 ? 'warn' : 'bad'; }

  function heatmap(interactive) {
    const rated = state.risks.filter((r) => riskInfo(r).rated);
    let html = '<div class="heat"><div class="heat-y">Impacto</div><div class="heat-grid">';
    for (let i = 5; i >= 1; i--) {
      html += '<div class="heat-lbl y">' + i + '<small>' + IMPACT_LABELS[i - 1] + '</small></div>';
      for (let p = 1; p <= 5; p++) {
        const list = rated.filter((r) => r.probability === p && r.impact === i);
        const l = levelFor(p * i);
        const sel = ui.riskCell && ui.riskCell[0] === p && ui.riskCell[1] === i;
        const tag = interactive ? 'button' : 'div';
        html += '<' + tag + ' class="heat-cell ' + l.cls + (sel ? ' sel' : '') + '"' + (interactive ? ' data-action="risk-cell" data-p="' + p + '" data-i="' + i + '"' : '') +
          ' title="P' + p + ' × I' + i + ' = ' + (p * i) + ' (' + l.name + ')' + (list.length ? ': ' + list.map((r) => r.code).join(', ') : '') + '">' +
          (list.length ? '<span class="heat-n">' + list.length + '</span>' : '') + '</' + tag + '>';
      }
    }
    html += '<div></div>' + PROB_LABELS.map((l, k) => '<div class="heat-lbl x">' + (k + 1) + '<small>' + l + '</small></div>').join('') + '</div></div><div class="heat-x">Probabilidad</div>';
    return html;
  }

  /* ------------------------------------------------------------------
     Vistas
     ------------------------------------------------------------------ */
  const ICONS = {
    dashboard: '<path d="M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"/>',
    planning: '<path d="M9 4h6v2H9zM5 6h2v14h10V6h2v16H5zm4 6h6v2H9zm0 4h6v2H9z"/>',
    controls: '<path d="M3 5h18v2H3zm0 6h18v2H3zm0 6h18v2H3zM5 4v4M5 10v4"/>',
    systems: '<path d="M4 4h16v6H4zm0 10h16v6H4zm3-8v2h2V6zm0 10v2h2v-2z"/>',
    iso: '<path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10z"/>',
    findings: '<path d="M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z"/>',
    risks: '<path d="M3 3h5v5H3zm6.5 0h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zm6.5 0h5v5h-5zM16 9.5h5v5h-5zM3 16h5v5H3zm6.5 0h5v5h-5zM16 16h5v5h-5z"/>',
    actions: '<path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
    home: '<path d="M12 3 2 12h3v8h6v-5h2v5h6v-8h3z"/>',
    tasks: '<path d="M3 5h2v2H3zm4 0h14v2H7zM3 11h2v2H3zm4 0h14v2H7zM3 17h2v2H3zm4 0h14v2H7z"/>',
    done: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 15-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8z"/>',
    progress: '<path d="M4 20h16v2H4zM6 10h3v8H6zm5-4h3v12h-3zm5 7h3v5h-3z"/>',
    data: '<path d="M12 3C7 3 4 4.6 4 6.5v11C4 19.4 7 21 12 21s8-1.6 8-3.5v-11C20 4.6 17 3 12 3zm0 2c3.9 0 6 1.1 6 1.5S15.9 8 12 8 6 6.9 6 6.5 8.1 5 12 5z"/>',
    opinion: '<path d="M6 2h9l5 5v15H6zm8 1.5V8h4.5M9 12h8v1.6H9zm0 4h8v1.6H9z"/>',
    evidence: '<path d="M4 4h7l2 2h7v14H4zm4 8h8v2H8z"/>'
  };

  const VIEWS = [
    { id: 'home', label: 'Inicio', group: 'Seguimiento' },
    { id: 'tasks', label: 'Recomendaciones', group: 'Seguimiento' },
    { id: 'done', label: 'Completadas', group: 'Seguimiento' },
    { id: 'progress', label: 'Informe de avance', group: 'Seguimiento' },
    { id: 'dashboard', label: 'Resumen de la auditoría', group: 'Auditoría original (dic. 2026)' },
    { id: 'planning', label: 'Planificación y alcance', group: 'Auditoría original (dic. 2026)' },
    { id: 'controls', label: 'Matriz de controles', group: 'Auditoría original (dic. 2026)' },
    { id: 'systems', label: 'Evaluación funcional y técnica', group: 'Auditoría original (dic. 2026)' },
    { id: 'iso', label: 'Seguridad ISO/IEC 27001', group: 'Auditoría original (dic. 2026)' },
    { id: 'findings', label: 'Hallazgos y observaciones', group: 'Auditoría original (dic. 2026)' },
    { id: 'risks', label: 'Matriz de riesgos', group: 'Auditoría original (dic. 2026)' },
    { id: 'opinion', label: 'Dictamen final', group: 'Auditoría original (dic. 2026)' },
    { id: 'evidence', label: 'Evidencias y reportes', group: 'Auditoría original (dic. 2026)' },
    { id: 'data', label: 'Respaldo de datos', group: 'Datos' }
  ];


  const pageHead = (title, desc, actions) =>
    '<div class="page-head"><div><h1>' + esc(title) + '</h1>' + (desc ? '<p>' + desc + '</p>' : '') + '</div>' + (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</div>';
  const card = (title, body, extra, cls) =>
    '<section class="card ' + (cls || '') + '">' + (title ? '<header class="card-head"><h2>' + title + '</h2>' + (extra || '') + '</header>' : '') + '<div class="card-body">' + body + '</div></section>';
  const notice = (html, cls) => '<div class="notice ' + (cls || '') + '">' + html + '</div>';
  const INDEX_NOTICE = 'El <b>índice de sustento de la evaluación</b> mide el soporte de información disponible (documentos y declaraciones), <b>no</b> el cumplimiento operativo ni una certificación COBIT o ISO/IEC 27001.';

  /* ---------------- 1. Dashboard ---------------- */
  function executiveSummary(st) {
    const i = st.idx;
    const evAreas = st.areas.filter((a) => a.index !== null);
    let areaTxt = '';
    if (evAreas.length) {
      const max = Math.max.apply(null, evAreas.map((a) => a.index));
      const min = Math.min.apply(null, evAreas.map((a) => a.index));
      const top = evAreas.filter((a) => a.index === max).map((a) => a.area.name);
      const low = evAreas.filter((a) => a.index === min).map((a) => a.area.name);
      areaTxt = ' El mayor sustento corresponde a ' + top.join(' y ') + ' (' + pct(max) + ') y el menor a ' + low.join(' y ') + ' (' + pct(min) + '), donde debe concentrarse la validación técnica.';
    }
    const high = st.findings.byPriority.find((x) => x.p === 'Alta').n;
    return 'Se evaluaron ' + i.total + ' controles en seis áreas. El índice de sustento de la evaluación es ' + pct(i.index) + ' (' + i.points + ' de ' + i.possible + ' puntos posibles): ' +
      i.sust + ' controles sustentados documentalmente, ' + i.parc + ' con sustento parcial y ' + i.sin + ' sin soporte específico suficiente' + (i.pend ? ', además de ' + i.pend + ' pendientes de evaluación' : '') + '.' + areaTxt +
      ' Se registran ' + st.findings.total + ' observaciones (' + st.findings.confirmed + ' hallazgos confirmados y ' + st.findings.preliminary + ' observaciones preliminares), ' + high + ' de prioridad alta. ' +
      'El plan de acción contiene ' + st.actions.total + ' acciones, ' + st.actions.closed + ' verificadas y cerradas. ' +
      'El alcance ejecutado fue de revisión documental y levantamiento de información; la eficacia operativa de los controles no se verificó mediante pruebas independientes.';
  }

  function viewDashboard() {
    const st = stats();
    const i = st.idx;
    const p = state.project;
    const kpi = (label, value, sub, cls, view) => '<button class="kpi ' + (cls || '') + '" data-action="go" data-id="' + view + '"><span class="kpi-label">' + label + '</span><span class="kpi-value">' + value + '</span><span class="kpi-sub">' + sub + '</span></button>';
    const maxRisk = Math.max(1, ...st.risks.byPriority.map((x) => x.n));
    const maxFind = Math.max(1, ...st.findings.byPriority.map((x) => x.n));
    const actColors = { 'Pendiente': 'muted', 'En proceso': 'info', 'Implementada': 'warn', 'Verificada y cerrada': 'ok', 'Implementación rechazada': 'bad', 'No aplicable': 'muted' };
    const planPct = st.actions.pct;

    return '' +
      '<section class="hero">' +
      '<div><p class="eyebrow">Proyecto de auditoría · ' + esc(p.frameworks) + '</p><h1>' + esc(p.name) + '</h1>' +
      '<p class="hero-org">' + esc(p.organization) + '</p></div>' +
      '<dl class="hero-meta"><div><dt>Fecha de evaluación</dt><dd>' + fmtLongDate(p.evaluationDate) + '</dd></div>' +
      '<div><dt>Alcance ejecutado</dt><dd>Revisión documental y levantamiento de información</dd></div>' +
      '<div><dt>Fuente de datos</dt><dd>Matriz Excel e Informe Final</dd></div></dl></section>' +

      '<div class="kpis">' +
      kpi('Total de controles', i.total, i.evaluated + ' evaluados', '', 'controls') +
      kpi('Índice de sustento de la evaluación', pct(i.index), i.points + ' / ' + i.possible + ' puntos', 'accent', 'controls') +
      kpi('Controles sustentados', i.sust, '2 puntos c/u', 'ok', 'controls') +
      kpi('Sustento parcial', i.parc, '1 punto c/u', 'warn', 'controls') +
      kpi('Sin sustento suficiente', i.sin, '0 puntos c/u', 'bad', 'controls') +
      kpi('Observaciones', st.findings.total, st.findings.confirmed + ' confirmadas · ' + st.findings.preliminary + ' preliminares', '', 'findings') +
      '</div>' +
      notice(INDEX_NOTICE, 'info') +

      '<div class="grid g-2-3">' +
      card('Distribución de resultados', donut(i)) +
      card('Índice de sustento por área de evaluación', st.areas.map((a) =>
        hbar(esc(a.area.name), a.index || 0, 100, areaCls(a.index), pct(a.index) + ' <span class="dim">· ' + a.points + '/' + a.possible + ' pts · ' + a.total + ' ctrl.</span>')).join('')) +
      '</div>' +

      '<div class="grid g-3">' +
      card('Riesgos por prioridad', st.risks.byPriority.map((x) => hbar(x.p, x.n, maxRisk, PRIO_CLS[x.p], x.n)).join('') +
        '<p class="card-note">' + st.risks.rated + ' de ' + st.risks.total + ' riesgos con calificación P×I justificada. Prioridad cualitativa según el informe.</p>', '<button class="link" data-action="go" data-id="risks">Ver matriz</button>') +
      card('Observaciones por prioridad', st.findings.byPriority.map((x) => hbar(x.p, x.n, maxFind, PRIO_CLS[x.p], x.n)).join('') +
        '<p class="card-note">' + st.findings.open + ' abiertas. Las observaciones preliminares no constituyen incumplimientos comprobados.</p>', '<button class="link" data-action="go" data-id="findings">Ver registro</button>') +
      card('Estado del plan de acción', '<div class="progress-big"><span>' + pct(planPct) + '</span><small>acciones verificadas y cerradas</small></div>' +
        '<div class="stack">' + st.actions.byStatus.filter((x) => x.n).map((x) => '<i class="' + actColors[x.s] + '" style="flex:' + x.n + '" title="' + esc(x.s) + ': ' + x.n + '"></i>').join('') + '</div>' +
        '<ul class="mini-list">' + st.actions.byStatus.filter((x) => x.n).map((x) => '<li><span class="dot ' + actColors[x.s] + '"></span>' + esc(x.s) + '<b>' + x.n + '</b></li>').join('') + '</ul>', '<button class="link" data-action="go" data-id="tasks">Ver seguimiento</button>') +
      '</div>' +

      card('Resumen ejecutivo', '<p class="lead">' + esc(executiveSummary(st)) + '</p>', '<button class="link" data-action="go" data-id="opinion">Ir al dictamen</button>');
  }

  /* ---------------- 2. Planificación ---------------- */
  function viewPlanning() {
    const P = D.PLANNING;
    const cobitRows = D.COBIT.map((c) => {
      const rel = state.controls.filter((x) => String(x.cobit || '').toUpperCase().split(/[^A-Z0-9]+/).indexOf(c.code) >= 0);
      const ix = indexOfControls(rel);
      return '<tr><td><b class="mono">' + c.code + '</b></td><td>' + esc(c.name) + '</td><td>' + esc(c.use) + '</td><td>' + codeChips(rel.map((x) => x.code), 'control') + '</td><td class="num">' + (rel.length ? pct(ix.index) : '<span class="dim">Sin control evaluado</span>') + '</td></tr>';
    }).join('');
    return pageHead('Planificación y alcance', 'Marco del examen, criterios y fuentes de evidencia del proyecto de auditoría.') +
      '<div class="grid g-2">' +
      card('Información general', dl(P.org) + '<p class="muted-p">' + esc(P.context) + '</p>') +
      card('Objetivos', '<p><b>Objetivo general.</b> ' + esc(P.objective) + '</p><h3 class="sub">Objetivos específicos</h3><ol class="list">' + P.specific.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>') +
      '</div>' +
      '<div class="grid g-2">' +
      card('Alcance de la auditoría', '<p>' + esc(P.scope) + '</p>') +
      card('Metodología', '<ol class="steps">' + P.methodology.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>') +
      '</div>' +
      '<div class="grid g-3">' +
      card('Criterios utilizados', '<ul class="list">' + P.criteria.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>') +
      card('Sistemas involucrados', '<div class="tags">' + P.systems.map((x) => '<span class="tag">' + esc(x) + '</span>').join('') + '</div>') +
      card('Procesos evaluados', '<div class="tags">' + P.processes.map((x) => '<span class="tag">' + esc(x) + '</span>').join('') + '</div>') +
      '</div>' +
      '<div class="grid g-2">' +
      card('Fuentes de evidencia', '<ul class="list">' + P.sources.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>') +
      card('Limitaciones del trabajo', notice(esc(P.limitations), 'warn')) +
      '</div>' +
      card('Matriz de correspondencia COBIT 2019', '<div class="table-wrap"><table class="table"><thead><tr><th>Código</th><th>Objetivo de gobierno / gestión</th><th>Aplicación en esta auditoría</th><th>Controles relacionados</th><th class="num">Índice</th></tr></thead><tbody>' + cobitRows + '</tbody></table></div>' +
        '<p class="card-note">Las asociaciones son criterios orientativos de evaluación, no evidencia de certificación COBIT/ISO ni de eficacia operativa. El índice por objetivo se recalcula con los resultados de los controles relacionados.</p>');
  }

  /* ---------------- 3. Matriz de controles ---------------- */
  function filteredControls() {
    const q = ui.ctrlSearch.toLowerCase();
    return state.controls.filter((c) =>
      (!ui.ctrlArea || c.area === ui.ctrlArea) &&
      (!ui.ctrlResult || c.result === ui.ctrlResult) &&
      (!q || [c.code, c.name, c.objective, c.cobit, c.iso, c.source, c.evidence, c.auditorNotes, c.finding].join(' ').toLowerCase().indexOf(q) >= 0));
  }

  function viewControls() {
    const list = filteredControls();
    const ix = indexOfControls(list);
    const rows = list.map((c) => {
      const sc = scoreOf(c.result);
      return '<tr>' +
        '<td><button class="code-link" data-action="open-control" data-id="' + esc(c.code) + '">' + esc(c.code) + '</button></td>' +
        '<td class="wrap"><b>' + esc(c.name) + '</b><small>' + esc(areaName(c.area)) + '</small></td>' +
        '<td class="mono sm">' + esc(c.cobit) + '</td><td class="mono sm">' + esc(c.iso) + '</td>' +
        '<td class="sm">' + esc(c.supportType) + '</td>' +
        '<td><select class="quick ' + (RESULT_CLS[c.result] || '') + '" data-quick="result" data-id="' + esc(c.code) + '" aria-label="Resultado de ' + esc(c.code) + '">' +
        D.RESULTS.map((r) => '<option' + (r === c.result ? ' selected' : '') + '>' + esc(r) + '</option>').join('') + '</select></td>' +
        '<td class="num"><b>' + (sc === undefined ? '—' : sc) + '</b></td>' +
        '<td>' + prioBadge(c.priority) + '</td>' +
        '<td>' + (c.finding ? codeChips([c.finding], 'finding') : '<span class="dim">—</span>') + '</td>' +
        '<td class="sm nowrap">' + fmtDate(c.updatedAt) + '</td>' +
        '<td class="row-actions"><button class="btn sm ghost" data-action="open-control" data-id="' + esc(c.code) + '">Ver</button><button class="btn sm" data-action="edit-control" data-id="' + esc(c.code) + '">Editar</button></td></tr>';
    }).join('');
    return pageHead('Matriz de controles', 'Registro y evaluación de los controles de auditoría. Fuente: hoja 01_CONTROLES de la matriz Excel (corte 07/12/2026).',
      '<button class="btn ghost" data-action="export-controls">Exportar CSV</button><button class="btn primary" data-action="new-control">Nuevo control</button>') +
      notice(INDEX_NOTICE + ' Puntaje: Sustentado = 2, Parcial = 1, Sin soporte suficiente = 0; los controles «Pendiente de evaluación» no entran en el cálculo.', 'info') +
      '<div class="toolbar">' +
      '<input type="search" placeholder="Buscar por código, nombre, fuente, referencia…" data-filter="ctrlSearch" value="' + esc(ui.ctrlSearch) + '" aria-label="Buscar controles">' +
      '<select data-filter="ctrlArea" aria-label="Filtrar por área">' + withEmpty(areaOpts(), 'Todas las áreas').map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui.ctrlArea ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
      '<select data-filter="ctrlResult" aria-label="Filtrar por resultado">' + withEmpty(D.RESULTS, 'Todos los resultados').map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui.ctrlResult ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
      (ui.ctrlSearch || ui.ctrlArea || ui.ctrlResult ? '<button class="btn ghost sm" data-action="clear-ctrl-filters">Limpiar filtros</button>' : '') +
      '</div>' +
      '<p class="result-line">Mostrando <b>' + list.length + '</b> de ' + state.controls.length + ' controles · índice de sustento de la selección: <b>' + pct(ix.index) + '</b> (' + ix.points + '/' + ix.possible + ' pts)</p>' +
      '<div class="card"><div class="table-wrap"><table class="table controls-table"><thead><tr><th>Código</th><th>Control / área</th><th>COBIT</th><th>ISO 27001</th><th>Tipo de sustento</th><th>Resultado</th><th class="num">Pts</th><th>Prioridad</th><th>Hallazgo</th><th>Actualizado</th><th></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="11" class="empty">No hay controles que coincidan con los filtros.</td></tr>') + '</tbody></table></div></div>';
  }

  function controlFields(isNew) {
    return [
      { key: 'code', label: 'Código', required: true, readonly: !isNew, maxlength: 20, help: isNew ? 'Único. No podrá modificarse después.' : 'El código no se modifica para conservar las referencias.' },
      { key: 'area', label: 'Área evaluada', type: 'select', options: areaOpts(), required: true },
      { key: 'name', label: 'Nombre del control', required: true, full: true },
      { key: 'objective', label: 'Objetivo', type: 'textarea', full: true, rows: 2 },
      { key: 'description', label: 'Descripción', type: 'textarea', full: true, rows: 2 },
      { key: 'cobit', label: 'Referencia COBIT 2019', help: 'Ej.: DSS04, APO12' },
      { key: 'iso', label: 'Referencia ISO/IEC 27001:2022', help: 'Ej.: A.8.13, A.5.30' },
      { key: 'evidence', label: 'Evidencia disponible', type: 'textarea', full: true, rows: 2 },
      { key: 'source', label: 'Fuente documental' },
      { key: 'supportType', label: 'Tipo de sustento', type: 'select', options: D.SUPPORT_TYPES },
      { key: 'result', label: 'Resultado de evaluación', type: 'select', options: D.RESULTS, required: true },
      { key: 'priority', label: 'Prioridad', type: 'select', options: withEmpty(D.PRIORITIES, '—') },
      { key: 'finding', label: 'Hallazgo relacionado', type: 'select', options: withEmpty(findingOpts()) },
      { key: 'auditorNotes', label: 'Observaciones del auditor', type: 'textarea', full: true, rows: 2 },
      { key: 'recommendation', label: 'Recomendación / acción de verificación', type: 'textarea', full: true, rows: 2 }
    ];
  }

  function editControl(code) {
    const isNew = !code;
    const c = isNew ? { code: nextCode(state.controls, 'C'), area: ui.ctrlArea || 'GOB', result: 'Pendiente de evaluación', supportType: 'Documento', priority: 'Media', finding: '' } : byCode(state.controls, code);
    if (!c) return;
    openForm({
      title: isNew ? 'Nuevo control' : 'Editar control ' + c.code,
      subtitle: 'El puntaje y la fecha de actualización se asignan automáticamente.',
      fields: controlFields(isNew), values: c,
      onSave: (v) => {
        if (isNew && byCode(state.controls, v.code)) return 'Ya existe un control con el código ' + v.code + '.';
        const target = isNew ? {} : c;
        Object.assign(target, v, { updatedAt: today() });
        if (!isNew) target.code = c.code;
        if (isNew) state.controls.push(target);
        persist(isNew ? 'Control ' + v.code + ' creado.' : 'Control ' + target.code + ' actualizado. Indicadores recalculados.');
        render();
      },
      onDelete: isNew ? null : () => deleteControl(c.code)
    });
  }

  async function deleteControl(code) {
    if (!await ask('¿Eliminar el control ' + code + '? Se quitarán también sus referencias en hallazgos, riesgos, evidencias y fichas.')) return false;
    state.controls = state.controls.filter((c) => c.code !== code);
    const strip = (x) => { if (Array.isArray(x.controls)) x.controls = x.controls.filter((k) => k !== code); };
    state.findings.forEach(strip); state.risks.forEach(strip); state.evidence.forEach(strip); state.systems.forEach(strip);
    persist('Control ' + code + ' eliminado.');
    closeDrawer();
    render();
    return true;
  }

  function openControl(code) {
    const c = byCode(state.controls, code);
    if (!c) return toast('El control ' + code + ' no existe.', 'error');
    const evs = state.evidence.filter((e) => asList(e.controls).indexOf(code) >= 0);
    const fs = state.findings.filter((f) => asList(f.controls).indexOf(code) >= 0 || f.code === c.finding);
    const rs = state.risks.filter((r) => asList(r.controls).indexOf(code) >= 0);
    const isoNames = parseIso(c.iso).map((k) => 'A.' + k + ' ' + D.ISO.find((i) => i.code === k).name);
    openDrawer(c.code + ' · ' + c.name, areaName(c.area),
      '<div class="detail-badges">' + resultBadge(c.result) + ' ' + badge('Puntaje: ' + (scoreOf(c.result) === undefined ? 'no aplica' : scoreOf(c.result)), 'neutral') + ' ' + prioBadge(c.priority) + '</div>' +
      dl([
        ['Objetivo', c.objective], ['Descripción', c.description],
        ['Referencia COBIT 2019', c.cobit], ['Referencia ISO/IEC 27001:2022', c.iso + (isoNames.length ? '\n' + isoNames.join('\n') : '')],
        ['Evidencia disponible', c.evidence], ['Fuente documental', c.source], ['Tipo de sustento', c.supportType],
        ['Observaciones del auditor', c.auditorNotes], ['Recomendación', c.recommendation],
        ['Hallazgos relacionados', codeChips(fs.map((x) => x.code), 'finding'), true],
        ['Riesgos relacionados', codeChips(rs.map((x) => x.code), 'risk'), true],
        ['Evidencias registradas', codeChips(evs.map((x) => x.code), 'evidence'), true],
        ['Fecha de actualización', fmtDate(c.updatedAt)]
      ]),
      '<button class="btn danger ghost" data-action="delete-control" data-id="' + esc(c.code) + '">Eliminar</button><button class="btn primary" data-action="edit-control" data-id="' + esc(c.code) + '" data-close-drawer>Editar</button>');
  }

  /* ---------------- 4. Evaluación funcional y técnica ---------------- */
  function viewSystems() {
    return pageHead('Evaluación funcional y técnica', 'Fichas por sistema o componente. Se diferencia la información documental, las declaraciones recibidas y las pruebas técnicas realizadas.') +
      notice('En el corte del 07/12/2026 <b>no se realizaron pruebas técnicas independientes</b>. Las fichas se basan en documentos corporativos y en información proporcionada por la empresa.', 'warn') +
      '<div class="sys-grid">' + state.systems.map((s) => {
        const rel = state.controls.filter((c) => asList(s.controls).indexOf(c.code) >= 0);
        const ix = indexOfControls(rel);
        return '<article class="card sys">' +
          '<header class="card-head"><div><h2>' + esc(s.name) + '</h2><small class="dim">' + esc(s.id) + ' · sustento de controles aplicables: ' + pct(ix.index) + '</small></div>' +
          '<button class="btn sm" data-action="edit-system" data-id="' + esc(s.id) + '">Editar</button></header>' +
          '<div class="card-body">' +
          '<p>' + esc(s.description) + '</p>' +
          '<p class="sm"><b>Función empresarial:</b> ' + esc(s.func) + '</p>' +
          '<div class="sys-controls">' + (rel.length ? rel.map((c) => '<button class="chip-link ' + (RESULT_CLS[c.result] || '') + '" data-action="open-control" data-id="' + esc(c.code) + '" title="' + esc(c.name + ' · ' + c.result) + '">' + esc(c.code) + '</button>').join('') : '<span class="dim">Sin controles asociados</span>') + '</div>' +
          '<div class="evid-3">' +
          '<div class="ev doc"><h4>Información documental</h4><p>' + nl2br(s.documental || '—') + '</p></div>' +
          '<div class="ev decl"><h4>Declaraciones recibidas</h4><p>' + nl2br(s.declarations || '—') + '</p></div>' +
          '<div class="ev test"><h4>Pruebas técnicas realizadas</h4><p>' + nl2br(s.tests || '—') + '</p></div>' +
          '</div>' +
          '<p class="sm"><b>Riesgos relacionados:</b> ' + esc(s.risks) + '</p>' +
          '<div class="conclusion"><b>Conclusión de auditoría</b><p>' + nl2br(s.conclusion) + '</p></div>' +
          '</div></article>';
      }).join('') + '</div>';
  }

  function editSystem(id) {
    const s = state.systems.find((x) => x.id === id);
    if (!s) return;
    openForm({
      title: 'Editar ficha: ' + s.name,
      fields: [
        { key: 'name', label: 'Sistema / componente', required: true, full: true },
        { key: 'description', label: 'Descripción del sistema', type: 'textarea', full: true, rows: 2 },
        { key: 'func', label: 'Función empresarial', type: 'textarea', full: true, rows: 2 },
        { key: 'controls', label: 'Controles aplicables', type: 'multi', options: controlOpts(), full: true },
        { key: 'documental', label: 'Información documental', type: 'textarea', full: true },
        { key: 'declarations', label: 'Declaraciones recibidas', type: 'textarea', full: true },
        { key: 'tests', label: 'Pruebas técnicas realizadas', type: 'textarea', full: true, help: 'Registre únicamente pruebas efectivamente ejecutadas, con su resultado y evidencia.' },
        { key: 'risks', label: 'Riesgos relacionados', type: 'textarea', full: true, rows: 2 },
        { key: 'conclusion', label: 'Conclusión de auditoría', type: 'textarea', full: true }
      ],
      values: s,
      onSave: (v) => { Object.assign(s, v, { updatedAt: today() }); persist('Ficha actualizada.'); render(); }
    });
  }

  /* ---------------- 5. Seguridad ISO/IEC 27001 ---------------- */
  function viewIso() {
    const topicRows = D.ISO_TOPICS.map((t) => {
      const rel = state.controls.filter((c) => t.controls.indexOf(c.code) >= 0);
      const ix = indexOfControls(rel);
      let concl;
      if (!rel.length) concl = t.note || 'Sin controles evaluados para este tema.';
      else if (ix.index === null) concl = 'Controles pendientes de evaluación.';
      else if (ix.sin === 0 && ix.parc === 0) concl = 'Diseño documentado para todos los controles relacionados; eficacia operativa no probada.';
      else if (ix.sust === 0) concl = 'Sustento parcial o insuficiente: requiere obtener evidencia específica.';
      else concl = 'Sustento mixto: parte del diseño documentado, parte declarativa o sin soporte.';
      return '<tr><td><b>' + esc(t.name) + '</b></td>' +
        '<td class="sm">' + t.iso.map((k) => { const i = D.ISO.find((x) => x.code === k); return '<span class="mono">A.' + k + '</span> ' + esc(i ? i.name : ''); }).join('<br>') + '</td>' +
        '<td>' + (rel.length ? rel.map((c) => '<button class="chip-link ' + (RESULT_CLS[c.result] || '') + '" data-action="open-control" data-id="' + esc(c.code) + '" title="' + esc(c.result) + '">' + esc(c.code) + '</button>').join(' ') : '<span class="dim">—</span>') + '</td>' +
        '<td class="num">' + (rel.length ? '<b>' + pct(ix.index) + '</b>' : '<span class="dim">No evaluado</span>') + '</td>' +
        '<td class="sm">' + esc(concl) + '</td></tr>';
    }).join('');

    const mapRows = state.controls.map((c) => {
      const codes = parseIso(c.iso);
      return '<tr><td><button class="code-link" data-action="open-control" data-id="' + esc(c.code) + '">' + esc(c.code) + '</button></td><td class="wrap">' + esc(c.name) + '<small>' + esc(areaName(c.area)) + '</small></td>' +
        '<td class="sm">' + (codes.length ? codes.map((k) => '<span class="mono">A.' + k + '</span> ' + esc(D.ISO.find((i) => i.code === k).name)).join('<br>') : esc(c.iso || '—')) + '</td>' +
        '<td>' + resultBadge(c.result) + '</td></tr>';
    }).join('');

    const catRows = D.ISO.map((i) => {
      const rel = state.controls.filter((c) => parseIso(c.iso).indexOf(i.code) >= 0);
      const ix = indexOfControls(rel);
      return '<tr><td class="mono"><b>A.' + i.code + '</b></td><td>' + esc(i.name) + '</td><td class="sm">' + esc(i.theme) + '</td><td>' + codeChips(rel.map((c) => c.code), 'control') + '</td><td class="num">' + (rel.length ? pct(ix.index) : '<span class="dim">—</span>') + '</td></tr>';
    }).join('');

    return pageHead('Seguridad ISO/IEC 27001:2022', 'Evaluación de temas de seguridad y correspondencia orientativa con el Anexo A.') +
      notice('<b>Esta herramienta no emite ni simula una certificación ISO/IEC 27001.</b> Las referencias del Anexo A son una correspondencia orientativa para estructurar las pruebas; el estado mostrado es el índice de sustento documental de los controles relacionados.', 'warn') +
      card('Temas de seguridad evaluados', '<div class="table-wrap"><table class="table"><thead><tr><th>Tema</th><th>Controles ISO/IEC 27001:2022</th><th>Controles de auditoría</th><th class="num">Sustento</th><th>Lectura</th></tr></thead><tbody>' + topicRows + '</tbody></table></div>') +
      '<div class="grid g-2">' +
      card('Correspondencia: control de auditoría → Anexo A', '<div class="table-wrap tall"><table class="table"><thead><tr><th>Código</th><th>Control</th><th>Referencias ISO/IEC 27001:2022</th><th>Resultado</th></tr></thead><tbody>' + mapRows + '</tbody></table></div>') +
      card('Catálogo de controles del Anexo A utilizados', '<div class="table-wrap tall"><table class="table"><thead><tr><th>Ref.</th><th>Control</th><th>Tema</th><th>Controles</th><th class="num">Sustento</th></tr></thead><tbody>' + catRows + '</tbody></table></div>') +
      '</div>';
  }

  /* ---------------- 6. Hallazgos y observaciones ---------------- */
  function filteredFindings() {
    const q = ui.findSearch.toLowerCase();
    return state.findings.filter((f) =>
      (!ui.findPriority || f.priority === ui.findPriority) &&
      (!ui.findStatus || f.status === ui.findStatus) &&
      (!q || [f.code, f.title, f.condition, f.criteria, f.risk, f.recommendation, f.owner].join(' ').toLowerCase().indexOf(q) >= 0));
  }

  function findingTable(list, emptyMsg) {
    return '<div class="table-wrap"><table class="table"><thead><tr><th>Código</th><th>Título / área</th><th>Clasificación</th><th>Prioridad</th><th>Responsable propuesto</th><th>Controles</th><th>Estado</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map((f) => '<tr>' +
        '<td><button class="code-link" data-action="open-finding" data-id="' + esc(f.code) + '">' + esc(f.code) + '</button></td>' +
        '<td class="wrap"><b>' + esc(f.title) + '</b><small>' + esc(areaName(f.area)) + '</small></td>' +
        '<td class="sm">' + esc(f.classification || '—') + '</td>' +
        '<td>' + prioBadge(f.priority) + '</td><td class="sm">' + esc(f.owner) + '</td>' +
        '<td>' + codeChips(f.controls, 'control') + '</td><td>' + statusBadge(f.status) + '</td>' +
        '<td class="row-actions"><button class="btn sm ghost" data-action="open-finding" data-id="' + esc(f.code) + '">Ver</button><button class="btn sm" data-action="edit-finding" data-id="' + esc(f.code) + '">Editar</button></td></tr>').join('')
        : '<tr><td colspan="8" class="empty">' + emptyMsg + '</td></tr>') + '</tbody></table></div>';
  }

  function viewFindings() {
    const list = filteredFindings();
    const confirmed = list.filter((f) => f.type === 'Hallazgo confirmado');
    const prelim = list.filter((f) => f.type === 'Observación preliminar');
    return pageHead('Hallazgos y observaciones', 'Fuente: hoja 02_HALLAZGOS. Una observación preliminar es una brecha en la evidencia recibida u oportunidad de mejora; no es una acusación de incumplimiento.',
      '<button class="btn ghost" data-action="export-findings">Exportar CSV</button><button class="btn primary" data-action="new-finding">Nuevo registro</button>') +
      '<div class="toolbar">' +
      '<input type="search" placeholder="Buscar en hallazgos…" data-filter="findSearch" value="' + esc(ui.findSearch) + '" aria-label="Buscar hallazgos">' +
      '<select data-filter="findPriority" aria-label="Filtrar por prioridad">' + withEmpty(D.PRIORITIES, 'Todas las prioridades').map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui.findPriority ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
      '<select data-filter="findStatus" aria-label="Filtrar por estado">' + withEmpty(D.FINDING_STATUS, 'Todos los estados').map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui.findStatus ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
      '</div>' +
      card('Hallazgos confirmados <span class="count">' + confirmed.length + '</span>', '<p class="card-note top">Condición verificada mediante evidencia suficiente (prueba técnica, registro de sistema u observación directa).</p>' + findingTable(confirmed, 'No hay hallazgos confirmados: el alcance ejecutado (revisión documental) no incluyó pruebas que permitan confirmar condiciones operativas.'), '', 'accent-ok') +
      card('Observaciones preliminares <span class="count">' + prelim.length + '</span>', '<p class="card-note top">Aspectos pendientes de validación con la empresa; requieren evidencia adicional antes de considerarse hallazgos.</p>' + findingTable(prelim, 'No hay observaciones con los filtros actuales.'), '', 'accent-warn');
  }

  function findingFields(isNew) {
    return [
      { key: 'code', label: 'Código', required: true, readonly: !isNew, maxlength: 20 },
      { key: 'type', label: 'Clasificación de registro', type: 'select', options: D.FINDING_TYPES, required: true, help: 'Marque «Hallazgo confirmado» solo con evidencia verificada.' },
      { key: 'title', label: 'Título', required: true, full: true },
      { key: 'area', label: 'Área', type: 'select', options: areaOpts(), required: true },
      { key: 'classification', label: 'Naturaleza de la observación', help: 'Ej.: Limitación de evidencia, Ejecución no acreditada' },
      { key: 'criteria', label: 'Criterio de auditoría', type: 'textarea', full: true, rows: 2 },
      { key: 'condition', label: 'Condición observada o aspecto pendiente de validación', type: 'textarea', full: true, required: true },
      { key: 'evidence', label: 'Evidencia', type: 'textarea', full: true, rows: 2 },
      { key: 'cause', label: 'Causa (cuando sea conocida)', type: 'textarea', full: true, rows: 2 },
      { key: 'risk', label: 'Riesgo asociado', type: 'textarea', full: true, rows: 2 },
      { key: 'consequence', label: 'Consecuencia potencial', type: 'textarea', full: true, rows: 2 },
      { key: 'priority', label: 'Prioridad', type: 'select', options: D.PRIORITIES, required: true },
      { key: 'status', label: 'Estado de seguimiento', type: 'select', options: D.FINDING_STATUS, required: true },
      { key: 'recommendation', label: 'Recomendación', type: 'textarea', full: true, rows: 2 },
      { key: 'owner', label: 'Responsable propuesto' },
      { key: 'controls', label: 'Controles relacionados', type: 'multi', options: controlOpts(), full: true }
    ];
  }

  function editFinding(code) {
    const isNew = !code;
    const f = isNew ? { code: nextCode(state.findings, 'H'), type: 'Observación preliminar', area: 'GOB', priority: 'Media', status: 'Abierta', controls: [], cause: '' } : byCode(state.findings, code);
    if (!f) return;
    openForm({
      title: isNew ? 'Nuevo hallazgo / observación' : 'Editar ' + f.code,
      fields: findingFields(isNew), values: f,
      onSave: (v) => {
        if (isNew && byCode(state.findings, v.code)) return 'Ya existe un registro con el código ' + v.code + '.';
        if (v.type === 'Hallazgo confirmado' && !String(v.evidence || '').trim()) return 'Un hallazgo confirmado requiere registrar la evidencia que lo sustenta.';
        const t = isNew ? {} : f;
        Object.assign(t, v, { updatedAt: today() });
        if (!isNew) t.code = f.code;
        if (isNew) state.findings.push(t);
        persist('Registro ' + t.code + ' guardado.');
        render();
      },
      onDelete: isNew ? null : async () => {
        if (!await ask('¿Eliminar ' + f.code + '? Se quitarán sus referencias en controles, riesgos y acciones.')) return false;
        state.findings = state.findings.filter((x) => x.code !== f.code);
        state.controls.forEach((c) => { if (c.finding === f.code) c.finding = ''; });
        state.risks.forEach((r) => { r.findings = asList(r.findings).filter((k) => k !== f.code); });
        state.actions.forEach((a) => { if (a.finding === f.code) a.finding = ''; });
        persist('Registro eliminado.'); closeDrawer(); render();
        return true;
      }
    });
  }

  function openFinding(code) {
    const f = byCode(state.findings, code);
    if (!f) return toast('El registro ' + code + ' no existe.', 'error');
    const acts = state.actions.filter((a) => a.finding === code);
    const rs = state.risks.filter((r) => asList(r.findings).indexOf(code) >= 0);
    openDrawer(f.code + ' · ' + f.title, areaName(f.area),
      '<div class="detail-badges">' + badge(f.type, f.type === 'Hallazgo confirmado' ? 'bad' : 'warn') + ' ' + prioBadge(f.priority) + ' ' + statusBadge(f.status) + '</div>' +
      dl([
        ['Naturaleza', f.classification], ['Criterio de auditoría', f.criteria], ['Condición observada / pendiente de validación', f.condition],
        ['Evidencia', f.evidence], ['Causa', f.cause], ['Riesgo asociado', f.risk], ['Consecuencia potencial', f.consequence],
        ['Recomendación', f.recommendation], ['Responsable propuesto', f.owner],
        ['Controles relacionados', codeChips(f.controls, 'control'), true],
        ['Riesgos relacionados', codeChips(rs.map((r) => r.code), 'risk'), true],
        ['Acciones del plan', codeChips(acts.map((a) => a.code), 'action'), true],
        ['Fecha de actualización', fmtDate(f.updatedAt)]
      ]),
      '<button class="btn primary" data-action="edit-finding" data-id="' + esc(f.code) + '" data-close-drawer>Editar</button>');
  }

  /* ---------------- 7. Matriz de riesgos ---------------- */
  function viewRisks() {
    let list = state.risks;
    if (ui.riskCell) list = list.filter((r) => riskInfo(r).rated && r.probability === ui.riskCell[0] && r.impact === ui.riskCell[1]);
    const pending = state.risks.filter((r) => !riskInfo(r).rated);
    const rows = list.map((r) => {
      const ri = riskInfo(r);
      return '<tr><td><button class="code-link" data-action="open-risk" data-id="' + esc(r.code) + '">' + esc(r.code) + '</button></td>' +
        '<td class="wrap"><b>' + esc(r.title) + '</b><small>' + esc(r.consequence) + '</small></td>' +
        '<td>' + prioBadge(r.priority) + '</td>' +
        '<td class="num">' + (r.probability || '—') + '</td><td class="num">' + (r.impact || '—') + '</td>' +
        '<td><span class="lv ' + ri.cls + '">' + esc(ri.level) + (ri.score ? ' · ' + ri.score : '') + '</span>' + (ri.rated && ri.provisional ? '<small class="dim">preliminar</small>' : '') + '</td>' +
        '<td class="sm">' + esc(r.treatment) + '</td><td class="sm">' + esc(r.owner || '—') + '</td><td>' + statusBadge(r.status) + '</td>' +
        '<td class="row-actions"><button class="btn sm" data-action="edit-risk" data-id="' + esc(r.code) + '">Calificar / editar</button></td></tr>';
    }).join('');
    return pageHead('Matriz de riesgos', 'Escenarios de riesgo potencial derivados de las observaciones. Calificación 5×5 por probabilidad e impacto.',
      '<button class="btn ghost" data-action="export-risks">Exportar CSV</button><button class="btn primary" data-action="new-risk">Nuevo riesgo</button>') +
      notice('El informe establece que la priorización se basa en la criticidad del servicio y no en probabilidades numéricas verificadas. Por ello los riesgos iniciales tienen <b>prioridad cualitativa</b> y quedan <b>pendientes de calificación P×I</b>. Un riesgo solo se ubica en el mapa de calor cuando tiene probabilidad, impacto y una justificación registrada.', 'info') +
      '<div class="grid g-2-3">' +
      card('Mapa de calor', heatmap(true) +
        '<div class="heat-legend">' + RISK_LEVELS.map((l, k) => '<span><i class="' + l.cls + '"></i>' + l.name + ' (' + (k ? RISK_LEVELS[k - 1].max + 1 : 1) + '–' + l.max + ')</span>').join('') + '</div>' +
        (ui.riskCell ? '<button class="btn sm ghost" data-action="risk-cell-clear">Quitar filtro de celda (P' + ui.riskCell[0] + ' × I' + ui.riskCell[1] + ')</button>' : '<p class="card-note">Haga clic en una celda para filtrar la tabla.</p>')) +
      card('Pendientes de calificación <span class="count">' + pending.length + '</span>', pending.length ? '<ul class="pending">' + pending.map((r) => '<li><button class="code-link" data-action="edit-risk" data-id="' + esc(r.code) + '">' + esc(r.code) + '</button><span>' + esc(r.title) + '</span>' + prioBadge(r.priority) + '<small class="dim">' + esc(riskInfo(r).level) + '</small></li>').join('') + '</ul>' : '<p class="dim">Todos los riesgos tienen calificación justificada.</p>') +
      '</div>' +
      card('Registro de riesgos', '<div class="table-wrap"><table class="table"><thead><tr><th>Código</th><th>Riesgo / consecuencia</th><th>Prioridad</th><th class="num">P</th><th class="num">I</th><th>Nivel</th><th>Tratamiento</th><th>Responsable</th><th>Seguimiento</th><th></th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="10" class="empty">No hay riesgos en la celda seleccionada.</td></tr>') + '</tbody></table></div>');
  }

  function editRisk(code) {
    const isNew = !code;
    const r = isNew ? { code: nextCode(state.risks, 'R'), priority: 'Media', probability: null, impact: null, rating: 'Pendiente de calificación', treatment: 'Por definir', status: 'Identificado', findings: [], controls: [] } : byCode(state.risks, code);
    if (!r) return;
    const vals = Object.assign({}, r, { probability: r.probability ? String(r.probability) : '', impact: r.impact ? String(r.impact) : '' });
    openForm({
      title: isNew ? 'Nuevo riesgo' : 'Riesgo ' + r.code,
      subtitle: 'Nivel = probabilidad × impacto. Sin justificación no se asigna nivel.',
      fields: [
        { key: 'code', label: 'Código', required: true, readonly: !isNew, maxlength: 20 },
        { key: 'priority', label: 'Prioridad cualitativa', type: 'select', options: D.PRIORITIES, required: true },
        { key: 'title', label: 'Escenario de riesgo', required: true, full: true },
        { key: 'description', label: 'Descripción', type: 'textarea', full: true, rows: 2 },
        { key: 'consequence', label: 'Consecuencia posible', type: 'textarea', full: true, rows: 2 },
        { key: 'findings', label: 'Hallazgos relacionados', type: 'multi', options: findingOpts(), full: true },
        { key: 'controls', label: 'Controles relacionados', type: 'multi', options: controlOpts(), full: true },
        { key: 'probability', label: 'Probabilidad (1–5)', type: 'select', options: scaleOpts(PROB_LABELS), int: true },
        { key: 'impact', label: 'Impacto (1–5)', type: 'select', options: scaleOpts(IMPACT_LABELS), int: true },
        { key: 'justification', label: 'Justificación de la calificación', type: 'textarea', full: true, help: 'Obligatoria si se asigna probabilidad o impacto. Indique datos, evidencia o supuestos.' },
        { key: 'rating', label: 'Estado de la calificación', type: 'select', options: D.RISK_RATING },
        { key: 'treatment', label: 'Tratamiento', type: 'select', options: D.RISK_TREATMENT },
        { key: 'treatmentDesc', label: 'Control / tratamiento propuesto', type: 'textarea', full: true, rows: 2 },
        { key: 'owner', label: 'Responsable' },
        { key: 'status', label: 'Seguimiento', type: 'select', options: D.RISK_STATUS },
        { key: 'followUp', label: 'Notas de seguimiento', type: 'textarea', full: true, rows: 2 }
      ],
      values: vals,
      onSave: (v) => {
        if (isNew && byCode(state.risks, v.code)) return 'Ya existe un riesgo con el código ' + v.code + '.';
        if ((v.probability || v.impact) && !(v.probability && v.impact)) return 'Asigne probabilidad e impacto, o deje ambos sin calificar.';
        if (v.probability && !String(v.justification).trim()) return 'Debe justificar la calificación de probabilidad e impacto.';
        if (!v.probability) v.rating = 'Pendiente de calificación';
        else if (v.rating === 'Pendiente de calificación') v.rating = 'Calificación preliminar';
        const t = isNew ? {} : r;
        Object.assign(t, v, { updatedAt: today() });
        if (!isNew) t.code = r.code;
        if (isNew) state.risks.push(t);
        persist('Riesgo ' + t.code + ' guardado.');
        render();
      },
      onDelete: isNew ? null : async () => {
        if (!await ask('¿Eliminar el riesgo ' + r.code + '?')) return false;
        state.risks = state.risks.filter((x) => x.code !== r.code);
        persist('Riesgo eliminado.'); closeDrawer(); render();
        return true;
      }
    });
  }

  function openRisk(code) {
    const r = byCode(state.risks, code);
    if (!r) return toast('El riesgo ' + code + ' no existe.', 'error');
    const ri = riskInfo(r);
    openDrawer(r.code + ' · ' + r.title, 'Riesgo',
      '<div class="detail-badges">' + prioBadge(r.priority) + ' <span class="lv ' + ri.cls + '">' + esc(ri.level) + (ri.score ? ' · ' + ri.score : '') + '</span> ' + badge(r.rating, 'neutral') + '</div>' +
      dl([['Descripción', r.description], ['Consecuencia', r.consequence], ['Probabilidad', r.probability ? r.probability + ' · ' + PROB_LABELS[r.probability - 1] : 'Sin calificar'],
        ['Impacto', r.impact ? r.impact + ' · ' + IMPACT_LABELS[r.impact - 1] : 'Sin calificar'], ['Justificación', r.justification],
        ['Tratamiento', r.treatment + (r.treatmentDesc ? ': ' + r.treatmentDesc : '')], ['Responsable', r.owner], ['Seguimiento', r.status], ['Notas', r.followUp],
        ['Hallazgos', codeChips(r.findings, 'finding'), true], ['Controles', codeChips(r.controls, 'control'), true], ['Actualizado', fmtDate(r.updatedAt)]]),
      '<button class="btn primary" data-action="edit-risk" data-id="' + esc(r.code) + '" data-close-drawer>Calificar / editar</button>');
  }

  /* ==================================================================
     SEGUIMIENTO DE RECOMENDACIONES (función principal)
     ================================================================== */
  const ST = {
    'Pendiente': { cls: 'st-pend', step: 0, short: 'Pendiente' },
    'En proceso': { cls: 'st-proc', step: 1, short: 'En proceso' },
    'Implementada': { cls: 'st-impl', step: 2, short: 'Por verificar' },
    'Verificada y cerrada': { cls: 'st-done', step: 3, short: 'Verificada y cerrada' },
    'Implementación rechazada': { cls: 'st-rej', step: 1, short: 'Rechazada: corregir' },
    'No aplicable': { cls: 'st-na', step: -1, short: 'No aplicable' }
  };
  const STEPS = ['Pendiente', 'En proceso', 'Implementada', 'Verificada y cerrada'];
  const hasText = (v) => !!String(v || '').trim();
  const isClosed = (a) => a.status === 'Verificada y cerrada';
  const isExcluded = (a) => a.status === 'No aplicable' && hasText(a.naJustification);
  const isOpen = (a) => !isClosed(a) && !isExcluded(a);
  const nowIso = () => new Date().toISOString();
  const statusPill = (s) => '<span class="pill ' + (ST[s] ? ST[s].cls : '') + '">' + esc(ST[s] ? ST[s].short : s) + '</span>';

  /* Avance = verificadas y cerradas / aplicables × 100.
     Solo se excluyen las «No aplicable» que tienen justificación registrada. */
  function progress() {
    const all = state.actions;
    const excluded = all.filter(isExcluded).length;
    const applicable = all.length - excluded;
    const closed = all.filter(isClosed).length;
    const by = (s) => all.filter((a) => a.status === s).length;
    return {
      total: all.length, applicable, closed, excluded,
      pct: applicable ? (closed / applicable) * 100 : 0,
      pending: by('Pendiente'), inProgress: by('En proceso'), implemented: by('Implementada'),
      rejected: by('Implementación rechazada'),
      naUnjustified: all.filter((a) => a.status === 'No aplicable' && !hasText(a.naJustification)).length
    };
  }

  function daysBetween(fromIso, toIso) {
    const p = (x) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(x || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
    const a = p(fromIso), b = p(toIso);
    return a === null || b === null ? null : Math.round((b - a) / 86400000);
  }

  function dueInfo(a) {
    if (!isOpen(a)) return { text: '', cls: '', days: null };
    if (!a.dueDate) return { text: 'Sin fecha de compromiso', cls: 'due-none', days: null };
    const d = daysBetween(today(), a.dueDate);
    if (d < 0) return { text: 'Vencida hace ' + (-d) + (d === -1 ? ' día' : ' días'), cls: 'due-late', days: d };
    if (d === 0) return { text: 'Vence hoy', cls: 'due-soon', days: d };
    if (d <= 14) return { text: 'Vence en ' + d + (d === 1 ? ' día' : ' días'), cls: 'due-soon', days: d };
    return { text: 'Compromiso: ' + fmtDate(a.dueDate), cls: 'due-ok', days: d };
  }

  /* Motivos por los que una recomendación requiere atención (de mayor a menor urgencia) */
  function attentionOf(a) {
    if (!isOpen(a)) return null;
    const due = dueInfo(a);
    if (a.status === 'Implementación rechazada') return { rank: 0, text: 'Implementación rechazada: hay que corregirla' };
    if (a.status === 'No aplicable') return { rank: 1, text: 'Marcada no aplicable sin justificación' };
    if (due.days !== null && due.days < 0) return { rank: 2, text: due.text };
    if (a.status === 'Implementada') return { rank: 3, text: 'Espera verificación' };
    if (due.days !== null && due.days <= 14) return { rank: 4, text: due.text };
    if (!hasText(a.owner)) return { rank: 5, text: 'Sin responsable asignado' };
    if (a.priority === 'Alta' && a.status === 'Pendiente') return { rank: 6, text: 'Prioridad alta sin iniciar' };
    return null;
  }

  const PRIO_ORDER = { Alta: 0, Media: 1, Baja: 2 };
  function sortTasks(list) {
    return list.slice().sort((x, y) => {
      const ax = attentionOf(x), ay = attentionOf(y);
      const rx = ax ? ax.rank : 9, ry = ay ? ay.rank : 9;
      return (rx - ry) || ((PRIO_ORDER[x.priority] || 3) - (PRIO_ORDER[y.priority] || 3)) ||
        String(x.dueDate || '9999').localeCompare(String(y.dueDate || '9999')) || x.code.localeCompare(y.code);
    });
  }

  function logEvent(a, event, by, note) {
    a.history.push({ at: nowIso(), event, status: a.status, by: by || '', note: note || '' });
    a.updatedAt = today();
  }

  function stepper(a) {
    if (a.status === 'No aplicable') return '<div class="stepper na"><span>No aplicable</span></div>';
    const cur = ST[a.status] ? ST[a.status].step : 0;
    return '<ol class="stepper" aria-label="Avance de la recomendación">' + STEPS.map((s, i) =>
      '<li class="' + (i < cur || (i === cur && isClosed(a)) ? 'done' : i === cur ? (a.status === 'Implementación rechazada' ? 'rej' : 'cur') : '') + '"><span>' +
      esc(['Pendiente', 'En proceso', 'Implementada', 'Verificada'][i]) + '</span></li>').join('') + '</ol>';
  }

  function primaryButton(a) {
    const id = esc(a.code);
    switch (a.status) {
      case 'Pendiente': return '<button class="btn primary big" data-action="task-start" data-id="' + id + '">Iniciar trabajo</button>';
      case 'En proceso': return '<button class="btn primary big" data-action="task-step" data-id="' + id + '">Marcar implementada</button>';
      case 'Implementación rechazada': return '<button class="btn primary big" data-action="task-step" data-id="' + id + '">Corregir y reenviar</button>';
      case 'Implementada': return '<button class="btn success big" data-action="task-step" data-id="' + id + '">Verificar</button>';
      case 'No aplicable': return hasText(a.naJustification) ? '' : '<button class="btn big" data-action="task-na" data-id="' + id + '">Justificar</button>';
      default: return '';
    }
  }

  function taskCard(a, opts) {
    const o = opts || {};
    const due = dueInfo(a);
    const att = o.reason ? attentionOf(a) : null;
    return '<article class="task ' + (ST[a.status] ? ST[a.status].cls : '') + '" data-action="open-task" data-id="' + esc(a.code) + '" tabindex="0" role="button" aria-label="Abrir ' + esc(a.code) + '">' +
      '<div class="task-body">' +
      '<div class="task-top"><span class="task-code">' + esc(a.code) + '</span>' + prioBadge(a.priority) + statusPill(a.status) +
      (due.text ? '<span class="due ' + due.cls + '">' + esc(due.text) + '</span>' : '') + '</div>' +
      (att ? '<p class="task-reason">' + esc(att.text) + '</p>' : '') +
      '<h3 class="task-title">' + esc(a.action) + '</h3>' +
      (o.compact ? '' : (hasText(a.why) ? '<p class="task-why"><b>Por qué importa:</b> ' + esc(a.why) + '</p>' : '')) +
      '<p class="task-meta"><span><b>Responsable:</b> ' + (hasText(a.owner) ? esc(a.owner) : '<i class="warn-t">sin asignar</i>') + '</span>' +
      (o.compact ? '' : '<span><b>Norma:</b> ' + esc(a.norm || '—') + '</span>') + '</p>' +
      (o.compact ? '' : stepper(a)) +
      '</div><div class="task-actions">' + primaryButton(a) + '</div></article>';
  }

  /* ---------------- Inicio ---------------- */
  function viewHome() {
    const p = progress();
    const idx = indexOfControls(state.controls);
    const attention = sortTasks(state.actions.filter((a) => attentionOf(a)));
    const stat = (label, n, sub, cls, filter) =>
      '<button class="stat ' + cls + '" data-action="filter-tasks" data-id="' + filter + '"><span class="stat-n">' + n + '</span><span class="stat-l">' + label + '</span><span class="stat-s">' + sub + '</span></button>';
    return '<section class="home-head"><div><p class="eyebrow">Plan de mejora · ' + esc(state.project.organization) + '</p>' +
      '<h1>Seguimiento de recomendaciones de auditoría</h1>' +
      '<p class="muted-p">Recomendaciones de la auditoría informática (corte ' + fmtDate(D.REF_DATE) + '). Pulse una tarea para trabajar sobre ella.</p></div>' +
      '<div class="page-actions"><button class="btn" data-action="new-task">Agregar recomendación</button><button class="btn primary" data-action="progress-report">Generar informe de avance</button></div></section>' +

      '<section class="progress-card">' +
      '<div class="pc-main"><span class="pc-label">Avance del plan de mejora</span><span class="pc-value">' + pct(p.pct) + '</span>' +
      '<span class="pc-sub">' + p.closed + ' de ' + p.applicable + ' recomendaciones aplicables verificadas y cerradas</span></div>' +
      '<div class="pc-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p.pct) + '"><div style="width:' + p.pct.toFixed(1) + '%"></div></div>' +
      '<p class="pc-note">Solo cuentan las recomendaciones <b>verificadas y cerradas</b>. Una tarea «implementada» todavía no suma hasta que se verifique.' +
      (p.excluded ? ' Se excluyen ' + p.excluded + ' no aplicable(s) con justificación.' : '') + '</p></section>' +

      '<div class="stats">' +
      stat('Pendientes', p.pending + p.rejected, p.rejected ? 'incluye ' + p.rejected + ' rechazada(s)' : 'sin iniciar', 'pend', 'Pendientes') +
      stat('En proceso', p.inProgress, 'en ejecución', 'proc', 'En proceso') +
      stat('Por verificar', p.implemented, 'implementadas', 'impl', 'Implementada') +
      stat('Completadas', p.closed, 'verificadas y cerradas', 'done', 'done') +
      '</div>' +

      '<div class="grid g-2-1">' +
      card('Requieren atención <span class="count">' + attention.length + '</span>',
        attention.length ? '<div class="task-list">' + attention.slice(0, 6).map((a) => taskCard(a, { compact: true, reason: true })).join('') + '</div>' +
          (attention.length > 6 ? '<button class="btn ghost wide" data-action="filter-tasks" data-id="Abiertas">Ver las ' + attention.length + '</button>' : '')
          : '<p class="empty-msg">No hay recomendaciones que requieran atención inmediata.</p>',
        '<button class="link" data-action="filter-tasks" data-id="Abiertas">Ver todas</button>') +
      '<div>' +
      card('Cómo actualizar una recomendación', '<ol class="howto"><li><b>Iniciar trabajo</b> cuando empiece.</li><li><b>Marcar implementada</b> y registrar la evidencia.</li><li>El verificador revisa y marca <b>Verificada y cerrada</b>.</li></ol><p class="card-note">Si la evidencia no es suficiente, el verificador la rechaza y la tarea vuelve a quien la realizó.</p>') +
      card('Auditoría inicial (indicador histórico)', '<div class="hist-kpi"><span>' + pct(idx.index) + '</span><small>Índice de sustento documental · ' + idx.points + '/' + idx.possible + ' pts</small></div>' +
        '<p class="card-note">Resultado de la auditoría del ' + fmtDate(D.REF_DATE) + ' sobre ' + idx.total + ' controles. Mide el respaldo documental de entonces; <b>no</b> mide el avance de las correcciones.</p>',
        '<button class="link" data-action="go" data-id="dashboard">Ver auditoría</button>') +
      '</div></div>';
  }

  /* ---------------- Recomendaciones (checklist) ---------------- */
  function owners() {
    const set = [];
    state.actions.forEach((a) => { const o = String(a.owner || '').trim(); if (o && set.indexOf(o) < 0) set.push(o); });
    return set.sort((x, y) => x.localeCompare(y, 'es'));
  }

  function filteredTasks() {
    const q = ui.tSearch.toLowerCase();
    return sortTasks(state.actions.filter((a) => {
      if (ui.tStatus === 'Abiertas' && !isOpen(a)) return false;
      if (ui.tStatus === 'Pendientes' && !(a.status === 'Pendiente' || a.status === 'Implementación rechazada')) return false;
      if (ui.tStatus && ['Abiertas', 'Pendientes', 'Todas'].indexOf(ui.tStatus) < 0 && a.status !== ui.tStatus) return false;
      if (ui.tPrio && a.priority !== ui.tPrio) return false;
      if (ui.tOwner && a.owner !== ui.tOwner) return false;
      return !q || [a.code, a.action, a.why, a.owner, a.norm, a.finding].join(' ').toLowerCase().indexOf(q) >= 0;
    }));
  }

  function viewTasks() {
    const list = filteredTasks();
    const statusOpts = [{ value: 'Abiertas', label: 'Abiertas (por hacer)' }, { value: 'Pendientes', label: 'Pendientes' }, { value: 'En proceso', label: 'En proceso' },
      { value: 'Implementada', label: 'Por verificar' }, { value: 'Implementación rechazada', label: 'Rechazadas' }, { value: 'Verificada y cerrada', label: 'Verificadas y cerradas' },
      { value: 'No aplicable', label: 'No aplicables' }, { value: 'Todas', label: 'Todas' }];
    const sel = (key, opts, label) => '<select data-filter="' + key + '" aria-label="' + label + '">' + opts.map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui[key] ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>';
    const filtered = ui.tSearch || ui.tPrio || ui.tOwner || ui.tStatus !== 'Abiertas';
    return '<div class="page-head"><div><h1>Recomendaciones</h1><p>Lista de tareas del plan de mejora. Pulse una tarea para ver el detalle y actualizarla.</p></div>' +
      '<div class="page-actions"><button class="btn primary" data-action="new-task">Agregar recomendación</button></div></div>' +
      '<div class="toolbar">' +
      '<input type="search" placeholder="Buscar tarea, responsable o norma…" data-filter="tSearch" value="' + esc(ui.tSearch) + '" aria-label="Buscar recomendaciones">' +
      sel('tStatus', statusOpts, 'Filtrar por estado') +
      sel('tPrio', [{ value: '', label: 'Todas las prioridades' }].concat(D.PRIORITIES.map((x) => ({ value: x, label: 'Prioridad ' + x.toLowerCase() }))), 'Filtrar por prioridad') +
      sel('tOwner', [{ value: '', label: 'Todos los responsables' }].concat(owners().map((x) => ({ value: x, label: x }))), 'Filtrar por responsable') +
      (filtered ? '<button class="btn ghost sm" data-action="clear-task-filters">Quitar filtros</button>' : '') +
      '</div>' +
      '<p class="result-line"><b>' + list.length + '</b> tarea(s) · avance del plan: <b>' + pct(progress().pct) + '</b></p>' +
      (list.length ? '<div class="task-list">' + list.map((a) => taskCard(a, {})).join('') + '</div>'
        : '<div class="card"><div class="card-body"><p class="empty-msg">No hay tareas con estos filtros.</p></div></div>');
  }

  /* ---------------- Completadas ---------------- */
  function viewDone() {
    const q = ui.doneSearch.toLowerCase();
    const match = (a) => !q || [a.code, a.action, a.implementedBy, a.verifiedBy, a.evidenceRef, a.norm].join(' ').toLowerCase().indexOf(q) >= 0;
    const closed = state.actions.filter((a) => isClosed(a) && match(a)).sort((x, y) => String(y.closedAt).localeCompare(String(x.closedAt)));
    const na = state.actions.filter((a) => a.status === 'No aplicable' && match(a));
    const row = (a) => '<article class="done-item" data-action="open-task" data-id="' + esc(a.code) + '" tabindex="0" role="button">' +
      '<div class="done-head"><span class="task-code">' + esc(a.code) + '</span><span class="check-done" aria-hidden="true">✓</span><h3>' + esc(a.action) + '</h3></div>' +
      '<dl class="trace"><div><dt>Realizada por</dt><dd>' + esc(a.implementedBy || '—') + '</dd></div><div><dt>Implementada</dt><dd>' + fmtDate(a.implementedAt) + '</dd></div>' +
      '<div><dt>Evidencia</dt><dd>' + esc(a.evidenceRef || '—') + '</dd></div><div><dt>Verificada por</dt><dd>' + esc(a.verifiedBy || '—') + '</dd></div>' +
      '<div><dt>Cierre</dt><dd>' + fmtDate(a.closedAt) + '</dd></div><div><dt>Norma</dt><dd>' + esc(a.norm || '—') + '</dd></div></dl></article>';
    return '<div class="page-head"><div><h1>Completadas</h1><p>Historial de recomendaciones verificadas y cerradas. Los registros originales se conservan.</p></div>' +
      '<div class="page-actions"><button class="btn primary" data-action="progress-report">Generar informe de avance</button></div></div>' +
      '<div class="toolbar"><input type="search" placeholder="Buscar en completadas…" data-filter="doneSearch" value="' + esc(ui.doneSearch) + '" aria-label="Buscar completadas"></div>' +
      card('Verificadas y cerradas <span class="count">' + closed.length + '</span>', closed.length ? closed.map(row).join('') : '<p class="empty-msg">Aún no hay recomendaciones verificadas y cerradas.</p>') +
      (na.length ? card('No aplicables <span class="count">' + na.length + '</span>', na.map((a) =>
        '<article class="done-item" data-action="open-task" data-id="' + esc(a.code) + '" tabindex="0" role="button"><div class="done-head"><span class="task-code">' + esc(a.code) + '</span><h3>' + esc(a.action) + '</h3></div>' +
        '<p class="sm"><b>Justificación:</b> ' + (hasText(a.naJustification) ? esc(a.naJustification) : '<i class="warn-t">falta justificación (sigue contando en el avance)</i>') + '</p></article>').join('')) : '');
  }

  /* ---------------- Panel de trabajo de una recomendación ---------------- */
  function historyList(a) {
    if (!a.history.length) return '<p class="dim">Sin movimientos registrados.</p>';
    return '<ol class="timeline">' + a.history.slice().reverse().map((h) =>
      '<li><div class="tl-head"><b>' + esc(h.event) + '</b><span>' + esc(new Date(h.at).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })) + '</span></div>' +
      (h.by ? '<div class="sm">Por: ' + esc(h.by) + '</div>' : '') + (h.note ? '<div class="sm dim">' + esc(h.note) + '</div>' : '') + '</li>').join('') + '</ol>';
  }

  function nextStepBox(a) {
    const id = esc(a.code);
    const f = (name, label, value, opts) => {
      const o = opts || {};
      const req = o.required ? ' required' : '';
      const input = o.textarea ? '<textarea name="' + name + '" rows="3"' + req + ' placeholder="' + esc(o.ph || '') + '">' + esc(value) + '</textarea>'
        : '<input name="' + name + '" type="' + (o.type || 'text') + '" value="' + esc(value) + '"' + req + ' placeholder="' + esc(o.ph || '') + '">';
      return '<label class="fld' + (o.full ? ' full' : '') + '"><span>' + esc(label) + (o.required ? ' <i class="req">*</i>' : '') + '</span>' + input + '</label>';
    };
    switch (a.status) {
      case 'Pendiente':
        return '<div class="next"><h3>Siguiente paso</h3><p>Cuando empiece a trabajar en esta mejora, pulse <b>Iniciar trabajo</b>.</p>' +
          '<button class="btn primary big" data-action="task-start" data-id="' + id + '">Iniciar trabajo</button></div>';
      case 'En proceso':
      case 'Implementación rechazada':
        return '<form class="next" data-form="implement" data-id="' + id + '" novalidate><h3>' + (a.status === 'En proceso' ? 'Registrar la implementación' : 'Corregir y volver a enviar') + '</h3>' +
          (a.status === 'Implementación rechazada' ? '<p class="alert-bad"><b>Motivo del rechazo:</b> ' + esc(a.rejectionReason || '—') + '</p>' : '<p>Al terminar la mejora, indique la evidencia que lo demuestra.</p>') +
          '<div class="fgrid">' +
          f('evidenceRef', 'Evidencia', a.status === 'En proceso' ? a.evidenceRef : '', { required: true, full: true, ph: 'Ej.: Acta de restauración del 15/01/2027' }) +
          f('evidenceDesc', 'Qué se hizo (breve)', a.status === 'En proceso' ? a.evidenceDesc : '', { required: true, full: true, textarea: true, ph: 'Describa en pocas palabras la mejora realizada' }) +
          f('implementedBy', 'Realizada por', a.implementedBy || a.owner, { required: true }) +
          f('implementedAt', 'Fecha', a.implementedAt || today(), { required: true, type: 'date' }) +
          '</div><div class="form-error" hidden></div><button type="submit" class="btn primary big">Marcar implementada</button></form>';
      case 'Implementada':
        return '<form class="next" data-form="verify" data-id="' + id + '" novalidate><h3>Verificación</h3>' +
          '<div class="evbox"><div><b>Evidencia:</b> ' + esc(a.evidenceRef) + '</div><div>' + esc(a.evidenceDesc) + '</div>' +
          '<div class="sm dim">Realizada por ' + esc(a.implementedBy) + ' · ' + fmtDate(a.implementedAt) + '</div></div>' +
          '<div class="fgrid">' + f('verifiedBy', 'Verificada por', a.verifier, { required: true }) +
          f('verificationNote', 'Comentario (obligatorio si rechaza)', '', { full: true, textarea: true }) + '</div>' +
          '<label class="checkline"><input type="checkbox" name="sufficient"> <span>Revisé la evidencia y demuestra que la recomendación se cumplió.</span></label>' +
          '<div class="form-error" hidden></div>' +
          '<div class="btn-row"><button type="submit" class="btn success big">Verificada y cerrada</button>' +
          '<button type="button" class="btn danger big" data-action="task-reject" data-id="' + id + '">Rechazar implementación</button></div></form>';
      case 'Verificada y cerrada':
        return '<div class="next ok"><h3>Verificada y cerrada</h3><dl class="trace">' +
          '<div><dt>Realizada por</dt><dd>' + esc(a.implementedBy || '—') + '</dd></div><div><dt>Implementada</dt><dd>' + fmtDate(a.implementedAt) + '</dd></div>' +
          '<div><dt>Evidencia</dt><dd>' + esc(a.evidenceRef || '—') + '</dd></div><div><dt>Verificada por</dt><dd>' + esc(a.verifiedBy || '—') + '</dd></div>' +
          '<div><dt>Fecha de cierre</dt><dd>' + fmtDate(a.closedAt) + '</dd></div></dl>' +
          (hasText(a.evidenceDesc) ? '<p class="sm">' + esc(a.evidenceDesc) + '</p>' : '') +
          (hasText(a.verificationNote) ? '<p class="sm"><b>Comentario de verificación:</b> ' + esc(a.verificationNote) + '</p>' : '') +
          '<button class="btn ghost sm" data-action="task-reopen" data-id="' + id + '">Reabrir</button></div>';
      case 'No aplicable':
        return '<div class="next na"><h3>No aplicable</h3><p><b>Justificación:</b> ' + (hasText(a.naJustification) ? esc(a.naJustification) : '<i class="warn-t">falta justificación; mientras tanto sigue contando en el avance</i>') + '</p>' +
          '<div class="btn-row">' + (hasText(a.naJustification) ? '' : '<button class="btn primary" data-action="task-na" data-id="' + id + '">Agregar justificación</button>') +
          '<button class="btn ghost" data-action="task-reactivate" data-id="' + id + '">Reactivar recomendación</button></div></div>';
      default: return '';
    }
  }

  function openTask(code) {
    const a = byCode(state.actions, code);
    if (!a) return toast('No se encontró la recomendación ' + code + '.', 'error');
    const f = byCode(state.findings, a.finding);
    const ctls = f ? state.controls.filter((c) => asList(f.controls).indexOf(c.code) >= 0) : [];
    const o = a.original || {};
    const body =
      stepper(a) + nextStepBox(a) +
      '<section class="tsec"><h3>Por qué es importante</h3><p>' + esc(a.why || '—') + '</p><p class="sm"><b>Norma que la respalda:</b> ' + esc(a.norm || '—') + '</p></section>' +
      '<form class="tsec quick-edit" data-form="quick" data-id="' + esc(a.code) + '"><h3>Responsables y fechas</h3><div class="fgrid">' +
      '<label class="fld"><span>Responsable</span><input name="owner" value="' + esc(a.owner) + '"></label>' +
      '<label class="fld"><span>Fecha de compromiso</span><input name="dueDate" type="date" value="' + esc(a.dueDate) + '"></label>' +
      '<label class="fld"><span>Responsable de verificación</span><input name="verifier" value="' + esc(a.verifier) + '" placeholder="Quién revisará la evidencia"></label>' +
      '<label class="fld"><span>Prioridad</span><select name="priority">' + D.PRIORITIES.map((p) => '<option' + (p === a.priority ? ' selected' : '') + '>' + p + '</option>').join('') + '</select></label>' +
      '</div><button type="submit" class="btn sm">Guardar cambios</button></form>' +
      '<section class="tsec"><h3>Historial</h3>' + historyList(a) + '</section>' +
      '<details class="tsec tech"><summary>Detalle técnico y normativo</summary>' +
      dl([
        ['Origen', f ? f.code + ' · ' + f.title : 'Agregada en el seguimiento'],
        ['Tipo de registro', f ? f.type + (f.type === 'Observación preliminar' ? ' (no es un incumplimiento comprobado)' : '') : '—'],
        ['Criterio de auditoría', f ? f.criteria : ''], ['Condición observada', f ? f.condition : ''],
        ['Controles relacionados', ctls.length ? ctls.map((c) => '<button class="chip-link ' + (RESULT_CLS[c.result] || '') + '" data-action="open-control" data-id="' + esc(c.code) + '" data-close-drawer title="' + esc(c.name) + '">' + esc(c.code) + '</button> <span class="sm">' + esc(c.name) + ' · COBIT ' + esc(c.cobit) + ' · ISO ' + esc(c.iso) + '</span>').join('<br>') : '—', true],
        ['Recomendación original', o.action], ['Prioridad original', o.priority], ['Responsable propuesto original', o.owner],
        ['Plazo sugerido original', o.term], ['Evidencia de cierre esperada', a.closure], ['Fuente', o.source]
      ]) + '</details>';
    const foot = '<button class="btn ghost" data-action="task-edit" data-id="' + esc(a.code) + '">Editar texto</button>' +
      (a.status !== 'No aplicable' && !isClosed(a) ? '<button class="btn ghost" data-action="task-na" data-id="' + esc(a.code) + '">No aplicable</button>' : '');
    openDrawer(a.action, a.code + ' · Prioridad ' + a.priority + ' · ' + (ST[a.status] ? ST[a.status].short : a.status), body, foot);
  }

  function afterTaskChange(code, msg) {
    persist(msg);
    render();
    if (code && $('.drawer-wrap')) openTask(code);
  }

  /* Registro automático de la evidencia en el módulo de evidencias */
  function registerEvidence(a) {
    const f = byCode(state.findings, a.finding);
    const ev = {
      code: nextCode(state.evidence, 'EV'), name: a.evidenceRef, docCode: '', version: 'No registrada', type: 'Acta / reporte',
      date: a.implementedAt, description: 'Evidencia de implementación de ' + a.code + ': ' + a.evidenceDesc,
      controls: f ? asList(f.controls).slice() : [], source: 'Registrada en el seguimiento por ' + a.implementedBy, status: 'Pendiente de verificar'
    };
    state.evidence.push(ev);
    a.evidenceCode = ev.code;
  }
  const setEvidenceStatus = (a, status) => { const ev = byCode(state.evidence, a.evidenceCode); if (ev) ev.status = status; };

  function taskStart(code) {
    const a = byCode(state.actions, code);
    if (!a || a.status !== 'Pendiente') return;
    a.status = 'En proceso';
    logEvent(a, 'Inicio de trabajo', a.owner, '');
    afterTaskChange(code, a.code + ' está en proceso.');
  }

  function formError(form, msg) { const b = $('.form-error', form); b.textContent = msg; b.hidden = false; b.scrollIntoView({ block: 'nearest' }); }

  async function handleTaskForm(form) {
    const code = form.dataset.id;
    const a = byCode(state.actions, code);
    if (!a) return;
    const v = (n) => (form.elements[n] ? String(form.elements[n].value).trim() : '');
    if (form.dataset.form === 'implement') {
      if (!v('evidenceRef') || !v('evidenceDesc') || !v('implementedBy') || !v('implementedAt')) return formError(form, 'Complete la evidencia, qué se hizo, quién lo realizó y la fecha.');
      a.evidenceRef = v('evidenceRef'); a.evidenceDesc = v('evidenceDesc'); a.implementedBy = v('implementedBy'); a.implementedAt = v('implementedAt');
      a.rejectionReason = '';
      a.status = 'Implementada';
      registerEvidence(a);
      logEvent(a, 'Marcada como implementada', a.implementedBy, 'Evidencia: ' + a.evidenceRef + ' (' + a.evidenceCode + '). ' + a.evidenceDesc);
      return afterTaskChange(code, a.code + ' quedó implementada. Falta la verificación para que cuente en el avance.');
    }
    if (form.dataset.form === 'verify') {
      if (!v('verifiedBy')) return formError(form, 'Indique quién verifica.');
      if (!form.elements.sufficient.checked) return formError(form, 'Para cerrar, confirme que revisó la evidencia y que es suficiente. Si no lo es, use «Rechazar implementación».');
      if (v('verifiedBy').toLowerCase() === String(a.implementedBy).trim().toLowerCase() &&
        !await ask('La misma persona que realizó la mejora la está verificando. Se recomienda que verifique otra persona.\n\n¿Cerrar de todas formas?')) return;
      a.verifiedBy = v('verifiedBy'); a.verificationNote = v('verificationNote'); a.closedAt = today();
      a.status = 'Verificada y cerrada';
      setEvidenceStatus(a, 'Aceptada en verificación');
      logEvent(a, 'Verificada y cerrada', a.verifiedBy, a.verificationNote || 'Evidencia suficiente.');
      return afterTaskChange(code, a.code + ' verificada y cerrada. El avance se actualizó.');
    }
    if (form.dataset.form === 'quick') {
      const changes = [];
      [['owner', 'Responsable'], ['dueDate', 'Fecha de compromiso'], ['verifier', 'Verificador'], ['priority', 'Prioridad']].forEach(([k, label]) => {
        const nv = v(k);
        if (nv !== String(a[k] || '')) { changes.push(label + ': ' + (k === 'dueDate' ? fmtDate(a[k]) : (a[k] || '—')) + ' → ' + (k === 'dueDate' ? fmtDate(nv) : (nv || '—'))); a[k] = nv; }
      });
      if (!changes.length) return toast('No hay cambios que guardar.', '');
      if (!a.priority) a.priority = 'Media';
      logEvent(a, 'Datos actualizados', '', changes.join(' · '));
      return afterTaskChange(code, 'Cambios guardados.');
    }
  }

  function taskReject(code) {
    const a = byCode(state.actions, code);
    const form = $('form[data-form="verify"]');
    if (!a || !form) return;
    const by = String(form.elements.verifiedBy.value).trim();
    const note = String(form.elements.verificationNote.value).trim();
    if (!by || !note) return formError(form, 'Para rechazar, indique quién verifica y escriba en el comentario qué falta.');
    a.rejectionReason = note;
    a.status = 'Implementación rechazada';
    setEvidenceStatus(a, 'Insuficiente (implementación rechazada)');
    logEvent(a, 'Implementación rechazada', by, note);
    afterTaskChange(code, a.code + ' fue rechazada y vuelve al responsable para corregirla.');
  }

  function taskNA(code) {
    const a = byCode(state.actions, code);
    if (!a) return;
    openForm({
      title: 'Marcar ' + a.code + ' como no aplicable',
      subtitle: 'Solo se excluye del avance si se registra una justificación.',
      fields: [{ key: 'naJustification', label: 'Justificación', type: 'textarea', required: true, full: true, rows: 4 }, { key: 'by', label: 'Registrado por', required: true }],
      values: { naJustification: a.naJustification, by: a.owner },
      onSave: (v) => {
        a.naJustification = v.naJustification.trim();
        a.status = 'No aplicable';
        logEvent(a, 'Marcada no aplicable', v.by, a.naJustification);
        afterTaskChange(code, a.code + ' marcada como no aplicable.');
      }
    });
  }

  function taskReason(code, title, event, newStatus, msg, extra) {
    const a = byCode(state.actions, code);
    if (!a) return;
    openForm({
      title: title + ' ' + a.code,
      fields: [{ key: 'note', label: 'Motivo', type: 'textarea', required: true, full: true }, { key: 'by', label: 'Registrado por', required: true }],
      values: {},
      onSave: (v) => {
        if (extra) extra(a);
        a.status = newStatus;
        logEvent(a, event, v.by, v.note);
        afterTaskChange(code, msg);
      }
    });
  }

  function taskEdit(code) {
    const isNew = !code;
    const a = isNew ? { priority: 'Media' } : byCode(state.actions, code);
    if (!a) return;
    const fields = [
      { key: 'action', label: 'Qué debe hacerse', type: 'textarea', required: true, full: true, rows: 3 },
      { key: 'why', label: 'Por qué es importante', type: 'textarea', full: true, rows: 2 },
      { key: 'priority', label: 'Prioridad', type: 'select', options: D.PRIORITIES, required: true },
      { key: 'owner', label: 'Responsable', required: true },
      { key: 'dueDate', label: 'Fecha de compromiso', type: 'date' },
      { key: 'verifier', label: 'Responsable de verificación' },
      { key: 'finding', label: 'Observación de auditoría relacionada (opcional)', type: 'select', options: withEmpty(state.findings.map((f) => ({ value: f.code, label: f.code + ' · ' + f.title })), 'Ninguna'), full: true },
      { key: 'norm', label: 'Norma que la respalda', full: true, help: 'Si la deja vacía y elige una observación, se completa con sus referencias COBIT e ISO.' },
      { key: 'closure', label: 'Evidencia esperada para cerrarla', full: true }
    ];
    openForm({
      title: isNew ? 'Agregar recomendación' : 'Editar ' + a.code,
      subtitle: isNew ? 'Solo son obligatorios qué hacer, la prioridad y el responsable.' : 'La recomendación original se conserva en el detalle técnico.',
      fields: isNew ? fields : fields.filter((x) => x.key !== 'priority' && x.key !== 'owner' && x.key !== 'dueDate' && x.key !== 'verifier'),
      values: a,
      onSave: (v) => {
        if (!v.norm && v.finding) {
          const f = byCode(state.findings, v.finding);
          v.norm = D.buildNorm(f ? f.controls : [], state.controls);
        }
        if (isNew) {
          const t = D.enrichAction(Object.assign({ code: nextCode(state.actions, 'A'), status: 'Pendiente', nature: 'Recomendación de mejora', term: '' }, v), state.findings, state.controls);
          t.original.source = 'Agregada en el seguimiento el ' + fmtDate(today());
          state.actions.push(t);
          logEvent(t, 'Recomendación agregada', '', '');
          persist('Recomendación ' + t.code + ' agregada.');
          render();
          return;
        }
        const changed = ['action', 'why', 'finding', 'norm', 'closure'].filter((k) => String(v[k] || '') !== String(a[k] || ''));
        if (!changed.length) return;
        Object.assign(a, v);
        logEvent(a, 'Texto editado', '', 'Campos: ' + changed.join(', '));
        afterTaskChange(a.code, 'Recomendación actualizada.');
      }
    });
  }

  /* ---------------- Informe de avance ---------------- */
  function buildProgressReport() {
    const p = progress();
    const idx = indexOfControls(state.controls);
    const open = sortTasks(state.actions.filter(isOpen));
    const closed = state.actions.filter(isClosed).sort((x, y) => String(x.closedAt).localeCompare(String(y.closedAt)));
    const na = state.actions.filter((a) => a.status === 'No aplicable');
    const byOwner = owners().map((o) => {
      const l = state.actions.filter((a) => a.owner === o);
      return { o, total: l.length, closed: l.filter(isClosed).length, open: l.filter(isOpen).length, impl: l.filter((a) => a.status === 'Implementada').length };
    });
    const sin = state.actions.filter((a) => !hasText(a.owner));
    return '<div class="rpt">' +
      '<header class="rpt-cover"><p class="rpt-eyebrow">TECNO AUDIT · Seguimiento de recomendaciones</p><h1>Informe de avance del plan de mejora</h1>' +
      '<h2>' + esc(state.project.organization) + '</h2><p>Auditoría informática con corte al ' + fmtLongDate(D.REF_DATE) + ' · Emitido: ' + fmtLongDate(today()) + '</p></header>' +
      '<section class="op-sec"><h3>Resumen</h3><div class="rp-kpis">' +
      '<div><b>' + pct(p.pct) + '</b><span>Avance (' + p.closed + ' de ' + p.applicable + ')</span></div>' +
      '<div><b>' + (p.pending + p.rejected) + '</b><span>Pendientes</span></div><div><b>' + p.inProgress + '</b><span>En proceso</span></div>' +
      '<div><b>' + p.implemented + '</b><span>Por verificar</span></div><div><b>' + p.closed + '</b><span>Verificadas y cerradas</span></div></div>' +
      '<p>Avance = recomendaciones verificadas y cerradas ÷ recomendaciones aplicables × 100. Las implementadas sin verificar no suman. ' +
      (p.excluded ? 'Se excluyen ' + p.excluded + ' no aplicable(s) con justificación. ' : '') +
      'Indicador histórico separado: índice de sustento documental de la auditoría inicial ' + pct(idx.index) + ' (no mide el avance).</p></section>' +
      '<section class="op-sec"><h3>Acciones completadas y verificadas (' + closed.length + ')</h3>' + (closed.length ?
        '<table><thead><tr><th>Código</th><th>Recomendación</th><th>Realizada por</th><th>Implementada</th><th>Evidencia</th><th>Verificada por</th><th>Cierre</th><th>Norma</th></tr></thead><tbody>' +
        closed.map((a) => '<tr><td>' + esc(a.code) + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.implementedBy) + '</td><td>' + fmtDate(a.implementedAt) + '</td><td>' + esc(a.evidenceRef) + '</td><td>' + esc(a.verifiedBy) + '</td><td>' + fmtDate(a.closedAt) + '</td><td>' + esc(a.norm) + '</td></tr>').join('') + '</tbody></table>'
        : '<p>Todavía no hay acciones verificadas y cerradas.</p>') + '</section>' +
      '<section class="op-sec"><h3>Acciones pendientes (' + open.length + ')</h3>' + (open.length ?
        '<table><thead><tr><th>Código</th><th>Recomendación</th><th>Prioridad</th><th>Responsable</th><th>Compromiso</th><th>Estado</th></tr></thead><tbody>' +
        open.map((a) => { const d = dueInfo(a); return '<tr><td>' + esc(a.code) + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.priority) + '</td><td>' + esc(a.owner || 'Sin asignar') + '</td><td>' + fmtDate(a.dueDate) + (d.cls === 'due-late' ? ' (vencida)' : '') + '</td><td>' + esc(ST[a.status] ? ST[a.status].short : a.status) + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<p>No hay acciones pendientes.</p>') + '</section>' +
      '<section class="op-sec"><h3>Avance por responsable</h3><table><thead><tr><th>Responsable</th><th class="num">Total</th><th class="num">Cerradas</th><th class="num">Por verificar</th><th class="num">Abiertas</th></tr></thead><tbody>' +
      byOwner.map((r) => '<tr><td>' + esc(r.o) + '</td><td class="num">' + r.total + '</td><td class="num">' + r.closed + '</td><td class="num">' + r.impl + '</td><td class="num">' + r.open + '</td></tr>').join('') +
      (sin.length ? '<tr><td><i>Sin responsable</i></td><td class="num">' + sin.length + '</td><td class="num">' + sin.filter(isClosed).length + '</td><td class="num">' + sin.filter((a) => a.status === 'Implementada').length + '</td><td class="num">' + sin.filter(isOpen).length + '</td></tr>' : '') +
      '</tbody></table></section>' +
      (na.length ? '<section class="op-sec"><h3>No aplicables</h3><ul class="list">' + na.map((a) => '<li><b>' + esc(a.code) + '</b> ' + esc(a.action) + ' — ' + (hasText(a.naJustification) ? esc(a.naJustification) : 'sin justificación (cuenta en el avance)') + '</li>').join('') + '</ul></section>' : '') +
      '<footer class="rpt-foot">Generado con TECNO AUDIT. Los nombres de responsables y verificadores se registran sin autenticación de usuarios; el informe refleja los datos registrados en este navegador.</footer></div>';
  }

  function viewProgress() {
    return '<div class="page-head"><div><h1>Informe de avance</h1><p>Reporte ejecutivo con acciones terminadas, pendientes, responsables y porcentaje de avance.</p></div>' +
      '<div class="page-actions"><button class="btn primary" data-action="progress-report">Imprimir / Guardar PDF</button>' +
      '<button class="btn" data-action="progress-download">Descargar informe (HTML)</button></div></div>' +
      '<article class="card report"><div class="card-body preview-doc">' + buildProgressReport() + '</div></article>';
  }

  /* ---------------- Respaldo de datos ---------------- */
  function viewData() {
    const prev = S.loadPrevious();
    const lastSaved = state.meta.lastSaved ? new Date(state.meta.lastSaved).toLocaleString('es') : '—';
    return pageHead('Respaldo de datos', 'Los datos se guardan solo en este navegador. Exporte un respaldo con regularidad.') +
      '<div class="grid g-2">' +
      card('Respaldo y restauración', '<div class="btn-grid">' +
        '<button class="btn primary" data-action="export-json">Exportar respaldo (JSON)</button>' +
        '<label class="btn file-btn">Importar respaldo (JSON)<input type="file" accept="application/json,.json" id="import-file"></label>' +
        (prev ? '<button class="btn" data-action="restore-prev">Deshacer última importación</button>' : '') +
        '<button class="btn danger ghost" data-action="reset-data">Restablecer datos iniciales</button></div>' +
        '<p class="card-note">Se aceptan respaldos de esta versión y de la versión anterior (se convierten automáticamente). Antes de reemplazar los datos se guarda una copia del estado actual.</p>') +
      card('Exportar a Excel (CSV)', '<div class="btn-grid">' +
        '<button class="btn" data-action="export-actions">Seguimiento de recomendaciones</button>' +
        '<button class="btn" data-action="export-controls">Controles de auditoría</button>' +
        '<button class="btn" data-action="export-findings">Observaciones</button>' +
        '<button class="btn" data-action="export-evidence">Evidencias</button></div>') +
      '</div>' +
      card('Estado del almacenamiento', dl([
        ['Almacenamiento local', S.isAvailable() ? 'Disponible en este navegador' : 'No disponible: exporte un respaldo antes de cerrar.'],
        ['Último guardado', lastSaved], ['Versión de datos', state.meta.schema + (state.meta.migratedFrom ? ' (convertida desde ' + state.meta.migratedFrom + ')' : '')],
        ['Origen de datos', state.meta.dataOrigin]
      ]) + notice('Esta versión no tiene usuarios ni contraseñas: los nombres de responsables y verificadores son texto libre. Para varios usuarios se necesita un servidor (ver README).', 'warn'));
  }

  /* ---------------- 9. Dictamen final ---------------- */
  const OPINION_FIELDS = [
    ['objective', '1. Objetivo del examen'], ['scope', '2. Alcance de la auditoría'], ['methodology', '3. Metodología'],
    ['strengths', '5. Fortalezas identificadas'], ['limitations', '8. Limitaciones de evidencia'],
    ['opinion', '9. Opinión o dictamen del auditor'], ['conclusions', '10. Conclusiones']
  ];

  function opinionResults(st) {
    const i = st.idx;
    return '<table class="table compact"><thead><tr><th>Área de evaluación</th><th class="num">Controles</th><th class="num">Puntos</th><th class="num">Índice de sustento</th></tr></thead><tbody>' +
      st.areas.map((a) => '<tr><td>' + esc(a.area.name) + '</td><td class="num">' + a.total + '</td><td class="num">' + a.points + ' / ' + a.possible + '</td><td class="num">' + pct(a.index) + '</td></tr>').join('') +
      '<tr class="total"><td>Total</td><td class="num">' + i.total + '</td><td class="num">' + i.points + ' / ' + i.possible + '</td><td class="num">' + pct(i.index) + '</td></tr></tbody></table>' +
      '<p>Sustentados: <b>' + i.sust + '</b> · Sustento parcial: <b>' + i.parc + '</b> · Sin soporte suficiente: <b>' + i.sin + '</b>' + (i.pend ? ' · Pendientes: <b>' + i.pend + '</b>' : '') + '. ' + INDEX_NOTICE + '</p>';
  }

  function opinionFindings(st) {
    return '<ul class="list">' + state.findings.map((f) => '<li><b>' + esc(f.code) + ' · ' + esc(f.title) + '</b> (' + esc(f.type) + ', prioridad ' + esc(f.priority) + '): ' + esc(f.condition) + ' <i>Riesgo: ' + esc(f.risk) + '</i></li>').join('') + '</ul>' +
      '<p>Riesgos registrados: ' + st.risks.total + ' (' + st.risks.byPriority.map((x) => x.n + ' de prioridad ' + x.p.toLowerCase()).join(', ') + '); ' + st.risks.rated + ' con calificación P×I justificada.</p>';
  }

  function opinionRecs() {
    const PO = { Alta: 0, Media: 1, Baja: 2 };
    const list = state.actions.filter((a) => a.status !== 'No aplicable').sort((a, b) => (PO[a.priority] - PO[b.priority]) || a.code.localeCompare(b.code));
    return '<ol class="list">' + list.map((a) => '<li><b>[' + esc(a.priority) + ']</b> ' + esc(a.action) + ' <span class="dim">(' + esc(a.finding || '—') + ' · ' + esc(a.owner) + ' · ' + esc(a.term || fmtDate(a.dueDate)) + ' · ' + esc(a.status) + ')</span></li>').join('') + '</ol>';
  }

  function opinionBody(editing) {
    const o = state.opinion;
    const st = stats();
    const text = (key, label) => '<section class="op-sec"><h3>' + label + '</h3>' + (editing ? '<textarea data-op="' + key + '" rows="' + (key === 'opinion' ? 8 : 4) + '" aria-label="' + esc(label) + '">' + esc(o[key]) + '</textarea>' : '<p>' + nl2br(o[key]) + '</p>') + '</section>';
    const auto = (label, html) => '<section class="op-sec"><h3>' + label + ' <span class="auto-tag">Generado de los datos</span></h3>' + html + '</section>';
    return text('objective', OPINION_FIELDS[0][1]) + text('scope', OPINION_FIELDS[1][1]) + text('methodology', OPINION_FIELDS[2][1]) +
      auto('4. Resumen de resultados', opinionResults(st)) +
      text('strengths', OPINION_FIELDS[3][1]) +
      auto('6. Hallazgos y riesgos', opinionFindings(st)) +
      auto('7. Recomendaciones prioritarias', opinionRecs()) +
      text('limitations', OPINION_FIELDS[4][1]) +
      '<section class="op-sec opinion-box"><h3>9. Opinión o dictamen del auditor</h3>' +
      (editing ? '<label class="inline-lbl">Tipo de opinión<input data-op="opinionType" value="' + esc(o.opinionType) + '"></label><textarea data-op="opinion" rows="9" aria-label="Opinión">' + esc(o.opinion) + '</textarea>'
        : '<p class="op-type">' + esc(o.opinionType) + '</p><p>' + nl2br(o.opinion) + '</p>') + '</section>' +
      text('conclusions', OPINION_FIELDS[6][1]) +
      '<section class="op-sign">' + (editing
        ? '<label class="inline-lbl">Auditor / equipo<input data-op="auditor" value="' + esc(o.auditor) + '"></label><label class="inline-lbl">Lugar<input data-op="place" value="' + esc(o.place) + '"></label><label class="inline-lbl">Fecha<input type="date" data-op="date" value="' + esc(o.date) + '"></label>'
        : '<p><b>' + esc(o.auditor) + '</b><br>' + esc(o.place) + ', ' + fmtLongDate(o.date) + '</p>') + '</section>';
  }

  function viewOpinion() {
    const editing = ui.opinionEdit;
    const p = state.project;
    return pageHead('Dictamen final', 'Informe del auditor sobre el alcance efectivamente ejecutado: revisión documental y levantamiento de información.',
      editing ? '<button class="btn ghost" data-action="opinion-cancel">Cancelar</button><button class="btn primary" data-action="opinion-save">Guardar dictamen</button>'
        : '<button class="btn ghost" data-action="opinion-edit">Editar redacción</button><button class="btn primary" data-action="print-opinion">Imprimir / Guardar PDF</button>') +
      (editing ? notice('Modo edición. Las secciones 4, 6 y 7 se generan automáticamente a partir de los datos y no se editan aquí. La opinión no se genera a partir del índice documental.', 'warn') : '') +
      '<article class="card report">' +
      '<header class="report-head"><p class="eyebrow">' + esc(p.organization) + '</p><h2>' + esc(state.opinion.title) + '</h2><p>' + esc(p.name) + ' · ' + esc(p.frameworks) + ' · Corte: ' + fmtLongDate(p.evaluationDate) + '</p></header>' +
      '<div class="card-body">' + opinionBody(editing) + '</div></article>';
  }

  function saveOpinion() {
    $$('[data-op]').forEach((elx) => { state.opinion[elx.dataset.op] = elx.value; });
    ui.opinionEdit = false;
    persist('Dictamen guardado.');
    render();
  }

  /* ---------------- 10. Evidencias y reportes ---------------- */
  function viewEvidence() {
    const q = ui.evSearch.toLowerCase();
    const list = state.evidence.filter((e) => (!ui.evStatus || e.status === ui.evStatus) &&
      (!q || [e.code, e.name, e.docCode, e.description, e.source, asList(e.controls).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0));
    const prev = S.loadPrevious();
    const lastSaved = state.meta.lastSaved ? new Date(state.meta.lastSaved).toLocaleString('es') : '—';
    return pageHead('Evidencias y reportes', 'Registro documental de evidencias (metadatos) y herramientas de exportación, respaldo e informe.') +
      notice('La aplicación registra <b>metadatos</b> de las evidencias; no adjunta ni almacena documentos corporativos y no envía información a servicios externos. Todos los datos permanecen en este navegador.', 'info') +
      '<div class="grid g-2">' +
      card('Reportes y exportación', '<div class="btn-grid">' +
        '<button class="btn" data-action="print-full">Reporte imprimible completo</button>' +
        '<button class="btn" data-action="print-opinion">Imprimir dictamen</button>' +
        '<button class="btn" data-action="download-report">Descargar informe completo (HTML)</button>' +
        '<button class="btn" data-action="export-controls">Evaluación de controles (CSV)</button>' +
        '<button class="btn" data-action="export-findings">Hallazgos (CSV)</button>' +
        '<button class="btn" data-action="export-risks">Riesgos (CSV)</button>' +
        '<button class="btn" data-action="export-actions">Seguimiento de recomendaciones (CSV)</button>' +
        '<button class="btn" data-action="export-evidence">Evidencias (CSV)</button>' +
        '</div><p class="card-note">CSV con separador «;» y codificación UTF-8, compatible con Excel en configuración regional en español.</p>') +
      card('Respaldo de datos', '<p>La exportación e importación de respaldos está en <b>Respaldo de datos</b>.</p><button class="btn" data-action="go" data-id="data">Ir a Respaldo de datos</button>') +
      '</div>' +
      '<div class="toolbar">' +
      '<input type="search" placeholder="Buscar documento, código o control…" data-filter="evSearch" value="' + esc(ui.evSearch) + '" aria-label="Buscar evidencias">' +
      '<select data-filter="evStatus" aria-label="Filtrar por validación">' + withEmpty(D.EVIDENCE_STATUS, 'Todos los estados').map((o) => '<option value="' + esc(o.value) + '"' + (o.value === ui.evStatus ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' +
      '<button class="btn primary" data-action="new-evidence">Registrar evidencia</button></div>' +
      '<div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>Código</th><th>Documento</th><th>Cód. / versión</th><th>Tipo</th><th>Fecha</th><th>Controles</th><th>Fuente</th><th>Validación</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map((e) => '<tr><td><button class="code-link" data-action="open-evidence" data-id="' + esc(e.code) + '">' + esc(e.code) + '</button></td>' +
        '<td class="wrap"><b>' + esc(e.name) + '</b><small>' + esc(e.description) + '</small></td>' +
        '<td class="sm nowrap"><span class="mono">' + esc(e.docCode) + '</span><small>' + esc(e.version) + '</small></td><td class="sm">' + esc(e.type) + '</td>' +
        '<td class="sm nowrap">' + fmtDate(e.date) + '</td><td>' + codeChips(e.controls, 'control') + '</td><td class="sm">' + esc(e.source) + '</td>' +
        '<td>' + statusBadge(e.status) + '</td><td class="row-actions"><button class="btn sm" data-action="edit-evidence" data-id="' + esc(e.code) + '">Editar</button></td></tr>').join('')
        : '<tr><td colspan="9" class="empty">No hay evidencias que coincidan.</td></tr>') +
      '</tbody></table></div></div>';
  }

  function editEvidence(code) {
    const isNew = !code;
    const e = isNew ? { code: nextCode(state.evidence, 'EV'), version: 'No registrada', type: 'Política corporativa', date: today(), controls: [], source: 'Documentación corporativa de Tecno Supplier', status: 'Pendiente de obtener' } : byCode(state.evidence, code);
    if (!e) return;
    openForm({
      title: isNew ? 'Registrar evidencia' : 'Evidencia ' + e.code,
      subtitle: 'Se registran metadatos; el documento no se adjunta a la aplicación.',
      fields: [
        { key: 'code', label: 'Código de registro', required: true, readonly: !isNew, maxlength: 20 },
        { key: 'name', label: 'Nombre del documento', required: true },
        { key: 'docCode', label: 'Código del documento' },
        { key: 'version', label: 'Versión' },
        { key: 'type', label: 'Tipo de evidencia', type: 'select', options: D.EVIDENCE_TYPES },
        { key: 'date', label: 'Fecha', type: 'date' },
        { key: 'description', label: 'Descripción', type: 'textarea', full: true },
        { key: 'controls', label: 'Controles asociados', type: 'multi', options: controlOpts(), full: true },
        { key: 'source', label: 'Fuente' },
        { key: 'status', label: 'Estado de validación', type: 'select', options: D.EVIDENCE_STATUS }
      ],
      values: e,
      onSave: (v) => {
        if (isNew && byCode(state.evidence, v.code)) return 'Ya existe una evidencia con el código ' + v.code + '.';
        const t = isNew ? {} : e;
        Object.assign(t, v);
        if (!isNew) t.code = e.code;
        if (isNew) state.evidence.push(t);
        persist('Evidencia ' + t.code + ' guardada.');
        render();
      },
      onDelete: isNew ? null : async () => {
        if (!await ask('¿Eliminar el registro de evidencia ' + e.code + '?')) return false;
        state.evidence = state.evidence.filter((x) => x.code !== e.code);
        persist('Evidencia eliminada.'); closeDrawer(); render();
        return true;
      }
    });
  }

  function openEvidence(code) {
    const e = byCode(state.evidence, code);
    if (!e) return toast('La evidencia ' + code + ' no existe.', 'error');
    openDrawer(e.code + ' · ' + e.name, 'Evidencia', '<div class="detail-badges">' + statusBadge(e.status) + ' ' + badge(e.type, 'neutral') + '</div>' +
      dl([['Código del documento', e.docCode], ['Versión', e.version], ['Fecha', fmtDate(e.date)], ['Descripción', e.description], ['Fuente', e.source], ['Controles asociados', codeChips(e.controls, 'control'), true]]),
      '<button class="btn primary" data-action="edit-evidence" data-id="' + esc(e.code) + '" data-close-drawer>Editar</button>');
  }

  /* ------------------------------------------------------------------
     Exportaciones CSV
     ------------------------------------------------------------------ */
  const stamp = () => new Date().toISOString().slice(0, 10);
  const EXPORTS = {
    controls: () => saveFile('tecno-audit-controles-' + stamp() + '.csv', S.toCSV(
      ['Código', 'Área', 'Control', 'Objetivo', 'Descripción', 'COBIT 2019', 'ISO/IEC 27001:2022', 'Evidencia disponible', 'Fuente documental', 'Tipo de sustento', 'Resultado', 'Puntaje', 'Prioridad', 'Hallazgo', 'Observaciones del auditor', 'Recomendación', 'Fecha de actualización'],
      state.controls.map((c) => [c.code, areaName(c.area), c.name, c.objective, c.description, c.cobit, c.iso, c.evidence, c.source, c.supportType, c.result, scoreOf(c.result) === undefined ? '' : scoreOf(c.result), c.priority, c.finding, c.auditorNotes, c.recommendation, c.updatedAt])), 'text/csv;charset=utf-8'),
    findings: () => saveFile('tecno-audit-hallazgos-' + stamp() + '.csv', S.toCSV(
      ['Código', 'Tipo', 'Título', 'Área', 'Naturaleza', 'Criterio', 'Condición', 'Evidencia', 'Causa', 'Riesgo', 'Consecuencia', 'Prioridad', 'Recomendación', 'Responsable propuesto', 'Estado', 'Controles'],
      state.findings.map((f) => [f.code, f.type, f.title, areaName(f.area), f.classification, f.criteria, f.condition, f.evidence, f.cause, f.risk, f.consequence, f.priority, f.recommendation, f.owner, f.status, f.controls])), 'text/csv;charset=utf-8'),
    risks: () => saveFile('tecno-audit-riesgos-' + stamp() + '.csv', S.toCSV(
      ['Código', 'Riesgo', 'Descripción', 'Consecuencia', 'Prioridad', 'Probabilidad', 'Impacto', 'Puntaje', 'Nivel', 'Justificación', 'Estado calificación', 'Tratamiento', 'Detalle tratamiento', 'Responsable', 'Seguimiento', 'Hallazgos', 'Controles'],
      state.risks.map((r) => { const ri = riskInfo(r); return [r.code, r.title, r.description, r.consequence, r.priority, r.probability || '', r.impact || '', ri.score || '', ri.level, r.justification, r.rating, r.treatment, r.treatmentDesc, r.owner, r.status, r.findings, r.controls]; })), 'text/csv;charset=utf-8'),
    actions: () => saveFile('tecno-audit-seguimiento-' + stamp() + '.csv', S.toCSV(
      ['Código', 'Observación', 'Qué debe hacerse', 'Por qué', 'Prioridad', 'Responsable', 'Fecha de compromiso', 'Verificador asignado', 'Norma', 'Estado',
        'Realizada por', 'Fecha de implementación', 'Evidencia', 'Descripción', 'Verificada por', 'Fecha de cierre', 'Motivo de rechazo', 'Justificación no aplicable', 'Recomendación original'],
      state.actions.map((a) => [a.code, a.finding, a.action, a.why, a.priority, a.owner, a.dueDate, a.verifier, a.norm, a.status,
        a.implementedBy, a.implementedAt, a.evidenceRef, a.evidenceDesc, a.verifiedBy, a.closedAt, a.rejectionReason, a.naJustification, a.original ? a.original.action : ''])), 'text/csv;charset=utf-8'),
    evidence: () => saveFile('tecno-audit-evidencias-' + stamp() + '.csv', S.toCSV(
      ['Código', 'Documento', 'Código documento', 'Versión', 'Tipo', 'Fecha', 'Descripción', 'Controles', 'Fuente', 'Validación'],
      state.evidence.map((e) => [e.code, e.name, e.docCode, e.version, e.type, e.date, e.description, e.controls, e.source, e.status])), 'text/csv;charset=utf-8')
  };

  /* ------------------------------------------------------------------
     Informe imprimible
     ------------------------------------------------------------------ */
  function buildReport(full) {
    const p = state.project;
    let html = '<div class="rpt">' +
      '<header class="rpt-cover"><p class="rpt-eyebrow">TECNO AUDIT · Sistema de Gestión de Auditoría Informática</p>' +
      '<h1>' + esc(state.opinion.title) + '</h1><h2>' + esc(p.organization) + '</h2>' +
      '<p>' + esc(p.name) + ' · ' + esc(p.frameworks) + '<br>Fecha de corte: ' + fmtLongDate(p.evaluationDate) + ' · Emitido: ' + fmtLongDate(today()) + '</p></header>' +
      opinionBody(false);
    if (full) {
      html += '<section class="rpt-annex"><h2>Anexo A. Matriz de controles</h2><table><thead><tr><th>Código</th><th>Área</th><th>Control</th><th>COBIT</th><th>ISO</th><th>Fuente</th><th>Resultado</th><th>Pts</th></tr></thead><tbody>' +
        state.controls.map((c) => '<tr><td>' + esc(c.code) + '</td><td>' + esc(areaName(c.area)) + '</td><td>' + esc(c.name) + '</td><td>' + esc(c.cobit) + '</td><td>' + esc(c.iso) + '</td><td>' + esc(c.source) + '</td><td>' + esc(c.result) + '</td><td>' + (scoreOf(c.result) === undefined ? '—' : scoreOf(c.result)) + '</td></tr>').join('') + '</tbody></table></section>' +
        '<section class="rpt-annex"><h2>Anexo B. Hallazgos y observaciones</h2><table><thead><tr><th>Código</th><th>Tipo</th><th>Título</th><th>Condición</th><th>Criterio</th><th>Prioridad</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>' +
        state.findings.map((f) => '<tr><td>' + esc(f.code) + '</td><td>' + esc(f.type) + '</td><td>' + esc(f.title) + '</td><td>' + esc(f.condition) + '</td><td>' + esc(f.criteria) + '</td><td>' + esc(f.priority) + '</td><td>' + esc(f.owner) + '</td><td>' + esc(f.status) + '</td></tr>').join('') + '</tbody></table></section>' +
        '<section class="rpt-annex"><h2>Anexo C. Matriz de riesgos</h2>' + heatmap(false) + '<table><thead><tr><th>Código</th><th>Riesgo</th><th>Prioridad</th><th>P</th><th>I</th><th>Nivel</th><th>Tratamiento</th><th>Responsable</th></tr></thead><tbody>' +
        state.risks.map((r) => { const ri = riskInfo(r); return '<tr><td>' + esc(r.code) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.priority) + '</td><td>' + (r.probability || '—') + '</td><td>' + (r.impact || '—') + '</td><td>' + esc(ri.level) + (ri.score ? ' (' + ri.score + ')' : '') + '</td><td>' + esc(r.treatment + (r.treatmentDesc ? ': ' + r.treatmentDesc : '')) + '</td><td>' + esc(r.owner || '—') + '</td></tr>'; }).join('') + '</tbody></table></section>' +
        '<section class="rpt-annex"><h2>Anexo D. Plan de acción y seguimiento</h2><table><thead><tr><th>Código</th><th>Hallazgo</th><th>Acción</th><th>Prioridad</th><th>Responsable</th><th>Compromiso</th><th>Evidencia de cierre</th><th>Estado</th></tr></thead><tbody>' +
        state.actions.map((a) => '<tr><td>' + esc(a.code) + '</td><td>' + esc(a.finding) + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.priority) + '</td><td>' + esc(a.owner) + '</td><td>' + fmtDate(a.dueDate) + '</td><td>' + esc(a.evidenceRef || a.closure) + '</td><td>' + esc(a.status) + '</td></tr>').join('') + '</tbody></table></section>' +
        '<section class="rpt-annex"><h2>Anexo E. Registro de evidencias</h2><table><thead><tr><th>Código</th><th>Documento</th><th>Cód./versión</th><th>Tipo</th><th>Controles</th><th>Validación</th></tr></thead><tbody>' +
        state.evidence.map((e) => '<tr><td>' + esc(e.code) + '</td><td>' + esc(e.name) + '</td><td>' + esc(e.docCode) + ' / ' + esc(e.version) + '</td><td>' + esc(e.type) + '</td><td>' + esc(asList(e.controls).join(', ')) + '</td><td>' + esc(e.status) + '</td></tr>').join('') + '</tbody></table></section>';
    }
    html += '<footer class="rpt-foot">Documento generado con TECNO AUDIT. El índice de sustento expresa el soporte documental/declarativo de la evaluación; no es un porcentaje de cumplimiento ni una certificación COBIT o ISO/IEC 27001.</footer></div>';
    return html;
  }

  /* Informe autónomo en HTML (se abre en cualquier navegador y se imprime como PDF) */
  const REPORT_CSS = 'body{font-family:"Segoe UI",system-ui,Arial,sans-serif;color:#111;max-width:960px;margin:24px auto;padding:0 24px;font-size:14px;line-height:1.55}' +
    '.bar{position:sticky;top:0;background:#0b1f3a;color:#fff;padding:10px 14px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:18px}' +
    '.bar button{background:#1d5fd1;color:#fff;border:0;border-radius:6px;padding:8px 14px;font:inherit;cursor:pointer}' +
    '.rpt-cover{border-bottom:3px solid #0b1f3a;padding-bottom:12px;margin-bottom:8px}.rpt-eyebrow{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#555}' +
    '.rpt-cover h1{font-size:24px;color:#0b1f3a;margin:4px 0}.rpt-cover h2{font-size:16px;margin:0 0 4px}' +
    '.op-sec{padding:10px 0;border-bottom:1px solid #ddd}.op-sec h3{font-size:15px;color:#0b1f3a;margin:0 0 6px}.auto-tag{display:none}' +
    '.opinion-box{background:#f4f6fa;border:1px solid #ccc;border-left:5px solid #0b1f3a;padding:12px;margin:12px 0}.op-type{font-weight:700;text-transform:uppercase;font-size:13px;color:#0b1f3a}' +
    'table{width:100%;border-collapse:collapse;font-size:12px;margin:8px 0}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eef1f6}.num{text-align:right}tr.total td{font-weight:700}' +
    '.rpt-annex h2{font-size:17px;color:#0b1f3a;margin:22px 0 6px}.dim{color:#666}.list{padding-left:20px}' +
    '.heat{display:flex;align-items:center;gap:6px;max-width:380px}.heat-y{writing-mode:vertical-rl;transform:rotate(180deg);font-size:10px;color:#666}.heat-grid{display:grid;grid-template-columns:70px repeat(5,1fr);gap:3px;flex:1}' +
    '.heat-cell{aspect-ratio:1.6;border-radius:4px;display:grid;place-items:center}.heat-n{background:#fff;border-radius:99px;min-width:20px;text-align:center;font-weight:700;font-size:11px}' +
    '.heat-lbl{font-size:10px;font-weight:700}.heat-lbl small{display:block;font-weight:400;color:#666}.heat-lbl.x{text-align:center}.heat-x{font-size:10px;color:#666;margin-left:80px}' +
    '.lv-low{background:#4caf6e}.lv-mid{background:#f2c744}.lv-high{background:#f08a3c}.lv-crit{background:#d64545}' +
    '.rp-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:6px 0 10px}.rp-kpis div{border:1px solid #ccc;border-radius:8px;padding:8px 10px}.rp-kpis b{display:block;font-size:22px;color:#0b1f3a}.rp-kpis span{font-size:11.5px;color:#555}' +
    '.rpt-foot{margin-top:18px;padding-top:6px;border-top:1px solid #ccc;font-size:11px;color:#555}' +
    '@page{size:A4;margin:16mm 14mm}@media print{.bar{display:none}body{margin:0;padding:0;font-size:10.5pt}.rpt-annex{break-before:page}th,.heat-cell{-webkit-print-color-adjust:exact;print-color-adjust:exact}.op-sec{break-inside:avoid-page}}';

  function wrapDocument(title, inner) {
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(title) + '</title><style>' + REPORT_CSS + '</style></head><body>' +
      '<div class="bar"><span>TECNO AUDIT · use «Imprimir» y elija «Guardar como PDF»</span><button onclick="window.print()">Imprimir / PDF</button></div>' +
      inner + '</body></html>';
  }
  const reportDocument = (full) => wrapDocument('Informe de auditoría · ' + state.project.organization, buildReport(full));
  const progressDocument = () => wrapDocument('Informe de avance · ' + state.project.organization, buildProgressReport());

  function printProgress() {
    if (S.inArtifact()) {
      const wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.innerHTML = '<div class="modal report-preview" role="dialog" aria-modal="true"><header class="modal-head"><div><h2>Informe de avance</h2><p>Descárguelo, ábralo en su navegador y use Imprimir → Guardar como PDF.</p></div><button type="button" class="icon-btn" data-x aria-label="Cerrar">✕</button></header>' +
        '<div class="modal-body"><div class="preview-doc">' + buildProgressReport() + '</div></div><footer class="modal-foot"><span></span><div class="foot-right"><button type="button" class="btn ghost" data-x>Cerrar</button><button type="button" class="btn primary" data-dl>Descargar informe (HTML)</button></div></footer></div>';
      document.body.appendChild(wrap);
      $$('[data-x]', wrap).forEach((b) => b.addEventListener('click', () => wrap.remove()));
      $('[data-dl]', wrap).addEventListener('click', () => saveFile('tecno-audit-avance-' + stamp() + '.html', progressDocument(), 'text/html;charset=utf-8'));
      return;
    }
    $('#print-area').innerHTML = buildProgressReport();
    document.body.classList.add('printing');
    const cleanup = () => { document.body.classList.remove('printing'); $('#print-area').innerHTML = ''; window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains('printing')) cleanup(); }, 1000); }, 50);
  }

  function previewReport(full) {
    const wrap = document.createElement('div');
    wrap.className = 'overlay';
    wrap.innerHTML = '<div class="modal report-preview" role="dialog" aria-modal="true"><header class="modal-head"><div><h2>Vista del informe' + (full ? ' completo' : ' (dictamen)') + '</h2>' +
      '<p>Descargue el informe en HTML, ábralo en su navegador y use Imprimir → Guardar como PDF.</p></div><button type="button" class="icon-btn" data-x aria-label="Cerrar">✕</button></header>' +
      '<div class="modal-body"><div class="preview-doc">' + buildReport(full) + '</div></div>' +
      '<footer class="modal-foot"><span></span><div class="foot-right"><button type="button" class="btn ghost" data-x>Cerrar</button><button type="button" class="btn primary" data-dl>Descargar informe (HTML)</button></div></footer></div>';
    document.body.appendChild(wrap);
    $$('[data-x]', wrap).forEach((b) => b.addEventListener('click', () => wrap.remove()));
    $('[data-dl]', wrap).addEventListener('click', () => saveFile('tecno-audit-' + (full ? 'informe' : 'dictamen') + '-' + stamp() + '.html', reportDocument(full), 'text/html;charset=utf-8'));
  }

  function printReport(full) {
    if (ui.opinionEdit) { toast('Guarde o cancele la edición del dictamen antes de imprimir.', 'error'); return; }
    if (S.inArtifact()) { previewReport(full); return; }
    $('#print-area').innerHTML = buildReport(full);
    document.body.classList.add('printing');
    const cleanup = () => { document.body.classList.remove('printing'); $('#print-area').innerHTML = ''; window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains('printing')) cleanup(); }, 1000); }, 50);
  }

  /* ------------------------------------------------------------------
     Importación / restauración
     ------------------------------------------------------------------ */
  async function importFile(file) {
    const res = await S.readImportFile(file);
    if (!res.ok) { await notify('No se importó el archivo:\n\n• ' + res.errors.join('\n• ')); return; }
    const d = res.data;
    if (!await ask((res.migrated ? 'Respaldo de la versión anterior: se convertirá al formato actual.\n' : '') + 'Respaldo válido: ' + d.controls.length + ' controles, ' + d.findings.length + ' hallazgos, ' + d.risks.length + ' riesgos, ' + d.actions.length + ' recomendaciones, ' + d.evidence.length + ' evidencias.\n\n¿Reemplazar los datos actuales? Se conservará una copia del estado actual.')) return;
    S.keepPrevious(state);
    state = d;
    persist('Respaldo importado correctamente.');
    render();
  }

  /* ------------------------------------------------------------------
     Enrutamiento, chrome y eventos
     ------------------------------------------------------------------ */
  const RENDER = { home: viewHome, tasks: viewTasks, done: viewDone, progress: viewProgress, data: viewData,
    dashboard: viewDashboard, planning: viewPlanning, controls: viewControls, systems: viewSystems, iso: viewIso, findings: viewFindings, risks: viewRisks, opinion: viewOpinion, evidence: viewEvidence };

  function buildNav() {
    let html = '', group = '';
    VIEWS.forEach((v) => {
      if (v.group !== group) { group = v.group; html += '<p class="nav-group">' + group + '</p>'; }
      html += '<a href="#' + v.id + '" class="nav-item' + (v.group.indexOf('Auditoría') === 0 ? ' secondary' : '') + '" data-view="' + v.id + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[v.id] || '') + '</svg><span>' + esc(v.label) + '</span>' +
        (v.id === 'tasks' ? '<b class="nav-count" id="nav-open-count"></b>' : '') + '</a>';
    });
    $('#nav').innerHTML = html;
  }

  function updateChrome() {
    const p = progress();
    $('#top-index').textContent = pct(p.pct);
    const nc = $('#nav-open-count');
    if (nc) nc.textContent = state.actions.filter(isOpen).length || '';
    $('#top-saved').textContent = state.meta.lastSaved ? 'Guardado ' + new Date(state.meta.lastSaved).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : 'Sin cambios';
    if (!S.isAvailable()) $('#top-saved').textContent = 'Almacenamiento no disponible';
  }

  function render() {
    const v = VIEWS.find((x) => x.id === ui.view) || VIEWS[0];
    const active = document.activeElement;
    const focusKey = active && active.dataset ? active.dataset.filter : null;
    const caret = focusKey && active.selectionStart !== undefined ? active.selectionStart : null;
    $('#view').innerHTML = RENDER[v.id]();
    $('#top-title').textContent = v.label;
    $$('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.view === v.id));
    document.title = v.label + ' · TECNO AUDIT';
    updateChrome();
    if (focusKey) {
      const elx = $('[data-filter="' + focusKey + '"]');
      if (elx) { elx.focus(); if (caret !== null && elx.setSelectionRange) try { elx.setSelectionRange(caret, caret); } catch (e) { /* */ } }
    }
    const imp = $('#import-file');
    if (imp) imp.addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; importFile(f); });
  }

  function route() {
    const id = (location.hash || '').replace(/^#\/?/, '');
    if (ui.opinionEdit && id !== 'opinion') {
      $$('[data-op]').forEach((elx) => { state.opinion[elx.dataset.op] = elx.value; });
      ui.opinionEdit = false;
      persist('Los cambios del dictamen se guardaron al salir de la edición.');
    }
    ui.view = RENDER[id] ? id : 'home';
    document.body.classList.remove('nav-open');
    render();
    $('#main').scrollTop = 0;
    window.scrollTo(0, 0);
  }

  const ACTIONS = {
    go: (id) => { location.hash = '#' + id; },
    'open-control': openControl, 'edit-control': editControl, 'new-control': () => editControl(null), 'delete-control': deleteControl,
    'open-finding': openFinding, 'edit-finding': editFinding, 'new-finding': () => editFinding(null),
    'open-risk': openRisk, 'edit-risk': editRisk, 'new-risk': () => editRisk(null),
    'open-action': (id) => { closeDrawer(); setTimeout(() => openTask(id), 200); },
    'open-task': openTask, 'task-start': taskStart, 'task-step': openTask, 'task-reject': taskReject, 'task-na': taskNA, 'task-edit': taskEdit,
    'new-task': () => taskEdit(null),
    'task-reopen': (id) => taskReason(id, 'Reabrir', 'Reabierta', 'En proceso', 'Recomendación reabierta: vuelve a «En proceso».', (a) => {
      a.history.push({ at: nowIso(), event: 'Cierre anterior', status: a.status, by: a.verifiedBy, note: 'Cerrada el ' + fmtDate(a.closedAt) + ' con evidencia «' + a.evidenceRef + '».' });
      setEvidenceStatus(a, 'Pendiente de verificar'); a.verifiedBy = ''; a.closedAt = ''; a.verificationNote = '';
    }),
    'task-reactivate': (id) => taskReason(id, 'Reactivar', 'Reactivada', 'Pendiente', 'Recomendación reactivada: vuelve a «Pendiente».', (a) => { a.naJustification = ''; }),
    'filter-tasks': (id) => {
      ui.tSearch = ''; ui.tPrio = ''; ui.tOwner = '';
      if (id === 'done') { location.hash = '#done'; return; }
      ui.tStatus = id || 'Abiertas';
      if (ui.view === 'tasks') render(); else location.hash = '#tasks';
    },
    'clear-task-filters': () => { ui.tSearch = ''; ui.tPrio = ''; ui.tOwner = ''; ui.tStatus = 'Abiertas'; render(); },
    'progress-report': printProgress,
    'progress-download': () => saveFile('tecno-audit-avance-' + stamp() + '.html', progressDocument(), 'text/html;charset=utf-8'),
    'open-evidence': openEvidence, 'edit-evidence': editEvidence, 'new-evidence': () => editEvidence(null),
    'edit-system': editSystem,
    'clear-ctrl-filters': () => { ui.ctrlSearch = ''; ui.ctrlArea = ''; ui.ctrlResult = ''; render(); },
    'risk-cell': (id, t) => {
      const p = parseInt(t.dataset.p, 10), i = parseInt(t.dataset.i, 10);
      ui.riskCell = ui.riskCell && ui.riskCell[0] === p && ui.riskCell[1] === i ? null : [p, i];
      render();
    },
    'risk-cell-clear': () => { ui.riskCell = null; render(); },
    'opinion-edit': () => { ui.opinionEdit = true; render(); },
    'opinion-cancel': () => { ui.opinionEdit = false; render(); },
    'opinion-save': saveOpinion,
    'print-opinion': () => printReport(false),
    'print-full': () => printReport(true),
    'export-controls': EXPORTS.controls, 'export-findings': EXPORTS.findings, 'export-risks': EXPORTS.risks,
    'export-actions': EXPORTS.actions, 'export-evidence': EXPORTS.evidence,
    'export-json': () => { const payload = JSON.parse(JSON.stringify(state)); payload.meta.exportedAt = new Date().toISOString(); saveFile('tecno-audit-respaldo-' + stamp() + '.json', JSON.stringify(payload, null, 2), 'application/json'); },
    'download-report': () => saveFile('tecno-audit-informe-' + stamp() + '.html', reportDocument(true), 'text/html;charset=utf-8'),
    'restore-prev': async () => {
      const prev = S.loadPrevious();
      if (!prev) return toast('No hay estado previo disponible.', 'error');
      if (!await ask('¿Restaurar el estado anterior a la última importación? Los datos actuales se reemplazarán.')) return;
      state = prev; S.clearPrevious(); persist('Estado previo restaurado.'); render();
    },
    'reset-data': async () => {
      if (!await ask('¿Restablecer los datos base del proyecto (matriz Excel e informe)? Se perderán los cambios no exportados. Se conservará una copia del estado actual.')) return;
      S.keepPrevious(state);
      state = D.createInitialState();
      persist('Datos base restablecidos.');
      render();
    },
    'toggle-nav': () => document.body.classList.toggle('nav-open')
  };

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-action]');
      if (!t) return;
      const fn = ACTIONS[t.dataset.action];
      if (!fn) return;
      e.preventDefault();
      if (t.dataset.closeDrawer !== undefined) closeDrawer();
      fn(t.dataset.id, t, e);
    });
    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.filter && t.type === 'search') { ui[t.dataset.filter] = t.value; render(); }
    });
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset && t.dataset.filter && t.tagName === 'SELECT') { ui[t.dataset.filter] = t.value; render(); }
      if (t.dataset && t.dataset.quick === 'result') {
        const c = byCode(state.controls, t.dataset.id);
        if (c) { c.result = t.value; c.updatedAt = today(); persist('Resultado de ' + c.code + ': ' + c.result + '. Indicadores recalculados.'); render(); }
      }
    });
    document.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form]');
      if (!f) return;
      e.preventDefault();
      handleTaskForm(f);
    });
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[role="button"][data-action]')) { e.preventDefault(); t.click(); }
    });
    $('#scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeunload', (e) => { if (ui.opinionEdit) { e.preventDefault(); e.returnValue = ''; } });
  }

  /* Inicialización */
  buildNav();
  bindEvents();
  route();
  if (!S.isAvailable()) toast('El navegador no permite almacenamiento local: exporte un respaldo JSON para conservar los cambios.', 'error');
  if (startupWarning) notify(startupWarning);

  /* Exposición mínima para pruebas automatizadas */
  window.TA_APP = { getState: () => state, stats, indexOfControls, riskInfo, progress };
})();
