const {chromium}=require('playwright');
const fs=require('node:fs');const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.setContent('<body class="app-simple"><div id="tab-herramientas"></div></body>');for(const m of fs.readFileSync('index.html','utf8').split('</head>')[0].matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi))await page.evaluate(css=>{const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);},m[1].replace(/@import[^;]+;/g,''));await page.addStyleTag({path:'herramientas.css'});await page.addStyleTag({path:'app-simple.css'});
await page.evaluate(()=>{
 window.calls=[];window.fixture={access:'supervisor',types:[{id:'type-1',name:'Taladro inalámbrico'},{id:'type-2',name:'Lijadora'}],assets:[],carts:[],requests:[],lines:[],allocations:[],events:[]};
 window.db={rpc:async(name,args)=>{calls.push(args);return {data:args.action==='read'?fixture:{ok:true},error:null};}};
});
await page.addScriptTag({path:'herramientas.js'});await page.evaluate(()=>renderHerramientas());
assert.equal(await page.getByText('Inventario y carritos',{exact:true}).count(),0);
await page.getByRole('button',{name:'Solicitar herramientas',exact:true}).click();
assert.equal(await page.locator('[name=model]').count(),0);
await page.locator('[name=area]').fill('Zona 4');await page.locator('[name=purpose]').fill('Ensamble');await page.locator('[name=needed]').fill('2026-11-26');await page.locator('[name=due]').fill('2026-11-27');await page.getByRole('button',{name:'Enviar solicitud',exact:true}).click();
assert.equal(await page.evaluate(()=>calls.some(x=>x.action==='request')),false);
assert.equal(await page.getByLabel('Cantidad de Taladro inalámbrico',{exact:true}).isDisabled(),true);
await page.getByRole('checkbox',{name:'Taladro inalámbrico',exact:true}).check();await page.getByLabel('Cantidad de Taladro inalámbrico',{exact:true}).fill('2');
await page.getByRole('checkbox',{name:'Lijadora',exact:true}).check();await page.getByLabel('Cantidad de Lijadora',{exact:true}).fill('3');await page.getByRole('checkbox',{name:'Lijadora',exact:true}).uncheck();
assert.equal(await page.getByLabel('Cantidad de Lijadora',{exact:true}).isDisabled(),true);
await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/tools-checklist.png',fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
await page.getByRole('button',{name:'Enviar solicitud',exact:true}).click();
assert.deepEqual(await page.evaluate(()=>calls.find(x=>x.action==='request').payload.lines),[{type_id:'type-1',qty:2}]);
await page.evaluate(()=>{fixture={access:'facilities',types:[{id:'type-1',name:'Taladro inalámbrico'}],assets:[{id:'asset-1',type_id:'type-1',code:'TAL-001',brand:'<img src=x onerror=alert(1)>',model:'M18',serial:'123',status:'Disponible',condition:'Operativa',location:'Resguardo Facilities'}],carts:[{id:'cart-1',code:'CAR-01'}],requests:[{id:'req-1',folio:1,owner_name:'Supervisor',status:'En preparación',cart_id:'cart-1',area:'Zona 4',purpose:'Ensamble',needed:'2026-11-26',due:'2026-11-27'}],lines:[{request_id:'req-1',type_id:'type-1',qty:2}],allocations:[],events:[]};});
await page.evaluate(()=>renderHerramientas());await page.getByRole('button',{name:/VH-1/}).click();await page.locator('[name=asset_id]').selectOption('asset-1');await page.locator('[data-form=assign] button').click();assert.equal(await page.evaluate(()=>calls.find(x=>x.action==='assign').payload.asset_id),'asset-1');
await page.getByRole('button',{name:'Inventario y carritos'}).click();assert.equal(await page.locator('img').count(),0);await page.locator('#ht-search').fill('zzz');assert.equal(await page.locator('tbody tr:visible').count(),0);await page.locator('#ht-search').fill('TAL');assert.equal(await page.locator('tbody tr:visible').count(),1);
await page.getByRole('button',{name:'Vales',exact:true}).click();await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
await page.screenshot({path:'/tmp/tools-mobile.png',fullPage:true});
assert.deepEqual(errors,[]);await browser.close();console.log('PASS: supervisor request by type, Facilities assignment, HTML escaping, inventory search, mobile width, no browser errors');
})().catch(e=>{console.error(e);process.exit(1)});
