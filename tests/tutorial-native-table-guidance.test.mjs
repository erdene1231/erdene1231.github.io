import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeTablePublicationGuidance,NATIVE_TABLE_PUBLICATION_HELD} from '../tutorial-native-table-guidance.js';

const prose={type:'p',text:'Not a table'};
const block=(rows,colLabels,merges=[],cellFontSizes)=>({type:'diagram',kind:'graph',lessonGrid:{kind:'table'},
 shapes:[{type:'table',rows,colLabels,merges,...(cellFontSizes?{cellFontSizes}:{})}]});
const body=blocks=>({sections:[{blocks}]});
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};

test('locates blank header columns and body cells in either tutorial edition in UI language',()=>{
 const draft=freeze({sections:[{blocks:[prose]},{blocks:[prose,block([['value','  ','3'],['','value','x']],['','Good','\t'])]}],
  translations:{en:{sections:[{blocks:[block([['','y']],['A',''])]}]}}});
 const before=JSON.stringify(draft),en=nativeTablePublicationGuidance(draft,'en'),mn=nativeTablePublicationGuidance(draft,'mn');
 assert.match(en,/Mongolian edition · Section 2 · Block 2: Blank column headers: A, C\./);
 assert.match(en,/Mongolian edition · Section 2 · Block 2: Blank body cells: B1, A2\./);
 assert.match(en,/English edition · Section 1 · Block 1: Blank column headers: B\./);
 assert.match(en,/English edition · Section 1 · Block 1: Blank body cells: A1\./);
 assert.match(mn,/Монгол хувилбар · 2-р хэсэг · 2-р блок: Хоосон баганын толгой: A, C\./);
 assert.match(mn,/Англи хувилбар · 1-р хэсэг · 1-р блок: Хоосон нүд: A1\./);
 assert(en.startsWith(NATIVE_TABLE_PUBLICATION_HELD));assert(mn.startsWith(NATIVE_TABLE_PUBLICATION_HELD));
 assert.equal(JSON.stringify(draft),before);
});

test('names anchor and each mismatching covered cell for merged text and font including auto vs explicit',()=>{
 const draft=freeze(body([block([['same','same','different','different'],['safe','safe','safe','safe']],
  ['A','B','C','D'],[[0,0,1,4],[1,0,1,4]],{'0,0':20,'0,2':20})]));
 const en=nativeTablePublicationGuidance(draft,'en'),mn=nativeTablePublicationGuidance(draft,'mn');
 assert.match(en,/Merge anchor A1, covered cell B1: font size differs\..*automatic sizing.*unmerge/);
 assert.match(en,/Merge anchor A1, covered cell C1: text differs\..*unmerge/);
 assert.match(en,/Merge anchor A1, covered cell D1: text and font size differ\..*automatic font sizing.*unmerge/);
 assert.match(mn,/үндсэн нүд A1, хамрагдсан нүд B1: үсгийн хэмжээ ялгаатай/);
 assert.match(mn,/үндсэн нүд A1, хамрагдсан нүд D1: бичвэр, үсгийн хэмжээ ялгаатай/);
 assert(!en.includes('anchor A2'));assert(!en.includes('safe'));assert(!en.includes('same'));
});

test('generic hold retains sentinel for different unsupported content, malformed and ordinary legacy tables',()=>{
 for(const draft of [null,{},body([{type:'table',headers:[''],rows:[['']]}]),body([prose]),
  body([{...block([['']],['']),lessonGrid:{kind:'array'}}]),body([{...block([['']],['']),shapes:[]}]),
  body([block([['']],[''],[null,[1,0,2,4]])])]){
  const result=nativeTablePublicationGuidance(draft,'en');assert(result.startsWith(NATIVE_TABLE_PUBLICATION_HELD));
  // The last case has actual blank native cells; malformed merge entries
  // do not throw or produce an invented anchor.
  if(draft?.sections?.[0]?.blocks?.[0]?.shapes?.[0]?.merges?.length===2)assert(!result.includes('Merge anchor'));
  else assert.match(result,/Check the held visual in Graph Studio/);
 }
 assert.match(nativeTablePublicationGuidance(body([prose])) ,/Graph Studio-д тухайн дүрсээ шалгаад/);
});

test('bounded output, spreadsheet addresses beyond Z, and invalid merges cannot invent locations',()=>{
 const wide=Array.from({length:30},(_,i)=>i===26?'':'x'),en=nativeTablePublicationGuidance(body([block([wide],wide)]),'en');
 assert.match(en,/Blank column headers: AA\./);assert.match(en,/Blank body cells: AA1\./);
 const many=Array.from({length:20},()=>Array(30).fill(''));
 const huge=nativeTablePublicationGuidance(body(Array.from({length:100},()=>block(many,Array(30).fill('')))),'en');
 assert.match(huge,/A, B, C, D, E, F, G, H, …/);assert.match(huge,/A1, B1, C1, D1, E1, F1, G1, H1, …/);
 assert(huge.split('\n').length<=8);assert(huge.length<1800);assert.match(huge,/Additional table locations/);
 const bad=block([['a']],['x'],[[-1,0,2,2],[0,0,1,31],[0,0,1.5,2],[0,0,1,2]]);
 assert.match(nativeTablePublicationGuidance(body([bad]),'en'),/Check the held visual in Graph Studio/);
});
