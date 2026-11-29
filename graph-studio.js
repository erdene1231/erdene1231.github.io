// The public workspace and the tutorial dialog edit the same diagram document.
import {edgeRoutes} from './graph-edge-routes.js?v=102';
import {graphPoint, settleGraph} from './graph-studio-layout.js?v=102';
import {validateExtendedBlock} from './tutorial-blocks.js?v=102';

const clone = value => structuredClone(value);
const bounded = p => Math.round(Math.min(95, Math.max(5,p))*100)/100;
const NS = 'http://www.w3.org/2000/svg';
function tag(name, cls, text) {
  const e = document.createElement(name);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function svg(name, attrs, text) {
  const el = document.createElementNS(NS,name);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  if (text !== undefined) el.textContent = text;
  return el;
}
function button(label, fn, cls='') {
  const el=tag('button',cls,label); el.type='button'; el.onclick=fn; return el;
}
function validate(b) {
  if (!b || b.type!=='diagram' || !['graph','tree'].includes(b.kind)) throw Error('Граф эсвэл модны JSON сонгоно уу.');
  validateExtendedBlock(b);
}
export function sampleGraph() {
  return {type:'diagram',kind:'graph',nodes:[
    {id:'0',label:'0',x:25,y:38},{id:'1',label:'1',x:50,y:23},
    {id:'2',label:'2',x:75,y:40},{id:'3',label:'3',x:59,y:73},
    {id:'4',label:'4',x:34,y:78}],edges:[['0','1'],['1','2'],['0','3'],['4','3']],
    edgeStyles:[{label:'2'},{label:'4'},{label:'7'},{label:'3'}]};
}
const short = (s,n) => [...s].length>n ? [...s].slice(0,n-1).join('')+'…' : s;
const modes={select:'Сонгох',node:'+ Орой',edge:'+ Ирмэг'};
const help={select:'Оройг чирж байрлуулна. Орой эсвэл ирмэг дээр дарж засна.',
  node:'Самбар дээр дарж орой нэмнэ. Гараас нэмэх бол самбарт Tab-аар очоод Enter дарна.',
  edge:'Холбох хоёр оройг дарааллаар нь сонгоно уу.'};

// Rounded node capsules stay compact with long source labels; full text remains in the inspector.
export function mountGraphStudio(host, original, {onChange, footer}={}) {
  validate(original);
  let graph=clone(original),selected=null,mode='select',first=null,gravity=false,drag=null;
  let past=[],future=[],lastField=null,lastTime=0,frame=0,disposed=false;
  const root=tag('section','gs-workspace');host.append(root);
  const bar=tag('div','gs-toolbar'),tools=tag('div','gs-tools'),history=tag('div','gs-tools');
  bar.setAttribute('aria-label','Граф зурах хэрэгслүүд');
  const grid=tag('div','gs-main'),drawing=tag('div','gs-drawing'),stage=svg('svg',{class:'gs-canvas',tabindex:'0',role:'group','aria-label':'Графын самбар'});
  const count=tag('span','gs-count'),aside=tag('aside','gs-inspector'),ins=tag('div','gs-ins-body'),picker=tag('select');
  picker.setAttribute('aria-label','Засах элемент');
  const rail=tag('div','gs-ins-header');rail.append(tag('small','gs-kicker','INSPECTOR'),tag('h2','','Тохиргоо'),picker);
  aside.append(rail,ins);drawing.append(stage,count);grid.append(drawing,aside);
  const status=tag('p','gs-status');status.setAttribute('role','status');
  const foot=tag('div','gs-foot');foot.append(status);if(footer)foot.append(footer);
  root.append(bar,grid,foot);
  const buttons={};
  for(const [id,title] of Object.entries(modes)){buttons[id]=button(title,()=>choose(id));tools.append(buttons[id]);}
  const grav=button('Gravity',()=>{gravity=!gravity;grav.setAttribute('aria-pressed',String(gravity));if(gravity){record();relax();commit();}say(gravity?'Gravity асаалттай. Орой, ирмэг өөрчлөгдөхөд байрлал автоматаар таарна.':'Gravity унтарлаа. Байрлалаа гараар өөрчилнө үү.');});
  grav.setAttribute('aria-pressed','false');grav.title='Давхцал, огтлолцлыг багасгаж автоматаар байрлуулах';tools.append(grav);
  const back=button('↶',()=>travel(false)),forward=button('↷',()=>travel(true));
  back.setAttribute('aria-label','Буцаах');forward.setAttribute('aria-label','Сэргээх');history.append(back,forward);bar.append(tools,history);
  function say(s){status.textContent=s;}
  function choose(m){mode=m;first=null;for(const [k,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(k===m));stage.dataset.mode=m;say(help[m]);paint();}
  function record(field=null) {
    const now=Date.now();if(!field||field!==lastField||now-lastTime>1200){past.push(clone(graph));if(past.length>40)past.shift();}
    lastTime=now;lastField=field;future=[];updateHistory();
  }
  function updateHistory(){back.disabled=!past.length;forward.disabled=!future.length;}
  function commit(){updateHistory();paint();onChange?.(clone(graph));}
  function travel(isForward){const src=isForward?future:past,dst=isForward?past:future;if(!src.length)return;
    dst.push(clone(graph));graph=src.pop();lastField=null;selected=null;first=null;inspect();commit();say(isForward?'Өөрчлөлтийг сэргээлээ.':'Өмнөх төлөвт буцаалаа.');}
  function extents(){return {w:stage.clientWidth||640,h:stage.clientHeight||460};}
  function relax(pin=null){const {w,h}=extents();const pts=settleGraph(graph,w,h,pin);pts.forEach((p,i)=>Object.assign(graph.nodes[i],{x:bounded(p.x),y:bounded(p.y)}));}
  function newNode(x,y) {
    if(graph.nodes.length>=30){say('Нэг графд 30 хүртэл орой нэмж болно.');return;}
    record();let i=0;while(graph.nodes.some(n=>n.id===String(i)))i++;
    const id=String(i);graph.nodes.push({id,label:id,x:bounded(x),y:bounded(y)});
    if(gravity)relax(id);selected={type:'node',id};inspect();commit();say('Орой '+id+' нэмэгдлээ.');
  }
  function connect(id) {
    if(first===null){first=id;say('Эхний орой: '+id+'. Одоо төгсгөлийн оройг сонгоно уу.');paint();return;}
    if(graph.edges.length>=100){first=null;paint();say('Нэг графд 100 хүртэл ирмэг нэмж болно.');return;}
    record();const from=first;first=null;graph.edges.push([from,id]);if(gravity)relax();
    selected={type:'edge',i:graph.edges.length-1};inspect();commit();say(from+' → '+id+' ирмэг нэмэгдлээ.');
  }
  function removeSelected(){
    if(!selected)return;
    if(selected.type==='node'&&graph.nodes.length===1){say('Графд дор хаяж нэг орой үлдээнэ.');return;}
    record();
    if(selected.type==='node'){
      const id=selected.id;graph.nodes=graph.nodes.filter(n=>n.id!==id);
      for(let i=graph.edges.length-1;i>=0;i--)if(graph.edges[i].includes(id)){graph.edges.splice(i,1);graph.edgeStyles?.splice(i,1);}
      if(graph.highlights)graph.highlights=graph.highlights.filter(h=>h!==id);
    }else {graph.edges.splice(selected.i,1);graph.edgeStyles?.splice(selected.i,1);}
    selected=null;first=null;if(gravity)relax();inspect();commit();say('Устгалаа. Буцаах товчоор сэргээж болно.');
  }
  function select(s){selected=s;inspect();paint();}
  function edgeStyle(i){graph.edgeStyles??=[];while(graph.edgeStyles.length<=i)graph.edgeStyles.push({});return graph.edgeStyles[i];}
  function inspect(){
    picker.replaceChildren(new Option('Ерөнхий тохиргоо',''));
    graph.nodes.forEach((n,i)=>picker.add(new Option('Орой · '+short(n.label,32),'n'+i)));
    graph.edges.forEach(([a,b],i)=>picker.add(new Option('Ирмэг · '+a+(graph.directed?' → ':' — ')+b,'e'+i)));
    picker.value=selected?(selected.type==='node'?'n'+graph.nodes.findIndex(n=>n.id===selected.id):'e'+selected.i):'';
    ins.replaceChildren();
    const sw=tag('label','gs-switch');const dir=tag('input');dir.type='checkbox';dir.checked=!!graph.directed;
    dir.onchange=()=>{record();graph.directed=dir.checked;inspect();commit();};sw.append(dir,tag('span','','Чиглэлтэй граф'));ins.append(sw);
    const field=(title,value,set,{type='text',max=100}={})=>{
      const lab=tag('label','gs-field',title),input=tag('input');input.type=type;input.value=value??'';input.maxLength=max;
      input.oninput=()=>{record(input);set(input.value);commit();};lab.append(input);ins.append(lab);return input;
    };
    const color=(title,value,defaultColor,set)=>{
      const row=tag('div','gs-color'),lab=tag('label','gs-field',title),swatch=tag('input');
      swatch.type='color';swatch.value=value||defaultColor;const hex=tag('input');hex.type='text';hex.maxLength=7;hex.value=swatch.value;hex.setAttribute('aria-label',title+' HEX');
      const apply=v=>{record(hex);set(v);swatch.value=v||defaultColor;hex.value=swatch.value;hex.setCustomValidity('');commit();};
      swatch.oninput=()=>apply(swatch.value);hex.onchange=()=>{if(/^#[a-f\d]{6}$/i.test(hex.value))apply(hex.value);else {hex.value=swatch.value;say('Өнгөө #RRGGBB хэлбэрээр оруулна уу.');}};
      const reset=button('↺',()=>apply(undefined));reset.setAttribute('aria-label',title+' анхны өнгө');lab.append(swatch);row.append(lab,hex,reset);ins.append(row);
    };
    const title=s=>ins.append(tag('h3','',s));
    if(!selected){title('Граф зурах');ins.append(tag('p','gs-muted','Орой нэмж, хоёр оройг ирмэгээр холбоно. Засах элементээ самбараас эсвэл дээрх жагсаалтаас сонгоорой.'),tag('p','gs-muted','Gravity нь давхцлыг багасгана. Зарим графыг огтлолцолгүй зурах боломжгүй.'));return;}
    if(selected.type==='node'){
      const n=graph.nodes.find(n=>n.id===selected.id);
      title('Орой · '+n.id);field('Оройн текст',n.label,v=>{n.label=v;picker.selectedOptions[0].textContent='Орой · '+short(v,32);},{max:500});
      color('Оройн өнгө',n.color,'#e9f0f6',v=>setKey(n,'color',v));
      color('Текстийн өнгө',n.textColor,'#152132',v=>setKey(n,'textColor',v));
      field('Гаднах тэмдэглэгээ',n.annotation,v=>setKey(n,'annotation',v||undefined));
      color('Тэмдэглэгээний өнгө',n.annotationColor,'#9fcad8',v=>setKey(n,'annotationColor',v));
      ins.append(tag('small','gs-muted','Оройг сумтай товчоор нарийн зөөнө. Тэмдэглэгээг самбар дээр чирж байрлуулж болно.'));
    }else {
      const i=selected.i,s=graph.edgeStyles?.[i]||{},[a,b]=graph.edges[i];title(a+(graph.directed?' → ':' — ')+b);
      field('Жин / ирмэгийн текст',s.label,v=>setKey(edgeStyle(i),'label',v||undefined));color('Ирмэгийн өнгө',s.color,'#91a8be',v=>setKey(edgeStyle(i),'color',v));
      ins.append(tag('small','gs-muted','Ирмэгийн бичгийг чирж байрлуулж болно.'));
    }
    const remove=button(selected.type==='node'?'Орой устгах':'Ирмэг устгах',removeSelected,'gs-danger');
    remove.disabled=selected.type==='node'&&graph.nodes.length===1;ins.append(remove);
  }
  function setKey(obj,key,value){if(value===undefined)delete obj[key];else obj[key]=value;}
  picker.onchange=()=>{const v=picker.value;select(v?(v[0]==='n'?{type:'node',id:graph.nodes[+v.slice(1)].id}:{type:'edge',i:+v.slice(1)}):null);};
  function paint(){
    if(disposed)return;
    const {w,h}=extents();const pts=graph.nodes.map((n,i)=>{const p=graphPoint(n,i,graph.nodes.length),label=short(n.label,14);
      return {x:p.x*w/100,y:p.y*h/100,rx:Math.max(18,Math.min(80,7.2*[...label].length/2+10)),label};});
    const content=document.createDocumentFragment(),labels=document.createDocumentFragment(),nodeLayer=document.createDocumentFragment();
    const tip=(parent,label)=>parent.append(svg('title',{},label));
    function textLabel(layer,text,x,y,color,attrs={}){
      const t=svg('text',{x:Math.max(7,Math.min(w-7,x)),y:Math.max(8,Math.min(h-8,y)),class:'gs-label',fill:color,'text-anchor':'middle','dominant-baseline':'central',...attrs},short(text,35));tip(t,text);layer.append(t);return t;
    }
    edgeRoutes(graph,pts).forEach((route,i)=>{
      const s=graph.edgeStyles?.[i]||{},active=selected?.type==='edge'&&selected.i===i;
      const g=svg('g',{'data-edge':i,class:'gs-edge'+(active?' gs-active':'')});tip(g,graph.edges[i].join(graph.directed?' → ':' — ')+(s.label?' : '+s.label:''));
      const shade=s.color||'#91a8be';g.append(svg('path',{d:route.d,class:'gs-edge-hit'}),svg('path',{d:route.d,class:'gs-edge-line',stroke:shade}));
      if(graph.directed){const {x,y}=route.tip;g.append(svg('path',{d:'M 0 0 L -9 -4 L -9 4 Z',transform:`translate(${x} ${y}) rotate(${route.angle*180/Math.PI})`,fill:shade}));}content.append(g);
      if(s.label)textLabel(labels,s.label,route.x+(s.labelDx||0),route.y+(s.labelDy??-9),s.color||'#dae5ee',{'data-edge-label':i});
    });
    graph.nodes.forEach((n,i)=>{
      const p=pts[i],active=selected?.type==='node'&&selected.id===n.id||first===n.id;
      const g=svg('g',{'data-node':n.id,class:'gs-node'+(active?' gs-active':''),transform:`translate(${p.x} ${p.y})`});tip(g,n.label);
      g.append(svg('rect',{x:-p.rx,y:-18,width:p.rx*2,height:36,rx:18,fill:n.color||'#e9f0f6'}),svg('text',{'text-anchor':'middle','dominant-baseline':'central',fill:n.textColor||'#152132'},p.label));
      nodeLayer.append(g);if(n.annotation)textLabel(labels,n.annotation,p.x+(n.annotationDx||0),p.y+(n.annotationDy??-35),n.annotationColor||'#9fcad8',{'data-note':n.id});
    });
    stage.replaceChildren(content,nodeLayer,labels);
    count.textContent=graph.nodes.length+' орой · '+graph.edges.length+' ирмэг';
  }
  const xy=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height};};
  const found=(e,attr)=>e.target.closest('['+attr+']')?.getAttribute(attr)??null;
  stage.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;const p=xy(e),id=found(e,'data-node'),note=found(e,'data-note'),line=found(e,'data-edge'),edgeLabel=found(e,'data-edge-label');
    stage.focus({preventScroll:true});
    if(mode==='edge'){if(id!==null)connect(id);else say('Ирмэгийн үзүүр болох орой дээр дарна уу.');return;}
    if(mode==='node'){if(id===null&&note===null&&line===null&&edgeLabel===null)newNode(p.x/p.w*100,p.y/p.h*100);else say('Шинэ орой нэмэхдээ самбарын сул хэсэгт дарна уу.');return;}
    const pick=id??note;
    if(pick!==null)select({type:'node',id:pick});else if(line!==null||edgeLabel!==null)select({type:'edge',i:Number(line??edgeLabel)});else select(null);
    if(pick===null&&edgeLabel===null)return;
    const n=pick===null?null:graph.nodes.find(n=>n.id===pick),s=graph.edgeStyles?.[Number(edgeLabel)]||{};
    const start=note!==null?{x:n.annotationDx||0,y:n.annotationDy??-35}:n?graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length):{x:s.labelDx||0,y:s.labelDy??-9};
    drag={kind:note!==null?'note':n?'node':'edgeLabel',id:pick,i:Number(edgeLabel),start,p,ptr:e.pointerId,moved:false,w:p.w,h:p.h};
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  };
  stage.onpointermove=e=>{
    const d=drag;if(!d||e.pointerId!==d.ptr)return;const p=xy(e),dx=p.x-d.p.x,dy=p.y-d.p.y;
    if(!d.moved){if(Math.hypot(dx,dy)<3)return;record();d.moved=true;}
    const n=d.id===null?null:graph.nodes.find(n=>n.id===d.id);
    if(d.kind==='node'){n.x=bounded(d.start.x+dx/d.w*100);n.y=bounded(d.start.y+dy/d.h*100);}
    else{const off=v=>Math.round(Math.max(-100,Math.min(100,v)));const obj=d.kind==='note'?n:edgeStyle(d.i),key=d.kind==='note'?'annotation':'label';obj[key+'Dx']=off(d.start.x+dx);obj[key+'Dy']=off(d.start.y+dy);}
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
  };
  const done=e=>{if(!drag||e.pointerId!==drag.ptr)return;const d=drag;drag=null;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(d.moved){if(gravity&&d.kind==='node')relax(d.id);commit();}};
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=done;
  stage.onkeydown=e=>{
    if(e.key==='Escape'){if(mode!=='select'){e.preventDefault();e.stopPropagation();choose('select');}return;}
    if(mode==='node'&&e.key==='Enter'){e.preventDefault();newNode(50,50);return;}
    if(mode==='edge'&&e.key==='Enter'&&selected?.type==='node'){e.preventDefault();connect(selected.id);return;}
    if((e.key==='Delete'||e.key==='Backspace')&&selected){e.preventDefault();removeSelected();return;}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta&&selected?.type==='node'){
      e.preventDefault();const n=graph.nodes.find(n=>n.id===selected.id),p=graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length);
      record(stage);const k=e.shiftKey?5:1;n.x=bounded(p.x+k*delta[0]);n.y=bounded(p.y+k*delta[1]);if(gravity)relax(n.id);commit();}
  };
  root.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();travel(e.shiftKey);}
  });
  const observer=new ResizeObserver(paint);observer.observe(stage);inspect();choose('select');updateHistory();
  return {value(){validate(graph);return clone(graph);},replace(doc){validate(doc);record();graph=clone(doc);selected=first=null;inspect();commit();say('Граф орууллаа.');},
    message:say,destroy(){disposed=true;observer.disconnect();cancelAnimationFrame(frame);root.remove();}};
}

