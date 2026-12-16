import {createRequire} from 'node:module';
import {writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const [kit,out,filter='.*']=process.argv.slice(2);
const {check,targetFor}=await import(pathToFileURL(resolve(kit,'check.mjs')));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
const shapes=['ellipse','triangle','line','brace','round-rect','diamond','hexagon','arrow','star','callout'];
const flows=['array','matrix','process','branch','cycle','hierarchy'];
for(const id of Object.keys(JSON.parse(readFileSync(resolve(kit,'targets.json')))).filter(k=>new RegExp(filter).test(k))){
 const [width,height]=targetFor(id).viewport,phone=width<700,key=id.replace('-phone','');
 const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone});
 try{
 page.setDefaultTimeout(3000);
 const origin=process.env.GRAPH_URL||'http://127.0.0.1:8312';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const graph={type:'diagram',kind:'graph',artboard:{width:800,height:480,heightUnits:74},
 nodes:[...[...'ABCDEF'].map((label,i)=>({id:label,label,x:[12,39,39,68,68,89][i],y:[39.72973,13.8,47,13.8,47,29.4][i],stroke:'#2563a6',fill:'#dcfce7',labelSize:18}))],
 edges:['AB','AC','BD','BE','CE','DF','EF'].map(e=>[...e]),edgeStyles:[3,7,2,6,1,4,3].map(v=>({label:String(v),labelSize:18,color:'#2563a6',direction:'forward'}))};
 if(['cell','range'].includes(key))Object.assign(graph,{nodes:[],edges:[],edgeStyles:[],shapes:[{type:'table',x:12,y:10,w:76,h:50,rows:[['A','B','C','D','E'],['1','2','3','4','5']],merges:[]}]});
 await page.addInitScript(({g,theme})=>Object.assign(localStorage,{'erdene-club:theme':theme,'erdene:site-language':'mn','erdene.graph-studio.v2':JSON.stringify(g)}),{g:graph,theme:process.env.GRAPH_THEME||'light'});
 await page.goto(origin+'/graph-studio.html?studio=graph');
 const w=page.locator('.gs-document:visible .gs-workspace'),canvas=w.locator('.gs-canvas'),panel=w.locator('.gs-properties-window');
 await canvas.waitFor();
 if(await page.locator('html').getAttribute('data-theme')!==(process.env.GRAPH_THEME||'light'))throw Error('Wrong theme');
 if(['vertex','multi'].includes(key)){
 await canvas.locator('[data-node=A]').click();
 if(key==='multi')await canvas.locator('[data-node=B]').click({modifiers:['Shift']});
 }else if(key==='edge')await canvas.locator('[data-edge-label="2"]').click();
 else if(['cell','range'].includes(key)){
 const cell=i=>canvas.locator('g[data-cell="1,'+i+'"] > rect').first();
 if(key==='range')await cell(1).click({position:{x:12,y:14}});
 const box=await cell(3).boundingBox();
 if(key==='range')await page.keyboard.down('Shift');
 await page.mouse.click(box.x+box.width*.3,box.y+box.height*.35);
 if(key==='range')await page.keyboard.up('Shift');
 await panel.locator('[data-table-selection]').filter({hasText:key==='range'?/B2\s*:\s*D2/:/D2/}).waitFor({state:'attached'});
 }else if(key!=='board'){
 const [cat,item]=key.startsWith('shape')?['shapes',shapes[+key.slice(5)]]:key.startsWith('flow')?['diagrams',flows[+key.slice(4)]]:key==='symbol'?['icons','play']:key==='rect'?['shapes','rect']:key==='text'?['text','text']:['charts',key==='pie'?key:'bar'];
 await w.locator('.gs-insert-launch').click();
 const dlg=page.locator('dialog.gs-insert-dialog');
 await dlg.locator('[data-insert-category="'+cat+'"]').click();
 await dlg.locator('[data-insert-item="'+item+'"]').click();
 await dlg.locator('.gs-insert-footer .gs-primary').click();
 if(['text','rect','line','brace','ellipse','triangle'].includes(item))await canvas.press('Enter');
 if(key==='barData')await panel.locator('.gs-series-more summary').first().click();
 }
 if(!await panel.isVisible())await w.locator('.gs-inspector-toggle').click();
 await page.waitForTimeout(320);
 const loc={inspector:panel,selection:panel.locator('.gs-ins-header>select'),value:panel.locator(key==='multi'?'[data-bulk-vertex-label]':key==='cell'?'input[data-field=value]':'[data-typography-text]').first(),size:panel.locator('[data-typography-bulk-size]'),tabs:panel.locator('.gs-table-range-actions')};
 for(const [i,axis] of ['x','y'].entries())loc[axis]=panel.locator('.gs-coordinates label :is(input,output)').nth(i);
 const report=await check(page,id,loc,out);
 const extra=await measureFields(panel,key,phone);
 writeFileSync(resolve(out,id,'additional.json'),JSON.stringify(extra,null,2));
 const fields=await panel.evaluate(p=>[...p.querySelectorAll('input,textarea,select,summary,button,output,h4,section,details,.gs-ins-body,.gs-ins-header,.gs-selection,.gs-table-range-actions,.gs-series-row')].filter(e=>e.checkVisibility()).map(e=>{let b=e.getBoundingClientRect();return [e.className||e.getAttribute('aria-label')||e.innerText.slice(0,25),...[b.x,b.y,b.width,b.height].map(Math.round)]}));
 writeFileSync(resolve(out,id,'fields.json'),JSON.stringify(fields));
 console.log(id,report.changed,Object.values(report.boxes).map(b=>b.delta?.map(Math.round).join(',')||'missing').join(' '));
 }catch(e){console.error(id,e.message.slice(0,300));process.exitCode=1}finally{await page.close()}
}
if(filter==='.*'||filter==='fields')await supplemental();
await browser.close();

