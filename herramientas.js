/* Tool custody: supervisors request categories; Facilities assigns individual assets. */
(() => {
'use strict';
let state, selected, busy=false, view='requests';
const root=()=>document.getElementById('tab-herramientas');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const type=id=>state.types.find(t=>t.id===id)?.name||'Herramienta';
const options=(rows,label='name')=>rows.map(x=>`<option value="${esc(x.id)}">${esc(x[label])}</option>`).join('');
const btn=(action,label,id='')=>`<button type="button" class="ht-button" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
const input=(name,label,type='text',required=true)=>`<label>${label}<input name="${name}" type="${type}" ${required?'required':''} maxlength="300"></label>`;
const date=()=>new Date().toLocaleDateString('en-CA');
const PILL={Entregado:'blue',Solicitado:'amber',Listo:'amber','En preparación':'amber','Pendiente por faltantes':'amber',Devuelto:'green',Cancelado:'gray'};
const pill=st=>`<span class="ht-pill ${PILL[st]||'gray'}"><i></i>${esc(st)}</span>`;
const form=(kind,body)=>`<form data-form="${kind}" class="ht-form ht-form-${kind}">${body}<button class="ht-button ht-primary">${({request:'Enviar solicitud',prepare:'Preparar carrito',assign:'Asignar unidad',deliver:'Registrar entrega',note:'Guardar observación',asset:'Registrar unidad',cart:'Registrar carrito',type:'Agregar tipo',asset_status:'Guardar estado'})[kind]||'Guardar'}</button></form>`;
function error(message){const el=root().querySelector('#ht-message');if(el){el.textContent=message;el.focus();}}
async function rpc(action,payload={}){const {data,error}=await db.rpc('tool_custody',{action,payload});if(error)throw new Error(error.message);return data;}
async function load(){state=await rpc('read');draw();}
window.renderHerramientas=async()=>{root().innerHTML='<div class="ht-shell">Cargando herramientas…</div>';try{await load();}catch(e){root().innerHTML=`<div class="ht-shell"><h2>Herramientas</h2><p role="alert">${esc(e.message)}</p>${btn('reload','Reintentar')}</div>`;}};
function draw(){
const admin=state.access==='facilities',viewer=state.access==='viewer';
const active=state.requests.filter(r=>!['Devuelto','Cancelado'].includes(r.status));
const venc=active.filter(r=>r.status==='Entregado'&&r.due<date()).length;
root().innerHTML=`<div class="ht-shell"><div class="ht-heading"><div><h2>Herramientas</h2><p class="ht-sub">Vales de herramienta, carritos y unidades en resguardo.</p></div><div class="ht-head-btns">${!viewer&&view!=='new'?`<button type="button" class="ht-button ht-primary" data-action="new">Solicitar herramientas</button>`:''}${btn('reload','Actualizar')}</div></div>
<div id="ht-message" role="alert" tabindex="-1"></div>
${view==='requests'?`<div class="ht-stats"><div><span>Vales abiertos</span><b>${active.length}</b></div><div><span>En uso</span><b>${active.filter(r=>r.status==='Entregado').length}</b></div><div><span>Vencidos</span><b class="${venc?'red':''}">${venc}</b></div>${admin||viewer?`<div><span>Disponibles</span><b>${state.assets.filter(a=>a.status==='Disponible').length}</b></div>`:''}</div>`:''}
<div class="ht-toolbar" role="tablist">${admin||viewer?btn('board','Tablero'):''}${btn('requests','Vales')}${!viewer?btn('new','Solicitar herramientas'):''}${admin||viewer?btn('inventory','Inventario y carritos'):''}</div>
<div id="ht-content">${view==='board'&&(admin||viewer)?'<div id="ht-board"></div>':view==='new'&&!viewer?requestForm():view==='inventory'&&(admin||viewer)?inventory(admin):requests(admin)}</div></div>`;
root().querySelectorAll('.ht-toolbar [data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===view)));
if(view==='board'&&(admin||viewer))window.herramientasTablero?.montar(root().querySelector('#ht-board'));
if(selected&&view==='requests')detail(selected);
}
function requestForm(){return `<section class="ht-card ht-new"><h3>Nuevo vale</h3><p class="ht-sub">Marca las herramientas que necesitas e indica cuántas de cada una.</p>${form('request',`<fieldset class="ht-wide ht-checklist"><legend>Checklist de herramientas</legend><p id="ht-selection-count" aria-live="polite">Ninguna herramienta seleccionada</p><div class="ht-check-grid">${state.types.map(t=>`<div class="ht-check-row"><label class="ht-check-label"><input type="checkbox" class="ht-tool-check" value="${esc(t.id)}"><span>${esc(t.name)}</span></label><label class="ht-check-quantity">Cantidad<input class="ht-tool-qty" type="number" min="1" max="100" value="1" required disabled aria-label="Cantidad de ${esc(t.name)}"></label></div>`).join('')}</div><div class="ht-other"><label>¿No está en la lista? Agrega otra herramienta<input id="ht-other-name" type="text" maxlength="100" placeholder="Ej. Pistola de calor" autocomplete="off"></label><label class="ht-check-quantity">Cantidad<input id="ht-other-qty" type="number" min="1" max="100" value="1" aria-label="Cantidad de la otra herramienta"></label><button type="button" class="ht-button" data-action="add-other">Agregar</button></div></fieldset>${input('area','Área / zona')}${input('needed','Fecha requerida','date')}${input('due','Devolución prevista','date')}${input('purpose','Trabajo a realizar')}`)}</section>`;}
function requests(admin){return `<div class="ht-columns"><section class="ht-card ht-list"><h3>Vales ${admin?'del equipo':'registrados'}</h3>${state.requests.length?state.requests.map(r=>`<button type="button" class="ht-request ${selected===r.id?'ht-selected':''}" data-action="select" data-id="${r.id}" aria-pressed="${selected===r.id}"><span class="ht-req-txt"><small>VH-${r.folio} · ${esc(r.area)}</small><strong>${esc(r.owner_name)}</strong><small>Requerido ${esc(r.needed)} · Devolución ${esc(r.due)}</small></span>${pill(r.status)}</button>`).join(''):'<p class="ht-sub">Aún no hay vales. Comienza con una solicitud por tipo de herramienta.</p>'}</section><section class="ht-card" id="ht-detail"><p class="ht-sub">Selecciona un vale para consultar su contenido y seguimiento.</p></section></div>`;}
function inventory(admin){return `<h3>Unidades en resguardo</h3><p>Cada unidad tiene un código único; registra baterías y cargadores por separado.</p><label>Buscar código, tipo, modelo o serie<input id="ht-search" type="search" placeholder="Buscar herramienta"></label><div class="ht-table-wrap"><table><thead><tr><th>Código</th><th>Tipo / modelo</th><th>Serie</th><th>Estado / ubicación</th><th></th></tr></thead><tbody>${state.assets.map(a=>`<tr data-search="${esc([a.code,type(a.type_id),a.brand,a.model,a.serial].join(' ').toLowerCase())}"><td>${esc(a.code)}</td><td>${esc(type(a.type_id))}<small>${esc(a.brand)} ${esc(a.model)}</small></td><td>${esc(a.serial)||'—'}</td><td>${esc(a.status)}<small>${esc(a.condition)} · ${esc(a.location)}</small></td><td>${admin&&!['Prestada','Reservada'].includes(a.status)?btn('edit-status','Cambiar estado',a.id):''}</td></tr>`).join('')}</tbody></table></div><div id="ht-status-form"></div>
${admin?`<details><summary>Registrar herramienta</summary>${form('asset',`${input('code','Código único visible')}<label>Tipo<select name="type_id" required>${options(state.types)}</select></label>${input('brand','Marca','text',false)}${input('model','Modelo','text',false)}${input('serial','Número de serie','text',false)}`)}</details><details><summary>Agregar tipo de herramienta</summary>${form('type',input('name','Nombre del tipo'))}</details>`:''}
<h3>Carritos</h3>${state.carts.map(c=>`<p><strong>${esc(c.code)}</strong> · ${esc(c.description)} · ${state.requests.some(r=>r.cart_id===c.id&&['En preparación','Listo','Entregado'].includes(r.status))?'Asignado':'Disponible'}</p>`).join('')||'<p>No hay carritos registrados.</p>'}${admin?`<details><summary>Registrar carrito</summary>${form('cart',`${input('code','Código del carrito')}${input('description','Descripción','text',false)}`)}</details>`:''}`;}
function detail(id){
const r=state.requests.find(r=>r.id===id);if(!r){selected=null;return;}
const admin=state.access==='facilities';
const allocations=state.allocations.filter(a=>a.request_id===id);
const lines=state.lines.filter(l=>l.request_id===id);
let controls='';
if(admin&&['Solicitado','Pendiente por faltantes','En preparación'].includes(r.status)){
 const carts=state.carts.filter(c=>!state.requests.some(x=>x.id!==id&&x.cart_id===c.id&&['En preparación','Listo','Entregado'].includes(x.status)));
 controls+=form('prepare',`<label>Carrito<select name="cart_id" required><option value="">Seleccionar carrito</option>${options(carts,'code')}</select></label>`);
 if(r.status==='En preparación'){
 const available=state.assets.filter(a=>a.status==='Disponible'&&lines.some(l=>l.type_id===a.type_id&&allocations.filter(x=>x.active&&x.type_id===l.type_id).length<l.qty));
 controls+=form('assign',`<label>Asignar unidad disponible<select name="asset_id" required><option value="">Seleccionar unidad</option>${available.map(a=>`<option value="${a.id}">${esc(a.code)} · ${esc(type(a.type_id))} · ${esc(a.brand)} ${esc(a.model)}</option>`).join('')}</select></label>`)+btn('ready','Marcar listo');
 }
 controls+=btn('shortage','Pendiente por faltantes');
}
if(admin&&r.status==='Listo')controls+=`<h4>Entrega y resguardo</h4>${form('deliver',`${input('receiver','Nombre de quien recibe')}${input('receipt','Referencia de acuse / vale firmado')}<p class="ht-wide">Registra el acuse obtenido al entregar físicamente el carrito.</p>`)}`;
if(state.access!=='viewer'&&['Solicitado','En preparación','Listo','Pendiente por faltantes'].includes(r.status))controls+=btn('cancel','Cancelar vale');
if(admin)controls+=form('note',input('note','Observación / faltante / daño'));
root().querySelector('#ht-detail').innerHTML=`<div class="ht-det-head"><div><small>VH-${r.folio}</small><h3>${esc(r.purpose)||'Vale de herramienta'}</h3></div>${pill(r.status)}</div><div class="ht-det-print">${btn('print','Imprimir vale')}</div><p class="ht-det-meta"><strong>Responsable:</strong> ${esc(r.owner_name)} · ${esc(r.area)}<br><strong>Carrito:</strong> ${esc(r.cart_code||state.carts.find(c=>c.id===r.cart_id)?.code||'Sin asignar')}</p>${r.receiver?`<p>Recibió: ${esc(r.receiver)} · Acuse: ${esc(r.receipt)}</p>`:''}<h4>Solicitado</h4>${lines.map(l=>`<div class="ht-line-row"><span>${esc(type(l.type_id))}</span><span>Pedidas <b>${l.qty}</b> · Asignadas <b>${allocations.filter(a=>a.active&&a.type_id===l.type_id).length}</b></span></div>`).join('')}
<h4>Unidades y devoluciones</h4>${allocations.filter(a=>a.active||a.returned_at).map(a=>`<div class="ht-unit"><b>${esc(a.code)}</b> · ${esc(a.brand)} ${esc(a.model)}<small>Serie: ${esc(a.serial)||'—'} · ${a.active?'Asignada':`Devuelta: ${esc(a.return_condition)}`}</small><span class="ht-unit-btns">${admin&&a.active&&r.status==='En preparación'?btn('unassign','Retirar',a.asset_id):''}${admin&&a.active&&r.status==='Entregado'?btn('return-ok','Recibir operativa',a.asset_id)+btn('return-damaged','Recibir dañada',a.asset_id):''}</span></div>`).join('')||'<p class="ht-sub">Sin unidades asignadas.</p>'}
${r.status==='Entregado'?'<p class="ht-sub">Las unidades no devueltas mantienen abierto el vale y permanecen a cargo del responsable.</p>':''}<div class="ht-controls">${controls}</div><details><summary>Historial del vale</summary>${state.events.filter(e=>e.request_id===id).map(e=>`<p>${esc(new Date(e.created_at).toLocaleString('es-MX'))} · ${esc(({request:'Solicitud',prepare:'Preparación',assign:'Asignación',unassign:'Retiro',ready:'Listo',shortage:'Faltantes',deliver:'Entrega',return:'Devolución',cancel:'Cancelación',note:'Observación'})[e.action]||e.action)}${e.detail.note?` · ${esc(e.detail.note)}`:''}</p>`).join('')}</details>`;
const cart=root().querySelector('[name=cart_id]');if(cart&&r.cart_id)cart.value=r.cart_id;
}
function printVale(){
 const r=state.requests.find(x=>x.id===selected);if(!r)return;
 const allocations=state.allocations.filter(x=>x.request_id===r.id&&(x.active||x.returned_at));
 const w=window.open('','_blank','width=850,height=700');if(!w){error('Permite ventanas emergentes para imprimir el vale.');return;}
 w.opener=null;
 w.onload=()=>{w.focus();w.print();};
 w.document.write(`<!doctype html><html lang="es"><head><title>Vale VH-${r.folio}</title><style>body{font:14px Arial;padding:30px;color:#222}table{width:100%;border-collapse:collapse}td,th{padding:10px;text-align:left;border:1px solid #ccc}h1{font-size:24px}.signature{margin-top:65px;display:flex;justify-content:space-between}@media print{button{display:none}}</style></head><body><h1>Samara Facilities · Vale VH-${r.folio}</h1><p>Estado: ${esc(r.status)}<br>Supervisor responsable: ${esc(r.owner_name)}<br>Área: ${esc(r.area)}<br>Carrito: ${esc(r.cart_code||state.carts.find(c=>c.id===r.cart_id)?.code||'Sin asignar')}<br>Fecha requerida: ${esc(r.needed)} · Devolución prevista: ${esc(r.due)}</p><p>Trabajo: ${esc(r.purpose)}</p><h2>Solicitud</h2><table><tr><th>Tipo</th><th>Cantidad</th></tr>${state.lines.filter(l=>l.request_id===r.id).map(l=>`<tr><td>${esc(type(l.type_id))}</td><td>${l.qty}</td></tr>`).join('')}</table><h2>Unidades asignadas</h2><table><tr><th>Código</th><th>Marca / modelo</th><th>Serie</th><th>Estado</th></tr>${allocations.map(x=>`<tr><td>${esc(x.code)}</td><td>${esc(x.brand)} ${esc(x.model)}</td><td>${esc(x.serial)}</td><td>${x.active?'Asignada':esc(x.return_condition)}</td></tr>`).join('')}</table><p>Recibió: ${esc(r.receiver||'________________')}<br>Referencia de acuse: ${esc(r.receipt||'________________')}</p><div class="signature"><span>Entrega Facilities: __________________</span><span>Recibe / firma: __________________</span></div><p>Verificar cantidades y condición al recibir y devolver las herramientas.</p></body></html>`);
 w.document.close();
}
async function mutate(action,payload){if(busy)return;busy=true;root().setAttribute('aria-busy','true');root().querySelectorAll('button').forEach(b=>b.disabled=true);try{await rpc(action,payload);await load();}catch(e){error(e.message);}finally{busy=false;root().removeAttribute('aria-busy');root().querySelectorAll('button').forEach(b=>b.disabled=false);}}
root().addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b||busy)return;const a=b.dataset.action,id=b.dataset.id;
 if(a==='print'){printVale();return;}
 if(a==='add-other'){agregarOtra();return;}
 if(a==='reload'){await window.renderHerramientas();return;}
 if(['board','requests','new','inventory'].includes(a)){view=a;draw();return;}
 if(a==='select'){selected=id;draw();return;}
 if(a==='edit-status'){const asset=state.assets.find(x=>x.id===id);root().querySelector('#ht-status-form').innerHTML=form('asset_status',`<input type="hidden" name="asset_id" value="${id}"><p>${esc(asset.code)}</p><label>Estado<select name="status"><option>Disponible</option><option>Reparación</option><option>Baja</option></select></label>${input('condition','Condición / motivo')}`);return;}
 if(['cancel','ready','shortage','unassign','return-ok','return-damaged'].includes(a)){
 if(['cancel','return-ok','return-damaged'].includes(a)&&!window.confirm(`¿Confirmar: ${b.textContent}?`))return;
 await mutate(a.startsWith('return-')?'return':a,{request_id:selected,asset_id:id||undefined,condition:a==='return-ok'?'Operativa':a==='return-damaged'?'Dañada':undefined});
 }
});
root().addEventListener('submit',async e=>{const f=e.target.closest('[data-form]');if(!f)return;e.preventDefault();const action=f.dataset.form;let payload=Object.fromEntries(new FormData(f));if(action==='request'){
 payload.lines=[...f.querySelectorAll('.ht-tool-check:checked')].map(check=>{const row=check.closest('.ht-check-row'),qty=Number(row.querySelector('.ht-tool-qty').value);return row.dataset.newName?{name:row.dataset.newName,qty}:{type_id:check.value,qty};});
 if(!payload.lines.length){error('Marca al menos una herramienta en el checklist.');return;}
 if(payload.due<payload.needed){error('La devolución debe ser posterior o igual a la fecha requerida.');return;}
 }else if(['prepare','assign','deliver','note'].includes(action))payload.request_id=selected;
 if(action==='request'){const previous=view;view='requests';await mutate(action,payload);if(root().querySelector('#ht-message')?.textContent)view=previous;}else await mutate(action,payload);
});
function contar(){const count=root().querySelectorAll('.ht-tool-check:checked').length;if(count&&root().querySelector('#ht-message').textContent==='Marca al menos una herramienta en el checklist.')root().querySelector('#ht-message').textContent='';root().querySelector('#ht-selection-count').textContent=count?`${count} tipo${count===1?'':'s'} de herramienta${count===1?'':'s'} seleccionado${count===1?'':'s'}`:'Ninguna herramienta seleccionada';}
// Herramienta que no está en la lista: se agrega como fila marcada; al enviar viaja por nombre y la base crea el tipo.
function agregarOtra(){const nameEl=root().querySelector('#ht-other-name'),qtyEl=root().querySelector('#ht-other-qty');const name=nameEl.value.trim().replace(/\s+/g,' ');const qty=Math.min(100,Math.max(1,Number(qtyEl.value)||1));if(!name){error('Escribe el nombre de la herramienta que quieres agregar.');nameEl.focus();return;}
 const key=name.toLowerCase();const t=state.types.find(x=>x.name.trim().toLowerCase()===key);
 let row=t?root().querySelector(`.ht-tool-check[value="${CSS.escape(t.id)}"]`)?.closest('.ht-check-row'):[...root().querySelectorAll('.ht-check-row[data-new-name]')].find(r=>r.dataset.newName.toLowerCase()===key);
 if(!row){root().querySelector('.ht-check-grid').insertAdjacentHTML('beforeend',`<div class="ht-check-row is-checked" data-new-name="${esc(name)}"><label class="ht-check-label"><input type="checkbox" class="ht-tool-check" value="" checked><span>${esc(name)} <em class="ht-new-tag">Nueva</em></span></label><label class="ht-check-quantity">Cantidad<input class="ht-tool-qty" type="number" min="1" max="100" value="${qty}" required aria-label="Cantidad de ${esc(name)}"></label></div>`);}
 else{const c=row.querySelector('.ht-tool-check');c.checked=true;row.classList.add('is-checked');const q=row.querySelector('.ht-tool-qty');q.disabled=false;q.value=qty;}
 nameEl.value='';qtyEl.value='1';if(root().querySelector('#ht-message').textContent==='Escribe el nombre de la herramienta que quieres agregar.')root().querySelector('#ht-message').textContent='';contar();nameEl.focus();}
root().addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='ht-other-name'||e.target.id==='ht-other-qty')){e.preventDefault();agregarOtra();}});
root().addEventListener('change',e=>{if(!e.target.matches('.ht-tool-check'))return;const row=e.target.closest('.ht-check-row');if(row.dataset.newName&&!e.target.checked){row.remove();contar();return;}row.querySelector('.ht-tool-qty').disabled=!e.target.checked;row.classList.toggle('is-checked',e.target.checked);contar();});
root().addEventListener('input',e=>{if(e.target.id==='ht-search'){const q=e.target.value.toLowerCase();root().querySelectorAll('[data-search]').forEach(row=>row.hidden=!row.dataset.search.includes(q));}});
})();
