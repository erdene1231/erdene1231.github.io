// Reproduce the raw-public JSONB discrepancy without any production access.
// Usage: node tools/tutorial-jsonb-public-audit.mjs HISTORICAL FRESH [OWNER_METADATA_RECEIPT]
// The optional receipt is read locally; only aggregate counts ever leave it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {PGlite} from '@electric-sql/pglite';

const sha=x=>createHash('sha256').update(x).digest('hex');
const named=new Set(['bfs','combinatorics','geometry','kmp','lazy-segment-tree','lca','paths-circuits','probability','scc','sweep-line','tree-basics']);
const manifestRaw=readFileSync(new URL('../audit/tutorial-dual-reader/dual-reader-review.json.gz',import.meta.url));
const manifest=JSON.parse(gunzipSync(manifestRaw)),plans=new Map(manifest.plans.map(p=>[p.id,p]));
const approvedSquare=JSON.parse(readFileSync(new URL('../audit/tutorial-reader-compatibility/legacy-safe-artboard.json',import.meta.url))).plans.find(p=>p.id==='kmp');
const historicalSha='77664ed5c7c3fb866ed6b3a7a595bc1e5e3d46db11e090d5975be0de1e35e1ba';
const freshSha='7cab24ca791046078fd9245a0657f479092fa1b281bffdbbb2767f92f4a39163';

// Cast the original UTF-8 text directly, never JSON.parse -> object -> JSONB.
// The JS round-trip is a SEPARATE comparison, using the same SQL expression.
const hashesSQL=`select value#>>'{body,id}' id,(value->>'revision')::integer revision,
 (value->'body') ? 'revision' as "bodyRevisionPresent",
 encode(sha256(convert_to((value->'body')::text,'UTF8')),'hex') hash
 from jsonb_array_elements($1::text::jsonb)`;
async function hashes(db,text){
 const all=(await db.query(hashesSQL,[text])).rows;
 const reviewed=all.filter(r=>plans.has(r.id));
 assert.equal(reviewed.length,66);assert.equal(new Set(reviewed.map(r=>r.id)).size,66);
 return {total:all.length,rows:new Map(reviewed.map(r=>[r.id,r]))};
}
const counts=(rows,predicate)=>{const selected=manifest.plans.filter(p=>predicate(rows.get(p.id),p));return {
 lessons:selected.length,positions:selected.reduce((n,p)=>n+p.positions.length,0)};};

// Preserve numeric text and decimal precision in PostgreSQL throughout the
// traversal. Only hashes/scale/equality and paths are returned, not values.
// Both variants are embedded into ONE text parameter without reserializing
// the original raw input. Recursive traversal is limited to differing bodies.
const compareSQL=`with recursive variants as(select $1::text::jsonb data),
 rows as(select (v.ord-1)::integer side,b.value#>>'{body,id}' id,b.value->'body' body
  from variants cross join lateral jsonb_array_elements(data) with ordinality v(value,ord)
  cross join lateral jsonb_array_elements(v.value) b(value)),
 pairs as(select r.id,r.body= j.body equal from rows r join rows j on r.id=j.id and r.side=0 and j.side=1
   where r.body::text is distinct from j.body::text),
 walk(side,id,path,val) as(
  select rows.side,rows.id,array[]::text[],rows.body from rows join pairs on rows.id=pairs.id
  union all
  select w.side,w.id,w.path||child.k,child.val from walk w cross join lateral (
   select key k,value val from jsonb_each(case when jsonb_typeof(w.val)='object' then w.val else '{}'::jsonb end)
   union all
   select (ordinality-1)::text,value from jsonb_array_elements(case when jsonb_typeof(w.val)='array' then w.val else '[]'::jsonb end) with ordinality
  ) child
 ) select w.side,w.id,w.path,jsonb_typeof(w.val) kind,pairs.equal as "bodyNumericEquality",
  encode(sha256(convert_to(w.val::text,'UTF8')),'hex') "textHash",
  case when jsonb_typeof(w.val)='number' then scale(w.val::text::numeric) end as "scale",
  case when jsonb_typeof(w.val)='number' then encode(sha256(convert_to(trim_scale(w.val::text::numeric)::text,'UTF8')),'hex') end as "trimmedNumericHash"
 from walk w join pairs on w.id=pairs.id
 where jsonb_typeof(w.val) not in ('object','array')`;
