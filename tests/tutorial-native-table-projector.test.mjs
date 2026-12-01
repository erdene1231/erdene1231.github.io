import test from 'node:test';
import assert from 'node:assert/strict';
import {dualReaderDatabase,dualSql} from './tutorial-dual-reader-database.mjs';
import {asSemanticTable} from '../tutorial-graph-studio.js';
import {compactNativeLessonGrid} from '../tutorial-native-grid.js';
import {editTableTrack,unmergeTableRange} from '../graph-table-structure.js';

const signature='study_private.project_tutorial_native_semantic_table(jsonb)';
const simple={type:'table',key:'stable-key',headers:['Орой','Index'],rows:[['$x+1$','1'],['Хариу','2']]};
const styled={type:'table',key:'styled',headers:['$n$','English'],rows:[['$x$','$x$'],['Монгол','Value']],
 gridPresentation:{colors:[{row:1,col:1,color:'#258f82'},{row:0,col:0,color:'#FF00AA'}],
  merges:[{row:0,col:0,rowSpan:1,colSpan:2}],fontSizes:[{row:0,col:1,size:14.5},{row:-1,col:1,size:21},{row:0,col:0,size:14.5}]}};
const native=source=>{const n=asSemanticTable(source);assert.ok(n);return n;};
const mutate=(n,fn)=>{const copy=structuredClone(n);fn(copy,copy.shapes[0]);return copy;};

