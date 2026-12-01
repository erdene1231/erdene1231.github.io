import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {planGraphHeight} from '../graph-height.js';
import {dualReaderHash} from '../tools/tutorial-dual-reader-batch.mjs';
import {prepareLosslessLessonPlan,pgJsonbAt,pgJsonbSet} from '../tools/tutorial-jsonb-reconciliation.mjs';

const path=['sections',0,'blocks',0];
function review(rawHeight,rawWidth='800.000'){
 const body={id:'raw-dimensions',title:'Precision',summary:'Math',category:'Test',levelKey:'beginner',order:1,
  sections:[{title:'MN',blocks:[{type:'diagram',kind:'graph',nodes:[{id:'a',label:'$x$',x:'RAW_X',y:40}],edges:[],artboard:{width:'RAW_W',height:'RAW_H'}}]}],
  translations:{en:{title:'English',summary:'Math',sections:[{title:'EN',blocks:[{type:'p',text:'Unchanged'}]}]}}};
 const text=JSON.stringify(body).replace('"RAW_W"',rawWidth).replace('"RAW_H"',rawHeight).replace('"RAW_X"','30.123456789012345678900');
 const before=JSON.parse(text).sections[0].blocks[0],after=planGraphHeight(before).document;
 return {text,before,plan:{id:body.id,revision:7,positions:[{path,kind:'artboard',before,after,beforeSha256:dualReaderHash(before),afterSha256:dualReaderHash(after)}]}};
}

test('lossless artboard conversion preserves numeric coordinate and dimension text but refuses rounded dimensions',async()=>{
 const db=new PGlite();
 try{
  const source=review('480.00'),result=await prepareLosslessLessonPlan(db,source.text,source.plan),p=result.positions[0];
  assert.match(p.canonicalPgText,/30\.123456789012345678900/);
  assert.equal(await pgJsonbAt(db,p.canonicalPgText,['artboard','width']),'800.000');
  assert.equal(await pgJsonbAt(db,p.canonicalPgText,['artboard','height']),'480.00');
  assert.equal(await pgJsonbAt(db,p.canonicalPgText,['artboard','heightUnits']),'60');
  const {rows:[removed]}=await db.query("select ($1::jsonb #- '{artboard,heightUnits}')::text value",[p.canonicalPgText]);
  assert.equal(removed.value,p.sourcePgText);
  assert.equal(await pgJsonbSet(db,result.afterBodyText,path,p.sourcePgText),result.beforeBodyText);
  // JSON.parse rounds away the difference in these inputs. The ratio and the
  // padded threshold must never be derived from the lossy dimensions alone.
  for(const height of ['480.000000000000000001','399.999999999999999999']){
   const rounded=review(height);assert.equal(planGraphHeight(rounded.before).kind,'exact');
   await assert.rejects(prepareLosslessLessonPlan(db,rounded.text,rounded.plan),/numeric precision requires explicit block-level review/);
  }
  const roundedWidth=review('480.00','800.000000000000000001');
  await assert.rejects(prepareLosslessLessonPlan(db,roundedWidth.text,roundedWidth.plan),/numeric precision requires explicit block-level review/);
  const padded=review('399');assert.equal(planGraphHeight(padded.before).kind,'padded');
  await assert.rejects(prepareLosslessLessonPlan(db,padded.text,padded.plan),/padded/);
 }finally{await db.close();}
});
