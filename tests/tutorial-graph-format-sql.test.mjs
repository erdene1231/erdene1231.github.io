import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const source=fs.readFileSync(new URL('../supabase/045-canonicalize-published-tutorial-graphs.sql',import.meta.url),'utf8');
const nodes=[{id:'A',label:'A',x:0,y:100,color:'#aabbcc'},{id:'B',label:'B',x:100,y:0,annotation:'Root'}];
const mn={type:'diagram',kind:'graph',key:'mn-key',caption:'Жишээ',directed:true,nodes,edges:[['A','B'],['B','A']],
 edgeStyles:[{label:'A→B',color:'#abcdef'},{direction:'both',labelDx:5}],highlights:['A']};
const en={type:'diagram',kind:'tree',key:'en-key',caption:'Example',nodes,edges:[['A','B']],edgeStyles:[{label:'e'}]};
const paragraph={type:'rich',content:[{text:'Unrelated source text'}]};
const tutorial={id:'example',title:'Source title',sections:[{title:'MN',blocks:[paragraph,mn]}],translations:{en:{title:'EN',sections:[{title:'Translation',blocks:[en]}]}}};
const unrelated={id:'other',title:'Other title',sections:[{title:'MN',blocks:[paragraph]}]};

test('published graph format migration is lossless, historic, and rejects drift or new drafts',async()=>{
 const db=new PGlite();
 const read=async(sql,args=[]) => (await db.query(sql,args)).rows;
 const draft='00000000-0000-0000-0000-000000000001';
 try{
  await db.exec(`create table public.tutorial_catalog (id text primary key,body jsonb,revision int,published bool,updated_at timestamptz,updated_by uuid,published_at timestamptz);
   create table public.tutorial_drafts(tutorial_id text,editor_id uuid,body jsonb,revision integer,base_revision integer);
   create table public.tutorial_changes(tutorial_id text,actor_id uuid,revision integer,previous_body jsonb,new_body jsonb);
   create function public.validate_tutorial_body(p_id text,p_body jsonb) returns void language plpgsql as $$
   begin if p_id is distinct from p_body->>'id' or jsonb_typeof(p_body->'sections') is distinct from 'array' then raise exception 'Fixture validator error';end if;end $$;
   create function public.validate_tutorial_publication(p_id text,p_body jsonb) returns void language sql as $$ select public.validate_tutorial_body(p_id,p_body) $$;`);
  await db.query("insert into tutorial_catalog values ('example',$1,4,true,'2026-01-01Z',$3,'2026-01-01Z'),('other',$2,1,true,now(),null,now()),('draft-only',$1,1,false,now(),null,null)",[tutorial,unrelated,draft]);
  const h=(await read("select md5(id||':'||revision||':'||md5(body::text)) as h from tutorial_catalog where id='example'"))[0].h;
  const sql=source.replace(/expected_hash constant text:='[a-f0-9]+'/,`expected_hash constant text:='${h}'`)
   .replace(/expected_tutorials constant integer:=\d+/,'expected_tutorials constant integer:=1')
   .replace(/expected_blocks constant integer:=\d+/,'expected_blocks constant integer:=2')
   .replace(/expected_edges constant integer:=\d+/,'expected_edges constant integer:=3');
  await db.query("insert into tutorial_drafts values ('example',$1,$2,8,4)",[draft,{my:'draft'}]);
  const records=()=>read('select id,body,revision,published,published_at,updated_by from tutorial_catalog order by id');
  const old=await records();
  await assert.rejects(db.exec(sql),/current saved draft/);await db.exec('rollback');
  assert.deepEqual(await records(),old);
  await db.exec('update tutorial_drafts set base_revision=3');
  const stale=await read('select * from tutorial_drafts');
  await db.exec(sql);
  const after=await records();
  assert.deepEqual(after[0],old[0]);assert.deepEqual(after[2],old[2]);
  const clean=structuredClone(tutorial);
  delete clean.sections[0].blocks[1].directed;
  clean.sections[0].blocks[1].edgeStyles[0].direction='forward';
  clean.translations.en.sections[0].blocks[0].edgeStyles[0].direction='none';
  assert.deepEqual(after[1],{...old[1],revision:5,body:clean});
  assert.deepEqual(await read('select * from tutorial_drafts'),stale);
  assert.deepEqual(await read('select * from tutorial_changes'),[
   {tutorial_id:'example',actor_id:null,revision:5,previous_body:tutorial,new_body:clean}]);
  await assert.rejects(db.exec(sql),/manifest drift or already applied/);await db.exec('rollback');
  assert.deepEqual(await records(),after);
 }finally{await db.close();}
});
