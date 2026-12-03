/* Folio, espera, historial, comentarios y materiales del diseño.
   Si database/espejo-diseno.sql no se ha corrido, la app sigue con lo que ya existe. */
(() => {
'use strict';
const db = () => window.db;
const falta = msg => /column|schema cache|relation|does not exist|Could not find/i.test(msg || '');

window.folioDe = o => (o && o.folio) ? o.folio : (o ? 'OT-' + o.id : '');
window.estadoVisible = e => (e === 'Bloqueada' || e === 'En espera') ? 'En espera' : (e || '');
window.esEspera = o => !!o && (o.estado === 'Bloqueada' || o.estado === 'En espera');
window.valeVisible = s => ({
  Solicitado: 'Enviado',
  'En preparación': 'Enviado',
  Listo: 'Enviado',
  'Pendiente por faltantes': 'Enviado',
  Entregado: 'Entregado',
  Devuelto: 'Cerrado',
  Cancelado: 'Cerrado',
  Enviado: 'Enviado',
  Cerrado: 'Cerrado'
}[s] || s || '');

async function probarEspejo() {
  if (!db()) return;
  const { error } = await db().from('ot_eventos').select('id').limit(1);
  window.espejoListo = !error;
}
window.probarEspejo = probarEspejo;

function enganchar() {
  if (typeof window.loadAll !== 'function' || window.loadAll._espejo) return;
  const orig = window.loadAll;
  const wrapped = async function (...args) {
    const r = await orig.apply(this, args);
    await probarEspejo();
    return r;
  };
  wrapped._espejo = true;
  window.loadAll = wrapped;
}
enganchar();

window.insertarOT = async function (row) {
  let payload = { ...row };
  let res = await db().from('ordenes_trabajo').insert(payload).select('id').maybeSingle();
  if (res.error && falta(res.error.message)) {
    delete payload.departamento;
    delete payload.planta;
    res = await db().from('ordenes_trabajo').insert(payload).select('id').maybeSingle();
    if (res.error && falta(res.error.message)) {
      res = await db().from('ordenes_trabajo').insert(payload);
    }
  }
  return res;
};

window.ponerEnEspera = async function (o) {
  let { error } = await db().from('ordenes_trabajo').update({ estado: 'En espera' }).eq('id', o.id);
  if (error && falta(error.message)) {
    ({ error } = await db().from('ordenes_trabajo').update({ estado: 'Bloqueada' }).eq('id', o.id));
  }
  return error;
};

window.completarOrdenDiseno = async function (o) {
  const { error } = await db().from('ordenes_trabajo').update({
    estado: 'Completada',
    fecha_cierre: new Date().toISOString()
  }).eq('id', o.id);
  return error;
};

window.iniciarOrdenDiseno = async function (o) {
  if (o && o.estado !== 'En progreso' && o.estado !== 'Completada' && o.estado !== 'Cancelada') {
    await db().from('ordenes_trabajo').update({ estado: 'En progreso' }).eq('id', o.id);
  }
  if (window.forceLoadAll) await window.forceLoadAll();
  window.fdyDetalleOT && window.fdyDetalleOT(o.id);
};

window.guardarAsignacion = async function (o, tecnicoId, prioridad) {
  const tec = (window.allProfs || []).find(p => p.id === tecnicoId);
  const payload = {
    tecnico_id: tecnicoId || null,
    tecnico_nombre: tec ? tec.nombre : null,
    prioridad: prioridad || o.prioridad
  };
  const { error } = await db().from('ordenes_trabajo').update(payload).eq('id', o.id);
  return error;
};

window.guardarComentario = async function (o, texto) {
  const { error } = await db().from('ot_comentarios').insert({
    ot_id: o.id,
    autor_id: window.curUser?.id || null,
    texto
  });
  if (!error) return null;
  if (!falta(error.message)) return error;
  const previo = o.observaciones ? o.observaciones + '\n' : '';
  const { error: e2 } = await db().from('ordenes_trabajo').update({
    observaciones: previo + texto
  }).eq('id', o.id);
  if (!e2) o.observaciones = previo + texto;
  return e2;
};

window.cargarDetalleEspejo = async function (id) {
  const out = { eventos: null, comentarios: null, refs: null };
  if (!db()) return out;
  const ev = await db().from('ot_eventos').select('*').eq('ot_id', id).order('creado_en', { ascending: false });
  if (!ev.error) out.eventos = ev.data || [];
  const co = await db().from('ot_comentarios').select('*').eq('ot_id', id).order('creado_en', { ascending: true });
  if (!co.error) out.comentarios = co.data || [];
  const rf = await db().from('ot_refacciones').select('*').eq('ot_id', id).order('id', { ascending: true });
  if (!rf.error) out.refs = rf.data || [];
  return out;
};

window.copiarMaterialesOT = async function (otId, equipoId) {
  if (!otId || !equipoId || !db()) return;
  const vinculos = (window.allEqRefacciones || []).filter(x => String(x.equipo_id) === String(equipoId));
  if (!vinculos.length) return;
  const filas = vinculos.map(v => {
    const r = (window.allRefacciones || []).find(x => String(x.id) === String(v.refaccion_id));
    return { ot_id: otId, refaccion_id: v.refaccion_id || null, nombre: r?.nombre || 'Refacción', cantidad: v.cantidad || 1, unidad: 'Pieza' };
  });
  await db().from('ot_refacciones').insert(filas);
};
})();
