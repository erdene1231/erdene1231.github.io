import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonicalGraphDiagram,splitGraphForLibrary,restoreTutorialGraph,graphIndependentReadingSize} from '../graph-format.js';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {previewTutorialGraphCorpus} from '../tools/check_tutorial_graph_format.mjs';
import {graphSnapshot} from '../graph-library.js';
import {edgeMode,edgeRoutes} from '../graph-edge-routes.js';

const fixture=()=>({
 type:'diagram',kind:'tree',directed:true,key:'block-123',caption:'Өгөгдөл',
 metadata:{lesson:'cycle',nested:{keep:true}},highlights:['a'],
 nodes:[
  {id:'a',label:'A',x:0,y:100,color:'#1a2b3c',textColor:'#ffeeff',annotation:'Эхлэл',annotationDx:-9,annotationDy:34,annotationColor:'#338855'},
  {id:'b',label:'B',x:100,y:0},
 ],
 edges:[['a','b'],['b','a'],['a','a'],['b','b'],['a','b']],
 edgeStyles:[
  {label:'capacity = 3',labelDx:4,labelDy:-12,color:'#bbaa22',direction:'reverse'},
  {direction:'both',label:'5'},
  {label:'7',direction:'none'},
  {color:'#2277ee'},
 ],
});

test('legacy direction is materialized without changing weighted styles, mixed arrows, loops, topology or coordinates',()=>{
 const before=fixture(),saved=structuredClone(before),after=canonicalGraphDiagram(before);
 assert.equal(Object.hasOwn(after,'directed'),false);
 assert.deepEqual(after.edgeStyles.map(s=>s.direction),['reverse','both','none','forward','forward']);
 assert.deepEqual(after.nodes,before.nodes);
 assert.deepEqual(after.edges,before.edges);
 assert.deepEqual(after.metadata,before.metadata);
 assert.equal(after.caption,before.caption);
 assert.equal(after.key,before.key);
 for(const [i,s] of before.edgeStyles.entries()){
  for(const k of Object.keys(s))assert.deepEqual(after.edgeStyles[i][k],s[k]);
 }
 const pixels=[{x:30,y:310,rx:22},{x:560,y:28,rx:22}];
 assert.deepEqual(edgeRoutes(after,pixels),edgeRoutes(before,pixels));
 assert.deepEqual(before,saved);
 for(let i=0;i<before.edges.length;i++)assert.equal(edgeMode(after,i),edgeMode(before,i));
 assert.deepEqual(canonicalGraphDiagram(after),after);
});

test('false and absent defaults remain undirected and a canonical isolated vertex is idempotent',()=>{
 for(const directed of [undefined,false]){
  const before=fixture();delete before.edgeStyles;
  if(directed===undefined)delete before.directed;else before.directed=directed;
  assert.deepEqual(canonicalGraphDiagram(before).edgeStyles,Array.from({length:before.edges.length},()=>({direction:'none'})));
 }
 const isolated={type:'diagram',kind:'graph',nodes:[{id:'zero',label:'0'}],edges:[],edgeStyles:[]};
 assert.deepEqual(canonicalGraphDiagram(isolated),isolated);
});

test('private Graph Library projection is compatible with existing RPC payload and restores tutorial-only fields losslessly',()=>{
 const block=fixture(),split=splitGraphForLibrary(block);
 assert.deepEqual(split.tutorialFields,{key:block.key,metadata:block.metadata});
 assert.deepEqual(graphSnapshot(split.document),split.document);
 assert.deepEqual(restoreTutorialGraph(split.document,split.tutorialFields),canonicalGraphDiagram(block));
 assert.throws(()=>restoreTutorialGraph(split.document,{directed:true}),/давхардах/);
 assert.throws(()=>restoreTutorialGraph({...split.document,key:'bad'}),/дэмжигдээгүй/);
 const legacyPrivate=graphSnapshot(block);
 assert.deepEqual(restoreTutorialGraph(legacyPrivate,split.tutorialFields),canonicalGraphDiagram(block));
});

test('bad known fields are rejected, unknown tutorial node/edge fields are kept but never silently stripped into the library',()=>{
 const before=fixture();
 assert.throws(()=>canonicalGraphDiagram({...before,edges:[['a','missing']],edgeStyles:[]}));
 assert.throws(()=>canonicalGraphDiagram({...before,edgeStyles:[{direction:'imported'}]}));
 assert.throws(()=>canonicalGraphDiagram({...before,edgeStyles:[null]}));
 const withNode={...before,nodes:[{...before.nodes[0],custom:42},before.nodes[1]]};
 assert.equal(canonicalGraphDiagram(withNode).nodes[0].custom,42);
 assert.throws(()=>splitGraphForLibrary(withNode),/custom/);
 const withStyle={...before,edgeStyles:[{...before.edgeStyles[0],extra:42}]};
 assert.equal(canonicalGraphDiagram(withStyle).edgeStyles[0].extra,42);
 assert.throws(()=>splitGraphForLibrary(withStyle),/extra/);
});

