/* Detalle de la orden, como en el diseño. Cada rol ve su propia acción. */
(() => {
'use strict';
const esc = v => String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PASOS = ['Creada','Asignada','En progreso','Completada'];
const fmtFecha = v => { if(!v) return '–'; const d=new Date(v); return isNaN(d)?'–':d.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'}); };
const fmtCuando = v => { if(!v) return ''; const d=new Date(v); return isNaN(d)?'':d.toLocaleString('es-MX',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
const quien = id => (window.allProfs||[]).find(p=>p.id===id)?.nombre || '';

function stepper(o){
  const p = window.otPaso(o);
  return `<ol class="ds-steps" aria-label="Avance de la orden">${PASOS.map((n,i)=>{
    const done = i<p || o.estado==='Completada', cur = i===p && o.estado!=='Completada';
    return `<li class="${done?'done':''} ${cur?'cur':''}"><span></span><b>${n}</b></li>`;
  }).join('')}</ol>`;
}

function materialesDe(o, refs){
  const filas = refs || null;
  if (filas) {
    if (!filas.length) return '<p class="ds-vacio">Esta orden no trae materiales cargados.</p>';
    return `<table class="ds-mat"><thead><tr><th>#</th><th>Artículo</th><th>Cantidad</th></tr></thead><tbody>${filas.map((v,i)=>`<tr><td>${i+1}</td><td>${esc(v.nombre)}${v.vale_folio?`<small class="ds-vale">Vale de herramienta ${esc(v.vale_folio)}</small>`:''}</td><td>${esc(v.cantidad)} ${esc(v.unidad||'Pieza')}</td></tr>`).join('')}</tbody></table>`;
  }
  const vinculos = (window.allEqRefacciones||[]).filter(x=>String(x.equipo_id)===String(o.equipo_id));
  if (!vinculos.length) return '<p class="ds-vacio">Esta orden no trae materiales cargados. Lo que hay ligado al equipo aparece en Inventario.</p>';
  const catalogo = window.allRefacciones||[];
  return `<table class="ds-mat"><thead><tr><th>#</th><th>Artículo</th><th>Cantidad</th></tr></thead><tbody>${vinculos.map((v,i)=>{
    const r = catalogo.find(x=>String(x.id)===String(v.refaccion_id));
    return `<tr><td>${i+1}</td><td>${esc(r?.nombre||'Refacción')}</td><td>${esc(v.cantidad||1)} Pieza</td></tr>`;
  }).join('')}</tbody></table>`;
}

function historialDe(o, eventos){
  if (eventos && eventos.length) {
    return eventos.map(ev=>{
      const nombre = quien(ev.actor_id);
      const pie = [nombre, fmtCuando(ev.creado_en)].filter(Boolean).join(' · ');
      return `<div class="ds-hist"><b>${esc(ev.titulo)}</b><small>${esc(ev.detalle?ev.detalle+' · ':'')}${esc(pie)}</small></div>`;
    }).join('');
  }
  const filas = [];
  if (o.fecha_creacion) filas.push(['Orden creada', (quien(o.creado_por)||'Solicitante')+' · '+fmtFecha(o.fecha_creacion)]);
  if (o.tecnico_nombre) filas.push(['Asignada a técnico', o.tecnico_nombre]);
  if (o.estado==='En progreso') filas.push(['Orden iniciada', o.tecnico_nombre||'']);
  if (o.estado==='Completada') filas.push(['Orden completada', fmtFecha(o.fecha_cierre)]);
  if (o.estado==='Cancelada') filas.push(['Orden cancelada', o.motivo_cancelacion||'']);
  if (window.esEspera && window.esEspera(o)) filas.push(['Puesta en espera', '']);
  return filas.reverse().map(([t,s])=>`<div class="ds-hist"><b>${esc(t)}</b><small>${esc(s)}</small></div>`).join('') || '<p class="ds-vacio">Sin movimientos registrados.</p>';
}

function hilo(comentarios, o){
  const items = comentarios ? comentarios.map(c=>({nombre:quien(c.autor_id)||'Equipo', texto:c.texto, cuando:fmtCuando(c.creado_en)})) : [];
  if (!comentarios && o.observaciones) items.push({nombre:'Nota', texto:o.observaciones, cuando:''});
  if (!items.length) return '';
  return `<div class="ds-thread">${items.map(c=>`<div class="ds-com"><b>${esc(c.nombre)}</b><span>${esc(c.texto)}</span>${c.cuando?`<small>${esc(c.cuando)}</small>`:''}</div>`).join('')}</div>`;
}

function tecnicosOpts(actual){
  const lista = (window.allProfs||[]).filter(p=>p.rol==='tecnico' && p.activo!==false);
  return `<option value="">Sin asignar</option>`+lista.map(p=>`<option value="${esc(p.id)}" ${p.id===actual?'selected':''}>${esc(p.nombre)}</option>`).join('');
}
function prioOpts(actual){
  return ['Urgente','Alta','Media','Baja'].map(p=>`<option ${p===actual?'selected':''}>${p}</option>`).join('');
}

function acciones(o){
  const rol = window.curProf?.rol;
  const abierta = !['Completada','Cancelada'].includes(o.estado);
  if (!abierta) return o.estado==='Completada' ? `<button type="button" class="ds-btn" data-fdy="reporte">Ver reporte</button>` : '';
  if (rol==='supervisor') {
    return `<label class="ds-campo">Asignar a<select class="ds-select" data-tec>${tecnicosOpts(o.tecnico_id)}</select></label>
      <label class="ds-campo">Prioridad<select class="ds-select" data-pri>${prioOpts(o.prioridad||'Media')}</select></label>
      <button type="button" class="ds-btn dark" data-fdy="guardar">Guardar cambios</button>
      <button type="button" class="ds-btn" data-fdy="cerrar-ot">Aprobar y cerrar</button>
      <button type="button" class="ds-link" data-fdy="cancelar">Cancelar orden</button>`;
  }
  if (rol==='tecnico') {
    return `<button type="button" class="ds-btn dark" data-fdy="completar">Completar orden</button>
      <button type="button" class="ds-btn" data-fdy="material">Pedir material o herramienta</button>
      <label class="ds-nota">Notas del trabajo<textarea data-nota placeholder="Qué se hizo, qué falta"></textarea></label>
      <button type="button" class="ds-btn dark ds-send" data-fdy="bitacora">Guardar en bitácora</button>`;
  }
  if (rol==='supervisor_zona') {
    return `<p class="ds-ayuda">Mantenimiento está atendiendo tu solicitud. Te avisaremos cuando quede resuelta.</p>
      <button type="button" class="ds-btn dark" data-fdy="completar">Confirmar que quedó resuelta</button>
      <button type="button" class="ds-link" data-fdy="cancelar">Cancelar solicitud</button>
      <label class="ds-nota">Agregar comentario<textarea data-nota placeholder="Escribe una nota para el equipo"></textarea></label>
      <button type="button" class="ds-btn dark ds-send" data-fdy="comentar">Enviar</button>`;
  }
  return `<button type="button" class="ds-btn dark" data-fdy="completar">Marcar como completada</button>
    <button type="button" class="ds-btn" data-fdy="espera">Poner en espera</button>
    <button type="button" class="ds-link" data-fdy="cancelar">Cancelar</button>
    <label class="ds-nota">Agregar comentario<textarea data-nota placeholder="Escribe una nota para el equipo"></textarea></label>
    <button type="button" class="ds-btn dark ds-send" data-fdy="comentar">Enviar</button>`;
}

function cerrar(){
  document.getElementById('fdy-det')?.remove();
  document.documentElement.classList.remove('fdy-det-open');
  window.removeEventListener('keydown', onKey);
}
function onKey(e){ if(e.key==='Escape') cerrar(); }
function fila(l,v){ return `<div class="ds-fila"><span>${l}</span><b>${v}</b></div>`; }

function pintar(o, extra){
  const rol = window.curProf?.rol;
  const estado = window.estadoVisible ? window.estadoVisible(o.estado) : (o.estado||'');
  const solicitante = quien(o.creado_por) || '–';
  const folio = window.folioDe ? window.folioDe(o) : ('OT-'+o.id);
  const planta = o.planta || '2';
  const depto = o.departamento || '–';
  const wrap = document.createElement('div'); wrap.id = 'fdy-det';
  const comentarios = extra ? extra.comentarios : null;
  const muestraHilo = rol!=='tecnico' && rol!=='supervisor';
  wrap.innerHTML = `<div class="fdy-det-bg" data-fdy="cerrar"></div>
  <aside class="fdy-det-panel" role="dialog" aria-modal="true" aria-label="Detalle de la orden">
    <header class="ds-top">
      <button type="button" class="ds-back" data-fdy="cerrar">← Órdenes</button>
      <button type="button" class="fdy-x" data-fdy="cerrar" aria-label="Cerrar">×</button>
    </header>
    <div class="ds-body">
      <p class="ds-folio">${esc(folio)}</p>
      <h2>${esc(o.descripcion||o.equipo_nombre||'Sin descripción')}</h2>
      <div class="ds-meta">${window.badge(estado)}<span>Creada ${esc(fmtFecha(o.fecha_creacion))}</span></div>
      ${stepper(o)}
      <div class="ds-grid">
        <section class="ds-card">
          ${fila('Solicitante',esc(solicitante))}
          ${fila('Departamento',esc(depto))}
          ${fila('Planta',esc(planta))}
          ${fila('Equipo',esc(o.equipo_nombre||'–'))}
          ${fila('Tipo',esc(o.tipo||'–'))}
          ${fila('Prioridad',esc(o.prioridad||'–'))}
          ${fila('Asignado a',esc(o.tecnico_nombre||'Sin asignar'))}
          ${fila('Descripción',esc(o.descripcion||'Sin descripción'))}
          ${o.estado==='Cancelada'?fila('Motivo',esc(o.motivo_cancelacion||'–')):''}
        </section>
        <section class="ds-card">
          <h3>Tu acción</h3>
          ${muestraHilo?hilo(comentarios, o):''}
          ${acciones(o)}
        </section>
        <section class="ds-card"><h3>Materiales y herramientas</h3>${materialesDe(o, extra?extra.refs:null)}</section>
        <section class="ds-card"><h3>Historial</h3>${historialDe(o, extra?extra.eventos:null)}</section>
      </div>
    </div>
  </aside>`;
  wrap.addEventListener('click', async e => {
    const b = e.target.closest('[data-fdy]'); if(!b) return;
    const a = b.dataset.fdy;
    const nota = () => wrap.querySelector('[data-nota]')?.value.trim();
    const aviso = (t, mal) => { window.toast && window.toast(t); if (mal) return; };
    if (a==='cerrar') return cerrar();
    if (a==='comentar' || a==='bitacora') {
      const texto = nota();
      if (!texto) { aviso('Escribe el comentario'); return; }
      const error = await window.guardarComentario(o, texto);
      if (error) { aviso(error.message); return; }
      aviso(a==='bitacora' ? 'Nota guardada en la orden' : 'Comentario enviado');
      if (window.forceLoadAll) await window.forceLoadAll();
      return window.fdyDetalleOT(o.id);
    }
    if (a==='espera') {
      const error = await window.ponerEnEspera(o);
      if (error) { aviso(error.message); return; }
      cerrar();
      if (window.forceLoadAll) await window.forceLoadAll();
      return;
    }
    if (a==='completar' || a==='cerrar-ot') {
      const error = await window.completarOrdenDiseno(o);
      if (error) { aviso(error.message); return; }
      aviso('Orden completada');
      cerrar();
      if (window.forceLoadAll) await window.forceLoadAll();
      return;
    }
    if (a==='guardar') {
      const error = await window.guardarAsignacion(o, wrap.querySelector('[data-tec]')?.value, wrap.querySelector('[data-pri]')?.value);
      if (error) { aviso(error.message); return; }
      aviso('Cambios guardados');
      cerrar();
      if (window.forceLoadAll) await window.forceLoadAll();
      return;
    }
    if (a==='material') {
      cerrar();
      const btn = document.getElementById('nav-herramientas');
      if (btn) btn.click();
      else if (window.setTab) window.setTab('herramientas');
      return;
    }
    if (a==='cancelar') { cerrar(); window.cancelarOT && window.cancelarOT(o.id); return; }
    if (a==='reporte') { cerrar(); window.verReporteCL && window.verReporteCL(o.id); }
  });
  document.body.appendChild(wrap);
  document.documentElement.classList.add('fdy-det-open');
  window.addEventListener('keydown', onKey);
  wrap.querySelector('.fdy-x')?.focus();
}

window.fdyDetalleOT = function(id){
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(id)); if(!o) return;
  cerrar();
  pintar(o, null);
  if (window.cargarDetalleEspejo) {
    window.cargarDetalleEspejo(o.id).then(extra => {
      if (!document.getElementById('fdy-det')) return;
      if (extra.eventos===null && extra.comentarios===null && extra.refs===null) return;
      cerrar();
      pintar(o, extra);
    });
  }
};
})();
