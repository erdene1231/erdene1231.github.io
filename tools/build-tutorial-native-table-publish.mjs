// Offline release/rollback builder for the existing v154 publication RPCs.
// No network/database connection. All routine hashes and component bytes are
// pinned reviewed local postimages; do not learn/accept them from production.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const file=rel=>readFileSync(new URL('../'+rel,import.meta.url),'utf8');
const sha=value=>createHash('sha256').update(value).digest('hex');
const aclAdmin='{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}';
const aclService='{postgres=X/postgres,service_role=X/postgres}';
const aclRead='{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}';
const aclOwner='{postgres=X/postgres}';
const publish='public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)';
const trigger='public.check_tutorial_publication()';
export const changedSignatures=[publish,trigger];
export const newSignatures=['study_private.project_tutorial_native_semantic_table(jsonb)',
 'study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)'];
// [signature, compiled definition md5, exact ACL, volatility, SECURITY DEFINER]
export const beforeFingerprints=[
 [publish,'33b4cfd352e5ae14be1f9428b8a09783',aclAdmin,'v',true],
 [trigger,'ae1d08d6c756913a0409d153dbe7a394',aclService,'v',true],
 ['public.admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','a1ac6af63dea7bd7ad4395b6d9052604',aclAdmin,'v',true],
 ['public.admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','e50dbe581bfa3b20c3b6975c0e98581b',aclAdmin,'v',true],
 ['public.admin_save_tutorial(text,jsonb,integer)','0602751b1fc6d18fe6e1219217d94238',aclAdmin,'v',true],
 ['public.admin_store_learning_tutorial(jsonb,integer)','6a7be0a345409771c4fc6abd9e78ade5',aclAdmin,'v',true],
 ['public.admin_tutorial_document(text)','4bc5b021a603f0c96f31c47f2a8361e9',aclAdmin,'s',true],
 ['public.admin_set_tutorial_publication(text,integer,boolean,uuid)','74e58fcdc6c7ef51d4b18721b5dc3f5a',aclAdmin,'v',true],
 ['public.validate_tutorial_body(text,jsonb)','ace0c5da540dc4d21c34718ddbaa766e',aclService,'i',false],
 ['public.validate_tutorial_publication(text,jsonb)','75ad9bcd99bfdb63a0fb533b5e9468f7',aclService,'v',true],
 ['public.validate_tutorial_extended_block(jsonb)','d722b002ca3f3778487239124208bf72',aclService,'i',false],
 ['study_private.graph_v152_fields(jsonb)','056f15f0d649f5d4105f18236422fc83',aclOwner,'i',false],
 ['public.get_tutorials()','3f4d524cc0cd1f390ee3563eacb0863c',aclRead,'s',true],
 ['public.get_published_tutorial(text)','d01e5236cbf483e0a5cda44acdc37c54',aclRead,'s',true],
 ['study_private.tutorial_reader_legacy_body(text,jsonb)','5f1166258e3560228b4372b62dda7307',aclOwner,'s',false],
 ['study_private.tutorial_reader_conversion_matches(jsonb,jsonb)','56d3f0c765bb479f3a7af341ff21cd17',aclOwner,'i',false],
 ['study_private.stage_tutorial_reader_legacy_block(text,text[],integer,jsonb,jsonb)','97336a32a6f1c77bc8242fac67c48e3e',aclOwner,'v',false],
 ['study_private.tutorial_reader_cache_headers()','4b57080af6cba4f759a8dbed1f438b87',aclOwner,'v',false],
 ['study_private.tutorial_reader_is_canonical()','33db1ac7b0f6044084787941e5c55eb1',aclOwner,'s',false],
 ['public.get_my_studio_graph(uuid)','c63ab7af9a227f352110010cda8ca03d','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','s',true],
 ['public.save_my_studio_graph(uuid,text,jsonb,integer)','dc816516c9c6864f152c411571661ca8','{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}','v',true],
];
const componentPaths=['supabase/proposals/tutorial-native-table-projector.sql','supabase/proposals/tutorial-native-table-publish.sql'];
const quote=v=>"'"+v.replace(/'/g,"''")+"'";
function postManifest(){
 const m=JSON.parse(file('audit/tutorial-native-table-publish/fingerprints.json'));
 const names=[...changedSignatures,...newSignatures];
 if(m?.format!==1||!Array.isArray(m.components)||m.components.length!==2||m.components.some((v,i)=>v.path!==componentPaths[i]||v.sha256!==sha(file(v.path)))||
   !Array.isArray(m.routines)||m.routines.length!==names.length||m.routines.some(r=>!Array.isArray(r)||r.length!==5||!names.includes(r[0])||!/^[a-f0-9]{32}$/.test(r[1]))||new Set(m.routines.map(r=>r[0])).size!==names.length)
  throw Error('Exact reviewed native publication component digest or routine fingerprint differs.');
 for(const r of m.routines){const old=beforeFingerprints.find(b=>b[0]===r[0]);
  if(old){if(r[2]!==old[2]||r[3]!==old[3]||r[4]!==old[4]||r[1]===old[1])throw Error('Existing public authority or expected definition changed.');}
  else if(r[2]!==aclOwner||r[3]!== (r[0]===newSignatures[0]?'i':'v')||r[4]!==false)throw Error('New helper is not owner-only SECURITY INVOKER.');
 }
 return m;
}
export function afterFingerprints(){
 const r=postManifest().routines;
 return [...beforeFingerprints.map(v=>r.find(n=>n[0]===v[0])??v),...r.filter(v=>newSignatures.includes(v[0]))];
}
function checkSql(rows,absent,label){
 const values=rows.map(r=>'('+r.map(v=>typeof v==='boolean'?String(v):quote(v)).join(',')+')').join(',\n  ');
 return `do $native_publish_guard$
declare expected record; target oid; c oid:='public.tutorial_catalog'::regclass;
 m oid:='study_private.tutorial_reader_legacy_blocks'::regclass; g oid:='public.check_tutorial_publication()'::regprocedure;
begin
 if current_user<>'postgres' or auth.uid() is not null then raise exception 'Run as the existing unimpersonated owner.';end if;
 if not exists(select 1 from pg_catalog.pg_class where oid=c and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}')
 or not exists(select 1 from pg_catalog.pg_class where oid=m and relkind='r' and relowner='postgres'::regrole
   and relrowsecurity and not relforcerowsecurity and relacl::text='{postgres=arwdDxtm/postgres}')
 or exists(select 1 from pg_catalog.pg_policy where polrelid in (c,m))
 or not exists(select 1 from pg_catalog.pg_constraint where conrelid=m and confrelid=c and contype='f' and confdeltype='c' and convalidated)
 or not exists(select 1 from pg_catalog.pg_trigger where tgrelid=c and tgname='tutorial_publication_check' and tgfoid=g
   and tgtype=23 and tgenabled='O' and not tgisinternal and tgnargs=0 and tgqual is null and tgattr::text='')
 or exists(select 1 from pg_catalog.pg_trigger where tgfoid=g and (tgrelid<>c or tgname<>'tutorial_publication_check'))
 then raise exception '${label}: catalog/overlay/trigger authority differs.';end if;
 for expected in select * from (values
  ${values}
 ) x(signature,definition_md5,acl,volatility,definer) loop
  target:=pg_catalog.to_regprocedure(expected.signature);
  if target is null or not exists(select 1 from pg_catalog.pg_proc p where p.oid=target and p.proowner='postgres'::regrole
   and (p.proacl::text=expected.acl or (
     expected.signature='public.admin_tutorial_document(text)'
     and p.proacl::text='{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}'))
   and p.provolatile::text=expected.volatility and p.prosecdef=expected.definer
   and p.proconfig=array['search_path=""'] and pg_catalog.md5(pg_catalog.pg_get_functiondef(p.oid))=expected.definition_md5)
  then raise exception '${label}: reviewed routine differs: %',expected.signature;end if;
 end loop;
${absent.length?' '+absent.map(n=>`if pg_catalog.to_regprocedure(${quote(n)}) is not null then raise exception '${label}: unexpected private helper.';end if;`).join('\n '):''}
end;
$native_publish_guard$;`;
}
const begin=`begin;
set local lock_timeout='5s';
set local search_path='';
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share row exclusive mode;
lock table study_private.tutorial_reader_legacy_blocks in share row exclusive mode;`;
function oldFunction(path,name){
 const sql=file(path),re=new RegExp('^create or replace function '+name.replace(/\./g,'\\.')+'\\([^]*?^\\$function\\$;','gmi');
 const matches=sql.match(re);
 if(!matches||matches.length!==1)throw Error('Exact old function source missing or repeated: '+name);
 return matches[0];
}
export function nativeTablePublishProposalSql(){
 const components=componentPaths.map(file),after=afterFingerprints();
 if(components.some(sql=>/^\s*(begin|commit|rollback);\s*$/mi.test(sql)))throw Error('Components must not contain independent outer transactions.');
 return [begin,checkSql(beforeFingerprints,newSignatures,'native-table publish baseline'),...components,checkSql(after,[],'native-table publish postcondition'),'commit;'].join('\n\n')+'\n';
}
export function nativeTablePublishRollbackSql(){
 const after=afterFingerprints(),oldPublish=oldFunction('supabase/proposals/tutorial-graph-writer-v152.sql','public.admin_publish_tutorial_draft'),
 oldTrigger=oldFunction('supabase/proposals/tutorial-reader-publication-v154.sql','public.check_tutorial_publication');
 return [begin,checkSql(after,[],'native-table rollback baseline'),oldPublish,oldTrigger,
  ...[...newSignatures].reverse().map(s=>`drop function ${s};`),checkSql(beforeFingerprints,newSignatures,'native-table rollback postcondition'),'commit;'].join('\n\n')+'\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mode='apply',...rest]=process.argv.slice(2);
 if(rest.length||!['apply','rollback'].includes(mode)){console.error('Choose apply or rollback.');process.exitCode=1;}
 else process.stdout.write(mode==='apply'?nativeTablePublishProposalSql():nativeTablePublishRollbackSql());
}
