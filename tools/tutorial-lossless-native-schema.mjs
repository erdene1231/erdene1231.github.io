// Offline receipt/query generator for the exact native-table publication
// release. The SQL is metadata-only: no tutorial rows, draft bodies or history,
// writes, grants, credentials or network connection. Run it as the existing
// unimpersonated owner, then retain the result locally with the batch review.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {afterFingerprints,nativeTablePublishProposalSql} from './build-tutorial-native-table-publish.mjs';

export const nativePublishPatchSha256='3b978c8524d6cfcba70267a72632b0c306967263c550700027a8045d70fbd0d0';
export const nativeSchemaProfile='native-table-publish';
const mode='owner-native-publish-schema';
const sha=value=>createHash('sha256').update(value).digest('hex');
const q=value=>"'"+value.replaceAll("'","''")+"'";
const relationNames=['public.tutorial_catalog','study_private.tutorial_reader_legacy_blocks'];
const publicationRoutine='public.check_tutorial_publication()';
const publicationTrigger='tutorial_publication_check';
const owner='postgres';
const documentRoutine='public.admin_tutorial_document(text)';
const historicalDocumentAcl='{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}';
const installedDocumentAcl='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}';
function patchPinned(){
 const artifact=readFileSync(new URL('../audit/tutorial-native-table-publish/release.sql',import.meta.url));
 if(sha(artifact)!==nativePublishPatchSha256||sha(nativeTablePublishProposalSql())!==nativePublishPatchSha256)
  throw Error('Exact reviewed native publication patch bytes differ.');
}
function fkTrigger(relation,routine,type){return {relation,routine,type,enabled:'O',internal:true,constraint:true,
 deferrable:false,initiallyDeferred:false,args:0,argBytes:0,qualIsNull:true,columns:'',oldTable:null,newTable:null};}
function expectedEvidence(){
 patchPinned();
 return {
  routines:afterFingerprints().map(([signature,definitionMd5,acl,volatility,securityDefiner])=>({signature,definitionMd5,acl,owner,volatility,securityDefiner,config:['search_path=""']})),
  relations:[
   {relation:relationNames[0],kind:'r',owner,acl:'{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}',rls:true,forceRls:false,policyCount:0,columnAclCount:0,primaryKeys:[['id']]},
   {relation:relationNames[1],kind:'r',owner,acl:'{postgres=arwdDxtm/postgres}',rls:true,forceRls:false,policyCount:0,columnAclCount:0,primaryKeys:[['tutorial_id','path']]}
  ],
  triggers:[{name:publicationTrigger,relation:relationNames[0],routine:publicationRoutine,type:23,enabled:'O',internal:false,constraint:false,
   deferrable:false,initiallyDeferred:false,args:0,argBytes:0,qualIsNull:true,columns:'',oldTable:null,newTable:null}],
  foreignKeys:[{name:'tutorial_reader_legacy_blocks_tutorial_id_fkey',relation:relationNames[1],referencedRelation:relationNames[0],
   columns:['tutorial_id'],referencedColumns:['id'],validated:true,deferrable:false,initiallyDeferred:false,onUpdate:'a',onDelete:'c',match:'s',
   triggers:[fkTrigger(relationNames[0],'pg_catalog.RI_FKey_cascade_del()',9),fkTrigger(relationNames[0],'pg_catalog.RI_FKey_noaction_upd()',17),
    fkTrigger(relationNames[1],'pg_catalog.RI_FKey_check_ins()',5),fkTrigger(relationNames[1],'pg_catalog.RI_FKey_check_upd()',17)]}]
 };
}
// #444's reviewed release accepts exactly two representations of the same
// three privileges on THIS one signature. Keep the actual receipt's ACL text
// unchanged; do not sort, normalize, or generalize any ACL order.
function exactEvidenceVariants(){
 const historical=expectedEvidence(),installed=structuredClone(historical);
 const document=installed.routines.find(r=>r.signature===documentRoutine);
 if(document?.acl!==historicalDocumentAcl)throw Error('Exact reviewed admin document ACL baseline differs.');
 document.acl=installedDocumentAcl;
 return [historical,installed];
}
const names=(rel,cols)=>`(select pg_catalog.jsonb_agg(a.attname::text order by u.n)
 from pg_catalog.unnest(${cols}) with ordinality u(attnum,n)
 join pg_catalog.pg_attribute a on a.attrelid=${rel} and a.attnum=u.attnum)`;
