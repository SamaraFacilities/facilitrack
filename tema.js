/* Tema claro / oscuro: se recuerda en este dispositivo y cambia con una animación circular desde el botón. */
(() => {
'use strict';
const KEY = 'samara-theme', root = document.documentElement;
const leer = () => { try{ return localStorage.getItem(KEY)==='dark' ? 'dark' : 'light'; }catch(e){ return 'light'; } };
function aplicar(modo){
  if(modo==='dark') root.setAttribute('data-theme','dark'); else root.removeAttribute('data-theme');
  try{ localStorage.setItem(KEY,modo); }catch(e){}
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', modo==='dark' ? '#0d0d0c' : '#111111');
  document.querySelectorAll('.tb-theme,[data-tema-toggle]').forEach(b => b.setAttribute('aria-pressed', String(modo==='dark')));
  document.querySelectorAll('.am-tema-label').forEach(x => x.textContent = modo==='dark' ? 'Modo claro' : 'Modo oscuro');
  document.querySelectorAll('.am-tema-ico').forEach(x => x.className = 'ti ' + (modo==='dark' ? 'ti-sun' : 'ti-moon') + ' am-tema-ico');
  window.dispatchEvent(new CustomEvent('samara-theme',{detail:modo}));
}
function cambiar(origen){
  const modo = root.getAttribute('data-theme')==='dark' ? 'light' : 'dark';
  const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!document.startViewTransition || reducir){ aplicar(modo); return; }
  const r = (origen||document.body).getBoundingClientRect();
  const x = r.left+r.width/2, y = r.top+r.height/2;
  const radio = Math.hypot(Math.max(x,innerWidth-x), Math.max(y,innerHeight-y));
  const t = document.startViewTransition(() => aplicar(modo));
  t.ready.then(() => {
    root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${radio}px at ${x}px ${y}px)`]},
      {duration:620,easing:'ease-in-out',pseudoElement:'::view-transition-new(root)'});
  }).catch(()=>{});
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tb="theme"],[data-tema-toggle]'); if(!b) return;
  e.preventDefault(); cambiar(b);
  const menu = b.closest('#account-menu'); if(menu) menu.style.display = 'none';
});
aplicar(leer());
window.samaraTema = { cambiar, aplicar, actual:()=>root.getAttribute('data-theme')==='dark'?'dark':'light' };
})();
