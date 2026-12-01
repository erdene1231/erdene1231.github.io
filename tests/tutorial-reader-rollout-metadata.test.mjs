import test from 'node:test';
import assert from 'node:assert/strict';
import {rolloutMetadataQuery,recordedRolloutMetadataQuery} from '../tools/tutorial-reader-rollout-metadata.mjs';
import {dualReaderBaselineDatabase,fixtureActor} from './tutorial-dual-reader-database.mjs';
import {pgBodyHash,protectedIds} from '../tools/tutorial-visual-batch.mjs';
import {loadRecordedDualReaderPlan} from '../tools/tutorial-dual-reader-batch.mjs';

const hash='a'.repeat(64);
test('only the 66 historical public candidate IDs are requested by the owner metadata SQL',()=>{
 const query=recordedRolloutMetadataQuery(),plans=loadRecordedDualReaderPlan().plans;
 assert.equal(plans.length,66);
 for(const plan of plans)assert(query.includes("('"+plan.id+"')"));
 for(const id of protectedIds)assert(!query.includes("('"+id+"')"));
 assert.match(query,/left join public\.tutorial_catalog c on c\.id=expected\.id and c\.published/);
 assert.match(query,/exists\(select 1 from public\.tutorial_drafts d where d\.tutorial_id=expected\.id\)/);
 assert.doesNotMatch(query,/\b(?:insert|update|delete|alter|grant|truncate|drop)\b/i);
 assert.throws(()=>rolloutMetadataQuery(['a','a'],hash),/metadata scope/);
 assert.throws(()=>rolloutMetadataQuery(['sorting'],hash),/metadata scope/);
 assert.throws(()=>rolloutMetadataQuery(["x'; select 1"],hash),/metadata scope/);
});

test('the exact metadata receipt SELECT returns no lesson or draft bodies and no hidden source hash',async()=>{
 const db=await dualReaderBaselineDatabase({actors:[fixtureActor]});
 try{
  const body=id=>({id,title:'Synthetic receipt only',summary:'',category:'Test',levelKey:'beginner',level:'Анхан шат',order:1,related:[],prerequisiteIds:[],sections:[{title:'Example',blocks:[{type:'p',text:'Never part of receipt'}]}]});
  const lesson=body('public-fixture'),hidden=body('hidden-fixture');
  await db.query('insert into tutorial_catalog(id,body,revision,published) values($1,$2,7,true),($3,$4,3,false)',[lesson.id,lesson,hidden.id,hidden]);
  await db.query('insert into tutorial_drafts(tutorial_id,editor_id,body,base_revision,revision) values($1,$2,$3,7,1)',[lesson.id,fixtureActor,lesson]);
  await db.exec('begin read only');
  const receipt=(await db.query(rolloutMetadataQuery([lesson.id,hidden.id,'missing-fixture'],hash))).rows[0].receipt;
  await db.exec('commit');
  assert.equal(receipt.mode,'owner-metadata-preflight');assert.equal(receipt.format,1);assert.equal(receipt.historicalManifestSha256,hash);
  assert.match(receipt.checkedAt,/Z$/);
  assert.deepEqual(receipt.rows,[{id:hidden.id,revision:null,published:false,pgBodySha256:null,hasActiveDraft:false},
   {id:'missing-fixture',revision:null,published:false,pgBodySha256:null,hasActiveDraft:false},
   {id:lesson.id,revision:7,published:true,pgBodySha256:await pgBodyHash(db,lesson),hasActiveDraft:true}]);
  assert(!JSON.stringify(receipt).includes('Never part of receipt'));
 }finally{await db.close();}
});
