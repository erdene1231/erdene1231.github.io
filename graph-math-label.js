// Text remains ordinary, editable graph data. Only complete dollar-delimited
// runs become vector glyphs; no user markup is parsed or inserted into the DOM.
import {siteMathJaxLoader} from './mathjax-loader.js?v=134';

const NS='http://www.w3.org/2000/svg';
const el=(name,attrs={})=>{
  const item=document.createElementNS(NS,name);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,String(value));
  return item;
};
const escaped=(text,index)=>{let i=index;while(i>0&&text[i-1]==='\\')i--;return (index-i)%2===1;};

export function graphMathRuns(source){
  const runs=[];
  let start=0;
  for(let i=0;i<source.length;i++){
    if(source[i]!=='$'||escaped(source,i))continue;
    const width=source[i+1]==='$'?2:1;
    let j=i+width;
    while(j<source.length&&(source[j]!=='$'||escaped(source,j)||(width===2&&source[j+1]!=='$')))j++;
    if(j===source.length){if(width===2)i++;continue;}
    if(!source.slice(i+width,j).trim()){i=j+width-1;continue;}
    if(i>start)runs.push({text:source.slice(start,i).replace(/\\\$/g,'$')});
    runs.push({tex:source.slice(i+width,j),source:source.slice(i,j+width)});
    start=j+width;i=start-1;
  }
  if(start<source.length)runs.push({text:source.slice(start).replace(/\\\$/g,'$')});
  return runs;
}

// The pinned SVG output is always available, even if the reader chose CHTML
// for prose. Do not change that preference or insert ephemeral shapes into
// the reader's list of MathItems. A fresh input jax isolates macro definitions.
let busy=Promise.resolve();
const cache=new Map();
// Use the base HTMLDocument, not the reader’s menu/enrichment document: those
// handlers can synchronously switch a new graph output to the stored CHTML
// preference, and they keep records for MathItems that disappear while dragging.
function compile(mj,tex){
  const {tex:Input,svg:Output}=mj.startup.constructors;
  const doc=new mj._.handlers.html.HTMLDocument.HTMLDocument(document,mj.startup.adaptor,{
    InputJax:new Input({...mj.config.tex,packages:['base','ams','noundefined'],maxBuffer:512,maxMacros:256}),
    OutputJax:new Output({fontCache:'none',internalSpeechTitles:false})});
  const raw=doc.convert(tex,{format:'TeX',display:false,em:16,ex:8,containerWidth:640}).querySelector('svg');
  if(!raw||raw.querySelector('[data-mml-node="merror"],[data-mjx-error], [data-mml-node="mtext"][fill="red"]'))return null;
  const box=raw.getAttribute('viewBox')?.trim().split(/[ ,]+/).map(Number);
  if(box?.length!==4||box.some(n=>!Number.isFinite(n)||Math.abs(n)>128000)||box[2]<=0||box[3]<=0)return null;
  // Keep only passive vector geometry. No styles, IDs, event handlers,
  // links, foreignObject, external resources, raw attributes or user HTML.
  const tags=new Set(['g','path','rect','line','circle','ellipse','polyline','polygon','text','tspan']);
  const attrs=['transform','d','x','y','x1','x2','y1','y2','rx','ry','cx','cy','r','width','height','points','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','fill-rule','font-size','text-anchor','font-family'];
  const output=el('g',{'data-graph-math-glyphs':''});let count=0;
  function copy(node,to){
    if(!tags.has(node.localName))return;
    if(++count>512)throw Error('Formula exceeds label complexity.');
    const child=el(node.localName);to.append(child);
    for(const a of attrs)if(node.hasAttribute(a))child.setAttribute(a,node.getAttribute(a));
    for(const a of ['fill','stroke']){const v=node.getAttribute(a);if(v==='none'||v==='currentColor')child.setAttribute(a,v);}
    if(node.localName==='text'||node.localName==='tspan'){
      for(const item of node.childNodes){if(item.nodeType===3)child.append(document.createTextNode(item.textContent));else if(item.nodeType===1)copy(item,child);}
    }else for(const item of node.children)copy(item,child);
  }
  for(const item of raw.children)copy(item,output);
  return output.childElementCount?{box,output}:null;
}
function formula(tex){
  if(cache.has(tex))return cache.get(tex);
  const value=siteMathJaxLoader().ready().then(mj=>{
    // Yield between novel expressions; dragging an already rendered graph
    // only clones cached glyphs and does not re-typeset.
    const job=busy.then(()=>new Promise(resolve=>setTimeout(resolve,0))).then(()=>compile(mj,tex)).catch(()=>null);
    busy=job.then(()=>{});return job;
  }).catch(()=>{if(cache.get(tex)===value)cache.delete(tex);return null;});
  if(cache.size>=180)cache.delete(cache.keys().next().value);
  cache.set(tex,value);return value;
}