test('corpus preview preserves both locales and keyed non-graph content but does not rewrite hidden metadata',()=>{
 const first=fixture(),second={...first,caption:'Translated caption'};
 const grid={type:'diagram',kind:'array',key:'grid',caption:'array remains literal',rows:[['1','2']]};
 const input=[{revision:5,body:{id:'tree-dp',title:'DP',levelKey:'advanced',order:71,
  sections:[{key:'mn',title:'Жишээ',blocks:[grid,first]}],
  translations:{en:{title:'DP in English',sections:[{key:'en',blocks:[second]}]}},
  learningRelations:{prerequisiteIds:['graph-theory']}}}];
 const original=structuredClone(input),{report,preview}=previewTutorialGraphCorpus(input);
 assert.equal(report.blocked,false);
 assert.equal(report.changedGraphs,2);
 assert.equal(report.materializedDirections,4);
 assert.equal(report.explicitDirections,6);
 assert.deepEqual(report.translationPairs,{exact:0,visualIgnoringCaption:1,geometry:1});
 assert.deepEqual(report.changes[0].blockPaths,['/sections/0/blocks/1','/translations/en/sections/0/blocks/0']);
 assert.notEqual(report.changes[0].beforeHash,report.changes[0].afterHash);
 assert.equal(preview[0].revision,5);
 assert.deepEqual(preview[0].body.sections[0].blocks[0],grid);
 assert.deepEqual(preview[0].body.learningRelations,original[0].body.learningRelations);
 const rerun=previewTutorialGraphCorpus(preview);
 assert.equal(rerun.report.changedGraphs,0);
 assert.deepEqual(rerun.preview,preview);
 assert.deepEqual(input,original);
 const hidden=structuredClone(input);hidden[0].body.opaque=fixture();
 const unavailable=previewTutorialGraphCorpus(hidden);
 assert.ok(unavailable.report.blocked);
 assert.deepEqual(unavailable.report.unsupportedLocations,[{id:'tree-dp',path:'/opaque'}]);
 assert.deepEqual(unavailable.preview[0].body.opaque,hidden[0].body.opaque);
});

test('reading size is invariant for legacy and explicit edge directions while preserving prose and nonempty styles',()=>{
 const b=fixture(),sections=[{title:'Keep this lesson',blocks:[{type:'note',text:'Read me'},b]}];
 const after=[{...sections[0],blocks:[sections[0].blocks[0],canonicalGraphDiagram(b)]}];
 assert.equal(graphIndependentReadingSize(sections),graphIndependentReadingSize(after));
 const prior=graphIndependentReadingSize(after);
 after[0].blocks[0]={type:'note',text:'Read me and this additional text'};
 assert.ok(graphIndependentReadingSize(after)>prior);
 const long=graphIndependentReadingSize(after);
 after[0].blocks[1].edgeStyles[0].label+=' and this longer weight label';
 assert.ok(graphIndependentReadingSize(after)>long);
});

test('embedded raster bytes do not inflate lesson reading time, but alt descriptions still count',()=>{
 const sections=[{blocks:[{type:'diagram',kind:'graph',shapes:[{type:'image',src:'data:image/png;base64,AAAA',alt:'Diagram'}]}]}];
 const original=graphIndependentReadingSize(sections), image=sections[0].blocks[0].shapes[0];
 image.src+='A'.repeat(30000);
 assert.equal(graphIndependentReadingSize(sections),original);
 image.alt+=' showing the shortest paths';
 assert.ok(graphIndependentReadingSize(sections)>original);
 assert.equal(image.src.length,30026);
});

test('reviewed semantic table reading size is identical in legacy and canonical public views',()=>{
 const table={type:'table',key:'reading-grid',headers:['$x$','Cost'],rows:[['2','5'],['6','9']],
  gridPresentation:{colors:[{row:0,col:1,color:'#112233'}],fontSizes:[{row:-1,col:1,size:18}]}};
 const native=asSemanticTable(table);
 const sections=[{title:'See data',blocks:[{type:'p',text:'Read the table'},table]}];
 const canonical=[{...sections[0],blocks:[sections[0].blocks[0],native]}];
 assert.equal(graphIndependentReadingSize(canonical),graphIndependentReadingSize(sections));
 const before=structuredClone(canonical);
 graphIndependentReadingSize(canonical);assert.deepEqual(canonical,before);
 const changed=structuredClone(table);changed.rows[1][1]='9 plus more details';
 assert.ok(graphIndependentReadingSize([{blocks:[asSemanticTable(changed)]}])>graphIndependentReadingSize([{blocks:[native]}]));
});
