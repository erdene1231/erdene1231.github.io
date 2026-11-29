import test from 'node:test';
import assert from 'node:assert/strict';
import {validateExtendedBlock} from '../tutorial-blocks.js';
import {segmentTreePoints,treePlot} from '../tutorial-segment-tree.js';

const fixture=()=>({type:'diagram',kind:'dp',rows:[['5','8','6','3','2','9','2','6','7','1','7','5','6','2','3','2']],segmentTree:{
  version:1,nodes:['90/0','45/0','45/0','22/0','23/0','20/2','17/0','13/0','9/0','11/0','8/2','8/0','12/0','8/2','5/0'],
  path:[2,3,5,6,7,10,11,14,21],changed:[5],range:[5,14]
}});
test('reference figure retains all 31 text values, structure, tags, and interval semantics',()=>{
  const b=fixture();assert(validateExtendedBlock(b));
  const pts=segmentTreePoints(b);
  assert.equal(pts.length,31);
  assert.deepEqual(pts.map(p=>p.label),[...b.segmentTree.nodes,...b.rows[0]]);
  assert.deepEqual(pts.filter(p=>p.tagged).map(p=>p.id),[6,11,14,21]);
  assert.deepEqual(pts.filter(p=>p.visited).map(p=>p.id),b.segmentTree.path);
  assert.equal(pts[0].total,90);
  assert.equal(pts.find(p=>p.id===6).total,28);
  assert.equal(pts.find(p=>p.start===8&&p.leaf).total,9);
  assert.deepEqual(treePlot(),{width:989,height:571,left:74,cell:52.5625,firstY:60,stepY:105,leafY:454,radius:43.5});
  assert.deepEqual(pts.filter(p=>p.leaf).map(p=>p.start),Array.from({length:16},(_,i)=>i));
});
test('rejects unrelated layouts, malformed labels, impossible ranges and unsafe metadata',()=>{
  for(const edit of [
    b=>b.kind='graph',
    b=>delete b.rows,
    b=>b.rows[0].splice(0,1),
    b=>b.rows[0][0]='5e3',
    b=>b.rows[0][0]='<img src=x>',
    b=>b.segmentTree.nodes[0]='90\/Infinity',
    b=>b.segmentTree.nodes[0]='90/0\n',
    b=>b.segmentTree.path=[1],
    b=>b.segmentTree.path=[5,5],
    b=>b.segmentTree.changed=[4],
    b=>b.segmentTree.range=[5,17],
    b=>b.segmentTree.range=[8,5],
    b=>b.segmentTree.tag='script',
  ]){const b=fixture();edit(b);assert.throws(()=>validateExtendedBlock(b));}
  assert(validateExtendedBlock({type:'diagram',kind:'dp',rows:[['$a[1]$','$a[2]$']]}));
});
test('supports smaller complete trees with negative values and no range marker',()=>{
  const b={type:'diagram',kind:'dp',rows:[['5','-6','2','4']],
    segmentTree:{version:1,nodes:['5/0','-1/-2','6/2'],path:[],changed:[]}};
  assert(validateExtendedBlock(b));
  assert.deepEqual(segmentTreePoints(b).map(p=>p.total),[5,-5,10,3,-8,4,6]);
  assert(treePlot(4).width<treePlot().width);
});

test('both language variants retain the native figure through draft backup and publication',async()=>{
  const {parseTutorialBackup}=await import('../tutorial-backup.js');
  const {publicationBody}=await import('../tutorial-publication.js');
  const block=fixture();
  const lesson={id:'lazy-segment-tree',levelKey:'advanced',order:25,title:'Хойшлуулсан шинэчлэлт',
    sections:[{key:'lazy',title:'Мод',blocks:[{...block,caption:'Модны төлөв'}]}],
    translations:{en:{title:'Lazy propagation',sections:[{key:'lazy',title:'Tree',blocks:[{...block,caption:'The tree state'}]}]}}};
  const backup=parseTutorialBackup(JSON.stringify({body:lesson,revision:10}),lesson.id);
  assert.deepEqual(backup,lesson);
  const published=publicationBody(backup,[],[]);
  for(const view of [published,published.translations.en]){
    assert.deepEqual(view.sections[0].blocks[0].segmentTree,block.segmentTree);
    assert.deepEqual(view.sections[0].blocks[0].rows,block.rows);
  }
});
