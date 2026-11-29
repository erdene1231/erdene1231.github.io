import {STATEMENT_CHECKS} from '../problem-statement-policy.js';
export const id='fixture-protocol';
export const base={id,number:9921,title:'Local protocol fixture',source:'EGOI',ref:'fixture-protocol',url:'https://example.org/interactive-judge',level:'Interactive',tags:['implementation'],rating:1500,ratingKind:'estimated',priority:false,hints:[],hintsEn:[]};
export const provenance={sourceUrl:'https://example.org/private-fixture-source',sourceSha256:'a'.repeat(64),rightsBasis:'original-functional-restatement',reviewedAt:'2026-11-29',checks:Object.fromEntries(STATEMENT_CHECKS.map(k=>[k,true]))};
export const dialogue='[grader] 5\n[program] ? 1 2 3\n[grader] 3\n[program] ! 3';
export const multiPhase='[grader phase=1] 1 5\n[program phase=1]\n[grader phase=2] 2 5\n[program phase=2] 3\n';
export const multiInstance='[grader instance=0] 0 5\n[grader instance=1] 1 5\n[program instance=0] w 0 1\n[program instance=1] r 0\n[grader instance=1] 0\n[program instance=1] ! 2';
const transcript=text=>({type:'code',language:'Text',text});
function locale(en,blocks){
 const titles=en?['Task','Messages from the grader','Messages from the program','Limits and scoring','Protocol example','Source']:['Бодлогын нөхцөл','Шүүгчийн мэдээлэл','Програмын хариу','Хязгаарлалт ба оноо','Ярианы жишээ','Эх сурвалж'];
 return {title:en?'Local protocol fixture':'Локал туршилт',sections:titles.map((title,i)=>({title,blocks:[{type:'p',text:en?'Test fixture, not a contest task. $n=5$.':'Зөвхөн шалгах жишээ. $n=5$.'},...(i===4?blocks.map(transcript):[]),...(i===5?[{type:'links',items:[{label:en?'External judge':'Гадаад шүүгч',url:base.url}]}]:[])]}))};
}
export function fixture({mode='protocol-v1',blocks=[dialogue],en=blocks,metadata={}}={}){
 const statement={id:'statement-'+id,levelKey:'intermediate',order:321,category:'Problem statement',...locale(false,blocks),translations:{en:locale(true,en)}};
 if(mode!==false)statement.exampleMode=mode;
 return {...base,...metadata,statement,statementProvenance:structuredClone(provenance)};
}
