/* Reportes — rediseño: métricas por semana, KPI, gráfica de área, barras, horas por equipo y detalle por técnico.
   Solo lee allOTs / allEqs / allProfs (nada se escribe en la base). Reemplaza renderReportes y exportarReporte. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MS_DIA = 864e5;
const st = { metrica:'horas', semanas:12, tec:'' };
let actual = null, anchoPrevio = 0;

/* ── fechas (semana de lunes a domingo, hora local) ── */
const lunesDe = d => { const x=new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate()-((x.getDay()+6)%7)); return x; };
const sumaDias = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x; };
const dias = (a,b) => Math.round((Date.UTC(a.getFullYear(),a.getMonth(),a.getDate())-Date.UTC(b.getFullYear(),b.getMonth(),b.getDate()))/MS_DIA);
const corto = d => d.toLocaleDateString('es-MX',{day:'numeric',month:'short'}).replace('.','');
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const num = (v,dec=1) => Number(v).toLocaleString('es-MX',{maximumFractionDigits:dec});
const fmtMin = m => { m=Math.round(m||0); return `${Math.floor(m/60)}h ${m%60}m`; };
const pct = (a,b) => b ? a/b*100 : null;

/* ── métricas ── */
const M = {
  horas:{ tab:'Horas', titulo:'Horas registradas', sub:'Tiempo de las órdenes cerradas · línea punteada: preventivo', u:'h',
    v:w=>w.min/60, v2:w=>w.minPrev/60, nom2:'Preventivo', t:t=>t.min/60, suma:true, fmt:v=>num(v)+' h', etq:'Total · Horas registradas',
    k4:(t,c)=>({l:'Horas por persona', v:c.techs?num(t.min/60/c.techs/c.n)+' h':'–', s:'A la semana, en promedio'}) },
  ordenes:{ tab:'Órdenes', titulo:'Órdenes cerradas', sub:'Órdenes completadas · línea punteada: preventivas', u:'',
    v:w=>w.n, v2:w=>w.nPrev, nom2:'Preventivas', t:t=>t.n, suma:true, fmt:v=>num(v,0), etq:'Total · Órdenes cerradas',
    k4:(t,c)=>({l:'Órdenes por persona', v:c.techs?num(t.n/c.techs/c.n):'–', s:'A la semana, en promedio'}) },
  preventivo:{ tab:'Preventivo', titulo:'Parte de preventivo', sub:'Horas de preventivo entre el total de horas', u:'%',
    v:w=>pct(w.minPrev,w.min), t:t=>pct(t.minPrev,t.min), suma:false, fmt:v=>num(v,0)+'%', etq:'Total · Preventivo',
    k4:t=>({l:'Horas de correctivo', v:num((t.min-t.minPrev)/60)+' h', s:'Correctivo y otros, en el periodo'}) },
  atiempo:{ tab:'A tiempo', titulo:'Cierre a tiempo', sub:'Órdenes cerradas en la fecha programada o antes', u:'%',
    v:w=>pct(w.ok,w.den), t:t=>pct(t.ok,t.den), suma:false, fmt:v=>num(v,0)+'%', etq:'Total · A tiempo',
    k4:t=>({l:'Fuera de fecha', v:String(t.den-t.ok), s:`De ${t.den} con fecha programada`}) }
};

/* ── datos ── */
const completadas = (todas) => (window.allOTs||[]).filter(o => o.estado==='Completada' && o.fecha_cierre && !isNaN(new Date(o.fecha_cierre)) && (todas || !st.tec || o.tecnico_id===st.tec));
const vacio = () => ({n:0,min:0,minPrev:0,nPrev:0,ok:0,den:0});
const sumar = (a,w) => { a.n+=w.n; a.min+=w.min; a.minPrev+=w.minPrev; a.nPrev+=w.nPrev; a.ok+=w.ok; a.den+=w.den; return a; };
const semanaDe = (o,inicio) => Math.floor(dias(new Date(o.fecha_cierre),inicio)/7);

