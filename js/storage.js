/* =====================================================================
   TECNO AUDIT · Persistencia local (localStorage), exportación e importación
   ===================================================================== */
(function () {
  'use strict';

  /* Esquema v2: seguimiento de recomendaciones. Los datos v1 se migran sin borrarse. */
  const KEY = 'tecnoAudit.state.v2';
  const LEGACY_KEY = 'tecnoAudit.state.v1';
  const PREV_KEY = 'tecnoAudit.previous.v2';
  const SCHEMA = 'tecno-audit/2';
  const LEGACY_SCHEMA = 'tecno-audit/1';
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
  let available = true;

  function testAvailability() {
    try {
      const k = '__ta_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }
  available = testAvailability();

  /* ---------- Migración v1 → v2 ---------- */
  const V1_STATUS = {
    'Por programar': 'Pendiente', 'Programada': 'Pendiente', 'En proceso': 'En proceso',
    'Implementada (pendiente de verificar)': 'Implementada', 'Cerrada con evidencia': 'Verificada y cerrada', 'Descartada': 'No aplicable'
  };

  function migrate(data) {
    const D = window.TA_DATA;
    if (!data || typeof data !== 'object' || !data.meta) return data;
    if (data.meta.schema !== LEGACY_SCHEMA) return data;
    const out = JSON.parse(JSON.stringify(data));
    const now = new Date().toISOString();
    out.actions = (Array.isArray(out.actions) ? out.actions : []).map((a) => {
      const prevStatus = a.status;
      const n = D.enrichAction(a, out.findings, out.controls);
      n.status = V1_STATUS[prevStatus] || (D.ACTION_STATUS.indexOf(prevStatus) >= 0 ? prevStatus : 'Pendiente');
      if (n.status === 'Verificada y cerrada') {
        n.evidenceRef = n.evidenceRef || a.closureRef || '';
        n.verifiedBy = n.verifiedBy || 'No registrado (dato de la versión anterior)';
        n.closedAt = n.closedAt || String(a.updatedAt || '').slice(0, 10);
      }
      if (n.status === 'No aplicable') n.naJustification = n.naJustification || String(a.comments || '').trim();
      n.history.push({ at: now, event: 'Migración de datos', status: n.status, by: '', note: 'Convertido desde la versión anterior (estado original: «' + (prevStatus || '—') + '»).' });
      return n;
    });
    out.meta.schema = SCHEMA;
    out.meta.migratedFrom = LEGACY_SCHEMA;
    out.meta.migratedAt = now;
    return out;
  }

  /* ---------- Validación de estructura ---------- */
  function validate(data) {
    const D = window.TA_DATA;
    const errors = [];
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, errors: ['El archivo no contiene un objeto JSON válido.'] };
    if (!data.meta || data.meta.schema !== SCHEMA) errors.push('Esquema no reconocido (se esperaba "' + SCHEMA + '").');
    const arrays = ['controls', 'findings', 'risks', 'actions', 'evidence', 'systems'];
    arrays.forEach((k) => { if (!Array.isArray(data[k])) errors.push('Falta la colección "' + k + '".'); });
    if (!data.project || typeof data.project !== 'object') errors.push('Falta la sección "project".');
    if (!data.opinion || typeof data.opinion !== 'object') errors.push('Falta la sección "opinion".');
    if (errors.length) return { ok: false, errors };

    const areaIds = D.AREAS.map((a) => a.id);
    const uniq = (list, label) => {
      const seen = new Set();
      list.forEach((x, i) => {
        if (!x || typeof x.code !== 'string' || !x.code.trim()) errors.push(label + ' #' + (i + 1) + ': código vacío.');
        else if (seen.has(x.code)) errors.push(label + ': código duplicado ' + x.code + '.');
        else seen.add(x.code);
      });
    };
    uniq(data.controls, 'Control');
    uniq(data.findings, 'Hallazgo');
    uniq(data.risks, 'Riesgo');
    uniq(data.actions, 'Acción');
    uniq(data.evidence, 'Evidencia');

    data.controls.forEach((c) => {
      if (c && D.RESULTS.indexOf(c.result) < 0) errors.push('Control ' + c.code + ': resultado no válido ("' + c.result + '").');
      if (c && areaIds.indexOf(c.area) < 0) errors.push('Control ' + c.code + ': área no válida.');
    });
    data.findings.forEach((f) => {
      if (f && D.FINDING_TYPES.indexOf(f.type) < 0) errors.push('Hallazgo ' + f.code + ': tipo no válido.');
      if (f && D.PRIORITIES.indexOf(f.priority) < 0) errors.push('Hallazgo ' + f.code + ': prioridad no válida.');
    });
    data.risks.forEach((r) => {
      ['probability', 'impact'].forEach((k) => {
        const v = r ? r[k] : null;
        if (v !== null && v !== undefined && !(Number.isInteger(v) && v >= 1 && v <= 5)) errors.push('Riesgo ' + r.code + ': ' + k + ' debe ser 1–5 o vacío.');
      });
    });
    data.systems.forEach((s, i) => { if (!s || !s.id || !s.name) errors.push('Ficha #' + (i + 1) + ': falta id o nombre.'); });
    data.actions.forEach((a) => {
      if (!a) return;
      if (D.ACTION_STATUS.indexOf(a.status) < 0) errors.push('Recomendación ' + a.code + ': estado no válido ("' + a.status + '").');
      if (!String(a.action || '').trim()) errors.push('Recomendación ' + a.code + ': falta la descripción de qué hacer.');
      if (a.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(a.dueDate)) errors.push('Recomendación ' + a.code + ': fecha de compromiso no válida.');
      if (a.history !== undefined && !Array.isArray(a.history)) errors.push('Recomendación ' + a.code + ': historial no válido.');
    });
    return { ok: errors.length === 0, errors: errors.slice(0, 15) };
  }

  /* Carga el estado v2; si solo existe el v1, lo migra y guarda como v2 (el v1 queda intacto). */
  function load() {
    if (!available) return null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        return validate(data).ok ? data : null;
      }
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (!legacy) return null;
      const migrated = migrate(JSON.parse(legacy));
      if (!validate(migrated).ok) return null;
      localStorage.setItem(KEY, JSON.stringify(migrated));
      return migrated;
    } catch (e) { return null; }
  }

  /* Indica si en el almacenamiento hay datos que no se pudieron leer (para no sobrescribirlos). */
  function hasUnreadableData() {
    if (!available) return false;
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      return !validate(JSON.parse(raw)).ok;
    } catch (e) { return true; }
  }

  function backupUnreadable() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) localStorage.setItem(KEY + '.ilegible.' + Date.now(), raw);
    } catch (e) { /* sin espacio */ }
  }

  function save(state) {
    state.meta.lastSaved = new Date().toISOString();
    if (!available) return false;
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  function keepPrevious(state) {
    if (!available) return;
    try { localStorage.setItem(PREV_KEY, JSON.stringify(state)); } catch (e) { /* sin espacio */ }
  }

  function loadPrevious() {
    if (!available) return null;
    try {
      const raw = localStorage.getItem(PREV_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return validate(data).ok ? data : null;
    } catch (e) { return null; }
  }

  function clearPrevious() { if (available) try { localStorage.removeItem(PREV_KEY); } catch (e) { /* */ } }

  /* ---------- Descargas ---------- */
  /* En el visor de artefactos de Claude las descargas pasan por la capacidad
     "downloads"; abriendo index.html localmente se usa un enlace estándar. */
  const inArtifact = () => !!(window.claude && typeof window.claude.use === 'function');

  async function download(filename, content, mime) {
    if (inArtifact()) {
      const d = await window.claude.use('downloads');
      if (!d) { const err = new Error('unavailable'); err.code = 'unavailable'; throw err; }
      await d.save({ filename, data: content });
      return true;
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    return true;
  }

  function csvCell(v) {
    let s = v === null || v === undefined ? '' : Array.isArray(v) ? v.join(', ') : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; /* evita inyección de fórmulas en hojas de cálculo */
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function toCSV(headers, rows) {
    const lines = [headers.map(csvCell).join(';')];
    rows.forEach((r) => lines.push(r.map(csvCell).join(';')));
    return '﻿' + lines.join('\r\n');
  }

  function exportJSON(state) {
    const payload = JSON.parse(JSON.stringify(state));
    payload.meta.exportedAt = new Date().toISOString();
    return download('tecno-audit-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function readImportFile(file) {
    return new Promise((resolve) => {
      if (!file) return resolve({ ok: false, errors: ['No se seleccionó archivo.'] });
      if (file.size > MAX_IMPORT_BYTES) return resolve({ ok: false, errors: ['El archivo supera 5 MB.'] });
      const reader = new FileReader();
      reader.onload = () => {
        let data;
        try { data = JSON.parse(reader.result); } catch (e) { return resolve({ ok: false, errors: ['El archivo no es JSON válido: ' + e.message] }); }
        const wasLegacy = !!(data && data.meta && data.meta.schema === LEGACY_SCHEMA);
        data = migrate(data);
        const v = validate(data);
        if (v.ok) v.migrated = wasLegacy;
        resolve(v.ok ? { ok: true, data, migrated: wasLegacy } : v);
      };
      reader.onerror = () => resolve({ ok: false, errors: ['No se pudo leer el archivo.'] });
      reader.readAsText(file, 'utf-8');
    });
  }

  window.TA_STORAGE = {
    isAvailable: () => available, inArtifact, load, migrate, hasUnreadableData, backupUnreadable, save, validate, keepPrevious, loadPrevious, clearPrevious,
    download, toCSV, exportJSON, readImportFile
  };
})();