const qualified=(schema,table)=>`(${schema}.nspname::text||'.'||${table}.relname::text)`;
const routine=(schema,p)=>`(${schema}.nspname::text||'.'||${p}.proname::text||'('||pg_catalog.pg_get_function_identity_arguments(${p}.oid)||')')`;
const triggerEvidence=(t,rel,relNs,p,pNs)=>`pg_catalog.jsonb_build_object(
 'relation',${qualified(relNs,rel)},'routine',${routine(pNs,p)},'type',${t}.tgtype::integer,'enabled',${t}.tgenabled::text,
 'internal',${t}.tgisinternal,'constraint',${t}.tgconstraint<>0,'deferrable',${t}.tgdeferrable,'initiallyDeferred',${t}.tginitdeferred,
 'args',${t}.tgnargs::integer,'argBytes',pg_catalog.octet_length(${t}.tgargs),'qualIsNull',${t}.tgqual is null,'columns',${t}.tgattr::text,
 'oldTable',${t}.tgoldtable::text,'newTable',${t}.tgnewtable::text)`;
function evidenceSql(){
 const expected=expectedEvidence();
 const routineValues=expected.routines.map(({signature},i)=>`(${q(signature)},${i+1})`).join(',\n  ');
 const relationValues=relationNames.map((name,i)=>`(${q(name)},${i+1})`).join(',');
 return `(with expected_routines(signature,n) as (values\n  ${routineValues}\n ),expected_relations(relation,n) as (values ${relationValues})
 select pg_catalog.jsonb_build_object(
 'routines',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'signature',e.signature,'definitionMd5',pg_catalog.md5(pg_catalog.pg_get_functiondef(p.oid)),
  'acl',p.proacl::text,'owner',p.proowner::regrole::text,'volatility',p.provolatile::text,'securityDefiner',p.prosecdef,
  'config',pg_catalog.to_jsonb(p.proconfig)) order by e.n)
  from expected_routines e left join pg_catalog.pg_proc p on p.oid=pg_catalog.to_regprocedure(e.signature)),'[]'::jsonb),
 'relations',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'relation',e.relation,'kind',c.relkind::text,'owner',c.relowner::regrole::text,'acl',c.relacl::text,
  'rls',c.relrowsecurity,'forceRls',c.relforcerowsecurity,'policyCount',(select pg_catalog.count(*)::integer from pg_catalog.pg_policy pol where pol.polrelid=c.oid),
  'columnAclCount',(select pg_catalog.count(*)::integer from pg_catalog.pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and a.attacl is not null),
  'primaryKeys',coalesce((select pg_catalog.jsonb_agg(${names('k.conrelid','k.conkey')} order by k.conname)
   from pg_catalog.pg_constraint k where k.conrelid=c.oid and k.contype='p'),'[]'::jsonb)) order by e.n)
  from expected_relations e left join pg_catalog.pg_class c on c.oid=pg_catalog.to_regclass(e.relation)),'[]'::jsonb),
 'triggers',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('name',t.tgname::text)||${triggerEvidence('t','c','n','p','pn')} order by n.nspname,c.relname,t.tgname)
  from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid=t.tgrelid join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  join pg_catalog.pg_proc p on p.oid=t.tgfoid join pg_catalog.pg_namespace pn on pn.oid=p.pronamespace
  where t.tgfoid=pg_catalog.to_regprocedure(${q(publicationRoutine)}) or (t.tgrelid=pg_catalog.to_regclass(${q(relationNames[0])}) and t.tgname=${q(publicationTrigger)})),'[]'::jsonb),
 'foreignKeys',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'name',k.conname::text,'relation',${qualified('n','c')},'referencedRelation',${qualified('rn','rc')},
  'columns',${names('k.conrelid','k.conkey')},'referencedColumns',${names('k.confrelid','k.confkey')},
  'validated',k.convalidated,'deferrable',k.condeferrable,'initiallyDeferred',k.condeferred,'onUpdate',k.confupdtype::text,'onDelete',k.confdeltype::text,'match',k.confmatchtype::text,
  'triggers',coalesce((select pg_catalog.jsonb_agg(${triggerEvidence('t','tc','tn','p','pn')} order by tn.nspname,tc.relname,p.proname,t.tgtype)
   from pg_catalog.pg_trigger t join pg_catalog.pg_class tc on tc.oid=t.tgrelid join pg_catalog.pg_namespace tn on tn.oid=tc.relnamespace
   join pg_catalog.pg_proc p on p.oid=t.tgfoid join pg_catalog.pg_namespace pn on pn.oid=p.pronamespace where t.tgconstraint=k.oid),'[]'::jsonb)) order by k.conname)
  from pg_catalog.pg_constraint k join pg_catalog.pg_class c on c.oid=k.conrelid join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  join pg_catalog.pg_class rc on rc.oid=k.confrelid join pg_catalog.pg_namespace rn on rn.oid=rc.relnamespace
  where k.conrelid=pg_catalog.to_regclass(${q(relationNames[1])}) and k.contype='f'),'[]'::jsonb)
 ))`;
}
// Embeddable boolean guard for reviewed apply/rollback SQL and owner proofs.
// System catalog results include only object identities and MD5 fingerprints.
// No content is evaluated; malformed or missing object metadata is a mismatch.
export function nativeSchemaExactPredicate(){
 const variants=exactEvidenceVariants().map(e=>q(JSON.stringify(e))+'::jsonb').join(',');
 return `(current_user='postgres' and auth.uid() is null and ${evidenceSql()} in (${variants}))`;
}
export function nativeSchemaReceiptQuery(){
 return `-- Metadata-only native publication schema proof; existing unimpersonated owner only.\nselect pg_catalog.jsonb_build_object(
 'format',1,'mode',${q(mode)},'patchSha256',${q(nativePublishPatchSha256)},
 'checkedAt',pg_catalog.to_char(pg_catalog.clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'unimpersonatedOwner',current_user='postgres' and auth.uid() is null
 )||${evidenceSql()} as receipt;\n`;
}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const utcTimestamp=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value))return NaN;
 const n=Date.parse(value);return Number.isFinite(n)&&new Date(n).toISOString()===value?n:NaN;
};
export function validateNativeSchemaReceipt(receipt,{now=Date.now(),notAfter}={}){
 const fields=['format','mode','patchSha256','checkedAt','unimpersonatedOwner','routines','relations','triggers','foreignKeys'];
 if(!exactKeys(receipt,fields)||receipt.format!==1||receipt.mode!==mode||receipt.patchSha256!==nativePublishPatchSha256||receipt.unimpersonatedOwner!==true)
  throw Error('Exact owner native publication schema receipt required.');
 const checked=utcTimestamp(receipt.checkedAt);
 if(!Number.isFinite(now)||!Number.isFinite(checked)||checked>now+300000||now-checked>86400000)
  throw Error('Native schema receipt is stale, future-dated or not an exact UTC timestamp.');
 if(notAfter!==undefined){
  const limit=typeof notAfter==='number'?notAfter:typeof notAfter==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(notAfter)?Date.parse(notAfter):NaN;
  if(!Number.isFinite(limit)||checked>limit)throw Error('Native schema receipt must precede the current owner metadata and canonical response review.');
 }
 const variants=exactEvidenceVariants();
 for(const field of ['routines','relations','triggers','foreignKeys'])if(!variants.some(expected=>isDeepStrictEqual(receipt[field],expected[field])))
  throw Error('Installed native publication schema differs: '+field+'.');
 return receipt;
}
export const validateNativePublishSchemaReceipt=validateNativeSchemaReceipt;
export async function assertLocalNativeSchema(db,options={}){
 const {rows}=await db.query(nativeSchemaReceiptQuery());
 if(rows.length!==1)throw Error('Expected one exact local native publication schema receipt.');
 return validateNativeSchemaReceipt(rows[0].receipt,options);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [command,...args]=process.argv.slice(2);
 if((command===undefined||command==='--query')&&!args.length)process.stdout.write(nativeSchemaReceiptQuery());
 else if(command==='--verify'&&args.length===1){validateNativeSchemaReceipt(JSON.parse(readFileSync(args[0],'utf8')));process.stdout.write('Exact native publication schema receipt verified.\n');}
 else {console.error('Usage: [--query] | --verify RECEIPT.json');process.exitCode=1;}
}