function agrupa(ots, inicio, n){
  const sem = Array.from({length:n},(_,i)=>({ini:sumaDias(inicio,i*7), ...vacio()}));
  ots.forEach(o => {
    const i = semanaDe(o,inicio); if(i<0 || i>=n) return;
    const w = sem[i], m = o.tiempo_minutos||0;
    w.n++; w.min+=m;
    if(o.tipo==='Preventivo'){ w.minPrev+=m; w.nPrev++; }
    const p = o.fecha_programada && window.fechaLocalOT ? window.fechaLocalOT(o.fecha_programada) : null;
    if(p && !isNaN(p)){ w.den++; if(new Date(o.fecha_cierre) <= new Date(p.getFullYear(),p.getMonth(),p.getDate(),23,59,59)) w.ok++; }
  });
  return sem;
}

function modelo(){
  const n = st.semanas, hoy = new Date();
  const inicio = sumaDias(lunesDe(hoy), -(n-1)*7);
  const todas = completadas();
  const sem = agrupa(todas, inicio, n), prev = agrupa(todas, sumaDias(inicio,-n*7), n);
  const ots = todas.filter(o => { const i = semanaDe(o,inicio); return i>=0 && i<n; });
  return { n, hoy, inicio, sem, tot:sem.reduce(sumar,vacio()), totPrev:prev.reduce(sumar,vacio()),
           ots, techs:new Set(ots.map(o=>o.tecnico_id).filter(Boolean)).size };
}

function delta(m,mo){
  const cur = m.t(mo.tot), pre = m.t(mo.totPrev);
  if(cur==null || pre==null) return null;
  if(m.suma){ if(!pre) return null; const d = Math.round((cur-pre)/pre*100); return (d>0?'↑ ':d<0?'↓ ':'')+Math.abs(d)+'%'; }
  const d = Math.round(cur-pre); return (d>0?'↑ ':d<0?'↓ ':'')+Math.abs(d)+' pts';
}

/* ── tarjetas de resumen ── */
function kpis(m,mo){
  const vals = mo.sem.map(m.v);
  let bi = -1; vals.forEach((v,i) => { if(v!=null && (bi<0 || v>vals[bi])) bi = i; });
  const mejor = bi>=0 && vals[bi]>0, d = delta(m,mo), t = m.t(mo.tot), ult = vals[mo.n-1];
  const k4 = m.k4(mo.tot,{techs:mo.techs,n:mo.n});
  return `<div class="rpx-kpis">
    <div class="rpx-kpi dark"><span>${m.etq}</span><b>${t==null?'–':m.fmt(t)}</b><small>${d?`<em>${d}</em> vs las ${mo.n} semanas anteriores`:'Sin periodo anterior para comparar'}</small></div>
    <div class="rpx-kpi"><span>Mejor semana</span><b>${mejor?m.fmt(vals[bi]):'–'}</b><small>${mejor?'Semana del '+corto(mo.sem[bi].ini):'Sin datos'}</small></div>
    <div class="rpx-kpi"><span>Esta semana</span><b>${ult==null?'–':m.fmt(ult)}</b><small>Semana del ${corto(mo.sem[mo.n-1].ini)} · en curso</small></div>
    <div class="rpx-kpi"><span>${k4.l}</span><b>${k4.v}</b><small>${k4.s}</small></div>
  </div>`;
}

