// The public workspace and the tutorial dialog edit the same diagram document.
import {edgeRoutes,edgeMode,edgeModes,edgeTitle} from './graph-edge-routes.js?v=103';
import {graphPoint, settleGraph} from './graph-studio-layout.js?v=103';
import {validateExtendedBlock} from './tutorial-blocks.js?v=103';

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
const help={select:'Оройг чирж байрлуулна. Shift эсвэл Ctrl/⌘ дарж байгаад олон элемент сонгоно.',
  node:'Самбар дээр дарж орой нэмнэ. Гараас нэмэх бол самбарт Tab-аар очоод Enter дарна.',
  edge:'Холбох хоёр оройг дарааллаар нь сонгоно уу.'};

// Rounded node capsules stay compact with long source labels; full text remains in the inspector.
export function mountGraphStudio(host, original, {onChange, footer}={}) {
  validate(original);
  let graph=clone(original),mode='select',first=null,gravity=false,drag=null,multi=false;
  const selectedNodes=new Set(),selectedEdges=new Set();
  const total=()=>selectedNodes.size+selectedEdges.size;
  const clear=()=>{selectedNodes.clear();selectedEdges.clear();};
  const includes=s=>s.type==='node'?selectedNodes.has(s.id):selectedEdges.has(s.i);
  function toggle(s){const [set,key]=s.type==='node'?[selectedNodes,s.id]:[selectedEdges,s.i];if(set.has(key))set.delete(key);else set.add(key);}
  const pickValue=s=>s.type==='node'?'n'+graph.nodes.findIndex(n=>n.id===s.id):'e'+s.i;
  let past=[],future=[],lastField=null,lastTime=0,frame=0,disposed=false;
  const root=tag('section','gs-workspace');host.append(root);
  const bar=tag('div','gs-toolbar'),tools=tag('div','gs-tools'),history=tag('div','gs-tools');
  bar.setAttribute('aria-label','Граф зурах хэрэгслүүд');
  const grid=tag('div','gs-main'),drawing=tag('div','gs-drawing'),stage=svg('svg',{class:'gs-canvas',tabindex:'0',role:'group','aria-label':'Графын самбар'});
  const count=tag('span','gs-count'),aside=tag('aside','gs-inspector'),ins=tag('div','gs-ins-body'),picker=tag('select');
  picker.setAttribute('aria-label','Засах элемент');
  const rail=tag('div','gs-ins-header'),selection=tag('p','gs-selection'),list=tag('fieldset','gs-selection-list');
  selection.setAttribute('aria-live','polite');list.hidden=true;
  rail.append(tag('small','gs-kicker','INSPECTOR'),tag('h2','','Тохиргоо'),picker,selection,list);
  aside.append(rail,ins);drawing.append(stage,count);grid.append(drawing,aside);
  const status=tag('p','gs-status');status.setAttribute('role','status');
  const foot=tag('div','gs-foot');foot.append(status);if(footer)foot.append(footer);
  root.append(bar,grid,foot);
  const buttons={};
  for(const [id,title] of Object.entries(modes)){buttons[id]=button(title,()=>choose(id));tools.append(buttons[id]);}
  const multiButton=button('Олон сонгох',()=>{if(!multi&&mode!=='select')choose('select');setMulti(!multi);});
  multiButton.setAttribute('aria-pressed','false');tools.append(multiButton);
  function setMulti(value){multi=value;multiButton.setAttribute('aria-pressed',String(value));list.hidden=!value;
    if(value)say('Олон сонголт асаалттай. Самбар дээр дарж эсвэл жагсаалтаас тэмдэглэнэ.');
    renderList();inspect();paint();}
  const grav=button('Gravity',()=>{gravity=!gravity;grav.setAttribute('aria-pressed',String(gravity));if(gravity){record();relax();commit();}say(gravity?'Gravity асаалттай. Орой, ирмэг өөрчлөгдөхөд байрлал автоматаар таарна.':'Gravity унтарлаа. Байрлалаа гараар өөрчилнө үү.');});
  grav.setAttribute('aria-pressed','false');grav.title='Давхцал, огтлолцлыг багасгаж автоматаар байрлуулах';tools.append(grav);
  const back=button('↶',()=>travel(false)),forward=button('↷',()=>travel(true));
  back.setAttribute('aria-label','Буцаах');forward.setAttribute('aria-label','Сэргээх');history.append(back,forward);bar.append(tools,history);
  function say(s){status.textContent=s;}
  function choose(m){mode=m;first=null;if(m!=='select'&&multi)setMulti(false);for(const [k,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(k===m));stage.dataset.mode=m;say(help[m]);paint();}
  function record(field=null) {
    const now=Date.now();if(!field||field!==lastField||now-lastTime>1200){past.push(clone(graph));if(past.length>40)past.shift();}
    lastTime=now;lastField=field;future=[];updateHistory();
  }
  function updateHistory(){back.disabled=!past.length;forward.disabled=!future.length;}
  function commit(){updateHistory();paint();onChange?.(clone(graph));}
  function travel(isForward){const src=isForward?future:past,dst=isForward?past:future;if(!src.length)return;
    dst.push(clone(graph));graph=src.pop();lastField=null;clear();first=null;renderList();inspect();commit();say(isForward?'Өөрчлөлтийг сэргээлээ.':'Өмнөх төлөвт буцаалаа.');}
  function extents(){return {w:stage.clientWidth||640,h:stage.clientHeight||460};}
  function relax(pin=null){const {w,h}=extents();const pts=settleGraph(graph,w,h,pin);pts.forEach((p,i)=>Object.assign(graph.nodes[i],{x:bounded(p.x),y:bounded(p.y)}));}
  function newNode(x,y) {
    if(graph.nodes.length>=30){say('Нэг графд 30 хүртэл орой нэмж болно.');return;}
    record();let i=0;while(graph.nodes.some(n=>n.id===String(i)))i++;
    const id=String(i);graph.nodes.push({id,label:id,x:bounded(x),y:bounded(y)});
    if(gravity)relax(id);select({type:'node',id});renderList();commit();say('Орой '+id+' нэмэгдлээ.');
  }
  function connect(id) {
    if(first===null){first=id;say('Эхний орой: '+id+'. Одоо төгсгөлийн оройг сонгоно уу.');paint();return;}
    if(graph.edges.length>=100){first=null;paint();say('Нэг графд 100 хүртэл ирмэг нэмж болно.');return;}
    record();const from=first;first=null;graph.edges.push([from,id]);if(gravity)relax();
    select({type:'edge',i:graph.edges.length-1});renderList();commit();say(from+' → '+id+' ирмэг нэмэгдлээ.');
  }
  function removeSelected(){
    if(!total())return;
    if(selectedNodes.size===graph.nodes.length){say('Графд дор хаяж нэг орой үлдээнэ.');return;}
    record();
    graph.nodes=graph.nodes.filter(n=>!selectedNodes.has(n.id));
    for(let i=graph.edges.length-1;i>=0;i--)
      if(selectedEdges.has(i)||graph.edges[i].some(id=>selectedNodes.has(id))){graph.edges.splice(i,1);graph.edgeStyles?.splice(i,1);}
    if(graph.highlights)graph.highlights=graph.highlights.filter(id=>!selectedNodes.has(id));
    first=null;clear();if(gravity)relax();renderList();inspect();commit();say('Устгалаа. Буцаах товчоор сэргээж болно.');
  }
  function select(s,additive=false){
    if(!s||!additive)clear();
    if(s)toggle(s);
    inspect();paint();
  }
  function renderList(){
    list.replaceChildren(tag('legend','','Элемент сонгох'));
    if(!multi)return;
    const choice=(s,name)=>{
      const label=tag('label','gs-check'),box=tag('input');
      box.type='checkbox';box.dataset.selectionKey=pickValue(s);box.checked=includes(s);
      box.onchange=()=>select(s,true);label.append(box,tag('span','',name));list.append(label);
    };
    for(const n of graph.nodes)choice({type:'node',id:n.id},'Орой · '+short(n.label,40));
    graph.edges.forEach((_,i)=>choice({type:'edge',i},'Ирмэг '+(i+1)+' · '+edgeTitle(graph,i)));
  }
  function moveGroup(items,dx,dy){
    if(!items.length)return;
    for(const axis of ['x','y']){
      const values=items.map(([,p])=>p[axis]);
      const shift=Math.max(5-Math.min(...values), Math.min(95-Math.max(...values),axis==='x'?dx:dy));
      items.forEach(([n,p])=>n[axis]=bounded(p[axis]+shift));
    }
  }
  function groupPoints(){return graph.nodes.flatMap((n,i)=>selectedNodes.has(n.id)?[[n,graphPoint(n,i,graph.nodes.length)]]:[]);}
  function edgeStyle(i){graph.edgeStyles??=[];while(graph.edgeStyles.length<=i)graph.edgeStyles.push({});return graph.edgeStyles[i];}
  let readCoordinates=()=>{};
  function coordinateFields(nodes){
    const box=tag('div','gs-coordinates'),hint=tag('small','gs-muted','Координат: 0–100 хэмжээст, зөөх хүрээ 5–95.');ins.append(box,hint);
    const controls={};
    for(const axis of ['x','y']){
      const title=axis.toUpperCase(),label=tag('label','gs-field',title);
      const value=tag(nodes.length===1?'input':'output');label.append(value);box.append(label);controls[axis]=value;
      if(nodes.length!==1){value.setAttribute('aria-label',title+' хүрээ');continue;}
      value.type='number';value.min=5;value.max=95;value.step=.01;value.inputMode='decimal';
      value.onchange=()=>{
        const n=nodes[0],p=graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length),v=value.valueAsNumber;
        if(!Number.isFinite(v)||v<5||v>95){value.value=bounded(p[axis]);say('Координатыг 5–95 хооронд оруулна уу.');return;}
        if(bounded(v)===bounded(p[axis])){value.value=bounded(v);return;}
        record();n[axis]=bounded(v);value.value=n[axis];
        if(gravity)relax(n.id);commit();
      };
    }
    readCoordinates=()=>{
      const positions=nodes.map(n=>graphPoint(n,graph.nodes.indexOf(n),graph.nodes.length));
      for(const axis of ['x','y']){
        const control=controls[axis],vals=positions.map(p=>bounded(p[axis]));
        if(nodes.length===1){if(document.activeElement!==control)control.value=vals[0];}
        else {const lo=Math.min(...vals),hi=Math.max(...vals);control.value=lo===hi?String(lo):lo+' – '+hi;}
      }
    };
  }
  function inspect(){
    readCoordinates=()=>{};
    picker.replaceChildren(new Option('Ерөнхий тохиргоо',''));
    graph.nodes.forEach((n,i)=>picker.add(new Option('Орой · '+short(n.label,32),'n'+i)));
    graph.edges.forEach((_,i)=>picker.add(new Option('Ирмэг · '+edgeTitle(graph,i),'e'+i)));
    const nodes=graph.nodes.filter(n=>selectedNodes.has(n.id)),edges=[...selectedEdges].sort((a,b)=>a-b);
    picker.value=total()===1?(nodes.length?pickValue({type:'node',id:nodes[0].id}):'e'+edges[0]):'';
    selection.textContent=total()?nodes.length+' орой, '+edges.length+' ирмэг сонгосон':'Сонгосон элемент алга';
    if(total()>1)picker.options[0].textContent='Олон элемент сонгосон';
    for(const el of list.querySelectorAll('input[data-selection-key]')){
      const key=el.dataset.selectionKey,i=+key.slice(1);
      el.checked=key[0]==='n'?selectedNodes.has(graph.nodes[i]?.id):selectedEdges.has(i);
    }
    ins.replaceChildren();
    const sw=tag('label','gs-switch');const dir=tag('input');dir.type='checkbox';dir.checked=!!graph.directed;
    dir.onchange=()=>{record();graph.directed=dir.checked;renderList();inspect();commit();};sw.append(dir,tag('span','','Чиглэлтэй граф'));ins.append(sw);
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
    if(!total()){title('Граф зурах');ins.append(tag('p','gs-muted','Самбараас эсвэл жагсаалтаас сонгоорой. Олон элемент сонгоод өнгө, чиглэл, байрлалыг хамтад нь өөрчилж болно.'),tag('p','gs-muted','Gravity нь давхцлыг багасгана. Зарим графыг огтлолцолгүй зурах боломжгүй.'));return;}
    if(nodes.length){
      const n=nodes[0];title(nodes.length===1?'Орой · '+n.id:nodes.length+' оройн тохиргоо');coordinateFields(nodes);
      if(nodes.length===1){
        field('Оройн текст',n.label,v=>{n.label=v;if(total()===1)picker.selectedOptions[0].textContent='Орой · '+short(v,32);renderList();},{max:500});
        field('Гаднах тэмдэглэгээ',n.annotation,v=>setKey(n,'annotation',v||undefined));
      }
      color('Оройн өнгө',shared(nodes,'color'),'#e9f0f6',v=>nodes.forEach(item=>setKey(item,'color',v)));
      color('Текстийн өнгө',shared(nodes,'textColor'),'#152132',v=>nodes.forEach(item=>setKey(item,'textColor',v)));
      color('Тэмдэглэгээний өнгө',shared(nodes,'annotationColor'),'#9fcad8',v=>nodes.forEach(item=>setKey(item,'annotationColor',v)));
      ins.append(tag('small','gs-muted','Сонгосон оройнуудыг хамтад нь чирэх эсвэл сумтай товчоор зөөж болно.'));
    }
    if(edges.length){
      const styles=edges.map(i=>graph.edgeStyles?.[i]||{});
      title(edges.length===1?edgeTitle(graph,edges[0]):edges.length+' ирмэгийн тохиргоо');
      const dirLabel=tag('label','gs-field','Ирмэгийн чиглэл'),dir=tag('select');
      const mixed=new Option('Өөр өөр чиглэлтэй','mixed');mixed.disabled=true;
      dir.add(mixed);dir.add(new Option('Графын үндсэн тохиргоо',''));for(const [k,{label}] of Object.entries(edgeModes))dir.add(new Option(label,k));
      dir.value=styles.every(it=>it.direction===styles[0].direction)?styles[0].direction??'':'mixed';
      dir.onchange=()=>{record();edges.forEach(i=>setKey(edgeStyle(i),'direction',dir.value||undefined));renderList();inspect();commit();ins.querySelector('[data-edge-dir]')?.focus();};
      dir.setAttribute('aria-label','Ирмэгийн чиглэл');dir.dataset.edgeDir='';dirLabel.append(dir);ins.append(dirLabel);
      if(edges.length===1)field('Жин / ирмэгийн текст',styles[0].label,v=>setKey(edgeStyle(edges[0]),'label',v||undefined));
      color('Ирмэгийн өнгө',shared(styles,'color'),'#91a8be',v=>edges.forEach(i=>setKey(edgeStyle(i),'color',v)));
    }
    const remove=button(total()>1?'Сонгосныг устгах':nodes.length?'Орой устгах':'Ирмэг устгах',removeSelected,'gs-danger');
    remove.disabled=nodes.length===graph.nodes.length;ins.append(remove);
  }
  function shared(objs,key){return objs.every(x=>x[key]===objs[0][key])?objs[0][key]:undefined;}
  function setKey(obj,key,value){if(value===undefined)delete obj[key];else obj[key]=value;}
  picker.onchange=()=>{const v=picker.value;select(v?(v[0]==='n'?{type:'node',id:graph.nodes[+v.slice(1)].id}:{type:'edge',i:+v.slice(1)}):null,multi);};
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
      const s=graph.edgeStyles?.[i]||{},active=selectedEdges.has(i);
      const g=svg('g',{'data-edge':i,class:'gs-edge'+(active?' gs-active':'')});tip(g,edgeTitle(graph,i)+(s.label?' : '+s.label:''));
      const shade=s.color||'#91a8be';g.append(svg('path',{d:route.d,class:'gs-edge-hit'}),svg('path',{d:route.d,class:'gs-edge-line',stroke:shade}));
      const arrow=({x,y},angle,side)=>g.append(svg('path',{'data-arrow-end':side,d:'M 0 0 L -9 -4 L -9 4 Z',transform:`translate(${x} ${y}) rotate(${angle*180/Math.PI})`,fill:shade}));
      const {start,end}=edgeMode(graph,i);
      if(start)arrow(route.startTip,route.startAngle,'start');if(end)arrow(route.tip,route.angle,'end');content.append(g);
      if(s.label)textLabel(labels,s.label,route.x+(s.labelDx||0),route.y+(s.labelDy??-9),s.color||'#dae5ee',{'data-edge-label':i});
    });
    graph.nodes.forEach((n,i)=>{
      const p=pts[i],active=selectedNodes.has(n.id)||first===n.id;
      const g=svg('g',{'data-node':n.id,class:'gs-node'+(active?' gs-active':''),transform:`translate(${p.x} ${p.y})`});tip(g,n.label);
      g.append(svg('rect',{x:-p.rx,y:-18,width:p.rx*2,height:36,rx:18,fill:n.color||'#e9f0f6'}),svg('text',{'text-anchor':'middle','dominant-baseline':'central',fill:n.textColor||'#152132'},p.label));
      nodeLayer.append(g);if(n.annotation)textLabel(labels,n.annotation,p.x+(n.annotationDx||0),p.y+(n.annotationDy??-35),n.annotationColor||'#9fcad8',{'data-note':n.id});
    });
    stage.replaceChildren(content,nodeLayer,labels);readCoordinates();
    count.textContent=graph.nodes.length+' орой · '+graph.edges.length+' ирмэг';
  }
  const xy=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height};};
  const found=(e,attr)=>e.target.closest('['+attr+']')?.getAttribute(attr)??null;
  stage.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;const p=xy(e),id=found(e,'data-node'),note=found(e,'data-note'),line=found(e,'data-edge'),edgeLabel=found(e,'data-edge-label');
    stage.focus({preventScroll:true});
    if(mode==='edge'){if(id!==null)connect(id);else say('Ирмэгийн үзүүр болох орой дээр дарна уу.');return;}
    if(mode==='node'){if(id===null&&note===null&&line===null&&edgeLabel===null)newNode(p.x/p.w*100,p.y/p.h*100);else say('Шинэ орой нэмэхдээ самбарын сул хэсэгт дарна уу.');return;}
    const pick=id??note,edge=line??edgeLabel,s=pick!==null?{type:'node',id:pick}:edge!==null?{type:'edge',i:Number(edge)}:null;
    if(!s){if(!multi)select(null);return;}
    if(e.shiftKey||e.ctrlKey||e.metaKey){select(s,true);say(selection.textContent);return;}
    const existing=includes(s);
    if(!existing)select(s,multi);
    if(pick===null&&edgeLabel===null){if(existing&&(multi||total()>1))select(s,multi);return;}
    const n=pick===null?null:graph.nodes.find(n=>n.id===pick),style=graph.edgeStyles?.[Number(edgeLabel)]||{};
    const start=note!==null?{x:n.annotationDx||0,y:n.annotationDy??-35}:n?null:{x:style.labelDx||0,y:style.labelDy??-9};
    drag={kind:note!==null?'note':n?'node':'edgeLabel',id:pick,i:Number(edgeLabel),start,p,ptr:e.pointerId,
      selected:s,existing,group:n&&note===null?groupPoints():[],moved:false,w:p.w,h:p.h};
    stage.setPointerCapture(e.pointerId);e.preventDefault();
  };
  stage.onpointermove=e=>{
    const d=drag;if(!d||e.pointerId!==d.ptr)return;const p=xy(e),dx=p.x-d.p.x,dy=p.y-d.p.y;
    if(!d.moved){if(Math.hypot(dx,dy)<3)return;record();d.moved=true;}
    const n=d.id===null?null:graph.nodes.find(n=>n.id===d.id);
    if(d.kind==='node'){moveGroup(d.group,dx/d.w*100,dy/d.h*100);}
    else{const off=v=>Math.round(Math.max(-100,Math.min(100,v)));const obj=d.kind==='note'?n:edgeStyle(d.i),key=d.kind==='note'?'annotation':'label';obj[key+'Dx']=off(d.start.x+dx);obj[key+'Dy']=off(d.start.y+dy);}
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});
  };
  const done=e=>{if(!drag||e.pointerId!==drag.ptr)return;const d=drag;drag=null;if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(d.moved){if(gravity&&d.kind==='node')relax(selectedNodes);commit();}else if(e.type==='pointerup'&&d.existing&&(multi||total()>1))select(d.selected,multi);};
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=done;
  stage.onkeydown=e=>{
    if(e.key==='Escape'){if(mode!=='select'||multi||total()){e.preventDefault();e.stopPropagation();choose('select');if(multi)setMulti(false);select(null);}return;}
    if(mode==='node'&&e.key==='Enter'){e.preventDefault();newNode(50,50);return;}
    if(mode==='edge'&&e.key==='Enter'&&selectedNodes.size===1){e.preventDefault();connect(selectedNodes.values().next().value);return;}
    if((e.key==='Delete'||e.key==='Backspace')&&total()){e.preventDefault();removeSelected();return;}
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(delta&&selectedNodes.size){
      e.preventDefault();record(stage);const k=e.shiftKey?5:1;
      moveGroup(groupPoints(),k*delta[0],k*delta[1]);if(gravity)relax(selectedNodes);commit();}
  };
  root.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)){e.preventDefault();travel(e.shiftKey);}
  });
  const observer=new ResizeObserver(paint);observer.observe(stage);inspect();choose('select');updateHistory();
  return {value(){validate(graph);return clone(graph);},replace(doc){validate(doc);record();graph=clone(doc);clear();first=null;renderList();inspect();commit();say('Граф орууллаа.');},
    message:say,destroy(){disposed=true;observer.disconnect();cancelAnimationFrame(frame);root.remove();}};
}

export function openTutorialGraph(block, apply, opener) {
  validate(block);
  if(!document.querySelector('link[data-graph-studio-css]')){
    const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./graph-studio.css?v=103',import.meta.url).href;css.dataset.graphStudioCss='';document.head.append(css);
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
