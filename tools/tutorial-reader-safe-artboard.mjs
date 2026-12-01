// Prepare the *reviewed* exact artboard subset against a local anonymous
// get_tutorials snapshot. No database/network connection: PGlite is used
// exclusively for canonical jsonb SHA-256 of complete public fixture bodies.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {validateTutorial} from '../tutorial-model.js';
import {needsGraphWriter} from '../graph-write-protocol.js';
import {classifyArtboardReaderCompatibility} from './tutorial-artboard-compatibility.mjs';
import {protectedIds,pgBodyHash} from './tutorial-visual-batch.mjs';

const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?
 Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
const bodyHash=v=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const sha=v=>createHash('sha256').update(v).digest('hex');
const valueAt=(body,path)=>path.reduce((o,k)=>o?.[k],body);

export async function reviewedArtboardSubset(snapshot,review,db){
 if(!Array.isArray(snapshot)||!Array.isArray(review?.plans))throw Error('Public snapshot and exact artboard review required.');
 const rows=new Map();
 for(const row of snapshot){
  if(!row.body?.id||rows.has(row.body.id)||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid or duplicate public snapshot row.');
  rows.set(row.body.id,row);
 }
 const plans=[];
 for(const reviewed of review.plans){
  if(protectedIds.has(reviewed.id))continue;
  const positions=reviewed.positions.filter(p=>classifyArtboardReaderCompatibility(p.before,p.after).status==='legacy-safe-candidate');
  if(!positions.length)continue;
  const source=rows.get(reviewed.id);
  if(!source||source.revision!==reviewed.revision||bodyHash(source.body)!==reviewed.beforeSha256)
   throw Error('Reviewed source/revision changed: '+reviewed.id);
  const before=source.body,after=structuredClone(before);
  validateTutorial(before);
  if(needsGraphWriter(before))throw Error('Entire reviewed public lesson requires the new reader: '+reviewed.id);
  for(const pos of positions){
   if(!isDeepStrictEqual(valueAt(after,pos.path),pos.before)||bodyHash(pos.before)!==pos.beforeSha256||bodyHash(pos.after)!==pos.afterSha256)
    throw Error('Reviewed block mismatch: '+reviewed.id+'/'+pos.path.join('/'));
   const parent=valueAt(after,pos.path.slice(0,-1));
   parent[pos.path.at(-1)]=structuredClone(pos.after);
  }
  validateTutorial(after);
  if(needsGraphWriter(after))throw Error('Proposed public lesson is not legacy-reader compatible: '+reviewed.id);
  const restored=structuredClone(after);
  for(const pos of positions)valueAt(restored,pos.path.slice(0,-1))[pos.path.at(-1)]=structuredClone(pos.before);
  if(!isDeepStrictEqual(restored,before))throw Error('Review rollback mismatch: '+reviewed.id);
  plans.push({id:reviewed.id,revision:source.revision,beforeSha256:bodyHash(before),afterSha256:bodyHash(after),
   beforePgSha256:await pgBodyHash(db,before),afterPgSha256:await pgBodyHash(db,after),positions});
 }
 return plans;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const raw=readFileSync(process.argv[2]);
 const reviewRaw=readFileSync(new URL('../audit/tutorial-visual-inventory/artboard-review.json.gz',import.meta.url));
 const review=JSON.parse(gunzipSync(reviewRaw));
 const db=new PGlite();
 try{
  const plans=await reviewedArtboardSubset(JSON.parse(raw),review,db);
  process.stdout.write(JSON.stringify({format:1,mode:'legacy-safe-review-only',
   readerBaseline:'a91afab06861d21787b32ef66a10dfbb058d50e8',
   snapshotSha256:sha(raw),artboardReviewSha256:sha(reviewRaw),
   activeDraftStatus:'not queried; owner must recheck inside transaction',
   plans},null,2)+'\n');
 }finally{await db.close();}
}
