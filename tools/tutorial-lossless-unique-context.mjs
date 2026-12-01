// Offline occurrence-identity check for optional re-review of a drifted lesson.
// Equal source text at the same index is not conclusive if the neighborhood is
// repeated. Check the exact raw context across the SAME edition; language and
// array positions themselves are not interchangeable. No publication or SQL
// emitter is exposed here.
import {isDeepStrictEqual} from 'node:util';
import {rawVisualContext} from './tutorial-jsonb-reconciliation.mjs';

const withoutPath=({path,...context})=>context;

export async function hasUniqueRawVisualContext(db,bodyText,path){
 const original=await rawVisualContext(db,bodyText,path);
 if(!original)return false;
 const prefix=path.slice(0,-4),sections=[...prefix,'sections'];
 // PostgreSQL text equality, not JSONB numeric equality or JS normalization,
 // determines whether another source occurrence is genuinely indistinguishable.
 const {rows}=await db.query(`select (s.i-1)::int sidx,(b.i-1)::int bidx
   from jsonb_array_elements(case when jsonb_typeof($1::text::jsonb #> $2::text[])='array'
     then $1::text::jsonb #> $2::text[] else '[]'::jsonb end) with ordinality s(section,i)
   cross join lateral jsonb_array_elements(case when jsonb_typeof(s.section->'blocks')='array'
     then s.section->'blocks' else '[]'::jsonb end) with ordinality b(block,i)
   where b.block::text=($1::text::jsonb #> $3::text[])::text`,[bodyText,sections,path.map(String)]);
 let matches=0;
 for(const {sidx,bidx} of rows){
  // An out-of-contract same-source occurrence cannot be adjudicated by the
  // approved context helper; conservatively reject an ambiguous drift review.
  if(sidx<0||sidx>=80||bidx<0||bidx>=100)return false;
  const current=await rawVisualContext(db,bodyText,[...sections,sidx,'blocks',bidx]);
  if(current&&isDeepStrictEqual(withoutPath(current),withoutPath(original))&&++matches>1)return false;
 }
 return matches===1;
}
