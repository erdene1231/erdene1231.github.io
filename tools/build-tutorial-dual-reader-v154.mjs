// Local review artifact generator only. It never connects to a database.
// The live database has the original publication trigger. Compile its guarded
// upgrade, the two reader RPCs, and the final publication guard into one
// transaction. The intermediate trigger must never become a live release.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

export function buildDualReaderRelease(interimGateSql,readSql,publicationSql){
 const strip=(sql,label)=>{
  if(typeof sql!=='string')throw Error('Missing release component: '+label);
  const lines=sql.split(/\r?\n/);
  const begin=lines.flatMap((line,i)=>/^\s*begin;\s*$/i.test(line)?[i]:[]);
  const commit=lines.flatMap((line,i)=>/^\s*commit;\s*$/i.test(line)?[i]:[]);
  if(begin.length!==1||commit.length!==1||begin[0]>=commit[0]||
     lines.slice(0,begin[0]).some(l=>l.trim()&&!l.trim().startsWith('--'))||
     lines.slice(commit[0]+1).some(l=>l.trim()))throw Error('Unexpected outer transaction: '+label);
  return lines.filter((_,i)=>i!==begin[0]&&i!==commit[0]).join('\n').trim();
 };
 return ['begin;',strip(interimGateSql,'live publication trigger'),strip(readSql,'dual reader'),
  strip(publicationSql,'mapped publication'),'commit;'].join('\n\n')+'\n';
}
export function dualReaderProposalSql(){
 const proposal=name=>fs.readFileSync(new URL('../supabase/proposals/'+name,import.meta.url),'utf8');
 return buildDualReaderRelease(proposal('tutorial-publication-reader-gate-v153.sql'),
  proposal('tutorial-dual-reader-v154.sql'),proposal('tutorial-reader-publication-v154.sql'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)process.stdout.write(dualReaderProposalSql());
