import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Load only the exact installed diagram validator into the local fixture.
// Derive the 074 and 077 text changes from their reviewed migrations; do not
// run the graph library RPC migrations or alter any fixture privileges.
export async function installCurrentGraphValidator(db) {
  const read = name => readFileSync(new URL('../supabase/'+name,import.meta.url),'utf8');
  const source = read('069-graph-studio-artboards.sql');
  const start = source.indexOf('CREATE OR REPLACE FUNCTION public.validate_tutorial_extended_block');
  const end = source.indexOf('$function$;',start);
  assert.ok(start>=0&&end>start);
  let definition = source.slice(start,end+'$function$;'.length);
  const expectHash = async value=>assert.equal((await db.query("select md5(pg_get_functiondef('public.validate_tutorial_extended_block(jsonb)'::regprocedure)) hash")).rows[0].hash,value);
  await db.exec(definition);
  await expectHash('b0751dc115f003d185004af917664ed3');
  const large = read('074-large-authored-artboards.sql');
  const old = large.split("expected text:='")[1].split("';")[0].replaceAll("''","'");
  const newer = large.split("updated text:='")[1].split("';")[0].replaceAll("''","'");
  assert.equal(definition.split(old).length,2);
  definition = definition.replace(old,newer);
  await db.exec(definition);
  await expectHash('2bec732d7042059ad2165e1d21481c76');
  const frames = read('077-graph-studio-frame-vertices.sql');
  for(const key of ['f','h']){
    const old = frames.split(key+'_old text:=$source$')[1].split('$source$')[0];
    const next = frames.split(key+'_new text:=$target$')[1].split('$target$')[0];
    assert.equal(definition.split(old).length,2);
    definition = definition.replace(old,next);
  }
  await db.exec(definition);
  await expectHash('2b417ded11f42f942ae989a11e131977');
}