test('owner-only native semantic-table projector validates exact lossless old/current reader pairing',async t=>{
 const db=await dualReaderDatabase();t.after(()=>db.close());
 const catalogDigest=async()=>{const {rows:[r]}=await db.query("select count(*)::int as count, md5(coalesce(jsonb_agg(to_jsonb(c) order by id)::text,'')) as digest from public.tutorial_catalog c");return r;};
 const originalCatalog=await catalogDigest();
 await db.exec(dualSql('proposals/tutorial-native-table-projector.sql'));
 const project=async value=>(await db.query('select '+signature.replace('(jsonb)','($1::text::jsonb)')+' as projection',
  [typeof value==='string'?value:JSON.stringify(value)])).rows[0].projection;
 const projectText=async value=>(await db.query('select study_private.project_tutorial_native_semantic_table($1::text::jsonb)::text as projection',[value])).rows[0].projection;
 await t.test('owner-only immutable SECURITY INVOKER, no auth roles can execute and no data mutation',async()=>{
  const {rows:[r]}=await db.query(`select proowner::regrole::text as owner,proacl::text acl,prosecdef,provolatile,proconfig,
   has_function_privilege('anon',oid,'EXECUTE') as anon,has_function_privilege('authenticated',oid,'EXECUTE') as authenticated,
   has_function_privilege('service_role',oid,'EXECUTE') as service
   from pg_proc where oid=$1::regprocedure`,[signature]);
  assert.equal(r.owner,'postgres');assert.equal(r.acl,'{postgres=X/postgres}');assert.equal(r.prosecdef,false);assert.equal(r.provolatile,'i');
  assert.deepEqual(r.proconfig,['search_path=""']);assert.equal(r.anon,false);assert.equal(r.authenticated,false);assert.equal(r.service,false);
  assert.deepEqual(await catalogDigest(),originalCatalog);
 });
 await t.test('exact simple, existing style order, MathJax, bilingual raw text and stable key roundtrip',async()=>{
  for(const source of [simple,styled,{...simple,gridPresentation:{}},{...simple,gridPresentation:{colors:[],merges:[],fontSizes:[]}}]){
   const n=native(source),result=await project(n);
   assert.deepEqual(result,source);assert.deepEqual(result,compactNativeLessonGrid(n));
   const {rows:[r]}=await db.query('select study_private.tutorial_reader_conversion_matches($1::jsonb,$2::jsonb) as valid',[result,n]);assert.equal(r.valid,true);
  }
 });
 await t.test('lossless cell/row/column edits preserve existing geometry and regenerate the edited legacy view',async()=>{
  const n=native(simple);
  const cell=mutate(n,(_,s)=>{s.rows[0][0]='$x+2$';s.colLabels[1]='New header';});
  assert.deepEqual(await project(cell),compactNativeLessonGrid(cell));
  const row=mutate(cell,(_,s)=>{s.rows.push(['$$z$$','3']);});
  assert.deepEqual(await project(row),compactNativeLessonGrid(row));
  const col=mutate(row,(_,s)=>{s.colLabels.push('Added');s.rows.forEach((row,i)=>row.push(String(i)));});
  assert.deepEqual(await project(col),compactNativeLessonGrid(col));
  const remove=mutate(col,(_,s)=>{s.rows.pop();s.colLabels.splice(1,1);s.rows.forEach(row=>row.splice(1,1));});
  assert.deepEqual(await project(remove),compactNativeLessonGrid(remove));
  assert.deepEqual(remove.lessonGrid.frame,n.lessonGrid.frame);
 });
 await t.test('actual structural track insertions hold empty cells and headers until filled, then project exact MathJax table',async()=>{
  const original=native(simple);
  const row=mutate(original,(g,s)=>{g.shapes[0]=editTableTrack(s,'row',1,1);});
  assert.deepEqual(row.shapes[0].rows[1],['','']);
  assert.equal(await project(row),null);assert.equal(compactNativeLessonGrid(row),null);
  const partlyFilled=mutate(row,(_,s)=>{s.rows[1][0]='$$n^2$$';});
  assert.equal(await project(partlyFilled),null);
  const filledRow=mutate(partlyFilled,(_,s)=>{s.rows[1][1]='Нэмсэн мөр';});
  const expectedRow={...simple,rows:[simple.rows[0],['$$n^2$$','Нэмсэн мөр'],simple.rows[1]]};
  assert.deepEqual(await project(filledRow),expectedRow);
  assert.deepEqual(await project(filledRow),compactNativeLessonGrid(filledRow));
  const column=mutate(filledRow,(g,s)=>{g.shapes[0]=editTableTrack(s,'column',1,1);});
  assert.equal(column.shapes[0].colLabels[1],'');assert.deepEqual(column.shapes[0].rows.map(r=>r[1]),['','','']);
  assert.equal(await project(column),null);assert.equal(compactNativeLessonGrid(column),null);
  const headerOnly=mutate(column,(_,s)=>{s.colLabels[1]='$k$';});
  assert.equal(await project(headerOnly),null);
  const filledColumn=mutate(headerOnly,(_,s)=>{['$i$','Дундах','$j$'].forEach((text,r)=>s.rows[r][1]=text);});
  const expectedColumn={...expectedRow,headers:['Орой','$k$','Index'],rows:[['$x+1$','$i$','1'],['$$n^2$$','Дундах','Нэмсэн мөр'],['Хариу','$j$','2']]};
  assert.deepEqual(await project(filledColumn),expectedColumn);
  assert.deepEqual(await project(filledColumn),compactNativeLessonGrid(filledColumn));
  assert.deepEqual(filledColumn.lessonGrid.frame,original.lessonGrid.frame);
 });
 await t.test('inserting inside a vertical merge holds distinct covered text or font; unmerge or exact equalization releases projection',async()=>{
  const source={type:'table',key:'vertical-merge',headers:['Монгол','$n$'],rows:[['$x$','A'],['$x$','B'],['End','C']],
   gridPresentation:{merges:[{row:0,col:0,rowSpan:2,colSpan:1}],fontSizes:[{row:0,col:0,size:14},{row:1,col:0,size:14}]}};
  const original=native(source);
  const inserted=mutate(original,(g,s)=>{g.shapes[0]=editTableTrack(s,'row',1,1);});
  assert.deepEqual(inserted.shapes[0].merges,[[0,0,3,1]]);
  assert.deepEqual(inserted.shapes[0].rows[1],['','']);
  assert.deepEqual(inserted.shapes[0].cellFontSizes,{'0,0':14,'2,0':14});
  assert.equal(await project(inserted),null);
  // Actual track edit moved the old style address; its presentation order
  // remains stale. Filling cells alone cannot silently normalize that metadata.
  const filledStale=mutate(inserted,(_,s)=>{s.rows[1]=['$x$','Inserted'];s.cellFontSizes['1,0']=14;});
  assert.equal(await project(filledStale),null);
  // Isolate the merge guard using explicitly exact current style metadata.
  // This is a synthetic canonical fixture, not an automatic UI rewrite.
  const mismatchText=mutate(filledStale,(g,s)=>{
   g.lessonGrid.presentation.fontSizes=['0,0','2,0','1,0'];s.rows[1][0]='$y$';
  });
  assert.equal(await project(mismatchText),null);assert.equal(compactNativeLessonGrid(mismatchText),null);
  const mismatchFont=mutate(mismatchText,(_,s)=>{s.rows[1][0]='$x$';s.cellFontSizes['1,0']=15;});
  assert.equal(await project(mismatchFont),null);assert.equal(compactNativeLessonGrid(mismatchFont),null);
  const equalized=mutate(mismatchFont,(_,s)=>{s.cellFontSizes['1,0']=14;});
  const equalLegacy=await project(equalized);
  assert.deepEqual(equalLegacy,compactNativeLessonGrid(equalized));
  assert.deepEqual(equalLegacy.gridPresentation.merges,[{row:0,col:0,rowSpan:3,colSpan:1}]);
  assert.deepEqual(equalLegacy.rows,[['$x$','A'],['$x$','Inserted'],['$x$','B'],['End','C']]);
  const unmerged=mutate(mismatchText,(g,s)=>{g.shapes[0]=unmergeTableRange(s,[0,0,3,1]);g.shapes[0].cellFontSizes['1,0']=15;});
  const unmergedLegacy=await project(unmerged);
  assert.deepEqual(unmergedLegacy,compactNativeLessonGrid(unmerged));
  assert.deepEqual(unmergedLegacy.gridPresentation.merges,[]);
  assert.deepEqual(unmergedLegacy.rows,[['$x$','A'],['$y$','Inserted'],['$x$','B'],['End','C']]);
  assert.deepEqual(unmergedLegacy.gridPresentation.fontSizes,[{row:0,col:0,size:14},{row:2,col:0,size:14},{row:1,col:0,size:15}]);
  assert.deepEqual(unmerged.lessonGrid.frame,original.lessonGrid.frame);
 });
 await t.test('matching ordered style edits, exact merges and numeric-token scale',async()=>{
  const n=native(styled),updated=mutate(n,(g,s)=>{
   s.cellColors['1,0']='#123456';g.lessonGrid.presentation.colors.push('1,0');
   s.cellFontSizes['1,1']=18.25;g.lessonGrid.presentation.fontSizes.push('1,1');
   s.colLabelFontSizes['1']=22.5;
  });
  assert.deepEqual(await project(updated),compactNativeLessonGrid(updated));
  const raw=JSON.stringify(n).replaceAll('14.5','14.50000').replace('"1":21','"1":21.0000');
  const text=await projectText(raw);assert.match(text,/14\.50000/);assert.match(text,/21\.0000/);
  assert.equal((text.match(/14\.50000/g)||[]).length,2);
  const {rows:[r]}=await db.query(`select study_private.tutorial_reader_conversion_matches($1::text::jsonb,$2::text::jsonb) as valid`,[text,raw]);assert.equal(r.valid,true);
 });
 await t.test('reject unsupported templates, unknown fields, moved frame, layer/style and raw frame-scale drift',async()=>{
  const n=native(simple);
  const cases=[
   mutate(n,g=>{g.kind='tree';}),mutate(n,g=>{g.lessonGrid.kind='array';}),mutate(n,g=>{delete g.lessonGrid;}),
   mutate(n,g=>{g.caption='Caption';}),mutate(n,g=>{g.detailKey='extra';}),mutate(n,g=>{g.layers=[];}),
   mutate(n,g=>{g.groups=[];}),mutate(n,g=>{g.artboard.heightUnits=100;}),mutate(n,g=>{g.artboard.font='serif';}),
   mutate(n,g=>{g.nodes[0].label='hidden';}),mutate(n,g=>{g.shapes.push(structuredClone(g.shapes[0]));}),
   mutate(n,(_,s)=>{s.x+=1;}),mutate(n,(_,s)=>{s.cellHighlights=['0,0'];}),mutate(n,(_,s)=>{s.fill='#ff0000';}),
   mutate(n,g=>{g.key=1;}),mutate(n,g=>{g.lessonGrid.presentation={opaque:true};}),
   JSON.stringify(n).replace('"x":50','"x":50.00'),JSON.stringify(n).replace('"version":1','"version":1.0')
  ];
  // Only the metadata frame token's scale changes, not actual geometry.
  const frameRaw=JSON.stringify(n).replace(/"frame":\[(\d+)/,'"frame":[$1.00');cases.push(frameRaw);
  for(const value of cases)assert.equal(await project(value),null,typeof value==='string'?value:JSON.stringify(value));
  assert.equal(await project('null'),null);assert.equal(await project('[]'),null);
 });
 await t.test('reject stale metadata, incompatible merges, unsupported MathJax, blank or oversized legacy table',async()=>{
  const s=native(styled),n=native(simple);
  const invalid=[
   mutate(s,(_,shape)=>{shape.cellColors['1,0']='#123456';}),
   mutate(s,g=>{g.lessonGrid.presentation.colors.push('1,0');}),
   mutate(s,(_,shape)=>{delete shape.cellColors['1,1'];}),
   mutate(s,(_,shape)=>{shape.rows[0][1]='different merged cell';}),
   mutate(s,(_,shape)=>{shape.cellFontSizes['0,1']=15;}),
   mutate(s,(_,shape)=>{shape.merges.push([0,0,2,2]);}),
   mutate(n,(_,shape)=>{shape.cellColors={};}),
   mutate(n,(_,shape)=>{shape.rows[0][0]='';}),
   mutate(n,(_,shape)=>{shape.colLabels[0]='  ';}),
   mutate(n,(_,shape)=>{shape.rows[0].pop();}),
   mutate(n,(_,shape)=>{shape.colLabels=Array(9).fill('A');shape.rows=[Array(9).fill('B')];}),
   mutate(n,(_,shape)=>{shape.rows=Array.from({length:21},()=>['A','B']);}),
   mutate(n,(_,shape)=>{shape.rows[0][0]='x'.repeat(161);}),
   mutate(n,(_,shape)=>{shape.colLabels=Array(8).fill('A');shape.rows=Array.from({length:20},()=>Array(8).fill('😺'.repeat(160)));}),
   ...['$unmatched','\\(x\\)','\\[x\\]','\\begin{align}x\\end{align}','cost \\$2','$$ $$'].map(value=>mutate(n,(_,shape)=>{shape.rows[0][0]=value;}))
  ];
  for(const value of invalid)assert.equal(await project(value),null);
 });
 assert.deepEqual(await catalogDigest(),originalCatalog);
 const {rows:[overlays]}=await db.query('select count(*)::int as count from study_private.tutorial_reader_legacy_blocks');assert.equal(overlays.count,0);
});
