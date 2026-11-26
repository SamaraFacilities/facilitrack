const {chromium}=require('playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 for(const role of ['admin','supervisor','supervisor_zona','tecnico','gerencia','ingeniero','ehs']){
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.abort());
 const html=fs.readFileSync('index.html','utf8');
 await page.setContent(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*>/gi,''));
 await page.addStyleTag({path:'samara-ui.css'});
 await page.evaluate(role=>{
  window.calls=[];window.curProf={nombre:'Luis Demo',rol:role,zona:'Zona 4'};window.curUser={id:'me'};
  window.allEqs=[{id:1,area:'Zona 4'},{id:2,area:'Zona 5'}];
  window.allOTs=[{id:1,equipo_id:1,equipo_nombre:'CNC',descripcion:'Revisar equipo',tecnico_id:'me',creado_por:'me',estado:'Urgente',fecha_programada:new Date().toLocaleDateString('en-CA')},{id:2,equipo_id:2,equipo_nombre:'Fuera de zona',tecnico_id:'other',creado_por:'other',estado:'Pendiente'}];
  window.badge=s=>`<span class="badge">${s}</span>`;
  window.setTab=t=>{calls.push(t);document.querySelectorAll('.main>[id^=tab-]').forEach(e=>{e.classList.toggle('panel-hidden',e.id!=='tab-'+t);e.classList.toggle('panel-visible',e.id==='tab-'+t)});};
  window.loadAll=async()=>{};window.doLogout=()=>{document.getElementById('app').style.display='none';window.curProf=null;};
  window.startScanner=()=>calls.push('scanner');window.suspendScanner=()=>{};window.openNuevaOT=()=>calls.push('create');
  document.getElementById('login-screen')?.remove();document.getElementById('app').style.display='block';
  const keys=['escaner','ordenes','cal-tecnico','inventario','bitacoras','equipos','reportes','ot-libre',...(['admin','supervisor','supervisor_zona','gerencia'].includes(role)?['herramientas']:[])];
  document.getElementById('main-nav').innerHTML=keys.map(k=>`<button class="nav-btn" id="nav-${k}" onclick="setTab('${k}');${k==='escaner'?'startScanner()':''}">${k}</button>`).join('');
 },role);
 await page.addScriptTag({path:'samara-ui.js'});await page.waitForSelector('#sm-home');
 assert.equal(await page.locator('.sm-ot').count(),['admin','supervisor','gerencia'].includes(role)?2:1);
 if(['ingeniero','ehs'].includes(role)){await page.locator('[data-home=solicitud]').click();assert.equal(await page.evaluate(()=>calls.at(-1)),'ot-libre');}
 else if(['admin','supervisor','supervisor_zona'].includes(role)){await page.locator('[data-home=nueva]').click();assert.equal(await page.evaluate(()=>calls.at(-1)),'create');}
 await page.locator('#sm-bottom [data-go=more]').click();
 if(['admin','supervisor','supervisor_zona','gerencia'].includes(role)){await page.locator('#sm-more [data-go=herramientas]').click();assert.equal(await page.evaluate(()=>calls.at(-1)),'herramientas');assert.equal(await page.locator('#sm-home').isVisible(),false);}
 else await page.keyboard.press('Escape');
 await page.locator('#sm-bottom [data-go=inicio]').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(role==='supervisor') await page.screenshot({path:'/tmp/redesign-mobile.png',fullPage:true});
 await page.setViewportSize({width:1280,height:900});assert.equal(await page.locator('#sm-side').isVisible(),true);assert.equal(await page.locator('#sm-bottom').isVisible(),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(role==='supervisor')await page.screenshot({path:'/tmp/redesign-desktop.png',fullPage:true});
 await page.evaluate(()=>doLogout());assert.equal(await page.locator('#sm-side').count(),0);assert.deepEqual(errors,[]);await page.close();
 }
 await browser.close();console.log('PASS: 7 roles, scoped home orders, request/create actions, tools navigation, desktop/mobile layout, logout');
})().catch(e=>{console.error(e);process.exit(1)});