function countLeaf(){return {representationDifferences:0,scaleOnly:0,numericValueChanged:0,otherLeafDifferences:0,
 bodyJsonbEqual:true,scalePairs:{}};}
async function leafDifferences(db,raw,round){
 const rows=(await db.query(compareSQL,['['+raw+','+round+']'])).rows.filter(r=>plans.has(r.id));
 const byId=new Map();
 for(const r of rows){let g=byId.get(r.id);if(!g){g={sides:[new Map(),new Map()],bodyJsonbEqual:r.bodyNumericEquality};byId.set(r.id,g);}
  g.sides[r.side].set(JSON.stringify(r.path),r);}
 const result=new Map();
 for(const [id,g] of byId){
  const out=countLeaf(),[a,b]=g.sides;out.bodyJsonbEqual=g.bodyJsonbEqual;
  for(const key of new Set([...a.keys(),...b.keys()])){
   const old=a.get(key),round=b.get(key);if(old?.textHash===round?.textHash)continue;
   out.representationDifferences++;
   if(old?.kind==='number'&&round?.kind==='number'){
    const scaleKey=`${old.scale}->${round.scale}`;out.scalePairs[scaleKey]=(out.scalePairs[scaleKey]??0)+1;
    if(old.trimmedNumericHash===round.trimmedNumericHash)out.scaleOnly++;
    else out.numericValueChanged++;
   }else out.otherLeafDifferences++;
  }
  result.set(id,out);
 }
 return result;
}
function sumLeaf(values){
 const out=countLeaf();for(const v of values){for(const key of ['representationDifferences','scaleOnly','numericValueChanged','otherLeafDifferences'])out[key]+=v[key];
  out.bodyJsonbEqual&&=v.bodyJsonbEqual;
  for(const [k,n] of Object.entries(v.scalePairs))out.scalePairs[k]=(out.scalePairs[k]??0)+n;
 }return out;
}
function receiptAggregate(path,current){
 if(!path)return null;
 const receipt=JSON.parse(readFileSync(path,'utf8'));
 assert(receipt.mode==='owner-metadata-preflight'&&receipt.historicalManifestSha256===sha(manifestRaw));
 const aggregate={rows:receipt.rows.length,published:0,rawRevisionMatches:0,rawBodyHashMatches:0,rawFullMatches:0,activeDraftCount:0,inactiveFullMatches:0};
 const seen=new Set();for(const row of receipt.rows){assert(plans.has(row.id)&&!seen.has(row.id));seen.add(row.id);
  const entry=current.get(row.id),revision=entry.revision===row.revision,body=entry.hash===row.pgBodySha256;
  if(row.published)aggregate.published++;if(revision)aggregate.rawRevisionMatches++;if(body)aggregate.rawBodyHashMatches++;
  if(revision&&body)aggregate.rawFullMatches++;
  if(row.hasActiveDraft)aggregate.activeDraftCount++;else if(revision&&body)aggregate.inactiveFullMatches++;
 }assert.equal(seen.size,66);
 return aggregate;
}

