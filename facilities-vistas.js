/* Facilities — detalle de orden como página completa (diseño "Detalle de orden").
   Solo lee datos que ya existen en allOTs/allEqs/allProfs; las acciones reutilizan las funciones de la app. */
(() => {
'use strict';
const esc = v => String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PASOS = ['Creada','Asignada','En progreso','Completada'];
const fmtFecha = v => { if(!v) return '–'; const d=new Date(v); return isNaN(d)?'–':d.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'}); };
const fmtHora = v => { if(!v) return ''; const d=new Date(v); return isNaN(d)?'':`${fmtFecha(v)}, ${d.toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',hour12:false})}`; };
const fmtProg = v => { if(!v) return '–'; const d=new Date(new Date(v).getTime()+new Date().getTimezoneOffset()*60000); return isNaN(d)?'–':d.toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short'}); };
const fmtTiempo = m => { if(!m&&m!==0) return '–'; return m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`; };
const nombre = id => (window.allProfs||[]).find(p=>p.id===id)?.nombre || '';
const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
const FLECHA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"></path></svg>';

let abierta = null, volverA = 'Órdenes';

/* Título: la descripción (es lo que pasa); si es muy larga se corta y se muestra completa abajo. */
function titulo(o){
  const d = String(o.descripcion||'').trim();
  if(!d || d==='Sin descripción') return {t:o.equipo_nombre||'Orden de trabajo', corto:false};
  if(d.length<=90) return {t:d, corto:false};
  return {t:d.slice(0,d.lastIndexOf(' ',88)>40?d.lastIndexOf(' ',88):88)+'…', corto:true};
}

function stepper(o){
  const p = window.otPaso(o), c = window.otColor(o), fin = o.estado==='Completada';
  return `<ol class="fdx-steps" aria-label="Progreso de la orden">${PASOS.map((n,i)=>{
    const hecho = i<p || (i===p && fin), actual = i===p && !fin;
    const dot = hecho ? `<span class="fdx-dot done">${CHECK}</span>`
      : actual ? `<span class="fdx-dot cur" style="border-color:${c}"><i style="background:${c}"></i></span>`
      : '<span class="fdx-dot"></span>';
    return `<li class="${hecho?'done':''} ${actual?'cur':''}"><div class="fdx-track"><span class="${i===0?'none':(i<=p?'on':'')}"></span>${dot}<span class="${i===3?'none':(i<p?'on':'')}"></span></div><b${actual?` style="color:${c}"`:''}>${n}</b>${actual?'<span class="fdx-sr"> (actual)</span>':''}</li>`;
  }).join('')}</ol>`;
}

function fila(label,val){ return val ? `<div class="fdx-row"><span>${label}</span><span>${val}</span></div>` : ''; }

function datos(o, t){
  const eq = (window.allEqs||[]).find(e=>String(e.id)===String(o.equipo_id));
  const motivo = o.motivo_cancelacion || o.motivo_bloqueo;
  return `<section class="fdx-card fdx-list">
    ${fila('Solicitante', esc(nombre(o.creado_por)))}
    ${fila('Zona', esc(eq?.area||''))}
    ${fila('Equipo', esc(o.equipo_nombre||'Sin equipo'))}
    ${fila('Tipo', esc(o.tipo||''))}
    ${fila('Prioridad', esc(o.prioridad||''))}
    ${fila('Asignado a', esc(o.tecnico_nombre||'Sin asignar'))}
    ${o.fecha_programada?fila('Programada', esc(fmtProg(o.fecha_programada))):''}
    ${o.estado==='Completada'?fila('Cierre', esc(fmtFecha(o.fecha_cierre)))+fila('Tiempo', esc(fmtTiempo(o.tiempo_minutos))):''}
    ${['Cancelada','Bloqueada'].includes(o.estado)?fila('Motivo', esc(motivo||'')):''}
    ${(()=>{ const d=String(o.descripcion||'').trim(); return d && d!=='Sin descripción' && (t.corto||t.t!==d) ? fila('Descripción', esc(d)) : ''; })()}
    ${fila('Observaciones', esc(o.observaciones||''))}
  </section>`;
}

/* Botones según el rol: los mismos permisos que la lista de órdenes. */
function acciones(o){
  const rol = window.curProf?.rol, yo = window.curUser?.id;
  const open = window.otAbierta(o), mando = ['admin','supervisor'].includes(rol);
  const puede = open && (o.tecnico_id===yo || mando || (rol==='tecnico' && !o.tecnico_id));
  const b = [];
  if(puede) b.push(o.estado==='En progreso'
    ? `<button type="button" class="fdx-b dark" data-fdx="iniciar">Continuar y completar</button>`
    : `<button type="button" class="fdx-b dark" data-fdx="iniciar">Iniciar orden</button>`);
  if(open && o.estado==='En progreso' && o.tecnico_id===yo) b.push(`<button type="button" class="fdx-b" data-fdx="espera">Poner en espera</button>`);
  if(open && mando) b.push(`<button type="button" class="fdx-b" data-fdx="estado">Cambiar estado</button>`);
  if(o.estado==='Completada') b.push(`<button type="button" class="fdx-b dark" data-fdx="reporte">Ver reporte</button>`);
  if(o.estado==='Completada' && rol==='admin' && typeof window.generarYVerPDF==='function') b.push(`<button type="button" class="fdx-b" data-fdx="pdf">Ver PDF</button>`);
  if(open && mando) b.push(`<button type="button" class="fdx-b text" data-fdx="cancelar">Cancelar orden</button>`);
  if(rol==='admin') b.push(`<button type="button" class="fdx-b text red" data-fdx="eliminar">Eliminar orden</button>`);
  if(!b.length) return '';
  return `<section class="fdx-card fdx-act"><h2>Tu acción</h2><div class="fdx-btns">${b.join('')}</div></section>`;
}

/* Historial con las fechas que ya guarda la orden. */
function historial(o){
  const ev = [
    ['Orden creada', nombre(o.creado_por), o.fecha_creacion],
    ['Mantenimiento aprobado', nombre(o.aprobado_por), o.aprobado_en],
    [`Puesta en espera${o.motivo_bloqueo?`: ${o.motivo_bloqueo}`:''}`, nombre(o.bloqueada_por), o.bloqueada_en],
    ['Orden completada', o.tecnico_nombre, o.fecha_cierre],
    [`Orden cancelada${o.motivo_cancelacion?`: ${o.motivo_cancelacion}`:''}`, '', o.cancelada_en],
  ].filter(e=>e[2] && !isNaN(new Date(e[2]))).sort((a,b)=>new Date(b[2])-new Date(a[2]));
  if(!ev.length) return '';
  return `<h2 class="fdx-h2">Historial</h2><section class="fdx-card fdx-list">${ev.map(([t,q,f])=>
    `<div class="fdx-ev"><b>${esc(t)}</b><small>${esc([q,fmtHora(f)].filter(Boolean).join(' · '))}</small></div>`).join('')}</section>`;
}

function render(o){
  const t = titulo(o), venc = window.otVencida(o);
  return `<a href="#" class="fdx-back" data-fdx="volver">${FLECHA}${esc(volverA)}</a>
  <section class="fdx-head">
    <div class="fdx-chips"><span class="fdx-id">#${esc(o.id)}</span></div>
    <h1 tabindex="-1">${esc(t.t)}</h1>
    <div class="fdx-meta">${window.badge(o.estado)}<span>Creada ${esc(fmtFecha(o.fecha_creacion))}</span></div>
    ${venc?`<div class="fdx-alerta">Vencida: estaba programada para ${esc(fmtProg(o.fecha_programada))}</div>`:''}
    ${o.estado==='Cancelada'?'':stepper(o)}
  </section>
  <div class="fdx-grid">
    <div class="fdx-col">${datos(o,t)}</div>
    <div class="fdx-col">${acciones(o)}${historial(o)}</div>
  </div>`;
}

function cerrar(){
  const pg = document.getElementById('fdy-page'); if(!pg) return;
  pg.remove(); abierta = null;
  document.querySelector('#app .main')?.classList.remove('fdx-on');
}

window.fdyDetalleOT = function(id){
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(id)); if(!o) return;
  const main = document.querySelector('#app .main'); if(!main) return;
  if(!abierta){ const home = document.getElementById('sm-home'); volverA = home && home.style.display!=='none' && home.offsetParent ? 'Inicio' : 'Órdenes'; }
  cerrar();
  const pg = document.createElement('div'); pg.id = 'fdy-page'; pg.className = 'fdx';
  pg.innerHTML = render(o);
  window.cerrarScanPop?.();
  main.appendChild(pg); main.classList.add('fdx-on');
  abierta = o.id;
  window.scrollTo(0,0);
  pg.querySelector('h1')?.focus({preventScroll:true});
};

document.addEventListener('click', e => {
  /* Cualquier navegación (menú, barra inferior, pestañas) cierra la página de detalle. */
  if(abierta!=null && e.target.closest('[data-go],.nav-btn,[data-foot]')){ cerrar(); return; }
  const b = e.target.closest('#fdy-page [data-fdx]'); if(!b) return;
  e.preventDefault();
  const a = b.dataset.fdx, id = abierta;
  if(a==='volver'){ cerrar(); window.scrollTo(0,0); return; }
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(id)); if(!o) return;
  if(a==='iniciar'){ cerrar(); window.iniciarOTDesdeOrdenes(o.id); }
  else if(a==='reporte') window.verReporteCL(o.id);
  else if(a==='estado') window.cambiarEst(o.id);
  else if(a==='cancelar') window.cancelarOT(o.id);
  else if(a==='pdf') window.generarYVerPDF(o.id);
  else if(a==='eliminar') window.eliminarOT(o.id);
  else if(a==='espera'){ try{ otActual = o; }catch(_){} window.abrirReportarBloqueo(); }
});
window.addEventListener('keydown', e => { if(e.key==='Escape' && abierta!=null && !document.querySelector('.modal-backdrop.open')) cerrar(); });

/* Encabezado (celular/tableta): botón "+ Nueva" con la misma acción que el Inicio de cada rol. */
const ROL_NUEVA = {admin:'nueva', supervisor:'nueva', supervisor_zona:'nueva', ingeniero:'solicitud', ehs:'solicitud'};
function botonNueva(){
  const right = document.querySelector('#app .header-right'); if(!right) return;
  let b = document.getElementById('fdx-nueva');
  const accion = ROL_NUEVA[window.curProf?.rol];
  if(!accion){ b?.remove(); return; }
  if(!b){
    b = document.createElement('button'); b.type = 'button'; b.id = 'fdx-nueva'; b.className = 'fdx-nueva';
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>Nueva';
    b.addEventListener('click', () => {
      cerrar();
      if(ROL_NUEVA[window.curProf?.rol]==='solicitud') window.setTab('ot-libre'); else window.openNuevaOT();
    });
    right.prepend(b);
  }
}
setInterval(botonNueva, 1000);

/* Al cambiar de pestaña se cierra; al recargar datos (tras una acción) se vuelve a dibujar. */
const envolver = (name, after) => {
  const f = window[name]; if(typeof f!=='function') return;
  window[name] = function(...args){ const r = f.apply(this,args); if(r?.then) return r.then(v=>{ after(...args); return v; }); after(...args); return r; };
};
envolver('setTab', () => cerrar());
envolver('loadAll', () => {
  if(abierta==null) return;
  const o = (window.allOTs||[]).find(x=>String(x.id)===String(abierta));
  const pg = document.getElementById('fdy-page');
  if(!o || !pg) return cerrar();
  pg.innerHTML = render(o);
});
})();
