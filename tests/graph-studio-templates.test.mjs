import {test} from 'node:test';
import assert from 'node:assert/strict';
import {graphTemplates,makeGraphTemplate} from '../graph-studio-templates.js';
import {validateGraphShapes} from '../graph-shapes.js';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {graphSnapshot} from '../graph-library.js';

const rects=doc=>doc.shapes?.filter(card=>card.type==='rect')??[];

test('all six templates are bilingual, editable, independent, and current Graph Library snapshots',()=>{
 assert.equal(graphTemplates.length,6);
 assert.equal(new Set(graphTemplates.map(t=>t.id)).size,6);
 for(const template of graphTemplates){
  for(const locale of ['mn','en']){
   const doc=makeGraphTemplate(template.id,locale),copy=makeGraphTemplate(template.id,locale);
   assert.equal(doc.caption,template[locale]);
   assert.ok(validateGraphShapes(doc));
   assert.ok(validateExtendedBlock(doc));
   assert.deepEqual(graphSnapshot(doc),doc);
   assert.deepEqual(copy,doc);
   assert.notEqual(copy.nodes[0],doc.nodes[0]);
   if(doc.shapesOnly){
    assert.equal(doc.nodes.length,1);
    assert.equal(doc.edges.length,0);
    assert.notEqual(copy.shapes[0],doc.shapes[0]);
   }else assert.ok(doc.nodes.length>1&&doc.edges.length>0);
  }
 }
 assert.throws(()=>makeGraphTemplate('__proto__'),/Unknown graph template/);
});

test('range and prefix-rectangle diagrams show consistent textbook examples',()=>{
 const range=makeGraphTemplate('range-array'),values=rects(range).map(r=>Number(r.text));
 assert.equal(values.slice(1,5).reduce((total,v)=>total+v,0),16);
 assert.equal(rects(range).filter(r=>r.fill==='#DBEAFE').length,4);
 assert.ok(range.shapes.some(s=>s.text==='sum(1, 4) = 16'));
 const plane=makeGraphTemplate('prefix-rectangle');
 assert.equal(rects(plane).length,25);
 assert.equal(rects(plane).filter(r=>r.fill==='#DBEAFE').length,9);
 assert.ok(['A','B','C','D'].every(c=>plane.shapes.some(s=>s.type==='text'&&s.text===c)));
});

test('real graph starter documents contain correct sums, direction, weights, and route',()=>{
 const tree=makeGraphTemplate('segment-tree');
 assert.equal(tree.nodes.length,7);assert.equal(tree.edges.length,6);
 const node=new Map(tree.nodes.map(n=>[n.id,Number(n.label)]));
 assert.equal(node.get('0:3'),11);
 for(const [id,value] of node){
  const children=tree.edges.filter(([p])=>p===id).map(([,c])=>node.get(c));
  if(children.length)assert.equal(children[0]+children[1],value);
 }
 const path=makeGraphTemplate('weighted-route');
 assert.ok(path.edgeStyles.every(e=>e.direction==='forward'&&/^\d+$/.test(e.label)));
 const chosen=path.edges.filter((_,i)=>path.edgeStyles[i].color==='#2563A6');
 assert.deepEqual(chosen,[['A','B'],['B','D'],['D','F']]);
 assert.equal(path.edgeStyles.filter(e=>e.color==='#2563A6').reduce((sum,e)=>sum+Number(e.label),0),9);
});

test('the flowchart has a genuine labeled branch and the triangle has projections and axes',()=>{
 const en=makeGraphTemplate('flowchart','en'),mn=makeGraphTemplate('flowchart','mn');
 assert.ok(en.shapes.some(s=>s.text==='Yes')&&mn.shapes.some(s=>s.text==='Тийм'));
 assert.ok(en.shapes.filter(s=>s.arrow==='end').length>=5);
 const geo=makeGraphTemplate('coordinate-triangle');
 assert.ok(geo.shapes.filter(s=>s.arrow==='end').length>=2);
 assert.ok(geo.shapes.filter(s=>s.dash==='dash').length>=2);
 assert.ok(['A','B','C','x','y'].every(v=>geo.shapes.some(s=>s.text===v)));
});
