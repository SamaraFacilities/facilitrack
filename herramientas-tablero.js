/* Tablero de herramienta prestada (Tool Room). Lee window.TOOLROOM_CORTE (herramientas-corte.js) y se dibuja dentro de la pestaña Herramientas. */
(() => {
'use strict';
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number(n).toLocaleString('es-MX');
const pct = (a, b) => b ? (a * 100 / b).toFixed(1).replace(/\.0$/, '') + '%' : '0%';
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fecha = iso => { const [y, m, d] = String(iso).split('-').map(Number); return `${d} ${MES[m - 1]} ${y}`; };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let el = null, D = null;
const F = { tipo: 'todas', zona: null, q: '', cats: false, disp: false, orden: 'uso' };

const zi = id => D.zonas.findIndex(z => z.id === id);
const val = (r, z) => z ? r.z[zi(z)] : r.z.reduce((a, b) => a + b, 0);
const okTipo = r => F.tipo === 'todas' || r.tipo === F.tipo;
const okQ = r => !F.q || norm(r.cat).includes(norm(F.q));

/* ---------- cálculos ---------- */
function totales() {
  const z = F.zona;
  const h = D.matriz.filter(r => r.tipo === 'herramienta').reduce((a, r) => a + val(r, z), 0);
  const b = D.matriz.filter(r => r.tipo === 'bateria').reduce((a, r) => a + val(r, z), 0);
  const inv = D.inventario.reduce((a, r) => a + (r.inv || 0), 0);
  const conInv = D.inventario.filter(r => r.inv != null).reduce((a, r) => a + r.prest, 0);
  const extra = z ? D.extras.filter(e => e.zona === z).reduce((a, e) => a + e.cant, 0) : D.extras.reduce((a, e) => a + e.cant, 0);
  const reng = z ? D.zonas[zi(z)].renglones : D.renglones;
  return { h, b, total: h + b, inv, conInv, disp: inv - conInv, extra, reng };
}
function porZona() {
  return D.zonas.map((zn, i) => {
    const h = D.matriz.filter(r => r.tipo === 'herramienta').reduce((a, r) => a + r.z[i], 0);
    const b = D.matriz.filter(r => r.tipo === 'bateria').reduce((a, r) => a + r.z[i], 0);
    return { ...zn, h, b, total: h + b };
  });
}
function estado(r) {
  if (r.inv == null) return r.prest ? ['sin', 'Sin inventario'] : ['sin', 'Sin cantidad'];
  if (r.disp < 0) return ['sobre', 'Sobreprestada'];
  if (r.disp === 0) return ['agot', r.prest ? 'Sin disponibles' : 'Sin existencia'];
  return ['ok', 'Disponible'];
}

/* ---------- piezas ---------- */
const kpi = (cls, lab, num, sub, extra = '') => `<div class="tbh-kpi ${cls}"${extra}><span>${lab}</span><b>${num}</b><small>${sub}</small></div>`;

function secKpis() {
  const t = totales(), zn = F.zona ? D.zonas[zi(F.zona)].nombre : null;
  return `<div class="tbh-kpis">
    ${kpi('dark', zn ? `Piezas prestadas · ${esc(zn)}` : 'Piezas prestadas', fmt(t.total), `${fmt(t.reng)} renglones de vale${t.extra ? ` · ${t.extra} extra` : ''}`)}
    ${kpi('', 'Herramientas', fmt(t.h), `${pct(t.h, t.total)} del total`)}
    ${kpi('', 'Baterías', fmt(t.b), `${pct(t.b, t.total)} del total`)}
    ${kpi('', 'Disponible en Tool Room', fmt(t.disp), `de ${fmt(t.inv)} en inventario · ${fmt(t.conInv)} prestadas`)}
  </div>`;
}

function secRevisar() {
  const items = [];
  if (!D.devoluciones) items.push(['info', 'ti-arrow-back-up', 'Sin devoluciones registradas', 'Todo lo entregado sigue fuera. No hay renglones de devolución en el registro.']);
  const sobre = D.inventario.filter(r => r.inv != null && r.disp < 0);
  if (sobre.length) items.push(['warn', 'ti-alert-triangle', `${sobre.length} ${sobre.length === 1 ? 'categoría prestada' : 'categorías prestadas'} por encima del inventario`,
    sobre.map(r => `${esc(r.cat)}: ${r.inv} en inventario, ${r.prest} prestadas (${r.disp})`).join(' · ') + '. Conviene revisar el listado de inventario.']);
  if (D.noFuncional.length) items.push(['warn', 'ti-tool', `${D.noFuncional.reduce((a, x) => a + x.cant, 0)} piezas no funcionales`,
    D.noFuncional.map(x => `${x.cant} ${esc(x.cat)} · ${esc(D.zonas[zi(x.zona)].nombre)}`).join(' · ') + '. Siguen contadas dentro del inventario.']);
  const sin = D.inventario.filter(r => r.inv == null && r.prest);
  const sinCant = D.inventario.filter(r => r.inv == null && !r.prest);
  if (sin.length || sinCant.length) items.push(['info', 'ti-list-search', 'Categorías sin inventario capturado',
    `${sin.length ? `${sin.map(r => `${esc(r.cat)} (${r.prest})`).join(', ')} están prestadas pero no aparecen en el listado; ` : ''}${sinCant.length ? `${sinCant.map(r => esc(r.cat)).join(' y ')} no tienen cantidad capturada. ` : ''}En ellas no se calcula disponible.`]);
  return `<section class="tbh-card tbh-review" aria-labelledby="tbh-t-rev"><div class="tbh-head"><h3 id="tbh-t-rev">Para revisar</h3><span class="tbh-count">${items.length}</span></div>
    <div class="tbh-review-grid">${items.map(([k, ic, t, d]) => `<div class="tbh-note ${k}"><i class="ti ${ic}" aria-hidden="true"></i><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div></section>`;
}

function secZonas() {
  const z = porZona(), max = Math.max(...z.map(x => x.total)), all = z.reduce((a, x) => a + x.total, 0);
  const rows = z.map(x => {
    const h = F.tipo === 'bateria' ? 0 : x.h, b = F.tipo === 'herramienta' ? 0 : x.b, tot = h + b;
    const on = F.zona === x.id;
    return `<button type="button" class="tbh-zrow${on ? ' on' : ''}${F.zona && !on ? ' dim' : ''}" data-bd="zona" data-v="${x.id}" aria-pressed="${on}" aria-label="${esc(x.nombre)}: ${tot} piezas">
      <span class="tbh-zname">${esc(x.nombre)}</span>
      <span class="tbh-zbar" aria-hidden="true"><i class="h" style="width:${h * 100 / max}%"></i><i class="b" style="width:${b * 100 / max}%"></i></span>
      <b class="tbh-znum">${tot}</b><small class="tbh-zpct">${pct(tot, F.tipo === 'todas' ? all : z.reduce((a, q) => a + (F.tipo === 'herramienta' ? q.h : q.b), 0))}</small></button>`;
  }).join('');
  return `<section class="tbh-card" aria-labelledby="tbh-t-zona"><div class="tbh-head"><h3 id="tbh-t-zona">Por zona</h3>
    <div class="tbh-legend"><span><i class="h"></i>Herramientas</span><span><i class="b"></i>Baterías</span></div></div>
    <div class="tbh-zlist">${rows}</div>
    <p class="tbh-note-s">Toca una zona para ver solo sus piezas${F.zona ? ' · <button type="button" class="tbh-link" data-bd="zona" data-v="">Quitar filtro</button>' : ''}</p></section>`;
}

function listaCats() {
  const rows = D.matriz.filter(r => okTipo(r) && okQ(r)).map(r => ({ r, v: val(r, F.zona) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v || a.r.cat.localeCompare(b.r.cat));
  return rows;
}
function secCats() {
  const rows = listaCats(), tot = rows.reduce((a, x) => a + x.v, 0), max = rows[0] ? rows[0].v : 1;
  const show = F.cats ? rows : rows.slice(0, 12);
  const body = show.length ? show.map(x => `<div class="tbh-crow" role="listitem"><span class="tbh-cname">${esc(x.r.cat)}</span>
      <span class="tbh-cbar" aria-hidden="true"><i class="${x.r.tipo === 'bateria' ? 'b' : 'h'}" style="width:${Math.max(2, x.v * 100 / max)}%"></i></span>
      <b>${x.v}</b><small>${pct(x.v, tot)} · ${x.r.tipo === 'bateria' ? 'batería' : 'herramienta'}</small></div>`).join('') : '<p class="tbh-empty">Ninguna categoría con piezas prestadas en esta selección.</p>';
  return `<section class="tbh-card" aria-labelledby="tbh-t-cat"><div class="tbh-head"><h3 id="tbh-t-cat">Por categoría</h3>
    <span class="tbh-sub-s">${rows.length} ${rows.length === 1 ? 'categoría' : 'categorías'} · ${fmt(tot)} piezas</span></div>
    <div class="tbh-clist" role="list">${body}</div>
    ${rows.length > 12 ? `<button type="button" class="tbh-more" data-bd="cats">${F.cats ? 'Ver solo las 12 más prestadas' : `Ver las ${rows.length} categorías`}</button>` : ''}
    <p class="tbh-note-s">El porcentaje es sobre las piezas de la selección${F.zona ? ` (${esc(D.zonas[zi(F.zona)].nombre)})` : ''}.</p></section>`;
}

function secDisp() {
  let rows = D.inventario.filter(r => okTipo(r) && okQ(r));
  const key = { uso: r => -(r.prest || 0), disp: r => (r.inv == null ? 9999 : r.disp), nombre: r => r.cat };
  rows = rows.slice().sort((a, b) => F.orden === 'nombre' ? a.cat.localeCompare(b.cat) : (key[F.orden](a) - key[F.orden](b)) || a.cat.localeCompare(b.cat));
  const show = F.disp ? rows : rows.slice(0, 10);
  const inv = rows.reduce((a, r) => a + (r.inv || 0), 0), pr = rows.reduce((a, r) => a + r.prest, 0), conInv = rows.filter(r => r.inv != null).reduce((a, r) => a + r.prest, 0), nf = rows.reduce((a, r) => a + r.nofunc, 0);
  const line = r => {
    const [k, tag] = estado(r), has = r.inv != null && r.inv > 0;
    const fill = has ? Math.min(100, r.prest * 100 / r.inv) : 0;
    return `<tr class="tbh-d-${k}"><th scope="row">${esc(r.cat)}</th>
      <td class="tbh-d-bar" aria-hidden="true"><span class="tbh-track">${has ? `<i style="width:${fill}%"></i>` : ''}</span></td>
      <td class="n">${r.inv == null ? '—' : r.inv}</td><td class="n">${r.prest}</td>
      <td class="n tbh-disp">${r.disp == null ? '—' : r.disp}</td><td class="n tbh-d-nf">${r.nofunc || '—'}</td>
      <td class="tbh-d-st"><span class="tbh-tag ${k}">${tag}</span></td></tr>`;
  };
  return `<section class="tbh-card" aria-labelledby="tbh-t-disp"><div class="tbh-head"><h3 id="tbh-t-disp">Disponible en Tool Room</h3>
    <label class="tbh-sort">Ordenar<select data-bd-sel="orden"><option value="uso"${F.orden === 'uso' ? ' selected' : ''}>Más prestadas</option><option value="disp"${F.orden === 'disp' ? ' selected' : ''}>Menos disponibles</option><option value="nombre"${F.orden === 'nombre' ? ' selected' : ''}>Nombre</option></select></label></div>
    <p class="tbh-lead">Disponible = inventario − prestado. En las categorías que sí están en el listado hay <b>${fmt(inv)}</b> piezas en inventario y <b>${fmt(conInv)}</b> prestadas, así que quedan <b>${fmt(inv - conInv)}</b>.</p>
    <div class="tbh-tablewrap"><table class="tbh-table tbh-dtable"><thead><tr><th>Categoría</th><th class="tbh-d-bar"><span class="sr">Uso del inventario</span></th><th class="n"><span class="l">Inventario</span><span class="s">Inv.</span></th><th class="n"><span class="l">Prestada</span><span class="s">Prest.</span></th><th class="n"><span class="l">Disponible</span><span class="s">Disp.</span></th><th class="n tbh-d-nf">No funcional</th><th class="tbh-d-st"><span class="sr">Estado</span></th></tr></thead>
    <tbody>${show.length ? show.map(line).join('') : '<tr><td colspan="7" class="tbh-empty">Sin resultados para la búsqueda.</td></tr>'}</tbody>
    <tfoot><tr><th scope="row">Total</th><td class="tbh-d-bar"></td><td class="n">${fmt(inv)}</td><td class="n">${fmt(pr)}</td><td class="n">${fmt(inv - conInv)}</td><td class="n tbh-d-nf">${nf || '—'}</td><td class="tbh-d-st"></td></tr></tfoot></table></div>
    ${rows.length > 10 ? `<button type="button" class="tbh-more" data-bd="disp">${F.disp ? 'Ver solo las primeras 10' : `Ver las ${rows.length} categorías`}</button>` : ''}
    <p class="tbh-note-s">El total de prestada incluye piezas de categorías sin inventario capturado; el de disponible solo resta lo prestado de categorías con inventario.</p></section>`;
}

function secMatriz() {
  const rows = D.matriz.filter(r => okTipo(r) && okQ(r));
  let maxCell = 1; D.matriz.forEach(r => r.z.forEach(v => { if (v > maxCell) maxCell = v; }));
  const zc = D.zonas.map(z => rows.reduce((a, r) => a + r.z[zi(z.id)], 0));
  const ex = rows.reduce((a, r) => a + r.extra, 0), all = zc.reduce((a, b) => a + b, 0);
  const cell = (v, i) => {
    const dim = F.zona && D.zonas[i].id !== F.zona ? ' dim' : '', on = F.zona && D.zonas[i].id === F.zona ? ' on' : '';
    if (!v) return `<td class="z zero${dim}${on}">—</td>`;
    const a = (0.1 + 0.78 * Math.sqrt(v / maxCell)).toFixed(2);
    return `<td class="z${dim}${on}"><span class="tbh-cell${a > 0.52 ? ' hot' : ''}" style="--a:${a}">${v}</span></td>`;
  };
  const head = D.zonas.map(z => `<th class="n${F.zona === z.id ? ' on' : ''}${F.zona && F.zona !== z.id ? ' dim' : ''}" title="${esc(z.nombre)}" scope="col">${z.corto}${z.nombre.includes('Millwork') ? '<small>Millwork</small>' : ''}</th>`).join('');
  return `<section class="tbh-card" aria-labelledby="tbh-t-mx"><div class="tbh-head"><h3 id="tbh-t-mx">Matriz: herramienta por zona</h3>
    <button type="button" class="tbh-btn" data-bd="csv"><i class="ti ti-download" aria-hidden="true"></i>Exportar CSV</button></div>
    <div class="tbh-tablewrap tbh-mx"><table class="tbh-table tbh-matrix"><thead><tr><th scope="col">Herramienta</th>${head}<th class="n" scope="col">Extra</th><th class="n" scope="col">Total</th></tr></thead>
    <tbody>${rows.length ? rows.map(r => `<tr><th scope="row"><span class="tbh-dot ${r.tipo === 'bateria' ? 'b' : 'h'}" aria-hidden="true"></span>${esc(r.cat)}</th>${r.z.map(cell).join('')}<td class="n x">${r.extra || '—'}</td><td class="n t">${val(r, null)}</td></tr>`).join('') : `<tr><td colspan="${D.zonas.length + 3}" class="tbh-empty">Sin resultados para la búsqueda.</td></tr>`}</tbody>
    <tfoot><tr><th scope="row">Total</th>${zc.map((v, i) => `<td class="n${F.zona === D.zonas[i].id ? ' on' : ''}${F.zona && F.zona !== D.zonas[i].id ? ' dim' : ''}">${v}</td>`).join('')}<td class="n">${ex}</td><td class="n t">${all}</td></tr></tfoot></table></div>
    <p class="tbh-note-s">${rows.length} renglones del catálogo del vale. Las piezas de solicitud extra ya están incluidas en la columna de su zona y en el total.</p></section>`;
}

function secExtras() {
  return `<section class="tbh-card" aria-labelledby="tbh-t-ex"><div class="tbh-head"><h3 id="tbh-t-ex">Solicitudes extra</h3><span class="tbh-count">${D.extras.length}</span></div>
    <div class="tbh-tablewrap"><table class="tbh-table"><thead><tr><th>Fila</th><th>Categoría</th><th class="n">Cant.</th><th>Fecha</th><th>Zona</th></tr></thead>
    <tbody>${D.extras.map(e => `<tr><td>${e.fila}</td><th scope="row">${esc(e.cat)}</th><td class="n">${e.cant}</td><td>${fecha(e.fecha)}</td><td>${esc(D.zonas[zi(e.zona)].nombre)}</td></tr>`).join('')}</tbody></table></div>
    <p class="tbh-note-s">El resto de los renglones (${D.kit.renglones}) son entrega de kit diario, con ${D.kit.piezas} piezas.</p></section>`;
}
function secDatos() {
  const f = [['Planta', D.planta], ['Área', D.area], ['Fecha de corte', fecha(D.fecha)], ['Turno', D.turno], ['Fuente', D.fuente], ['Devoluciones', `${D.devoluciones} registradas`]];
  return `<section class="tbh-card" aria-labelledby="tbh-t-dat"><div class="tbh-head"><h3 id="tbh-t-dat">Datos del corte</h3></div>
    <dl class="tbh-dl">${f.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
}

/* ---------- pantalla ---------- */
function filtros() {
  const T = [['todas', 'Todas'], ['herramienta', 'Herramientas'], ['bateria', 'Baterías']];
  return `<div class="tbh-filters" role="group" aria-label="Filtros del tablero">
    <div class="tbh-seg" role="group" aria-label="Tipo">${T.map(([k, l]) => `<button type="button" data-bd="tipo" data-v="${k}" aria-pressed="${F.tipo === k}">${l}</button>`).join('')}</div>
    <div class="tbh-chips" role="group" aria-label="Zona"><button type="button" data-bd="zona" data-v="" aria-pressed="${!F.zona}">Todas las zonas</button>${D.zonas.map(z => `<button type="button" data-bd="zona" data-v="${z.id}" aria-pressed="${F.zona === z.id}" title="${esc(z.nombre)}">${z.corto}</button>`).join('')}</div>
    <label class="tbh-search"><i class="ti ti-search" aria-hidden="true"></i><input type="search" data-bd-q placeholder="Buscar herramienta" value="${esc(F.q)}" autocomplete="off" aria-label="Buscar herramienta"></label></div>`;
}
function pintar() {
  const foco = document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute('data-bd-q');
  const pos = foco ? document.activeElement.selectionStart : 0;
  el.innerHTML = `<div class="tbh">
    <div class="tbh-top"><div><h3 class="tbh-title">Herramienta prestada</h3><p class="tbh-sub">${esc(D.planta)} · ${esc(D.area)} · corte ${fecha(D.fecha)} · turno ${esc(D.turno)}</p></div></div>
    ${filtros()}${secKpis()}${secRevisar()}
    <div class="tbh-cols"><div class="tbh-col-z">${secZonas()}</div><div class="tbh-col-c">${secCats()}</div></div>
    ${secDisp()}${secMatriz()}
    <div class="tbh-cols tbh-cols-eq">${secExtras()}${secDatos()}</div></div>`;
  if (foco) { const i = el.querySelector('[data-bd-q]'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) {} }
}

function csv() {
  const rows = D.matriz.filter(r => okTipo(r) && okQ(r));
  const q = v => '"' + String(v).replace(/"/g, '""') + '"';
  const out = [['Herramienta', 'Tipo', ...D.zonas.map(z => z.nombre), 'Extra', 'Total'].map(q).join(',')];
  rows.forEach(r => out.push([q(r.cat), q(r.tipo === 'bateria' ? 'Batería' : 'Herramienta'), ...r.z, r.extra, val(r, null)].join(',')));
  const blob = new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `tool-room-prestada-${D.fecha}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function onClick(e) {
  const b = e.target.closest('[data-bd]'); if (!b) return;
  const a = b.dataset.bd, v = b.dataset.v;
  if (a === 'tipo') F.tipo = v;
  else if (a === 'zona') F.zona = (v === '' || F.zona === v) ? null : v;
  else if (a === 'cats') F.cats = !F.cats;
  else if (a === 'disp') F.disp = !F.disp;
  else if (a === 'csv') { csv(); return; }
  pintar();
  const sel = `[data-bd="${a}"]${v !== undefined ? `[data-v="${v}"]` : ''}`;
  const again = el.querySelector(sel); if (again) again.focus({ preventScroll: true });
}
function montar(host) {
  D = window.TOOLROOM_CORTE; el = host;
  if (!D) { el.innerHTML = '<div class="tbh-card"><p class="tbh-empty">No hay un corte de Tool Room cargado.</p></div>'; return; }
  el.addEventListener('click', onClick);
  el.addEventListener('input', e => { if (e.target.hasAttribute('data-bd-q')) { F.q = e.target.value; pintar(); } });
  el.addEventListener('change', e => { if (e.target.dataset.bdSel === 'orden') { F.orden = e.target.value; pintar(); } });
  pintar();
}
window.herramientasTablero = { montar };
})();
