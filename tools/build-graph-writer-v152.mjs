// Generate reviewable local SQL from the two verified component proposals.
// This tool only reads files and emits text; it has no database/network access.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

export function buildGraphWriterRelease(graphSql,tutorialSql){
 const strip=(sql,label)=>{
  const lines=sql.split(/\r?\n/);
  const begin=lines.flatMap((line,i)=>/^\s*begin;\s*$/i.test(line)?[i]:[]);
  const commit=lines.flatMap((line,i)=>/^\s*commit;\s*$/i.test(line)?[i]:[]);
  if(begin.length!==1||commit.length!==1||begin[0]>=commit[0]||
     lines.slice(0,begin[0]).some(l=>l.trim()&&!l.trim().startsWith('--'))||
     lines.slice(commit[0]+1).some(l=>l.trim()))throw Error('Unexpected outer transaction: '+label);
  return lines.filter((_,i)=>i!==begin[0]&&i!==commit[0]).join('\n').trim();
 };
 return 'begin;\n'+strip(graphSql,'graph')+'\n\n'+strip(tutorialSql,'tutorial')+'\ncommit;\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const proposal=name=>fs.readFileSync(new URL('../supabase/proposals/'+name,import.meta.url),'utf8');
 process.stdout.write(buildGraphWriterRelease(proposal('graph-library-writer-v152.sql'),proposal('tutorial-graph-writer-v152.sql')));
}