/* ── gráficas (SVG a mano, sin librerías) ── */
function escala(max){
  if(!(max>0)) return {max:4,paso:1};
  const crudo = max/4, pot = Math.pow(10,Math.floor(Math.log10(crudo))), f = crudo/pot;
  const paso = (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*pot;
  return {max:paso*4,paso};
}
/* curva suave que no se pasa de los datos (spline monótona) */
function curva(p){
  const n = p.length; if(n<2) return '';
  const dx=[],m=[],t=[];
  for(let i=0;i<n-1;i++){ dx[i]=p[i+1][0]-p[i][0]; m[i]=(p[i+1][1]-p[i][1])/dx[i]; }
  t[0]=m[0]; t[n-1]=m[n-2];
  for(let i=1;i<n-1;i++) t[i] = m[i-1]*m[i]<=0 ? 0 : (m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){
    if(m[i]===0){ t[i]=0; t[i+1]=0; continue; }
    const a=t[i]/m[i], b=t[i+1]/m[i], s=a*a+b*b;
    if(s>9){ const k=3/Math.sqrt(s); t[i]=k*a*m[i]; t[i+1]=k*b*m[i]; }
  }
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for(let i=0;i<n-1;i++){
    const h = dx[i]/3;
    d += `C${(p[i][0]+h).toFixed(1)},${(p[i][1]+t[i]*h).toFixed(1)} ${(p[i+1][0]-h).toFixed(1)},${(p[i+1][1]-t[i+1]*h).toFixed(1)} ${p[i+1][0].toFixed(1)},${p[i+1][1].toFixed(1)}`;
  }
  return d;
}
const etiquetasX = (n,W,X,mo,H) => {
  const paso = n>1 ? Math.max(1,Math.ceil(62/Math.abs(X(1)-X(0)))) : 1; let s = '';
  for(let i=n-1;i>=0;i-=paso) s += `<text x="${X(i).toFixed(1)}" y="${H-8}" text-anchor="${i===n-1?'end':i===0?'start':'middle'}">${corto(mo.sem[i].ini)}</text>`;
  return s;
};
const tipHtml = (m,mo,v1,v2,i) => `<b>Semana del ${corto(mo.sem[i].ini)}</b><span>${m.titulo}: ${v1[i]==null?'–':m.fmt(v1[i])}</span>${v2?`<span class="d">${m.nom2}: ${m.fmt(v2[i])}</span>`:''}`;
function ponTip(el,tipEl,W,px,py,T){
  tipEl.hidden = false;
  const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
  tipEl.style.left = Math.max(0,Math.min(W-tw,px-tw/2))+'px';
  tipEl.style.top = (py-th-12<0 ? py+14 : py-th-12)+'px';
}

function dibujaArea(el,m,mo){
  const W = el.clientWidth; if(!W) return;
  const H = W<520?210:250, L=44, R=10, T=10, B=28, iw=W-L-R, ih=H-T-B, n=mo.n;
  const v1 = mo.sem.map(m.v), v2 = m.v2 ? mo.sem.map(m.v2) : null;
  const maxV = Math.max(0,...v1.filter(v=>v!=null),...(v2||[]).filter(v=>v!=null));
  const sc = m.suma ? escala(maxV) : {max:100,paso:25}, dec = sc.paso%1?1:0;
  const X = i => L+6+(iw-12)*(n===1?.5:i/(n-1)), Y = v => T+ih*(1-v/sc.max);
  let g = '';
  for(let k=0;k<=4;k++){ const v=sc.paso*k, y=Y(v); g += `<line x1="${L}" x2="${W-R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="gl"/><text x="${L-8}" y="${(y+4).toFixed(1)}" text-anchor="end">${num(v,dec)}${m.u}</text>`; }
  g += etiquetasX(n,W,X,mo,H);
  const tramos = vals => { const r=[]; let c=[]; vals.forEach((v,i)=>{ if(v==null){ if(c.length) r.push(c); c=[]; } else c.push([X(i),Y(v)]); }); if(c.length) r.push(c); return r; };
  let area='', l1='', l2='';
  tramos(v1).forEach(p => {
    if(p.length>1){ const d=curva(p); l1+=`<path d="${d}" class="ln"/>`; area+=`<path d="${d}L${p[p.length-1][0].toFixed(1)},${Y(0).toFixed(1)}L${p[0][0].toFixed(1)},${Y(0).toFixed(1)}Z" fill="url(#rpxg)"/>`; }
    else l1 += `<circle cx="${p[0][0].toFixed(1)}" cy="${p[0][1].toFixed(1)}" r="3.5" class="pt"/>`;
  });
  if(v2) tramos(v2).forEach(p => { if(p.length>1) l2+=`<path d="${curva(p)}" class="ln2"/>`; });
  const ult = v1[n-1], fin = ult==null ? '' : `<circle cx="${X(n-1).toFixed(1)}" cy="${Y(ult).toFixed(1)}" r="4" class="pt"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(m.titulo)} por semana"><defs><linearGradient id="rpxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1a18" stop-opacity=".12"/><stop offset="1" stop-color="#1a1a18" stop-opacity="0"/></linearGradient></defs>${g}${area}${l2}${l1}${fin}<line class="gd" y1="${T}" y2="${T+ih}" style="display:none"/><circle class="hd" r="5" style="display:none"/></svg><div class="rpx-tip" hidden></div>`;
  const tipEl = el.querySelector('.rpx-tip'), gd = el.querySelector('.gd'), hd = el.querySelector('.hd');
  const mostrar = ev => {
    const x = ev.clientX-el.getBoundingClientRect().left;
    const i = Math.max(0,Math.min(n-1,Math.round((x-L-6)/(iw-12)*(n-1)))), px = X(i), v = v1[i];
    gd.setAttribute('x1',px); gd.setAttribute('x2',px); gd.style.display='';
    if(v==null) hd.style.display='none'; else { hd.setAttribute('cx',px); hd.setAttribute('cy',Y(v)); hd.style.display=''; }
    tipEl.innerHTML = tipHtml(m,mo,v1,v2,i);
    ponTip(el,tipEl,W,px,v==null?T+10:Y(v),T);
  };
  el.onpointermove = mostrar; el.onpointerdown = mostrar;
  el.onpointerleave = e => { if(e.pointerType==='touch') return; gd.style.display='none'; hd.style.display='none'; tipEl.hidden=true; };
}

function dibujaBarras(el,m,mo){
  const W = el.clientWidth; if(!W) return;
  const H = W<520?210:250, L=38, R=4, T=10, B=28, iw=W-L-R, ih=H-T-B, n=mo.n;
  const v = mo.sem.map(m.v), maxV = Math.max(0,...v.filter(x=>x!=null));
  const sc = m.suma ? escala(maxV) : {max:100,paso:25};
  const Y = q => T+ih*(1-q/sc.max), slot = iw/n, bw = Math.min(30,slot*.62), cx = i => L+slot*i+slot/2;
  let g = '';
  [0,sc.max/2,sc.max].forEach(q => { const y=Y(q); g += `<line x1="${L}" x2="${W-R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="gl"/><text x="${L-8}" y="${(y+4).toFixed(1)}" text-anchor="end">${num(q,q%1?1:0)}${m.u}</text>`; });
  g += etiquetasX(n,W,cx,mo,H);
  let barras = '', zonas = '';
  v.forEach((q,i) => {
    if(q!=null && q>0){ const h=Math.max(2,Y(0)-Y(q)); barras += `<rect class="bar${i===n-1?' act':''}" data-i="${i}" x="${(cx(i)-bw/2).toFixed(1)}" y="${(Y(0)-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4"/>`; }
    zonas += `<rect class="zn" data-i="${i}" x="${(L+slot*i).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${ih}"/>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(m.titulo)}, una barra por semana">${g}${barras}${zonas}</svg><div class="rpx-tip" hidden></div>`;
  const tipEl = el.querySelector('.rpx-tip'), bs = [...el.querySelectorAll('.bar')];
  const quita = () => { bs.forEach(b => b.classList.remove('on')); tipEl.hidden = true; };
  const mostrar = ev => {
    const z = ev.target.closest?.('.zn'); if(!z) return;
    const i = +z.dataset.i; bs.forEach(b => b.classList.toggle('on', +b.dataset.i===i));
    tipEl.innerHTML = tipHtml(m,mo,v,null,i);
    ponTip(el,tipEl,W,cx(i),v[i]!=null&&v[i]>0?Y(v[i]):Y(0)-6,T);
  };
  el.onpointermove = mostrar; el.onpointerdown = mostrar;
  el.onpointerleave = e => { if(e.pointerType!=='touch') quita(); };
}

function drawCharts(){
  if(!actual) return;
  const a = $('rpx-area'), b = $('rpx-bars');
  if(a) dibujaArea(a,actual.m,actual.mo);
  if(b) dibujaBarras(b,actual.m,actual.mo);
}

/* ── horas por equipo ── */
function bloqueEquipos(ots){
  const mp = new Map();
  ots.forEach(o => {
    const k = o.equipo_id!=null ? o.equipo_id : (o.equipo_nombre||'?');
    const e = mp.get(k) || {nombre:o.equipo_nombre||'Sin equipo',n:0,min:0,prev:0};
    e.n++; e.min+=o.tiempo_minutos||0; if(o.tipo==='Preventivo') e.prev+=o.tiempo_minutos||0;
    mp.set(k,e);
  });
  const lista = [...mp.values()].sort((a,b)=>b.min-a.min||b.n-a.n).slice(0,8), max = lista.reduce((a,e)=>Math.max(a,e.min),0);
  return `<section class="rpx-card"><div class="rpx-ch"><div><h2>Horas por equipo</h2><p>Los equipos que más tiempo consumen en el periodo</p></div>
    <div class="rpx-lg"><span><i class="p"></i>Preventivo</span><span><i class="c"></i>Correctivo y otros</span></div></div>
    <ul class="rpx-eqs">${lista.map(e => {
      const corr = e.min-e.prev, pc = e.min?Math.round(corr/e.min*100):0;
      return `<li class="rpx-er"><div class="rpx-en"><strong>${esc(e.nombre)}</strong><small>${e.n} ${e.n===1?'orden':'órdenes'}${e.min?` · ${pc}% correctivo y otros`:''}</small></div>
        <div class="rpx-etrack" aria-hidden="true">${max?`<span class="p" style="width:${(e.prev/max*100).toFixed(1)}%"></span><span class="c" style="width:${(corr/max*100).toFixed(1)}%"></span>`:''}</div>
        <b>${e.min?num(e.min/60)+' h':'–'}</b></li>`;
    }).join('')}</ul></section>`;
}

/* ── detalle por técnico (el listado de actividades se arma al abrir) ── */
const grupoTec = ots => {
  const mp = new Map();
  ots.forEach(o => {
    const id = o.tecnico_id || '__none__', t = mp.get(id) || {id,nombre:o.tecnico_nombre||'Sin asignar',ots:[],min:0};
    t.ots.push(o); t.min+=o.tiempo_minutos||0; mp.set(id,t);
  });
  return [...mp.values()].sort((a,b)=>b.min-a.min);
};
const ini = n => (n||'??').split(' ').map(x=>x[0]).join('').slice(0,2).toUpperCase();
function bloqueTecnicos(ots){
  const lista = grupoTec(ots), max = lista.reduce((a,t)=>Math.max(a,t.min),0);
  return `<section class="rpx-card"><div class="rpx-ch"><div><h2>Por técnico</h2><p>Toca un nombre para ver sus actividades, día por día</p></div></div>
    <div class="rpx-tecs">${lista.map(t => {
      const p = (window.allProfs||[]).find(x=>x.id===t.id);
      return `<details class="rpx-t" data-id="${esc(t.id)}"><summary>
        <span class="rpx-av" aria-hidden="true">${esc(ini(t.nombre))}</span>
        <span class="rpx-tn"><strong>${esc(t.nombre)}</strong><small>${p?.username?'@'+esc(p.username):''}${p?.username&&p?.turno?' · ':''}${esc(p?.turno||'')}</small></span>
        <span class="rpx-tbar" aria-hidden="true"><i style="width:${max?(t.min/max*100).toFixed(1):0}%"></i></span>
        <span class="rpx-th"><b>${fmtMin(t.min)}</b><small>${t.ots.length} ${t.ots.length===1?'actividad':'actividades'}</small></span>
        <i class="ti ti-chevron-down rpx-chev" aria-hidden="true"></i></summary><div class="rpx-tb"></div></details>`;
    }).join('')}</div></section>`;
}
function detalleTec(t){
  const dias_ = new Map();
  [...t.ots].sort((a,b)=>new Date(b.fecha_cierre)-new Date(a.fecha_cierre)).forEach(o => {
    let k = new Date(o.fecha_cierre).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long',year:'numeric'}); k = k.charAt(0).toUpperCase()+k.slice(1);
    if(!dias_.has(k)) dias_.set(k,[]); dias_.get(k).push(o);
  });
  return [...dias_].map(([dia,lista]) => `<div class="rpx-dia"><div class="rpx-dh"><span>${esc(dia)}</span><span>${fmtMin(lista.reduce((s,o)=>s+(o.tiempo_minutos||0),0))} del día</span></div>
    ${lista.map(o => `<div class="rpx-ot"><div class="rpx-od"><strong>${esc(o.equipo_nombre||'–')}</strong><small>${esc(o.descripcion||'–')}</small></div>
      <div class="rpx-om">${window.badge?window.badge(o.tipo):esc(o.tipo||'')}<span>${fmtMin(o.tiempo_minutos)}</span><span>${new Date(o.fecha_cierre).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',hour12:false})}</span>
        <button type="button" class="rpx-cl" onclick="verReporteCL(${Number(o.id)})" title="Ver checklist" aria-label="Ver checklist"><i class="ti ti-clipboard-check" aria-hidden="true"></i></button></div></div>`).join('')}</div>`).join('');
}

/* ── página ── */
function opcionesTec(){
  const mp = new Map();
  completadas(true).forEach(o => { if(o.tecnico_id && !mp.has(o.tecnico_id)) mp.set(o.tecnico_id, o.tecnico_nombre || (window.allProfs||[]).find(p=>p.id===o.tecnico_id)?.nombre || 'Sin nombre'); });
  return [...mp].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'es')).map(([id,n]) => `<option value="${esc(id)}"${id===st.tec?' selected':''}>${esc(n)}</option>`).join('');
}
function cuerpo(m,mo){
  return `${kpis(m,mo)}
    <div class="rpx-charts">
      <section class="rpx-card"><div class="rpx-ch"><div><h2>${m.titulo}</h2><p>${m.sub}</p></div></div><div class="rpx-plot" id="rpx-area"></div></section>
      <section class="rpx-card"><div class="rpx-ch"><div><h2>Por semana</h2><p>Pasa el cursor o toca una barra</p></div></div><div class="rpx-plot" id="rpx-bars"></div></section>
    </div>${bloqueEquipos(mo.ots)}${bloqueTecnicos(mo.ots)}`;
}

function render(){
  const root = $('rpx-root'); if(!root) return;
  const abiertos = new Set([...root.querySelectorAll('details.rpx-t[open]')].map(d=>d.dataset.id));
  const m = M[st.metrica], mo = modelo();
  actual = {m,mo};
  root.innerHTML = `<div class="rpx">
    <div class="rpx-head"><div><h1 class="rpx-title">Reportes</h1><p class="rpx-sub">Cómo se convierte el tiempo del equipo en órdenes cerradas</p></div>
      <button type="button" class="rpx-export" data-x="csv"><i class="ti ti-download" aria-hidden="true"></i> Exportar CSV</button></div>
    <div class="rpx-bar">
      <div class="rpx-seg" role="group" aria-label="Métrica">${Object.entries(M).map(([k,x])=>`<button type="button" data-m="${k}" aria-pressed="${k===st.metrica}">${x.tab}</button>`).join('')}</div>
      <div class="rpx-right"><select class="rpx-sel" data-tec aria-label="Técnico"><option value="">Todo el equipo</option>${opcionesTec()}</select>
        <div class="rpx-seg" role="group" aria-label="Periodo">${[6,12].map(s=>`<button type="button" data-s="${s}" aria-pressed="${s===st.semanas}">${s} semanas</button>`).join('')}</div></div>
    </div>
    ${mo.tot.n ? cuerpo(m,mo) : `<div class="rpx-card rpx-vacio"><i class="ti ti-report-analytics" aria-hidden="true"></i><p>Sin órdenes cerradas en las últimas ${mo.n} semanas${st.tec?' de este técnico':''}.</p></div>`}
  </div>`;
  anchoPrevio = root.clientWidth;
  drawCharts();
  abiertos.forEach(id => { const d = [...root.querySelectorAll('details.rpx-t')].find(x=>x.dataset.id===id); if(d) d.open = true; });
}

/* ── CSV (mismo periodo que la pantalla) ── */
const csv = filas => filas.map(r => r.map(c => { const s = String(c==null?'':c); return /[",\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s; }).join(',')).join('\n');
function exportarReporte(){
  const mo = modelo(), filas = [['Técnico','Usuario','Fecha cierre','Equipo','Tipo','Descripción','Minutos','Horas']];
  [...mo.ots].sort((a,b)=>new Date(a.fecha_cierre)-new Date(b.fecha_cierre)).forEach(o => {
    const p = (window.allProfs||[]).find(x=>x.id===o.tecnico_id), min = o.tiempo_minutos||0;
    filas.push([o.tecnico_nombre||'–', p?.username||'–', new Date(o.fecha_cierre).toLocaleDateString('es-MX'), o.equipo_nombre||'–', o.tipo||'–', o.descripcion||'', min, (min/60).toFixed(2)]);
  });
  filas.push([],['RESUMEN POR TÉCNICO'],['Técnico','Órdenes','Horas']);
  grupoTec(mo.ots).forEach(t => filas.push([t.nombre,t.ots.length,(t.min/60).toFixed(1)]));
  filas.push([],['RESUMEN POR SEMANA'],['Semana del','Órdenes','Horas','Horas preventivo','% a tiempo']);
  mo.sem.forEach(w => filas.push([iso(w.ini),w.n,(w.min/60).toFixed(1),(w.minPrev/60).toFixed(1),w.den?Math.round(w.ok/w.den*100)+'%':'–']));
  const url = URL.createObjectURL(new Blob(['\uFEFF'+csv(filas)],{type:'text/csv;charset=utf-8;'}));
  const a = document.createElement('a'); a.href = url; a.download = `reporte_horas_${iso(mo.inicio)}_${iso(mo.hoy)}.csv`; a.click();
  URL.revokeObjectURL(url);
  if(window.toast) window.toast('✅ CSV exportado');
}

/* ── eventos ── */
const root = $('rpx-root');
if(root){
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return;
    if(b.dataset.m){ st.metrica = b.dataset.m; render(); }
    else if(b.dataset.s){ st.semanas = +b.dataset.s; render(); }
    else if(b.dataset.x==='csv') exportarReporte();
  });
  root.addEventListener('change', e => { if(e.target.matches('[data-tec]')){ st.tec = e.target.value; render(); } });
  root.addEventListener('toggle', e => {
    const d = e.target; if(!d.matches?.('details.rpx-t') || !d.open || d.dataset.ok) return;
    const t = grupoTec(actual.mo.ots).find(x => String(x.id)===d.dataset.id);
    if(t){ d.querySelector('.rpx-tb').innerHTML = detalleTec(t); d.dataset.ok = '1'; }
  }, true);
  /* al cambiar de ancho (o al mostrarse la pestaña) se vuelven a dibujar las gráficas */
  if(window.ResizeObserver) new ResizeObserver(() => {
    const w = root.clientWidth; if(w && Math.abs(w-anchoPrevio)>3){ anchoPrevio = w; drawCharts(); }
  }).observe(root);
  /* un toque fuera de la gráfica cierra la burbuja (en celular no hay "salir del cursor") */
  document.addEventListener('pointerdown', e => {
    if(!e.target.closest?.('.rpx-plot') && root.querySelector('.rpx-tip:not([hidden])')) drawCharts();
  });
}

window.renderReportes = render;
window.exportarReporte = exportarReporte;
})();