export function openTutorialGraph(block, apply, opener) {
  validate(block);
  if(!document.querySelector('link[data-graph-studio-css]')){
    const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./graph-studio.css?v=102',import.meta.url).href;css.dataset.graphStudioCss='';document.head.append(css);
  }
  const dialog=tag('dialog','gs-dialog');dialog.setAttribute('aria-label','Graph Visualizer Studio');
  const head=tag('header','gs-heading'),title=tag('div');
  title.append(tag('small','gs-kicker','ERDENE CLUB / TUTORIAL EDITOR'),tag('h2','','Graph Visualizer Studio'));
  head.append(title);dialog.append(head);document.body.append(dialog);dialog.showModal();
  const footer=tag('div','gs-tools');let studio;
  function close(){dialog.close();}
  const cancel=button('Болих',close),save=button('Хэрэглэх',()=>{
    try{const result=studio.value();if(!opener.isConnected||opener.disabled||!apply(result)){studio.message('Засвар түгжигдсэн эсвэл хичээл өөрчлөгдсөн байна. Графыг хичээлд оруулаагүй.');return;}close();}
    catch(err){studio.message(err.message);}
  },'gs-primary');
  footer.append(cancel,save);
  studio=mountGraphStudio(dialog,block,{footer});
  dialog.onclose=()=>{studio.destroy();dialog.remove();if(opener.isConnected)opener.focus();else document.querySelector('[data-open-graph-studio]')?.focus();};
  return dialog;
}
