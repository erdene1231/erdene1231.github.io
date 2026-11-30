import test from 'node:test';import assert from 'node:assert/strict';
import {normalizeStatementIO,statementSampleView} from '../problem-statement-samples.js';
import {readFileSync,readdirSync} from 'node:fs';
const p=text=>({type:'p',text}),c=(text,language='text')=>({type:'code',language,text});
const rich=(text,marks=[])=>({type:'rich',content:[{text,marks}]});
const version=(blocks,input=[p('Read n.')],output=[p('Print n.')])=>({title:'Task',sections:[
 {title:'Task',blocks:[p('Input: text in a task')]},{title:'Input',blocks:input},{title:'Output',blocks:output},
 {title:'Constraints',blocks:[]},{title:'Example',blocks},{title:'Notes',blocks:[c('Input: this is just a note')]}
]});
const build=(...args)=>{const en=version(...args);return {...structuredClone(en),translations:{en}};};
const examples=v=>v.sections[4].blocks;
test('role projection preserves all stored prose, fields and exact literals, and is idempotent in both languages',()=>{
 const input='  7\t9\n\n   \n1\n',output='\n',v=build([p('Sample 1'),c(input),c(output),p('Keep explanation')],
 [p('Read the input.'),c('n\na_1 … a_n\n')],[c('answer\n'),c('int f();','C++')]);
 const original=structuredClone(v),result=normalizeStatementIO(v);
 assert.deepEqual(v,original);assert.strictEqual(normalizeStatementIO(result),result);
 for(const lang of [result,result.translations.en]){
  assert.deepEqual(examples(lang),[p('Sample 1'),c(input,'Input'),c(output,'Output'),p('Keep explanation')]);
  assert.deepEqual(lang.sections[1].blocks,[p('Read the input.'),c('n\na_1 … a_n\n','Input')]);
  assert.deepEqual(lang.sections[2].blocks,[c('answer\n','Output'),c('int f();','C++')]);
  assert.deepEqual(lang.sections[5],v.sections[5]);
 }
});
test('protocol mode, unfinished or ambiguous pairs and non-IO function sections stay untouched',()=>{
 const protocol={...build([c('[grader] 1\n[program] 2','Text')]),exampleMode:'protocol-v1'};
 assert.strictEqual(statementSampleView(protocol).document,protocol);
 for(const blocks of [[c('1')],[c('int f()','C++'),c('other')],[c('old','Output'),c('new','Input')]]){
  const doc=build(blocks);doc.sections[1]={title:'Function arguments',blocks:[c('int f();')]};assert.strictEqual(normalizeStatementIO(doc),doc);
 }
});
test('reader removes only duplicate labels, keeping sample number, rich marks, filename captions and intervening explanations',()=>{
 const source=[rich('Жишээ 1 — Оролт',['bold']),c('x'),rich('Гаралт'),c('y'),p('Keep explanation.'),
 p('Example 2 · Input'),c('...'),p('Example 2 · Output'),c(''),p('Sample 3.'),c('4'),c('7'),
 rich('Local grader input file: examples/01.in'),c(' 5'),rich('Local grader output file: examples/01.out'),c('6\n'),
 p('Input:'),c('7'),p('Read the intermediate result below.'),c('8')];
 const d=build(source),{document,captions}=statementSampleView(d),blocks=examples(document);
 assert.deepEqual(blocks.slice(0,10),[rich('Жишээ 1',['bold']),c('x','Input'),c('y','Output'),p('Keep explanation.'),p('Example 2'),c('...','Input'),c('','Output'),p('Sample 3.'),c('4','Input'),c('7','Output')]);
 assert.deepEqual(captions.get(blocks[10]),source[12]);assert.deepEqual(captions.get(blocks[11]),source[14]);
 assert.deepEqual(blocks.slice(12),[p('Input:'),c('7','Input'),p('Read the intermediate result below.'),c('8','Output')]);
 assert.deepEqual(examples(d),source);
});
test('every tracked native statement: exact literals, paired columns and intact protocol transcripts',()=>{
 const base=new URL('../',import.meta.url),docs=new Map();
 function collect(item){
  if(!item||typeof item!=='object')return;
  const body=item.statement?.sections?item.statement:item.after_statement?.sections?item.after_statement:null;
  if(body){docs.set(item.id||body.id,body);return;}
  for(const v of Object.values(item))if(v&&typeof v==='object')collect(v);
 }
 const files=dir=>readdirSync(new URL(dir+'/',base)).sort();
 const read=path=>readFileSync(new URL(path,base),'utf8');
 // These are the repo's reviewed document payloads, not regenerated samples.
 for(const f of files('supabase').filter(f=>f.endsWith('.sql'))){
  const sql=read('supabase/'+f);if(!sql.includes('statementProvenance'))continue;
  for(const m of sql.matchAll(/\$(\w*)\$\s*([\[{][\s\S]*?[\]}])\s*\$\1\$/g)){
   let value;try{value=JSON.parse(m[2]);}catch{continue;}collect(value);
  }
 }
 for(const [dir,filter] of [['audit/cses-statements',/^statement-patches.*\.json$/],['audit/joi-statements',/^batch.*-plans\.json$/],['audit/atcoder-io-format',/^patches\.json$/]]){
  for(const f of files(dir).filter(f=>filter.test(f)))collect(JSON.parse(read(dir+'/'+f)));
 }
 let protocols=0,batch=0,pairs=0,filenames=0;
 for(const [id,v] of docs){
  const {document,captions}=statementSampleView(v);if(v.exampleMode){assert.strictEqual(document,v);protocols++;continue;}batch++;
  for(const [a,b] of [[v,document],[v.translations.en,document.translations.en]]){
   const original=examples(a).filter(b=>b.type==='code'),blocks=examples(b),codes=blocks.filter(b=>b.type==='code');
   assert.deepEqual(codes.map(b=>b.text),original.map(b=>b.text),id);
   for(let i=0;i<codes.length;i+=2){
    assert.deepEqual(codes.slice(i,i+2).map(b=>b.language),['Input','Output'],id);
    assert.strictEqual(blocks[blocks.indexOf(codes[i])+1],codes[i+1],id);pairs++;
   }
   filenames+=codes.filter(b=>captions.has(b)).length;
  }
 }
 assert.ok(batch>=501&&protocols>=12&&pairs>=1460&&filenames>=132,JSON.stringify({batch,protocols,pairs,filenames}));
});
