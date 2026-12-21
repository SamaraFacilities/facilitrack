/* Samara UI — navegación e Inicio. No cambia datos ni permisos: reutiliza los botones y funciones de la app. */
(() => {
'use strict';
const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => [...p.querySelectorAll(s)];
const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS = {inicio:'ti-home',escaner:'ti-qrcode',ordenes:'ti-clipboard-list','cal-tecnico':'ti-calendar',bitacoras:'ti-notebook',inventario:'ti-package',equipos:'ti-settings-2',reportes:'ti-report-analytics','ot-libre':'ti-clipboard-plus',configuracion:'ti-adjustments'};
const LABELS = {inicio:'Inicio',escaner:'Escanear',ordenes:'Órdenes','cal-tecnico':'Agenda',bitacoras:'Bitácoras',inventario:'Inventario',equipos:'Equipos',reportes:'Reportes','ot-libre':'Solicitar',herramientas:'Herramientas'};
// Accesos de la barra inferior (celular y tablet vertical). Lo demás queda en "Más".
const BOTTOM = {
  tecnico:['inicio','ordenes','escaner','bitacoras'],
  supervisor_zona:['inicio','ordenes','herramientas'],
  supervisor:['inicio','ordenes','escaner','inventario'],
  admin:['inicio','ordenes','escaner','inventario'],
  gerencia:['inicio','ordenes','equipos','reportes'],
  ingeniero:['inicio','ot-libre','ordenes','equipos'],
  ehs:['inicio','ot-libre','ordenes','equipos']
};
const CLOSED = ['Completada','Cancelada'];
let active = false, current = 'inicio', filter = 'abiertas', sideMore = false;
const role = () => window.curProf?.rol;

/* ── Navegación ── */
function items(){
  const seen = new Set(['inicio']);
  const list = [{key:'inicio',label:'Inicio',icon:ICONS.inicio}];
  $$('#main-nav .nav-btn').forEach(b => {
    const key = b.id.replace('nav-','');
    if(seen.has(key) || b.style.display==='none') return;
    seen.add(key);
    const copy = b.cloneNode(true); copy.querySelector('.nav-badge')?.remove();
    list.push({key,label:copy.textContent.trim(),icon:ICONS[key]||[...(b.querySelector('i')?.classList||[])].find(c=>c.startsWith('ti-'))});
  });
  // Accesos de la barra inferior que no tienen botón propio (p. ej. escáner para admin).
  (BOTTOM[role()]||BOTTOM.admin).forEach(key => {
    if(!seen.has(key)){ seen.add(key); list.splice(1,0,{key,label:LABELS[key],icon:ICONS[key]}); }
  });
  return list;
}
function itemHTML(it,short){
  const urgent = it.key==='ordenes' ? (window.allOTs||[]).filter(o=>o.estado==='Urgente').length : 0;
  return `<button type="button" class="sm-item ${current===it.key?'active':''}" data-go="${esc(it.key)}" ${current===it.key?'aria-current="page"':''}><i class="ti ${esc(it.icon)}" aria-hidden="true"></i><span>${esc(short&&LABELS[it.key]||it.label)}</span>${urgent?`<span class="sm-dot">${urgent}</span>`:''}</button>`;
}
function box(id,tag){
  let el = document.getElementById(id);
  if(!el){ el = document.createElement(tag); el.id = id; document.body.appendChild(el); }
  return el;
}
/* ── Barra superior ── */
const NUEVA = {admin:'nueva',supervisor:'nueva',supervisor_zona:'nueva',ingeniero:'solicitud',ehs:'solicitud'};
let moreOpen = false;
const iniciales = n => (n||'').split(' ').filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase();
function notifCount(){
  const dot = document.getElementById('notif-badge');
  if(!dot || dot.style.display==='none' || !dot.style.display && !dot.textContent) return 0;
  try{ return Math.max(1, typeof notifList!=='undefined' ? notifList.length : 1); }catch(e){ return 1; }
}
function renderBar(principal,resto){
  const app = document.getElementById('app'); if(!app) return;
  let bar = document.getElementById('tb-bar');
  if(!bar){
    bar = document.createElement('nav'); bar.id = 'tb-bar'; bar.setAttribute('aria-label','Secciones');
    const h = app.querySelector('.header'); if(h) h.after(bar); else app.prepend(bar);
  }
  const urgentes = (window.allOTs||[]).filter(o=>o.estado==='Urgente').length;
  const pill = i => `<button type="button" class="tb-pill ${current===i.key?'active':''}" data-go="${esc(i.key)}" ${current===i.key?'aria-current="page"':''}><i class="ti ${esc(i.icon||'ti-circle')}" aria-hidden="true"></i><span>${esc(i.label)}</span>${i.key==='ordenes'&&urgentes?`<b class="tb-count">${urgentes}</b>`:''}</button>`;
  const enMas = resto.some(i=>i.key===current), n = notifCount(), nom = window.curProf?.nombre||'';
  bar.innerHTML =
    `<div class="tb-brand"><img src="samara-logo.png" alt="Samara"><span>FACILITIES</span></div>
     <div class="tb-nav">${principal.map(pill).join('')}${resto.length ? `<div class="tb-more"><button type="button" class="tb-pill ${enMas?'active':''}" data-tb="more" aria-expanded="${moreOpen}" aria-haspopup="true"><i class="ti ti-layout-grid" aria-hidden="true"></i><span>Más</span><i class="ti ti-chevron-down tb-chev" aria-hidden="true"></i></button>${moreOpen?`<div class="tb-menu" role="menu">${resto.map(i=>`<button type="button" role="menuitem" class="tb-mi ${current===i.key?'active':''}" data-go="${esc(i.key)}"><i class="ti ${esc(i.icon||'ti-circle')}" aria-hidden="true"></i><span>${esc(i.label)}</span></button>`).join('')}</div>`:''}</div>` : ''}</div>
     <div class="tb-tools">
       <button type="button" class="tb-search" data-tb="search" aria-label="Buscar"><i class="ti ti-search" aria-hidden="true"></i><span>Buscar…</span><kbd>Ctrl K</kbd></button>
       <button type="button" class="tb-circ tb-theme" data-tb="theme" aria-label="Cambiar entre modo claro y oscuro"><i class="ti ti-moon" aria-hidden="true"></i><i class="ti ti-sun" aria-hidden="true"></i></button>
       <button type="button" class="tb-circ" data-foot="notif" aria-label="Notificaciones"><i class="ti ti-bell" aria-hidden="true"></i>${n?`<b class="tb-n">${n>9?'9+':n}</b>`:''}</button>
       <button type="button" class="tb-av" data-foot="account" aria-label="Cuenta de ${esc(nom)}">${esc(iniciales(nom))}</button>
       ${NUEVA[role()]?`<button type="button" class="tb-new" data-tb="new"><i class="ti ti-plus" aria-hidden="true"></i><span>Nueva</span></button>`:''}
     </div>`;
}
function renderNav(){
  const all = items();
  const keys = BOTTOM[role()]||BOTTOM.admin;
  const main = keys.map(k=>all.find(i=>i.key===k)).filter(Boolean);
  const inMore = !keys.includes(current);
  // Barra superior (escritorio y tablet horizontal): pocas opciones a la vista y el resto en "Más".
  const SIDE = {
    supervisor_zona:[['inicio'],['ordenes','Mis órdenes'],['herramientas','Herramientas']],
    tecnico:[['inicio'],['ordenes','Mis órdenes'],['herramientas'],['bitacoras']],
    admin:[['inicio'],['ordenes'],['cal-tecnico','Calendario','programar'],['equipos'],['tecnicos','Técnicos']],
    supervisor:[['inicio'],['ordenes'],['cal-tecnico','Calendario','programar'],['equipos'],['tecnicos','Técnicos']]
  };
  const plan = SIDE[role()];
  let principal, resto;
  if(plan){
    principal = []; const used = new Set();
    plan.forEach(([k,label,alt]) => {
      const it = all.find(i=>i.key===k) || (alt && all.find(i=>i.key===alt));
      if(it && !used.has(it.key)){ used.add(it.key); principal.push(label ? {...it,label} : it); }
    });
    resto = all.filter(i=>!used.has(i.key));
  } else {
    principal = main; resto = all.filter(i=>!keys.includes(i.key));
  }
  if(resto.some(i=>i.key===current)) moreOpen = false;
  renderBar(principal,resto);
  box('sm-bottom','nav').innerHTML = main.map(i=>itemHTML(i,true)).join('') +
    `<button type="button" class="sm-item ${inMore?'active':''}" data-go="more"><i class="ti ti-menu-2" aria-hidden="true"></i><span>Más</span></button>`;
  const title = document.getElementById('sm-title');
  if(title) title.textContent = all.find(i=>i.key===current)?.label || '';
}
function openMore(){
  closeMore();
  const keys = BOTTOM[role()]||BOTTOM.admin;
  const el = box('sm-more','div'); el.className = 'sm-back';
  el.innerHTML = `<div class="sm-sheet" role="dialog" aria-label="Más secciones"><header><span>Más secciones</span><button type="button" class="btn-sm" data-close>Cerrar</button></header>${items().filter(i=>!keys.includes(i.key)).map(i=>itemHTML(i)).join('')}</div>`;
}
function closeMore(){ document.getElementById('sm-more')?.remove(); }
/* ── Supervisor de zona: el escáner es una ventana sobre el Inicio, no una página ── */
const scanPop = () => role()==='supervisor_zona';
function abrirScanPop(){
  const tab = document.getElementById('tab-escaner'); if(!tab) return;
  if(!tab.querySelector('.sp-head')) tab.insertAdjacentHTML('afterbegin',`<div class="sp-head"><h2>Escanear equipo</h2><button type="button" class="sp-x" data-sp-close aria-label="Cerrar escáner"><i class="ti ti-x" aria-hidden="true"></i></button></div>`);
  current = 'inicio';
  const home = document.getElementById('sm-home');
  if(home && home.style.display==='none'){ home.style.display=''; renderHome(); }
  document.body.classList.add('sp-open');
  renderNav();
}
function cerrarScanPop(){
  if(!document.body.classList.contains('sp-open')) return;
  document.body.classList.remove('sp-open');
  window.stopScanner?.();
  const tab = document.getElementById('tab-escaner');
  if(tab){ tab.classList.remove('panel-visible'); tab.classList.add('panel-hidden'); }
}
window.cerrarScanPop = cerrarScanPop;
function go(key){
  if(key==='more'){ openMore(); return; }
  moreOpen = false;
  closeMore();
  if(scanPop() && key==='escaner'){
    window.setTab('escaner');
    window.resetEscaner ? window.resetEscaner() : window.startScanner();
    return;
  }
  cerrarScanPop();
  window._equipmentDeepLinkActive = false;
  if(key!=='aguas-grises') window._agDeepLinkActive = false;
  if(key==='inicio'){ showHome(); return; }
  const original = document.getElementById('nav-'+key);
  if(original) original.click();                       // conserva las acciones propias de cada rol
  else { window.setTab(key); if(key==='escaner') window.startScanner(); }
  window.scrollTo(0,0);
}

/* ── Inicio ── */
function myOTs(){
  const all = window.allOTs||[], me = window.curUser?.id, r = role();
  if(r==='tecnico') return all.filter(o=>o.tecnico_id===me || !o.tecnico_id);
  if(r==='ingeniero'||r==='ehs') return all.filter(o=>o.creado_por===me);
  if(r==='supervisor_zona' && window.curProf.zona){
    const ids = new Set((window.allEqs||[]).filter(e=>e.area===window.curProf.zona).map(e=>String(e.id)));
    return all.filter(o=>ids.has(String(o.equipo_id)) || o.creado_por===me);
  }
  return all;
}
const day = v => v ? String(v).slice(0,10) : '';
const today = () => new Date().toLocaleDateString('en-CA');
const canStart = o => ['admin','supervisor'].includes(role()) || (role()==='tecnico' && (!o.tecnico_id||o.tecnico_id===window.curUser?.id));
const rolTxt = () => ({tecnico:'Técnico de mantenimiento',supervisor_zona:'Sup. de Zona'+(window.curProf?.zona?' · '+window.curProf.zona:''),admin:'Supervisor de mantenimiento',supervisor:'Supervisor de mantenimiento',gerencia:'Gerencia',ingeniero:'Ingeniería',ehs:'EHS'}[role()]||'');
function cargaHTML(open){
  if(!['admin','supervisor'].includes(role())) return '';
  const m = {}; open.forEach(o=>{ if(o.tecnico_nombre) m[o.tecnico_nombre]=(m[o.tecnico_nombre]||0)+1; });
  const rows = Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,8); if(!rows.length) return '';
  const max = rows[0][1];
  return `<section class="sm-carga"><h3>Carga por técnico</h3>${rows.map(([n,c])=>`<div><span>${esc(n)}</span><i><u style="width:${Math.round(c/max*100)}%"></u></i><b>${c}</b></div>`).join('')}</section>`;
}
function renderHomeGenerica(){
  const home = document.getElementById('sm-home'); if(!home) return;
  const mine = myOTs(), open = mine.filter(o=>!CLOSED.includes(o.estado)), now = today();
  const r = role(), mando = ['admin','supervisor'].includes(r);
  const venc = o => typeof window.otVencida==='function' && window.otVencida(o);
  const groups = mando ? {
    abiertas:{label:'Abiertas',list:open},
    urgentes:{label:'Urgentes',list:open.filter(o=>o.estado==='Urgente'||o.prioridad==='Urgente')},
    vencidas:{label:'Vencidas',list:open.filter(venc)},
    sinasignar:{label:'Sin asignar',list:open.filter(o=>!o.tecnico_id)}
  } : {
    abiertas:{label:r==='tecnico'?'Mis órdenes':'Abiertas',list:open},
    urgentes:{label:'Urgentes',list:open.filter(o=>o.estado==='Urgente'||o.prioridad==='Urgente')},
    hoy:{label:'Para hoy',list:open.filter(o=>day(o.fecha_programada)===now)},
    cerradas:{label:'Cerradas hoy',list:mine.filter(o=>o.estado==='Completada'&&o.fecha_cierre&&new Date(o.fecha_cierre).toLocaleDateString('en-CA')===now)}
  };
  if(!groups[filter]) filter='abiertas';
  const order = o => o.estado==='Urgente'||o.prioridad==='Urgente' ? 0 : o.estado==='En progreso' ? 1 : 2;
  const list = [...groups[filter].list].sort((a,b)=>order(a)-order(b) || day(a.fecha_programada||a.fecha_creacion).localeCompare(day(b.fecha_programada||b.fecha_creacion)));
  const shown = list.slice(0,30);
  const requester = ['ingeniero','ehs'].includes(role());
  const create = requester ? ['solicitud','ti-clipboard-plus','Nueva solicitud'] : ['admin','supervisor','supervisor_zona'].includes(role()) ? ['nueva','ti-plus','Nueva orden'] : null;
  const date = new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
  home.innerHTML = `<h1>Hola, ${esc((window.curProf?.nombre||'').split(' ')[0])}</h1><p class="sm-sub">${esc(date)} · ${esc(rolTxt())}</p>
  <div class="sm-actions">${requester?'':'<button type="button" class="primary" data-home="escanear"><i class="ti ti-qrcode"></i>Escanear equipo</button>'}${create?`<button type="button" class="${requester?'primary':''}" data-home="${create[0]}"><i class="ti ${create[1]}"></i>${create[2]}</button>`:''}</div>
  <div class="sm-filters">${Object.entries(groups).map(([k,g])=>`<button type="button" data-filter="${k}" aria-pressed="${filter===k}" class="${filter===k?'active':''} ${k==='urgentes'&&g.list.length?'danger':''}"><b>${g.list.length}</b>${g.label}</button>`).join('')}</div>
  <div class="sm-list">${shown.map(o=>`<button type="button" class="sm-ot" data-ot="${esc(o.id)}" style="--fdy-c:${window.otColor?window.otColor(o):'var(--line2)'}"><span class="sm-ot-main"><strong>${esc(o.equipo_nombre||'Sin equipo')}</strong><small>${esc(o.descripcion||'Sin descripción')}</small><small>#${esc(o.id)} · ${esc(o.tipo||'–')} · ${esc(o.tecnico_nombre||'Sin asignar')}</small>${window.barraAvanceOT?window.barraAvanceOT(o):''}</span>${window.badge(esc(o.estado))}<i class="ti ti-chevron-right" aria-hidden="true"></i></button>`).join('')||'<div class="sm-empty">No hay órdenes en esta vista.</div>'}</div>
  ${cargaHTML(open)}
  ${list.length>shown.length?`<p class="sm-sub">Se muestran 30 de ${list.length}. Consulta el resto en Órdenes.</p>`:''}`;
}

/* ── Inicio por rol (como el diseño) ── */
let vales = null, valesAt = 0, valesCargando = false;
async function cargarVales(){
  if(valesCargando || (vales && Date.now()-valesAt<60000)) return;
  valesCargando = true;
  try{
    const {data,error} = await (typeof db!=='undefined'?db:window.db).rpc('tool_custody',{action:'read',payload:{}});
    if(!error && data) { vales = data.requests||[]; valesAt = Date.now(); }
    else vales = vales||[];
  }catch(e){ vales = vales||[]; }
  valesCargando = false;
  if(active && current==='inicio') renderHome();
}
const valesAbiertos = () => (vales||[]).filter(v=>!['Devuelto','Cancelado'].includes(v.status));
const misVales = () => valesAbiertos().filter(v=>v.owner_id===window.curUser?.id);
const TONO = {blue:['#e4edff','#1c3f94','#2563eb'],amber:['#fff1d6','#8a4b00','#e08a00'],green:['#e3f1e6','#1f5f35','#2f8f4f'],red:['#fde8e6','#8f1d15','#b3261e'],gray:['#ececea','#363633','#85857f']};
const tonoDe = t => ({'En progreso':'blue','Entregado':'blue','Asignada':'blue','Asignado':'blue','Pendiente':'amber','Enviado':'amber','Solicitado':'amber','Pendiente por faltantes':'amber','Listo':'amber','Creada':'amber','Completada':'green','Cerrada':'green','Cerrado':'green','Devuelto':'green','Urgente':'red','Vencida':'red'}[t]||'gray');
const pill = t => { const c = TONO[tonoDe(t)]; return `<span class="hx-pill" style="background:${c[0]};color:${c[1]}"><i style="background:${c[2]}"></i>${esc(t)}</span>`; };
const tit = o => esc(o.descripcion||o.equipo_nombre||'Sin descripción');
const ordRow = (o,btn) => `<div class="hx-row" data-ot="${esc(o.id)}"><span class="hx-txt"><small>#${esc(o.id)} · ${o.estado==='Urgente'||o.prioridad==='Urgente'?'<em>URGENTE</em>':esc(o.prioridad||o.tipo||'')}${o.equipo_nombre&&o.descripcion?' · '+esc(o.equipo_nombre):''}</small><strong>${tit(o)}</strong></span>${btn||pill(o.estado)}</div>`;
const valeRow = v => `<div class="hx-row"><span class="hx-txt"><small>VH-${esc(v.folio)}</small><strong>${esc(v.purpose||v.area||'Vale')}</strong></span>${pill(v.status)}</div>`;
const card = (t,link,go,body) => `<section class="hx-card"><header><h3>${t}</h3>${link?`<button type="button" data-hm-go="${go}">${link}</button>`:''}</header>${body}</section>`;
const kpi = (l,n,cls='') => `<div class="hx-kpi ${cls}"><span>${l}</span><b>${n}</b></div>`;
const vacio = t => `<p class="hx-empty">${t}</p>`;
function renderHome(){
  const r = role();
  if(!['tecnico','supervisor_zona','admin','supervisor'].includes(r)) return renderHomeGenerica();
  const home = document.getElementById('sm-home'); if(!home) return;
  cargarVales();
  const mine = myOTs(), open = mine.filter(o=>!CLOSED.includes(o.estado)), now = today();
  const urg = o => o.estado==='Urgente'||o.prioridad==='Urgente';
  const orden = (a,b)=>(urg(b)-urg(a)) || ((b.estado==='En progreso')-(a.estado==='En progreso'));
  const venc = o => window.otVencida && window.otVencida(o);
  const titulo = {tecnico:'Técnico de mantenimiento',supervisor_zona:'Supervisor de zona'+(window.curProf?.zona?' · '+window.curProf.zona:''),admin:'Supervisor de mantenimiento',supervisor:'Supervisor de mantenimiento'}[r];
  const date = new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
  const head = `<div class="hx-head"><p class="hx-eyebrow">${esc(date.charAt(0).toUpperCase()+date.slice(1))}</p><h1 class="hx-title">${esc(titulo)}</h1></div>`;
  const loadingVales = vales===null;
  let html = '';

  if(r==='supervisor_zona'){
    const lista = [...open].sort(orden), mv = misVales(), porConf = mv.filter(v=>v.status==='Listo'||v.status==='Enviado').length;
    html = `${head}<button type="button" class="hx-scan" data-hm-go="escaner"><i class="ti ti-qrcode" aria-hidden="true"></i><span><b>Escanear QR del equipo</b><span>Ve el estado del equipo y levanta una orden</span></span><i class="ti ti-chevron-right" aria-hidden="true"></i></button>
    <div class="hx-bigs"><button type="button" class="hx-big dark" data-hm-go="herramientas"><b>Nuevo vale de herramienta</b><span>Pide herramienta al cuarto de herramientas</span></button><button type="button" class="hx-big" data-hm-new="1"><b>Reportar falla / Crear orden de trabajo</b><span>Abre una orden para Mantenimiento</span></button></div>
    <div class="hx-kpis" style="--n:3">${kpi('Mis órdenes abiertas',open.length)}${kpi('Mis vales activos',loadingVales?'–':mv.length)}${kpi('Por confirmar recepción',loadingVales?'–':porConf)}</div>
    <div class="hx-two">${card('Mis órdenes','Ver todas','ordenes',lista.slice(0,5).map(o=>ordRow(o)).join('')||vacio('Sin órdenes abiertas.'))}${card('Mis vales','Ver mis vales','herramientas',loadingVales?vacio('Cargando vales…'):(mv.slice(0,5).map(valeRow).join('')||vacio('Sin vales activos.')))}</div>`;
  } else if(r==='tecnico'){
    const lista = [...open].sort(orden), sig = lista.find(o=>canStart(o)) || lista[0];
    const asignadas = open.filter(o=>o.tecnico_id===window.curUser?.id).length, prog = open.filter(o=>o.estado==='En progreso').length, hoy = open.filter(o=>day(o.fecha_programada)===now).length;
    html = `${head}${sig?`<section class="hx-next"><small>SIGUIENTE ORDEN</small><h2>${tit(sig)}</h2><p>#${esc(sig.id)}${sig.equipo_nombre?' · '+esc(sig.equipo_nombre):''}${sig.ubicacion?' · '+esc(sig.ubicacion):''} · Prioridad ${esc(sig.prioridad||'–')}</p><div class="hx-acts"><button type="button" class="hx-b" data-ot-start="${esc(sig.id)}">Iniciar</button><button type="button" class="hx-b ghost" data-ot="${esc(sig.id)}">Ver detalle</button></div></section>`:''}
    <div class="hx-kpis" style="--n:3">${kpi('Asignadas a mí',asignadas)}${kpi('En progreso',prog)}${kpi('Para hoy',hoy)}</div>
    <div class="hx-btns"><button type="button" class="hx-b" data-hm-go="bitacoras">Registrar bitácora</button></div>
    <div class="hx-two">${card('Mis órdenes','Ver todas','ordenes',lista.slice(0,5).map(o=>ordRow(o)).join('')||vacio('Sin órdenes asignadas.'))}${card('Equipos','Ver equipos','equipos',vacio('Consulta la máquina, su grupo y las horas de uso.'))}</div>`;
  } else {
    const porAsignar = open.filter(o=>!o.tecnico_id).sort(orden), carga = {};
    open.forEach(o=>{ if(o.tecnico_nombre) carga[o.tecnico_nombre]=(carga[o.tecnico_nombre]||0)+1; });
    const filas = Object.entries(carga).sort((a,b)=>b[1]-a[1]).slice(0,8), max = filas[0]?.[1]||1;
    const porRev = valesAbiertos().filter(v=>['Solicitado','Pendiente por faltantes'].includes(v.status));
    html = `${head}<div class="hx-kpis" style="--n:4">${kpi('Abiertas',open.length)}${kpi('Urgentes',open.filter(urg).length,'red')}${kpi('Vencidas',open.filter(venc).length,'red')}${kpi('Sin asignar',porAsignar.length)}</div>
    <div class="hx-btns"><button type="button" class="hx-b dark" data-hm-new="1">Crear orden de trabajo</button><button type="button" class="hx-b" data-hm-go="cal-tecnico">Ver calendario</button></div>
    ${card('Por asignar','Ver todas','ordenes',porAsignar.slice(0,5).map(o=>ordRow(o,`<button type="button" class="hx-b sm" data-ot="${esc(o.id)}">Asignar</button>`)).join('')||vacio('Todo está asignado.'))}
    <div class="hx-two">${card('Carga por técnico','','',filas.map(([n,c])=>`<div class="hx-carga"><div><span>${esc(n)}</span><span>${c} ${c===1?'orden':'órdenes'}</span></div><i><u style="width:${Math.round(c/max*100)}%"></u></i></div>`).join('')||vacio('Sin órdenes asignadas.'))}
    ${card('Vales por revisar','Ver vales','herramientas',loadingVales?vacio('Cargando vales…'):(porRev.slice(0,4).map(valeRow).join('')||vacio('Sin vales por revisar.')))}</div>`;
  }
  html = `<div class="hx">${html}</div>`;
  home.innerHTML = html;
}
function showHome(){
  cerrarScanPop();
  current = 'inicio';
  $$('#app [id^="tab-"]:not([id^="tab-btn"])').forEach(el=>{ if(el.parentElement.classList.contains('main')){ el.classList.remove('panel-visible'); el.classList.add('panel-hidden'); } });
  window.suspendScanner?.();
  document.getElementById('sm-home').style.display = '';
  renderHome(); renderNav(); window.scrollTo(0,0);
}

/* ── Tablas legibles en celular: cada celda toma el nombre de su columna ── */
function labelTables(){
  $$('#app .main table').forEach(t => {
    const heads = $$('tr:first-child > th, thead tr:last-child > th',t).map(h=>h.textContent.trim());
    if(heads.length<3) return;                          // calendarios y tablas pequeñas se quedan igual
    if($$('tr:first-child > th',t).length===7 && /^(L|Lu|Lun|D|Do|Dom)$/i.test(heads[0])) return;
    t.classList.add('sm-cards');
    $$('tr',t).forEach(tr=>[...tr.children].forEach((td,i)=>{ if(td.tagName==='TD' && td.colSpan===1 && heads[i] && !td.dataset.label) td.dataset.label = heads[i]; }));
  });
}

/* ── Arranque ── */
function activate(){
  active = true; document.body.classList.add('sm-on');
  const main = $('#app .main');
  if(!document.getElementById('sm-home')){
    const home = document.createElement('div'); home.id = 'sm-home'; main.prepend(home);
    const title = document.createElement('span'); title.id = 'sm-title'; $('#app .header-left').appendChild(title);
  }
  if(window._equipmentDeepLinkActive && scanPop()){ renderHome(); abrirScanPop(); }
  else if(window._equipmentDeepLinkActive){ current='escaner'; $('#sm-home').style.display='none'; renderNav(); }
  else if(window._agDeepLinkActive){ window.setTab('aguas-grises'); }
  else { filter='abiertas'; showHome(); }
  labelTables();
  document.documentElement.classList.remove('fdy-booting');
}
function deactivate(){
  active = false; current = 'inicio';
  ['sm-side','tb-bar','sm-bottom','sm-more'].forEach(id=>document.getElementById(id)?.remove());
  [...document.body.classList].filter(c=>c==='sm-on'||c.startsWith('role-')).forEach(c=>document.body.classList.remove(c));
}
const wrap = (name,after) => {
  const original = window[name]; if(typeof original!=='function') return;
  window[name] = function(...args){
    const result = original.apply(this,args);
    if(result?.then) return result.then(v=>{ after(...args); return v; });
    after(...args); return result;
  };
};
wrap('setTab', t => {
  if(!active) return;
  if(scanPop()){
    if(t==='escaner'){ if(document.getElementById('tab-escaner')?.classList.contains('panel-visible')) abrirScanPop(); return; }
    cerrarScanPop();
  }
  current = t; const home=document.getElementById('sm-home'); if(home) home.style.display='none'; renderNav(); });
wrap('loadAll', () => { if(!active) return; renderNav(); if(current==='inicio') renderHome(); });
wrap('doLogout', deactivate);
['addNotif','toggleNotifPanel','clearNotifs'].forEach(n => wrap(n, () => { if(active) renderNav(); }));
window.samaraNav = { items, go, current:()=>current };
setInterval(()=>{
  const ready = window.curProf && $('#app').style.display!=='none' && $('#main-nav .nav-btn');
  if(ready && !active) activate();
},250);

document.addEventListener('click', e => {
  if(e.target.closest('[data-sp-close]') || (e.target.id==='tab-escaner' && document.body.classList.contains('sp-open'))){ cerrarScanPop(); return; }
  if(e.target.id==='sm-more' || e.target.closest('[data-close]')){ closeMore(); return; }
  const tb = e.target.closest('[data-tb]');
  if(tb){
    const k = tb.dataset.tb;
    if(k==='more'){ moreOpen = !moreOpen; renderNav(); return; }
    if(k==='new'){ if(NUEVA[role()]==='solicitud') go('ot-libre'); else window.openNuevaOT(); return; }
    if(k==='search'){ window.samaraBuscar?.abrir(); return; }
    return;                                              // 'theme' lo maneja tema.js
  }
  if(moreOpen && !e.target.closest('.tb-more')){ moreOpen = false; renderNav(); }
  const ft = e.target.closest('[data-foot]');
  if(ft){ if(ft.dataset.foot==='account') window.toggleAccountMenu?.(); else window.toggleNotifPanel?.(); return; }
  if(e.target.closest('[data-side-more]')){ sideMore = !sideMore; renderNav(); return; }
  const nav = e.target.closest('[data-go]'); if(nav){ go(nav.dataset.go); return; }
  const hm = e.target.closest('#sm-home [data-hm-go],#sm-home [data-hm-new],#sm-home [data-ot-start]');
  if(hm){
    if(hm.dataset.hmGo) go(hm.dataset.hmGo);
    else if(hm.dataset.hmNew) window.openNuevaOT();
    else if(hm.dataset.otStart){ const o=(window.allOTs||[]).find(x=>String(x.id)===hm.dataset.otStart); if(o) window.iniciarOTDesdeOrdenes(o.id); }
    return;
  }
  const home = e.target.closest('#sm-home button'); if(!home) return;
  const {filter:f,home:action,ot} = home.dataset;
  if(f){ filter=f; renderHome(); }
  else if(action==='escanear') go('escaner');
  else if(action==='nueva') window.openNuevaOT();
  else if(action==='solicitud') go('ot-libre');
  else if(ot){
    if(window.fdyDetalleOT) window.fdyDetalleOT(ot); else go(document.getElementById('nav-ordenes') ? 'ordenes' : 'cal-tecnico');
  }
});
document.addEventListener('keydown', e => { if(e.key==='Escape'){ if(moreOpen){ moreOpen=false; renderNav(); } closeMore(); if(!document.querySelector('.modal-backdrop.open')) cerrarScanPop(); } });
let pending = 0;
new MutationObserver(()=>{ if(!pending) pending=requestAnimationFrame(()=>{ pending=0; labelTables(); }); }).observe($('#app .main'),{childList:true,subtree:true});
})();
