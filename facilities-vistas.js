/* Facilities — detalle de orden (panel lateral) con avance por etapas.
   Solo lee datos que ya existen en allOTs; las acciones reutilizan las funciones de la app. */
(() => {
'use strict';
const esc = v => String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PASOS = ['Creada','Asignada','En progreso','Completada'];
const fmtFecha = v => { if(!v) return '–'; const d=new Date(v); return isNaN(d)?'–':d.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'}); };
const fmtProg = v => { if(!v) return '–'; const d=new Date(new Date(v).getTime()+new Date().getTimezoneOffset()*60000); return isNaN(d)?'–':d.toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short'}); };
const fmtTiempo = m => { if(!m&&m!==0) return '–'; return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`; };

function stepper(o){
  const p = window.otPaso(o);
  return `<ol class="ds-steps" aria-label="Avance de la orden">${PASOS.map((n,i)=>{
    const done = i<p || o.estado==='Completada', cur = i===p && o.estado!=='Completada';
    return `<li class="${done?'done':''} ${cur?'cur':''}"><span></span><b>${n}</b></li>`;
  }).join('')}</ol>`;
}
function materiales(o){
  const refs = window.allRefacciones||[], vinculos = (window.allEqRefacciones||[]).filter(x=>String(x.equipo_id)===String(o.equipo_id));
  if(!vinculos.length) return '<p class="ds-vacio">Esta orden no trae materiales cargados. Lo que hay ligado al equipo aparece en Inventario.</p>';
  return `<table class="ds-mat"><thead><tr><th>#</th><th>Artículo</th><th>Cantidad</th></tr></thead><tbody>${vinculos.map((v,i)=>{
    const r = refs.find(x=>String(x.id)===String(v.refaccion_id));
    return `<tr><td>${i+1}</td><td>${esc(r?.nombre||'Refacción')}</td><td>${esc(v.cantidad||1)}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function historial(o){
  const quien = id => (window.allProfs||[]).find(p=>p.id===id)?.nombre;
  const filas = [];
  if(o.fecha_creacion) filas.push(['Orden creada', (quien(o.creado_por)||'Solicitante')+' · '+fmtFecha(o.fecha_creacion)]);
  if(o.tecnico_nombre) filas.push(['Asignada a técnico', o.tecnico_nombre]);
  if(o.estado==='En progreso') filas.push(['Orden en progreso', o.tecnico_nombre||'']);
  if(o.estado==='Completada') filas.push(['Orden completada', fmtFecha(o.fecha_cierre)]);
  if(o.estado==='Cancelada') filas.push(['Orden cancelada', o.motivo_cancelacion||'']);
  if(o.estado==='Bloqueada') filas.push(['En espera', o.motivo_bloqueo||'']);
  return filas.reverse().map(([t,s])=>`<div class="ds-hist"><b>${esc(t)}</b><small>${esc(s)}</small></div>`).join('')||'<p class="ds-vacio">Sin movimientos registrados.</p>';
}

function hecho(label,val){ return `<div class="fdy-fact"><small>${label}</small><b>${val}</b></div>`; }

function acciones(o){
  const rol = window.curProf?.rol, yo = window.curUser?.id;
  const abierta = !['Completada','Cancelada'].includes(o.estado);
  const puede = abierta && (o.tecnico_id===yo || ['admin','supervisor'].includes(rol) || (rol==='tecnico' && !o.tecnico_id));
  const out = [];
  if(puede) out.push(`<button type="button" class="fdy-btn primary" data-fdy="iniciar"><i class="ti ti-player-play"></i> Iniciar orden</button>`);
  if(o.estado==='Completada') out.push(`<button type="button" class="fdy-btn" data-fdy="reporte"><i class="ti ti-clipboard-check"></i> Ver reporte</button>`);
  if(abierta && ['admin','supervisor'].includes(rol)) out.push(`<button type="button" class="fdy-btn" data-fdy="estado"><i class="ti ti-edit"></i> Cambiar estado</button>`);
  if(abierta && ['admin','supervisor'].includes(rol)) out.push(`<button type="button" class="fdy-btn" data-fdy="cancelar"><i class="ti ti-ban"></i> Cancelar</button>`);
  return out.join('');
}

function cerrar(){
  document.getElementById('fdy-det')?.remove();
  document.documentElement.classList.remove('fdy-det-open');
  window.removeEventListener('keydown', onKey);
}
function onKey(e){ if(e.key==='Escape') cerrar(); }

function fila(l,v){ return `<div class="ds-fila"><span>${l}</span><b>${v}</b></div>`; }
window.fdyDetalleOT = function(id){
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(id)); if(!o) return;
  cerrar();
  const rol = window.curProf?.rol, abierta = !['Completada','Cancelada'].includes(o.estado);
  const estado = o.estado==='Bloqueada'?'En espera':(o.estado||'');
  const solicitante = (window.allProfs||[]).find(p=>p.id===o.creado_por)?.nombre || '–';
  const wrap = document.createElement('div'); wrap.id = 'fdy-det';
  wrap.innerHTML = `<div class="fdy-det-bg" data-fdy="cerrar"></div>
  <aside class="fdy-det-panel" role="dialog" aria-modal="true" aria-label="Detalle de la orden ${esc(o.id)}">
    <header class="ds-top">
      <button type="button" class="ds-back" data-fdy="cerrar">← Órdenes</button>
      <button type="button" class="fdy-x" data-fdy="cerrar" aria-label="Cerrar">×</button>
    </header>
    <div class="ds-body">
      <p class="ds-folio">OT-${esc(o.id)}</p>
      <h2>${esc(o.descripcion||o.equipo_nombre||'Sin descripción')}</h2>
      <div class="ds-meta">${window.badge(estado)}<span>Creada ${esc(fmtFecha(o.fecha_creacion))}</span></div>
      ${stepper(o)}
      <div class="ds-grid">
        <section class="ds-card">
          ${fila('Solicitante',esc(solicitante))}
          ${fila('Planta','2')}
          ${fila('Equipo',esc(o.equipo_nombre||'–'))}
          ${fila('Tipo',esc(o.tipo||'–'))}
          ${fila('Prioridad',esc(o.prioridad||'–'))}
          ${fila('Asignado a',esc(o.tecnico_nombre||'Sin asignar'))}
          ${fila('Descripción',esc(o.descripcion||'Sin descripción'))}
          ${o.estado==='Cancelada'?fila('Motivo',esc(o.motivo_cancelacion||'–')):''}
        </section>
        <section class="ds-card">
          <h3>Tu acción</h3>
          ${abierta&&(o.tecnico_id===window.curUser?.id||['admin','supervisor'].includes(rol)||(rol==='tecnico'&&!o.tecnico_id))?`<button type="button" class="ds-btn dark" data-fdy="iniciar">Marcar como completada</button>`:''}
          ${abierta&&['admin','supervisor','tecnico'].includes(rol)?`<button type="button" class="ds-btn" data-fdy="espera">Poner en espera</button>`:''}
          ${abierta&&['admin','supervisor'].includes(rol)?`<button type="button" class="ds-link" data-fdy="cancelar">Cancelar</button>`:''}
          ${o.estado==='Completada'?`<button type="button" class="ds-btn" data-fdy="reporte">Ver reporte</button>`:''}
          <label class="ds-nota">Agregar comentario<textarea data-nota placeholder="Escribe una nota para el equipo"></textarea></label>
          <button type="button" class="ds-btn dark ds-send" data-fdy="comentar">Enviar</button>
        </section>
        <section class="ds-card"><h3>Materiales y herramientas</h3>${materiales(o)}</section>
        <section class="ds-card"><h3>Historial</h3>${historial(o)}</section>
      </div>
    </div>
  </aside>`;
  wrap.addEventListener('click', async e => {
    const b = e.target.closest('[data-fdy]'); if(!b) return;
    const a = b.dataset.fdy;
    if(a==='comentar'){
      const nota = wrap.querySelector('[data-nota]')?.value.trim();
      if(!nota || !window.db) return;
      const texto = (o.observaciones?o.observaciones+'\n':'')+nota;
      const {error} = await window.db.from('ordenes_trabajo').update({observaciones:texto}).eq('id', o.id);
      if(error){ window.toast&&window.toast(error.message); return; }
      o.observaciones = texto;
      window.toast&&window.toast('Comentario guardado');
      if(window.forceLoadAll) await window.forceLoadAll();
      return window.fdyDetalleOT(o.id);
    }
    if(a==='cerrar') return cerrar();
    if(a==='espera'){
      if(!window.db) return;
      const {error} = await window.db.from('ordenes_trabajo').update({estado:'Bloqueada'}).eq('id', o.id);
      if(error){ window.toast&&window.toast(error.message); return; }
      cerrar();
      if(window.forceLoadAll) window.forceLoadAll();
      return;
    }
    cerrar();
    if(a==='iniciar') window.iniciarOTDesdeOrdenes(o.id);
    else if(a==='reporte') window.verReporteCL(o.id);
    else if(a==='cancelar') window.cancelarOT(o.id);
  });
  document.body.appendChild(wrap);
  document.documentElement.classList.add('fdy-det-open');
  window.addEventListener('keydown', onKey);
  wrap.querySelector('.fdy-x').focus();
};
})();
