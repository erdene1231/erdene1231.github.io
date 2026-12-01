// Generate a reviewed, metadata-only SELECT for the existing catalog owner.
// Never connect to a database, read draft bodies or change any privileges.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {loadRecordedDualReaderPlan} from './tutorial-dual-reader-batch.mjs';
import {protectedIds} from './tutorial-visual-batch.mjs';

const validId=id=>typeof id==='string'&&/^[a-z0-9-]+$/.test(id)&&!protectedIds.has(id);
export function rolloutMetadataQuery(ids,historicalManifestSha256){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||!ids.every(validId)||
    !/^[a-f0-9]{64}$/.test(historicalManifestSha256))throw Error('Invalid historical public metadata scope.');
 const reviewed=[...ids].sort().map(id=>"('"+id+"')").join(',\n ');
 return `-- Owner metadata receipt only; no catalog writes and NEVER select a draft body.
with reviewed(id) as (values
 ${reviewed}
), metadata as (
 select expected.id,c.revision,coalesce(c.published,false) as published,
  case when c.id is not null then pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(c.body::text,'UTF8')),'hex') end as "pgBodySha256",
  exists(select 1 from public.tutorial_drafts d where d.tutorial_id=expected.id) as "hasActiveDraft"
 from reviewed expected
 left join public.tutorial_catalog c on c.id=expected.id and c.published
)
select pg_catalog.jsonb_build_object(
 'format',1,'mode','owner-metadata-preflight',
 'historicalManifestSha256','${historicalManifestSha256}',
 'checkedAt',pg_catalog.to_char(pg_catalog.clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'rows',coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(metadata) order by metadata.id),'[]'::jsonb)
) as receipt from metadata;
`;
}
export function recordedRolloutMetadataQuery(){
 const manifest=loadRecordedDualReaderPlan();
 const bytes=readFileSync(new URL('../audit/tutorial-dual-reader/dual-reader-review.json.gz',import.meta.url));
 return rolloutMetadataQuery(manifest.plans.map(p=>p.id),createHash('sha256').update(bytes).digest('hex'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)process.stdout.write(recordedRolloutMetadataQuery());