// Called only when "text" contains at least one formula. The fallback remains
// readable and selectable while loading or if MathJax cannot render.
export function enhanceGraphMath(label,source){
  if(!source.includes('$'))return label;
  const runs=graphMathRuns(source);
  if(!runs.some(r=>r.tex!==undefined)){
    if(runs.length===1&&runs[0].text!==source)label.textContent=runs[0].text;
    return label;
  }
  const x=Number(label.getAttribute('x')),y=Number(label.getAttribute('y')),
    size=Number(label.getAttribute('font-size')),ink=label.getAttribute('fill')||'currentColor';
  const wrap=el('g',{class:(label.getAttribute('class')||'')+' graph-math-label mathjax_ignore',role:'img','aria-label':source,
    color:ink,fill:ink,'font-size':size,'font-style':label.getAttribute('font-style')||'normal'});
  if(label.hasAttribute('pointer-events'))wrap.setAttribute('pointer-events',label.getAttribute('pointer-events'));
  wrap.append(label);
  void Promise.all(runs.map(r=>r.tex===undefined?null:formula(r.tex))).then(glyphs=>{
    if(!wrap.isConnected)return;
    if(!glyphs.some(Boolean))return;
    const group=el('g',{'aria-hidden':'true'});
    let ascent=0,descent=0;
    const parts=runs.map((run,i)=>{
      const glyph=glyphs[i];
      if(glyph){
        const [left,top,w,h]=glyph.box,k=size/1000;
        const art=el('g',{'pointer-events':'none'});art.append(glyph.output.cloneNode(true));group.append(art);
        ascent=Math.max(ascent,-top*k);descent=Math.max(descent,(top+h)*k);
        return {item:art,dx:-left*k,width:w*k,scale:k};
      }
      const item=el('text',{'text-anchor':'start','xml:space':'preserve','style':'white-space:pre','pointer-events':'none'});
      item.textContent=run.text??run.source;group.append(item);
      ascent=Math.max(ascent,size*.78);descent=Math.max(descent,size*.22);
      return {item};
    });
    // Measure with the actual inherited artboard font. Translate the entire
    // line once so mixed fractions and words share a baseline and stay centered.
    wrap.append(group);
    let width=0;
    for(const p of parts){
      if(p.width===undefined){
        p.width=p.item.getComputedTextLength();
        // Hidden template pickers may be attached but have no SVG text
        // metrics until opened. Measure using the same font in that case.
        if(!p.width&&p.item.textContent){
          const style=getComputedStyle(p.item),ctx=document.createElement('canvas').getContext('2d');
          if(ctx){ctx.font=[style.fontStyle,style.fontWeight,size+'px',style.fontFamily||'sans-serif'].join(' ');p.width=ctx.measureText(p.item.textContent).width;}
        }
      }
      p.x=width;width+=p.width;
    }
    const height=ascent+descent,baseline=(ascent-descent)/2;
    for(const p of parts){
      p.item.setAttribute('transform','translate('+(p.x+(p.dx||0))+' 0)'+(p.scale?' scale('+p.scale+')':''));
    }
    group.setAttribute('transform','translate('+(x-width/2)+' '+(y+baseline)+')');
    // A transparent, non-stroked hit target includes spaces and glyph holes.
    group.prepend(el('rect',{x:0,y:-ascent,width:Math.max(1,width),height:Math.max(1,height),fill:'transparent','pointer-events':wrap.getAttribute('pointer-events')==='none'?'none':'all'}));
    label.remove();wrap.dataset.mathReady='true';
  }).catch(()=>{/* Literal fallback is already visible. */});
  return wrap;
}
