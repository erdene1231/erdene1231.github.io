import {validateTutorial} from './tutorial-model.js?v=148';
export const STATEMENT_CHECKS=['task','input','output','constraints','samples','translation','rights'];
export const PROTOCOL_EXAMPLE_MODE='protocol-v1';
export const GRADER_API_EXAMPLE_MODE='grader-api-v1';
export const allowsProtocolExample=p=>p?.level==='Interactive'||(Array.isArray(p?.tags)&&p.tags.some(t=>typeof t==='string'&&['interactive','communication'].includes(t.trim().toLowerCase())));
const protocolLine=/^\[(grader|program)(?: (phase|instance)=(0|[1-9][0-9]{0,2}))?\](?: ([^\u0000-\u0008\u000b-\u001f\u007f-\u009f]*))?$/u;

// Each code block is one complete, labeled transcript (not a stdin/output pair).
// A speaker-only line records an empty message.
function validProtocolExample(block){
 if(block.language!=='Text'||[...block.text].length>10000)return false;
 const lines=block.text.replace(/\n$/,'').split('\n');
 if(lines.length<2||lines.length>500)return false;
 const speakers=new Map();
 let scope,phase=-1;
 for(const line of lines){
  const match=protocolLine.exec(line);if(!match)return false;
  const [,actor,kind='',key='']=match;
  if(scope===undefined)scope=kind;else if(scope!==kind)return false;
  if(kind==='phase'){if(+key<phase)return false;phase=+key;}
  const mask=speakers.get(key)||0;
  speakers.set(key,mask|(actor==='grader'?1:2));
 }
 return [...speakers.values()].every(mask=>mask===3);
}
// Each trace is a table of events, not conventional input/output or a line
// protocol. The actor is who executes the called function (including callbacks).
function apiExamples(version){
 const blocks=version.sections[4].blocks;
 const tables=blocks.filter(b=>b.type==='table');
 if(blocks.some(b=>b.type==='code')||tables.length<1||tables.length>12)return null;
 for(const table of tables){
  if(table.headers.length!==3||table.gridPresentation!==undefined||table.rows.length<2)return null;
  const stack=[];
  for(const [actor,event,value] of table.rows){
   if(!['grader','program'].includes(actor)||value.length>1000||/[\x00-\x1f\x7f-\x9f]/u.test(value))return null;
   if(event==='call'){
    if(!/^[A-Za-z_][A-Za-z0-9_]*\(.*\)$/u.test(value))return null;
    stack.push(actor);
   }else if(event!=='return'||stack.pop()!==actor)return null;
  }
  if(stack.length)return null;
 }
 return tables.map(table=>table.rows);
}
export function assertProblemStatementReady(problem){
 const body=problem.statement,provenance=problem.statementProvenance;if(!provenance||JSON.stringify(provenance).length>16384)throw Error('Statement provenance required, at most16KB.');
 if(!body)throw Error('Монгол/English tutorial-format statement шаардлагатай.');
 validateTutorial(body);
 const protocol=body.exampleMode===PROTOCOL_EXAMPLE_MODE;
 const api=body.exampleMode===GRADER_API_EXAMPLE_MODE;
 if(Object.hasOwn(body,'exampleMode')&&!protocol&&!api)throw Error('Unsupported statement example mode.');
 if(protocol&&!allowsProtocolExample(problem))throw Error('Protocol examples require an interactive or communication task.');
 for(const version of[body,body.translations?.en]){
  const substantive=b=>typeof b.text==='string'&&b.text.trim()||b.type==='rich'&&b.content.some(x=>x.text.trim())||b.type==='math'&&b.tex.trim()||['list','ordered','table'].includes(b.type);
  if(!version?.title?.trim()||!Array.isArray(version.sections)||version.sections.length<5||version.sections.slice(0,5).some(s=>!s.blocks.some(substantive)))throw Error(protocol?'Both languages need the task, protocol, scoring and recorded examples.':'Statement: хоёр хэлний task/input/output/constraints/samples агуулгыг бүрдүүлнэ.');
 }
 const sampleBlocks=v=>v.sections[4].blocks.filter(b=>b.type==='code');
 const mn=sampleBlocks(body),en=sampleBlocks(body.translations.en);
 const sameLiteral=JSON.stringify(mn.map(b=>b.text))===JSON.stringify(en.map(b=>b.text));
 if(protocol){
  if(mn.length<1||mn.length>12||!sameLiteral||[...mn,...en].some(b=>!validProtocolExample(b)))throw Error('Both languages require the same literal labeled protocol transcripts.');
 }else if(api){
  const mnTrace=apiExamples(body),enTrace=apiExamples(body.translations.en);
  if(!mnTrace||!enTrace||JSON.stringify(mnTrace)!==JSON.stringify(enTrace))throw Error('Both languages require identical, balanced grader API call/return tables.');
 }else if(mn.length<2||mn.length%2!==0||!sameLiteral)throw Error('MN/EN sample input/output literal текст ижил, хос code blocks байна.');
 let source;try{source=new URL(provenance?.sourceUrl);}catch{throw Error('Statement эх сурвалж шаардлагатай.');}
 if(source.href.length>1000||source.protocol!=='https:'||source.username||source.password||!/^([a-f0-9]{64})$/.test(provenance?.sourceSha256||''))throw Error('Statement HTTPS source/hash шаардлагатай.');
 if(!['original-functional-restatement','licensed','public-domain'].includes(provenance.rightsBasis))throw Error('Statement rights basis шаардлагатай.');
 if(['licensed','public-domain'].includes(provenance.rightsBasis)){let license;try{license=new URL(provenance.rightsReference);}catch{throw Error('License/permission reference шаардлагатай.');}if(license.href.length>1000||license.protocol!=='https:'||license.username||license.password)throw Error('License reference HTTPS байна.');}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(provenance.reviewedAt||'')||Number.isNaN(Date.parse(provenance.reviewedAt+'T00:00:00Z'))||new Date(provenance.reviewedAt+'T00:00:00Z').toISOString().slice(0,10)!==provenance.reviewedAt)throw Error('Statement review date буруу.');
 if(STATEMENT_CHECKS.some(key=>provenance.checks?.[key]!==true))throw Error('Statement meaning/translation/samples/rights review дуусаагүй.');
 return problem;
}
