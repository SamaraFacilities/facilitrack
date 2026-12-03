/* Samara UI — navegación e Inicio. No cambia datos ni permisos: reutiliza los botones y funciones de la app. */
(() => {
'use strict';
const $ = (s,p=document) => p.querySelector(s);
const $$ = (s,p=document) => [...p.querySelectorAll(s)];
const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS = {inicio:'ti-home',escaner:'ti-qrcode',ordenes:'ti-clipboard-list','cal-tecnico':'ti-calendar',bitacoras:'ti-notebook',inventario:'ti-package',equipos:'ti-settings-2',reportes:'ti-report-analytics','ot-libre':'ti-clipboard-plus',configuracion:'ti-adjustments'};
const LABELS = {inicio:'Inicio',escaner:'Escanear',ordenes:'Órdenes','cal-tecnico':'Agenda',bitacoras:'Bitácoras',inventario:'Inventario',equipos:'Equipos',reportes:'Reportes','ot-libre':'Solicitar'};
// Accesos de la barra inferior (celular y tablet vertical). Lo demás queda en "Más".
const BOTTOM = {
  tecnico:['inicio','ordenes','escaner','bitacoras'],
  supervisor_zona:['inicio','cal-tecnico','escaner','bitacoras'],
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
  const label = short && LABELS[it.key] ? LABELS[it.key] : it.label;
  return `<button type="button" class="sm-item ${current===it.key?'active':''}" data-go="${esc(it.key)}" ${current===it.key?'aria-current="page"':''}><span>${esc(label)}</span>${urgent?`<span class="sm-dot">${urgent}</span>`:''}</button>`;
}
function box(id,tag){
  let el = document.getElementById(id);
  if(!el){ el = document.createElement(tag); el.id = id; document.body.appendChild(el); }
  return el;
}
function renderNav(){
  const all = items();
  const keys = BOTTOM[role()]||BOTTOM.admin;
  const main = keys.map(k=>all.find(i=>i.key===k)).filter(Boolean);
  const inMore = !keys.includes(current);
  const side = box('sm-side','nav'), top = side.scrollTop;
  side.setAttribute('aria-label','Secciones');
  // Menú por rol como en el diseño: pocas opciones a la vista y el resto en "Más opciones".
  const SIDE = {
    supervisor_zona:[['inicio','Inicio'],['ordenes','Mis órdenes'],['herramientas','Mis vales']],
    tecnico:[['inicio','Inicio'],['ordenes','Mis órdenes'],['herramientas','Herramientas'],['bitacoras','Bitácoras']],
    admin:[['inicio','Inicio'],['ordenes','Órdenes'],['herramientas','Herramientas'],['equipos','Equipos'],['bitacoras','Bitácoras']],
    supervisor:[['inicio','Inicio'],['ordenes','Órdenes'],['cal-tecnico','Calendario'],['equipos','Equipos'],['tecnicos','Técnicos']]
  };
  const plan = SIDE[role()];
  let principal, resto;
  if(plan){
    principal = []; const used = new Set();
    plan.forEach(([k,label,alt]) => {
      const it = all.find(i=>i.key===k) || (alt && all.find(i=>i.key===alt));
      if(it && !used.has(it.key)){ used.add(it.key); principal.push(label ? {...it,label} : it); }
      else if(!it && !used.has(k)){ used.add(k); principal.push({key:k,label}); }
    });
    resto = all.filter(i=>!used.has(i.key));
  } else {
    const MAIN = ['inicio','escaner','ordenes','cal-tecnico','equipos','inventario','compras','bitacoras','reportes','ot-libre'];
    principal = all.filter(i=>MAIN.includes(i.key)); resto = all.filter(i=>!MAIN.includes(i.key));
  }
  if(resto.some(i=>i.key===current)) sideMore = true;
  side.innerHTML = `<div class="ds-brand ds-side-brand"><img src="samara-logo.png" alt="Samara" class="ds-logo"><span class="ds-tag">FACILITIES</span></div>` + principal.map(i=>itemHTML(i)).join('') + (resto.length ?
    `<button type="button" class="sm-item sm-more-toggle" data-side-more aria-expanded="${sideMore}"><span>Más</span></button>` +
    (sideMore ? `<div class="sm-more-group">${resto.map(i=>itemHTML(i)).join('')}</div>` : '') : '');
  const me = window.curProf, nom = me?.nombre||'';
  const hayNotif = document.getElementById('notif-badge')?.style.display && document.getElementById('notif-badge').style.display!=='none';
  side.insertAdjacentHTML('beforeend', `<div class="sm-foot"><button type="button" class="sm-user" data-foot="account" aria-label="Cuenta"><span class="sm-av">${esc(nom.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase())}</span><span>${esc(nom)}</span></button><button type="button" class="sm-bell" data-foot="notif" aria-label="Notificaciones"><i class="ti ti-bell" aria-hidden="true"></i>${hayNotif?'<b class="sm-bell-dot"></b>':''}</button></div>`);
  side.scrollTop = top;
  box('sm-bottom','nav').innerHTML = main.map(i=>itemHTML(i,true)).join('') +
    `<button type="button" class="sm-item ${inMore?'active':''}" data-go="more"><span>Más</span></button>`;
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
function go(key){
  if(key==='more'){ openMore(); return; }
  closeMore();
  window._equipmentDeepLinkActive = false;
  if(key!=='aguas-grises') window._agDeepLinkActive = false;
  if(key==='inicio'){ showHome(); return; }
  if(key==='tecnicos'){ mostrarTecnicos(); return; }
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
const TONO = {blue:['#e4edff','#1c3f94','#2563eb'],amber:['#fff1d6','#8a4b00','#e08a00'],green:['#e0f3e8','#17603a','#1f8a4c'],red:['#fde8e6','#8f1d15','#b3261e'],gray:['#ececea','#4a4a46','#8a8a86']};
const tonoDe = t => ({'En progreso':'blue','Entregado':'blue','Asignada':'blue','Asignado':'blue','Pendiente':'amber','Enviado':'amber','Solicitado':'amber','Pendiente por faltantes':'amber','Listo':'amber','Creada':'amber','Completada':'green','Cerrada':'green','Cerrado':'green','Devuelto':'green','Urgente':'red','Vencida':'red'}[t]||'gray');
const pill = t => { const c = TONO[tonoDe(t)]; return `<span class="hx-pill" style="background:${c[0]};color:${c[1]}"><i style="background:${c[2]}"></i>${esc(t)}</span>`; };
const tit = o => esc(o.descripcion||o.equipo_nombre||'Sin descripción');
const estadoTxt = o => o.estado==='Bloqueada'?'En espera':(o.estado||'');
const folioDe = o => window.folioDe ? window.folioDe(o) : ('OT-'+o.id);
const valeTxt = v => window.valeVisible ? window.valeVisible(v.status) : (v.status||'');
const ordRow = (o,btn) => `<div class="hx-row" data-ot="${esc(o.id)}"><span class="hx-txt"><small>${esc(folioDe(o))} · ${o.estado==='Urgente'||o.prioridad==='Urgente'?'<em>URGENTE</em>':esc(o.prioridad||'')}</small><strong>${tit(o)}</strong></span>${btn||pill(estadoTxt(o))}</div>`;
const valeRow = v => `<div class="hx-row"><span class="hx-txt"><small>VH-${esc(v.folio)}</small><strong>${esc(v.purpose||v.area||'Vale')}</strong></span>${pill(valeTxt(v))}</div>`;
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
    html = `${head}<div class="hx-bigs"><button type="button" class="hx-big dark" data-hm-go="herramientas"><b>Nuevo vale de herramienta</b><span>Pide herramienta al cuarto de herramientas</span></button><button type="button" class="hx-big" data-hm-new="1"><b>Reportar falla / Crear orden de trabajo</b><span>Abre una orden para Mantenimiento</span></button></div>
    <div class="hx-kpis" style="--n:3">${kpi('Mis órdenes abiertas',open.length)}${kpi('Mis vales activos',loadingVales?'–':mv.length)}${kpi('Por confirmar recepción',loadingVales?'–':porConf)}</div>
    <div class="hx-two">${card('Mis órdenes','Ver todas','ordenes',lista.slice(0,5).map(o=>ordRow(o)).join('')||vacio('Sin órdenes abiertas.'))}${card('Mis vales','Ver mis vales','herramientas',loadingVales?vacio('Cargando vales…'):(mv.slice(0,5).map(valeRow).join('')||vacio('Sin vales activos.')))}</div>`;
  } else if(r==='tecnico'){
    const lista = [...open].sort(orden), sig = lista.find(o=>canStart(o)) || lista[0];
    const asignadas = open.filter(o=>o.tecnico_id===window.curUser?.id).length, prog = open.filter(o=>o.estado==='En progreso').length, hoy = open.filter(o=>day(o.fecha_programada)===now).length;
    const cargo = misVales();
    html = `${head}${sig?`<section class="hx-next"><small>SIGUIENTE ORDEN</small><h2>${tit(sig)}</h2><p>${esc(folioDe(sig))}${sig.equipo_nombre?' · '+esc(sig.equipo_nombre):''} · Planta ${esc(sig.planta||'2')} · Prioridad ${esc(sig.prioridad||'–')}</p><div class="hx-acts"><button type="button" class="hx-b" data-ot-start="${esc(sig.id)}">Iniciar</button><button type="button" class="hx-b ghost" data-ot="${esc(sig.id)}">Ver detalle</button></div></section>`:''}
    <div class="hx-kpis" style="--n:3">${kpi('Asignadas a mí',asignadas)}${kpi('En progreso',prog)}${kpi('Para hoy',hoy)}</div>
    <div class="hx-btns"><button type="button" class="hx-b" data-hm-go="bitacoras">Registrar bitácora</button><button type="button" class="hx-b" data-hm-go="herramientas">Pedir herramienta (vale)</button></div>
    <div class="hx-two">${card('Mis órdenes','Ver todas','ordenes',lista.slice(0,5).map(o=>ordRow(o)).join('')||vacio('Sin órdenes asignadas.'))}${card('Herramienta a mi cargo','Ver vales','herramientas',loadingVales?vacio('Cargando vales…'):(cargo.slice(0,4).map(valeRow).join('')||vacio('Sin herramienta a tu cargo.')))}</div>`;
  } else if(r==='admin'){
    const nombre = (window.curProf?.nombre||'').split(' ')[0]||'';
    const fecha = new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'});
    const lista = [...open].sort(orden);
    const aviso = window.espejoListo===false ? `<p class="ds-aviso">Para el folio OT-26Q4, el historial y los comentarios, corre database/espejo-diseno.sql después de access-and-tpm.sql.</p>` : '';
    html = `${aviso}<div class="ds-topbar"><div><p class="ds-date">${esc(fecha.charAt(0).toUpperCase()+fecha.slice(1))}</p><h1 class="ds-hola">Hola, ${esc(nombre)}</h1></div>
    <div class="ds-actions"><button type="button" class="ds-pill dark" data-hm-go="herramientas">Nuevo vale de herramienta</button><button type="button" class="ds-pill" data-hm-new="1">Crear orden de trabajo</button></div></div>
    <div class="ds-kpis">${kpi('Órdenes abiertas',open.length)}${kpi('Urgentes',open.filter(urg).length,'red')}${kpi('Vencidas',open.filter(venc).length,'red')}${kpi('Vales activos',loadingVales?'–':valesAbiertos().length)}</div>
    <div class="ds-cols">${card('Órdenes recientes','Ver todas','ordenes',lista.slice(0,4).map(o=>ordRow(o)).join('')||vacio('Sin órdenes abiertas.'))}${card('Vales de herramienta','Ver mis vales','herramientas',loadingVales?vacio('Cargando vales…'):(valesAbiertos().slice(0,4).map(valeRow).join('')||vacio('Sin vales activos.')))}</div>`;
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
function mostrarTecnicos(){
  current = 'tecnicos';
  const home = document.getElementById('sm-home');
  $$('#app [id^="tab-"]:not([id^="tab-btn"])').forEach(el=>{ if(el.parentElement?.classList.contains('main')){ el.classList.remove('panel-visible'); el.classList.add('panel-hidden'); } });
  home.style.display = '';
  const open = myOTs().filter(o=>!CLOSED.includes(o.estado));
  const carga = {};
  open.forEach(o=>{ if(o.tecnico_nombre) carga[o.tecnico_nombre]=(carga[o.tecnico_nombre]||0)+1; });
  const filas = Object.entries(carga).sort((a,b)=>b[1]-a[1]);
  const max = filas[0]?.[1]||1;
  home.innerHTML = `<div class="hx"><h1 class="ds-hola">Técnicos</h1>${card('Carga por técnico','','',filas.map(([n,c])=>`<div class="hx-carga"><div><span>${esc(n)}</span><span>${c} ${c===1?'orden':'órdenes'}</span></div><i><u style="width:${Math.round(c/max*100)}%"></u></i></div>`).join('')||vacio('Sin órdenes asignadas.'))}</div>`;
  renderNav();
}
function showHome(){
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
function decorarHeader(){
  const left = document.querySelector('#app .header-left');
  if(left && !left.querySelector('.ds-brand')){
    const b = document.createElement('div');
    b.className = 'ds-brand';
    const logo = left.querySelector('img');
    if(logo) b.appendChild(logo);
    else b.insertAdjacentHTML('afterbegin','<img src="samara-logo.png" alt="Samara" class="ds-logo">');
    b.insertAdjacentHTML('beforeend','<span class="ds-tag">FACILITIES</span>');
    left.prepend(b);
  }
  const right = document.querySelector('#app .header-right');
  if(right && !document.querySelector('.ds-nueva')){
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ds-nueva'; btn.textContent = '+ Nueva';
    btn.addEventListener('click', () => {
      if(['ingeniero','ehs'].includes(role())) go('ot-libre');
      else if(window.openNuevaOT) window.openNuevaOT();
    });
    right.prepend(btn);
  }
}
function activate(){
  active = true; document.body.classList.add('sm-on');
  decorarHeader();
  const main = $('#app .main');
  if(!document.getElementById('sm-home')){
    const home = document.createElement('div'); home.id = 'sm-home'; main.prepend(home);
    const title = document.createElement('span'); title.id = 'sm-title'; $('#app .header-left').appendChild(title);
  }
  if(window._equipmentDeepLinkActive){ current='escaner'; $('#sm-home').style.display='none'; renderNav(); }
  else if(window._agDeepLinkActive){ window.setTab('aguas-grises'); }
  else { filter='abiertas'; showHome(); }
  labelTables();
  document.documentElement.classList.remove('fdy-booting');
}
function deactivate(){
  active = false; current = 'inicio';
  ['sm-side','sm-bottom','sm-more'].forEach(id=>document.getElementById(id)?.remove());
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
wrap('setTab', t => { if(!active) return; current = t; const home=document.getElementById('sm-home'); if(home) home.style.display='none'; renderNav(); });
wrap('loadAll', () => { if(!active) return; renderNav(); if(current==='inicio') renderHome(); });
wrap('doLogout', deactivate);
setInterval(()=>{
  const ready = window.curProf && $('#app').style.display!=='none' && $('#main-nav .nav-btn');
  if(ready && !active) activate();
},250);

document.addEventListener('click', e => {
  if(e.target.id==='sm-more' || e.target.closest('[data-close]')){ closeMore(); return; }
  const ft = e.target.closest('[data-foot]');
  if(ft){ if(ft.dataset.foot==='account') window.toggleAccountMenu?.(); else window.toggleNotifPanel?.(); return; }
  if(e.target.closest('[data-side-more]')){ sideMore = !sideMore; renderNav(); return; }
  const nav = e.target.closest('[data-go]'); if(nav){ go(nav.dataset.go); return; }
  const hm = e.target.closest('#sm-home [data-hm-go],#sm-home [data-hm-new],#sm-home [data-ot-start]');
  if(hm){
    if(hm.dataset.hmGo) go(hm.dataset.hmGo);
    else if(hm.dataset.hmNew) window.openNuevaOT();
    else if(hm.dataset.otStart){ const o=(window.allOTs||[]).find(x=>String(x.id)===hm.dataset.otStart); if(o && window.iniciarOrdenDiseno) window.iniciarOrdenDiseno(o); else if(o) window.fdyDetalleOT?.(o.id); }
    return;
  }
  const fila = e.target.closest('#sm-home [data-ot]');
  if(fila && !e.target.closest('button')){ window.fdyDetalleOT?.(fila.dataset.ot); return; }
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
document.addEventListener('keydown', e => { if(e.key==='Escape') closeMore(); });
let pending = 0;
new MutationObserver(()=>{ if(!pending) pending=requestAnimationFrame(()=>{ pending=0; labelTables(); }); }).observe($('#app .main'),{childList:true,subtree:true});
})();
