// Synthetic baseline for the reviewed live rollback point: v152 writers, old
// public read RPCs and original 72bab7959d632cf4ae60227d7d532ebe trigger.
// Never call a production database or load actual private data.
import fs from 'node:fs';
import {nativeGraphDatabase} from './native-graph-database.mjs';
import {buildGraphWriterRelease} from '../tools/build-graph-writer-v152.mjs';
import {dualReaderProposalSql} from '../tools/build-tutorial-dual-reader-v154.mjs';

export const dualSql=file=>fs.readFileSync(new URL('../supabase/'+file,import.meta.url),'utf8');
export const fixtureActor='00000000-0000-0000-0000-000000000097';
const bodyRpcs=['admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)','admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)',
 'admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)','admin_tutorial_document(text)','admin_save_tutorial(text,jsonb,integer)','admin_store_learning_tutorial(jsonb,integer)','admin_set_tutorial_publication(text,integer,boolean,uuid)'];
const reads=['get_tutorials()','get_published_tutorial(text)','get_tutorial_index()'];
export async function dualReaderBaselineDatabase({actors=[]}={}){
 const db=await nativeGraphDatabase();
 try{
  const prior=JSON.parse(dualSql('audit/production-before-032.json'));
  for(const name of ['admin_rebase_tutorial_draft','admin_set_tutorial_publication','admin_tutorial_document','get_tutorials','get_published_tutorial','get_tutorial_index'])
   await db.exec(prior.functions.find(f=>f.name===name).definition);
  for(const f of bodyRpcs)await db.exec(`revoke all on function public.${f} from public,anon,authenticated,service_role;grant execute on function public.${f} to authenticated;grant execute on function public.${f} to service_role;`);
  for(const f of reads)await db.exec(`revoke all on function public.${f} from public,anon,authenticated,service_role;grant execute on function public.${f} to anon;grant execute on function public.${f} to authenticated;grant execute on function public.${f} to service_role;`);
  await db.exec(`revoke all on function public.get_my_studio_graph(uuid) from public,anon,authenticated,service_role;grant execute on function public.get_my_studio_graph(uuid) to service_role;grant execute on function public.get_my_studio_graph(uuid) to authenticated;
   revoke all on function public.validate_tutorial_publication(text,jsonb) from public,anon,authenticated,service_role;grant execute on function public.validate_tutorial_publication(text,jsonb) to service_role;
   revoke all on function public.check_tutorial_publication() from public,anon,authenticated,service_role;grant execute on function public.check_tutorial_publication() to service_role;
   alter trigger publication_check on public.tutorial_catalog rename to tutorial_publication_check;
   alter table public.tutorial_catalog enable row level security;
   alter table public.tutorial_catalog alter column published set default true;
   revoke all on public.tutorial_catalog from public,anon,authenticated;grant all on public.tutorial_catalog to service_role;`);
  for(const f of ['178-graph-edge-curves.sql','proposals/graph-studio-layers.sql','proposals/semantic-table-projection.sql','proposals/graph-canvas-height-force.sql'])await db.exec(dualSql(f));
  await db.exec(buildGraphWriterRelease(dualSql('proposals/graph-library-writer-v152.sql'),dualSql('proposals/tutorial-graph-writer-v152.sql')));
  for(const actor of actors){
   await db.query('insert into auth.users values($1)',[actor]);
   await db.query('insert into admin_accounts values($1)',[actor]);
  }
  return db;
 }catch(error){await db.close();throw error;}
}
export async function dualReaderDatabase(options={}){
 const db=await dualReaderBaselineDatabase(options);
 try{await db.exec(dualReaderProposalSql());return db;}
 catch(error){await db.close();throw error;}
}