async function main(){
 const [historicalPath,freshPath,receiptPath]=process.argv.slice(2);
 const historical=readFileSync(historicalPath,'utf8'),fresh=readFileSync(freshPath,'utf8');
 assert.equal(sha(historical),historicalSha);assert.equal(sha(fresh),freshSha);
 assert.equal(sha(manifestRaw),'99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a');
 const historyJs=JSON.stringify(JSON.parse(historical)),freshJs=JSON.stringify(JSON.parse(fresh));
 const db=new PGlite();try{
  const oldRaw=await hashes(db,historical),oldJs=await hashes(db,historyJs),newRaw=await hashes(db,fresh),newJs=await hashes(db,freshJs);
  const beforeNumeric=await leafDifferences(db,historical,historyJs),afterNumeric=await leafDifferences(db,fresh,freshJs);
  const snapshots={};
  for(const [key,{total,rows}] of Object.entries({historicalRaw:oldRaw,historicalJsRoundtrip:oldJs,freshRaw:newRaw,freshJsRoundtrip:newJs}))snapshots[key]={catalogRows:total,
   manifestHashMatches:counts(rows,(r,p)=>r.hash===p.beforePgSha256),manifestRevisionMatches:counts(rows,(r,p)=>r.revision===p.revision),
   manifestFullMatches:counts(rows,(r,p)=>r.hash===p.beforePgSha256&&r.revision===p.revision),
   bodyRevisionPresent:counts(rows,r=>r.bodyRevisionPresent)};
  const known=[...named].sort().map(id=>{
   const plan=plans.get(id),a=oldRaw.rows.get(id),b=oldJs.rows.get(id),c=newRaw.rows.get(id),d=newJs.rows.get(id);
   return {id,historicalRevision:a.revision,freshRevision:c.revision,manifestPgHash:plan.beforePgSha256,
    historicalRawPgHash:a.hash,historicalJsPgHash:b.hash,freshRawPgHash:c.hash,freshJsPgHash:d.hash,
    unchangedRawRevisionAndBody:a.revision===c.revision&&a.hash===c.hash,
    historicalNumeric:beforeNumeric.get(id)??countLeaf(),freshNumeric:afterNumeric.get(id)??countLeaf()};
  });
  const anonymous=[...afterNumeric.keys()].filter(id=>!named.has(id));
  const result={format:1,mode:'offline-public-raw-jsonb-audit',historicalSnapshotSha256:sha(historical),freshSnapshotSha256:sha(fresh),
   manifestSha256:sha(manifestRaw),method:'One original text parameter cast to jsonb in isolated PGlite; SQL jsonb_array_elements and SHA256 of exact body::text. JS parse/stringify tested separately.',
   snapshots,rawHistoryToFreshMatches:counts(newRaw.rows,(r,p)=>r.hash===oldRaw.rows.get(p.id).hash&&r.revision===oldRaw.rows.get(p.id).revision),
   historicalRawToJsDifferences:counts(oldRaw.rows,(r,p)=>r.hash!==oldJs.rows.get(p.id).hash),
   freshRawToJsDifferences:counts(newRaw.rows,(r,p)=>r.hash!==newJs.rows.get(p.id).hash),
   historicalNumericTotal:sumLeaf(beforeNumeric.values()),freshNumericTotal:sumLeaf(afterNumeric.values()),
   knownTechnicalDiagnosis:known,otherRepresentationMismatchAggregate:{lessons:anonymous.length,
    positions:anonymous.reduce((n,id)=>n+plans.get(id).positions.length,0),numeric:sumLeaf(anonymous.map(id=>afterNumeric.get(id)))},
   kmpApprovedSquareAfterMatch:newRaw.rows.get('kmp').hash===approvedSquare.afterPgSha256,
   ownerReceiptAggregate:receiptAggregate(receiptPath,newRaw.rows),
   privacy:'Only aggregates from the optional owner receipt. No draft-existence identifiers or receipt rows; no lesson bodies or numeric values.',
   caveat:'Raw public SQL digests reconcile representation; this is not a migration authorization or postinstall canonical-reader acknowledgement.'};
  console.log(JSON.stringify(result,null,2));
 }finally{await db.close();}
}
try{await main();}catch(e){console.error(String(e.message).slice(0,300));process.exitCode=1;}
