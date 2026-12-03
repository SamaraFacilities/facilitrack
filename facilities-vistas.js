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
  const p = window.otPaso(o), c = window.otColor(o);
  const fechas = [fmtFecha(o.fecha_creacion), o.tecnico_nombre||'Sin asignar', o.estado==='En progreso'?'Ahora':(p>=2?'Realizada':'Pendiente'), o.estado==='Completada'?fmtFecha(o.fecha_cierre):'Pendiente'];
  return `<ol class="fdy-stepper" aria-label="Avance de la orden">${PASOS.map((n,i)=>{
    const done = i<p || (i===p && o.estado==='Completada'), cur = i===p && !done;
    return `<li class="${done?'done':''} ${cur?'cur':''}"><span class="fdy-dot" style="${done?`background:${c};border-color:${c}`:cur?`border-color:${c};color:${c}`:''}">${done?'<i class="ti ti-check"></i>':i+1}</span><b>${n}</b><small>${esc(fechas[i])}</small></li>`;
  }).join('')}</ol>`;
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

window.fdyDetalleOT = function(id){
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(id)); if(!o) return;
  cerrar();
  const venc = window.otVencida(o), color = window.otColor(o);
  const wrap = document.createElement('div'); wrap.id = 'fdy-det';
  wrap.innerHTML = `<div class="fdy-det-bg" data-fdy="cerrar"></div>
  <aside class="fdy-det-panel" role="dialog" aria-modal="true" aria-label="Detalle de la orden ${esc(o.id)}">
    <header>
      <div><small>#${esc(o.id)} · ${esc(o.tipo||'Orden')}</small><h2>${esc(o.equipo_nombre||'Sin equipo')}</h2>
        <div class="fdy-det-badges">${window.badge(o.prioridad)}${window.badge(o.estado)}</div></div>
      <button type="button" class="fdy-x" data-fdy="cerrar" aria-label="Cerrar"><i class="ti ti-x"></i></button>
    </header>
    ${venc?`<div class="fdy-alerta"><i class="ti ti-alert-triangle"></i> Vencida: estaba programada para ${esc(fmtProg(o.fecha_programada))}</div>`:''}
    <section><h3>Avance</h3>${stepper(o)}</section>
    <section><h3>Datos</h3><div class="fdy-facts">
      ${hecho('Equipo',esc(o.equipo_nombre||'–'))}${hecho('Tipo',esc(o.tipo||'–'))}
      ${hecho('Prioridad',esc(o.prioridad||'–'))}${hecho('Técnico',esc(o.tecnico_nombre||'Sin asignar'))}
      ${hecho('Programada',esc(fmtProg(o.fecha_programada)))}${hecho('Creada',esc(fmtFecha(o.fecha_creacion)))}
      ${o.estado==='Completada'?hecho('Cierre',esc(fmtFecha(o.fecha_cierre)))+hecho('Tiempo',esc(fmtTiempo(o.tiempo_minutos))):''}
      ${o.estado==='Cancelada'?hecho('Motivo',esc(o.motivo_cancelacion||o.observaciones||'–')):''}
    </div></section>
    <section><h3>Descripción</h3><p class="fdy-desc">${esc(o.descripcion||'Sin descripción')}</p></section>
    <footer>${acciones(o)}</footer>
  </aside>`;
  wrap.style.setProperty('--fdy-c', color);
  wrap.addEventListener('click', e => {
    const b = e.target.closest('[data-fdy]'); if(!b) return;
    const a = b.dataset.fdy;
    if(a==='cerrar') return cerrar();
    cerrar();
    if(a==='iniciar') window.iniciarOTDesdeOrdenes(o.id);
    else if(a==='reporte') window.verReporteCL(o.id);
    else if(a==='estado') window.cambiarEst(o.id);
    else if(a==='cancelar') window.cancelarOT(o.id);
  });
  document.body.appendChild(wrap);
  document.documentElement.classList.add('fdy-det-open');
  window.addEventListener('keydown', onKey);
  wrap.querySelector('.fdy-x').focus();
};
})();
