import {primaryPointer,secondaryPointer} from './graph-studio-keys.js?v=2';
import {MAX_EDGE_ANCHORS,insertEdgeAnchor,removeEdgeAnchor,hasEdgeHandles,toggleEdgeHandles,dragEdgeAnchor} from './graph-edge-curves.js?v=164';

const addName='Ирмэгт цэг нэмэх',removeName='Ирмэгийн цэгийг хасах';
const help='Шинэ цэг тавих газраа ирмэг дээр дарна уу. Гар ашиглах бол Enter дарж дунд нь нэмнэ.';
const hint='Ирмэг дээр давхар дарж цэг нэмнэ. Бариулыг чирэхэд хоёр бариул хамт эргэнэ. Alt / ⌘: нэг бариул. Ctrl/⌥: хоёрын уртыг ижил хэмжээгээр өөрчилнө.';

// This controller has no independent history or copy of the document. Every
// completed gesture participates in the host editor's normal undo/save cycle.
export function createEdgeCurveTools({svg,tag,button,style,finishForce,snapshot,remember,inspect,commit,paint,say,focus}){
 let armed=null,selected=null,active=null;
 const clear=()=>{armed=selected=active=null;};
 const beginFrame=()=>{active=null;};
 function show(i,route,f,origin,k,z,layer){
   active={i,route,f,origin,k,z};
   if(!route.curvePoints)return;
   const overlay=svg('g',{class:'gs-edge-curve-overlay','aria-hidden':'true'});
   const pos=p=>({x:origin.x+k*p.x,y:origin.y+k*p.y});
   const mark=(p,part,idx,on)=>{
     const {x,y}=pos(p),r=(part==='anchor'?4.6:3.7)/z;
     const g=svg('g',{'data-edge-anchor':idx,'data-edge-part':part,transform:'translate('+x+' '+y+')',class:'gs-edge-point'});
     g.append(svg('circle',{r:Math.max(r*1.4,6/z),fill:'transparent','pointer-events':'all'}));
     const attrs={class:'gs-edge-point-mark','vector-effect':'non-scaling-stroke','pointer-events':'none',fill:on?'var(--gs-accent)':'var(--gs-panel)',stroke:'var(--gs-accent)','stroke-width':1.7};
     g.append(part==='anchor'?svg('rect',{...attrs,x:-r,y:-r,width:2*r,height:2*r,rx:r/5}):svg('circle',{...attrs,r}));
     overlay.append(g);
   };
   const line=(a,b)=>{const p=pos(a),q=pos(b);overlay.append(svg('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'var(--gs-accent)','stroke-width':1,'vector-effect':'non-scaling-stroke','pointer-events':'none'}));};
   const index=selected?.i===i?selected.index:undefined;
   // Only draw handles for the active anchor. Adjacent anchors on dense curves
   // remain reachable and are not buried under overlapping control lines.
   const controls=route.curveHandlePoints??route.curvePoints;
   if(controls[index]){
     // Respect the exact saved drag destination even if endpoint joining
     // shortens a control for the visible stroke.
     const p=controls[index];
     for(const key of ['in','out'])if(p[key].x!==p.anchor.x||p[key].y!==p.anchor.y){
       line(p.anchor,p[key]);mark(p[key],key,index,false);
     }
   }
   route.curvePoints.forEach((p,j)=>mark(p.anchor,'anchor',j,j===index));
   layer.append(overlay);
 }
 function inspector(parent,i,curve){
   const row=tag('div','gs-edge-curve-tools'),add=button(addName,()=>{
     finishForce();armed=armed===i?null:i;
     add.setAttribute('aria-pressed',String(armed===i));say(armed===i?help:hint);
     if(armed===i)focus();
   });
   add.dataset.edgeAddPoint='';add.setAttribute('aria-pressed',String(armed===i));add.disabled=(curve?.points.length??0)>=MAX_EDGE_ANCHORS;
   const remove=button(removeName,()=>removePoint());remove.dataset.edgeRemovePoint='';
   const point=selected?.i===i&&curve?.points[selected.index];
   remove.disabled=!point;
   const handles=button(point&&hasEdgeHandles(point)?'Бариул арилгах':'Бариул нэмэх',changeHandles);
   handles.disabled=!point;handles.dataset.edgeHandles='';
   handles.title='Alt / ⌘ + товшилт: тулгуур цэгийн бариулыг нэмэх эсвэл арилгах.';
   row.append(add,remove,handles);parent.append(row,tag('small','gs-muted',hint));
 }
 function insert(q,nearOnly=false){
   if(!active)return false;
   finishForce();
   const {i,route,f}=active,where=q?{x:(f.x??0)+f.w*q.x,y:(f.y??0)+f.h*q.y}:null;
   const old=style(i,false)?.curve,result=insertEdgeAnchor(route,old,f,where,nearOnly?14/(active.k*active.z):Infinity);
   if(!result){say((old?.points.length??0)>=MAX_EDGE_ANCHORS?'Нэг ирмэгт 64 хүртэл цэг нэмнэ.':'Одоо байгаа цэгээс арай зайтай дарна уу.');return true;}
   remember();style(i,true).curve=result.curve;armed=null;selected={i,index:result.index};inspect();commit();return true;
 }
 function removePoint(){
   if(!active||selected?.i!==active.i)return false;
   const {i,route,f}=active,entry=style(i,false);if(!entry?.curve?.points[selected.index])return false;
   finishForce();remember();const next=removeEdgeAnchor(route,entry.curve,f,selected.index);
   if(next)entry.curve=next;else delete entry.curve;
   armed=selected=null;inspect();commit();return true;
 }
 function changeHandles(){
   if(!active||selected?.i!==active.i)return;
   const {i,route,f}=active,entry=style(i,false);
   if(!entry?.curve?.points[selected.index])return;
   finishForce();remember();
   entry.curve=toggleEdgeHandles(route,entry.curve,f,selected.index);
   inspect();commit();
 }
 function startDrag(index,part,p,ptr,z,alt,paired){
   if(!active||!['in','out','anchor'].includes(part))return null;
   const {i,k,f}=active;finishForce();const curve=style(i,false)?.curve;if(!curve?.points[index])return null;
   selected={i,index};armed=null;const d={kind:'edgeCurve',i,index,part,p,ptr,origin:p,segment:curve,baseline:curve,previous:snapshot(),k:k*z,f,last:p,alt,paired};
   // Keep the hit SVG in the tree until the following native touchstart can
   // reach the canvas gesture listener. Replacing it in pointerdown lets
   // Chromium consume the next inspector tap as the end of a scroll gesture.
   inspect();requestAnimationFrame(paint);return d;
 }
 function update(d,p,alt,paired){
   if(!d.moved&&Math.hypot(p.x-d.p.x,p.y-d.p.y)<2)return;
   const entry=style(d.i,false);if(!entry)return;
   // Switching Alt during a drag changes only future motion, never snaps the
   // untouched handle back to the pointer-down orientation.
   if(alt!==d.alt||paired!==d.paired){d.segment=entry.curve;d.origin=d.last;d.alt=alt;d.paired=paired;}
   const delta={x:(p.x-d.origin.x)/d.k,y:(p.y-d.origin.y)/d.k};
   entry.curve=dragEdgeAnchor(d.segment,d.index,d.part,delta,d.f,alt,paired);
   d.last=p;d.moved=true;
 }
 function end(d,e,p){
   if(e.type==='pointerup'&&p)update(d,p,secondaryPointer(e),primaryPointer(e));
   if(!d.moved){
     if(e.type==='pointerup'&&d.part==='anchor'&&d.alt&&secondaryPointer(e)&&!primaryPointer(e)&&!e.shiftKey)changeHandles();
     return;
   }
   if(e.type==='pointerup'){remember(null,d.previous);inspect();commit();}
   else {style(d.i,true).curve=d.baseline;inspect();paint();}
 }
 return {clear,beginFrame,show,inspector,insert,removePoint,startDrag,update,end,armed:i=>i!=null&&armed===i,
   activeId:()=>active?.i,disarm:()=>{armed=null;},selected:()=>selected};
}