async function supplemental(){
const p=await browser.newPage({viewport:{width:1363,height:936}});
p.setDefaultTimeout(5000);
const origin=process.env.GRAPH_URL||'http://127.0.0.1:8312',doc={type:'diagram',kind:'graph',nodes:[{id:'A',label:'A',x:12,y:12},{id:'B',label:'B',x:67,y:18}],edges:[['A','B']],shapes:[{type:'path',points:[{x:24,y:23},{x:20,y:46},{x:42,y:63}],closed:false},{type:'image',x:35,y:35,w:30,h:30,lockAspect:true,alt:'Бүдүүвч',src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='}],connectors:[{from:0,to:'A',direction:'forward',label:'Тийм'}]};
await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
await p.addInitScript(g=>Object.assign(localStorage,{'erdene-club:theme':'light','erdene:site-language':'mn','erdene.graph-studio.v2':JSON.stringify(g)}),doc);
await p.goto(origin+'/graph-studio.html?studio=graph');
const w=p.locator('.gs-workspace:visible'),picker=w.locator('.gs-ins-header>select');

for(const [id,s] of [['42-Pen','s0'],['43-Connector','c0'],['51-Image','s1'],['62-Layers','n0']]){
 await picker.selectOption(s,{timeout:3000});
 if(id==='62-Layers'&&!await w.locator('.gs-layers').evaluate(el=>el.open))await w.locator('.gs-layers > summary').click();
 await p.waitForTimeout(240);await p.screenshot({path:resolve(out,'fields',id+'.png')});
}
await picker.selectOption('c0');
await w.getByLabel('Зам',{exact:true}).selectOption('elbow');
const path=w.locator('.graph-connector-body');
if(!(await path.getAttribute('d')).includes(' L '))throw Error('Missing elbow route');
await w.getByLabel('Төгсгөл',{exact:true}).selectOption(JSON.stringify('B'));
await picker.selectOption('s0');
const details=w.locator('details[data-properties=shape]');
if(!await details.evaluate(e=>e.open))await details.locator('summary').click();
await w.getByLabel('Залгаа',{exact:true}).selectOption('bevel');
await w.getByLabel('Үзүүр',{exact:true}).selectOption('square');
const result=await p.evaluate(()=>JSON.parse(localStorage.getItem('erdene.graph-studio.v2')));
if(result.shapes[0].join!=='bevel'||result.shapes[0].cap!=='square'||result.connectors[0].to!=='B'||result.connectors[0].route!=='elbow')throw Error('Path or endpoint edit was lost');
console.log('PASS supplemental controls, elbow route, endpoint, join and cap');
await p.close();
}

// Supplemental measurements are independent of the kit verdict. The phone
// cell template labels the tab strip "value" in targets.json.
async function measureFields(panel,key,phone){
 const rows={};
 async function add(name,selector,ref,index=0){
   const field=panel.locator(selector).nth(index);
   const b=await field.count()?await field.boundingBox():null;
   const actual=b&&[b.x,b.y,b.width,b.height];
   const delta=b&&actual.map((n,i)=>n-ref[i]);
   rows[name]={ref,actual,delta,within1px:!!delta&&delta.every(n=>Math.abs(n)<=1)};
 }
 if(phone){
   if(key==='cell'){
     await add('tabs','.gs-table-range-actions',[16,428,358,42]);
     await add('cell','[data-field=value]',[16,511,175,42]);
   }
 }else{
   await add('picker','.gs-ins-header>select',[914,126,259,38]);
   if(key==='board')await add('height','.gs-board-dimensions input[type=number]:not([disabled])',[1049,267,124,34]);
   if(['vertex','edge','multi'].includes(key))await add('size','[data-typography-bulk-size]',[1092,key==='edge'?345:344,81,34]);
   if(['cell','range'].includes(key))await add('tabs','.gs-table-range-actions',[915,248,258,34]);
   if(key==='cell')await add('cell','input[data-field=value]',[915,367,258,34]);
   if(key==='text'){
     await add('text','[data-typography-text]',[915,249,258,75]);
     await add('size','[data-typography-size]',[1092,389,81,34]);
   }
   if(['bar','barData','pie'].includes(key)){
     for(let i=0;i<3;i++)for(const [j,[x,w]] of [[915,34],[957,99],[1064,67],[1139,34]].entries()){
       await add('category'+i+'-'+j,'.gs-series-row > input,.gs-series-row > details > summary',[x,271+46*i+(key==='barData'&&i>0?86:0),w,34],i*4+j);
     }
   }
   if(/^flow[01]$/.test(key))for(let i=0;i<2;i++)await add(['rows','columns'][i],'[data-table-count]',[915+i*134,268,124,34],i);
   if(/^flow[2-5]$|^shape9$/.test(key))for(let i=0;i<(key==='shape9'?1:3);i++)await add('text'+i,'[data-typography-text]',[942,251+46*i,231,34],i);
   if(/^shape[015678]$|^symbol$/.test(key)){
     await add('point','.gs-reference-path-points select',[915,246,258,34]);
     for(let i=0;i<2;i++)await add(['x','y'][i],'.gs-reference-path-points .gs-coordinates input',[915+134*i,314,124,34],i);
   }
   if(/^shape[234]$|^rect$/.test(key)){
     const line=/^shape[23]$/.test(key);
     for(let i=0;i<(line?4:2);i++)await add('coordinate'+i,'[data-shape-number] input',[915+134*(i%2),line?267+72*Math.floor(i/2):268,124,34],i);
   }
 }
 return rows;
}
