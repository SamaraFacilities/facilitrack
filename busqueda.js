/* Buscador de la barra superior (Ctrl/⌘ + K): secciones, órdenes y equipos. Solo lee lo que la app ya cargó. */
(() => {
'use strict';
const esc = v => String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let back = null, sel = 0, lista = [];

function resultados(q){
  const n = norm(q).trim(), out = [];
  const secs = (window.samaraNav?.items()||[]).filter(i => !n || norm(i.label).includes(n));
  secs.slice(0,n?5:20).forEach(i => out.push({grupo:'Secciones',icono:i.icon||'ti-circle',titulo:i.label,sub:'',ir:()=>window.samaraNav.go(i.key)}));
  if(n){
    const num = n.replace(/^#/,'');
    (window.allOTs||[]).filter(o => String(o.id)===num || norm([o.id,o.equipo_nombre,o.descripcion,o.tecnico_nombre,o.estado,o.tipo].join(' ')).includes(n))
      .sort((a,b)=>Number(b.id)-Number(a.id)).slice(0,6)
      .forEach(o => out.push({grupo:'Órdenes',icono:'ti-clipboard-list',titulo:`#${o.id} · ${o.equipo_nombre||'Sin equipo'}`,sub:`${o.estado||''}${o.tipo?' · '+o.tipo:''}${o.descripcion?' · '+String(o.descripcion).slice(0,60):''}`,
        ir:()=>{ if(window.fdyDetalleOT) window.fdyDetalleOT(String(o.id)); else window.samaraNav.go('ordenes'); }}));
    (window.allEqs||[]).filter(e => norm([e.codigo,e.nombre,e.area].join(' ')).includes(n)).slice(0,6)
      .forEach(e => out.push({grupo:'Equipos',icono:'ti-settings-2',titulo:`${e.codigo||''} ${e.nombre||''}`.trim(),sub:e.area||'',
        ir:()=>{ window.samaraNav.go('equipos'); setTimeout(()=>{ const i=document.getElementById('eqx-q'); if(i){ i.value=e.codigo||e.nombre||''; window.eqxFiltrar?.(); } },150); }}));
  }
  return out;
}
function pintar(){
  const q = back.querySelector('input').value;
  lista = resultados(q); sel = Math.min(sel,Math.max(0,lista.length-1));
  let g = '', html = '';
  lista.forEach((r,i) => {
    if(r.grupo!==g){ g = r.grupo; html += `<div class="bq-g">${esc(g)}</div>`; }
    html += `<button type="button" class="bq-r${i===sel?' on':''}" data-i="${i}"><i class="ti ${esc(r.icono)}" aria-hidden="true"></i><span><strong>${esc(r.titulo)}</strong>${r.sub?`<small>${esc(r.sub)}</small>`:''}</span></button>`;
  });
  back.querySelector('.bq-list').innerHTML = html || `<div class="bq-vacio">Sin resultados para “${esc(q)}”</div>`;
  back.querySelector('.bq-r.on')?.scrollIntoView({block:'nearest'});
}
function ir(i){ const r = lista[i]; if(!r) return; cerrar(); r.ir(); }
function abrir(){
  if(back) return;
  back = document.createElement('div'); back.className = 'bq-back'; back.id = 'bq';
  back.innerHTML = `<div class="bq-box" role="dialog" aria-modal="true" aria-label="Buscar"><div class="bq-in"><i class="ti ti-search" aria-hidden="true"></i><input type="text" placeholder="Buscar secciones, órdenes o equipos…" aria-label="Buscar" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="bq-list" role="listbox"></div></div>`;
  document.body.appendChild(back);
  const inp = back.querySelector('input'); sel = 0; pintar(); inp.focus();
  inp.addEventListener('input', () => { sel = 0; pintar(); });
  back.addEventListener('mousedown', e => { if(e.target===back) cerrar(); });
  back.querySelector('.bq-list').addEventListener('click', e => { const b = e.target.closest('.bq-r'); if(b) ir(+b.dataset.i); });
  back.querySelector('.bq-list').addEventListener('mousemove', e => { const b = e.target.closest('.bq-r'); if(b && +b.dataset.i!==sel){ sel = +b.dataset.i; back.querySelectorAll('.bq-r').forEach(x=>x.classList.toggle('on',+x.dataset.i===sel)); } });
}
function cerrar(){ back?.remove(); back = null; }
document.addEventListener('keydown', e => {
  if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='k' && document.getElementById('tb-bar')){ e.preventDefault(); back ? cerrar() : abrir(); return; }
  if(!back) return;
  if(e.key==='Escape'){ e.preventDefault(); cerrar(); }
  else if(e.key==='ArrowDown'){ e.preventDefault(); sel = Math.min(lista.length-1,sel+1); pintar(); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); sel = Math.max(0,sel-1); pintar(); }
  else if(e.key==='Enter'){ e.preventDefault(); ir(sel); }
});
document.addEventListener('click', e => {
  const o = e.target.closest('[data-bq-open]'); if(!o) return;
  const m = o.closest('#account-menu'); if(m) m.style.display = 'none';
  abrir();
});
window.samaraBuscar = { abrir, cerrar };
})();
