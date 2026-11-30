// A validated, non-protocol native statement has task/format/constraints/examples
// sections in that order. The example code literals are ordered stdin/stdout
// pairs in both languages (see assertProblemStatementReady). Do not apply this
// contract to tutorials, program snippets, or interactive protocol transcripts.
const plainCode=b=>b?.type==='code'&&typeof b.language==='string'&&/^(?:text|plain[- ]?text)$/i.test(b.language);
const inputTitle=/^(?:input(?: format)?|оролт(?:ын формат)?)$/iu;
const outputTitle=/^(?:output(?: format)?|гаралт(?:ын формат)?)$/iu;
const roleFor=i=>i%2?'Output':'Input';
function mapVersions(body,change){
 if(!body||body.exampleMode)return body;
 const mn=change(body),en=body.translations?.en,translated=en&&change(en);
 return en&&translated!==en?{...mn,translations:{...body.translations,en:translated}}:mn;
}
export function normalizeStatementIO(body){
 return mapVersions(body,v=>{
  if(!v.sections)return v;
  let changed=false;
  const sections=v.sections.map((section,i)=>{
   if(!Array.isArray(section.blocks))return section;
   const format=i===1&&inputTitle.test((section.title||"").trim())?'Input':i===2&&outputTitle.test((section.title||"").trim())?'Output':null;
   if(!format&&i!==4)return section;
   const codes=section.blocks.filter(b=>b.type==='code');
   // Unfinished drafts or code in an unexpected programming language have no
   // safe positional interpretation. Never override an explicit opposite role.
   if(i===4&&(codes.length%2||codes.some((b,j)=>!plainCode(b)&&b.language!==roleFor(j))))return section;
   let n=0,updated=false;
   const blocks=section.blocks.map(b=>{
    if(b.type!=='code')return b;
    const role=format||roleFor(n++);
    if(!plainCode(b))return b;
    changed=updated=true;return {...b,language:role};
   });
   return updated?{...section,blocks}:section;
  });
  return changed?{...v,sections}:v;
 });
}

function labelText(b){
 if(!b)return null;
 if(b.type==='p'||b.type==='heading')return b.text;
 // Never shorten a hyperlink or remove its destination.
 if(b.type==='rich'&&b.content.every(r=>!r.href))return b.content.map(r=>r.text).join('');
 return null;
}
function label(b,role){
 const text=labelText(b);
 if(!text)return null;
 const match=/^\s*(?:(?<group>(?:example|sample|жишээ)\s+#?\d+)\s*[·—–:-]\s*)?(?<role>input|output|оролт|гаралт)\s*:?\s*$/iu.exec(text);
 if(match&&(/^(input|оролт)$/iu.test(match.groups.role)?'Input':'Output')===role)return {group:match.groups.group||null};
 // Local-grader filenames are part of the problem, not redundant boilerplate.
 // Attach only explicit, standalone file captions to the respective panel.
 const file=/^(?:[^:\n]*?(?:file|файл|шалгагчийн хэвлэсэн жишээ|шалгагчийн жишээ гаралтын файл)):\s*[\w./-]+\.(?:in|out|txt)\s*$/iu.test(text);
 if(file)return {caption:b};
 return null;
}
function groupHeading(b,group){
 if(b.type!=='rich')return {...b,text:group};
 // Rich headings may be split across marked runs. Preserve all marks on the
 // part we retain; only the duplicate role suffix disappears in the reader.
 const text=labelText(b),start=text.indexOf(group),end=start+group.length;
 let at=0;const content=[];
 for(const r of b.content){const left=Math.max(0,start-at),right=Math.min(r.text.length,end-at);if(left<right)content.push({...r,text:r.text.slice(left,right)});at+=r.text.length;}
 return {...b,content};
}
// Only a display projection: editing/saving never deletes original labels,
// filenames or explanations. drawArticle's existing adjacent Input/Output
// layout handles all paired panels incl. responsive stacking and exact copy.
export function statementSampleView(body){
 const captions=new WeakMap();
 const document=mapVersions(normalizeStatementIO(body),v=>{
  const section=v.sections?.[4];if(!section)return v;
  const source=section.blocks,blocks=[];
  for(let i=0;i<source.length;i++){
   const input=source[i];
   if(input.type!=='code'||input.language!=='Input'){blocks.push(input);continue;}
   const before=blocks.at(-1),left=label(before,'Input');
   const right=label(source[i+1],'Output'),output=source[i+(right?2:1)];
   if(output?.type!=='code'||output.language!=='Output'||(right?.group&&right.group!==left?.group)){blocks.push(input);continue;}
   if(left){blocks.pop();if(left.group)blocks.push(groupHeading(before,left.group));if(left.caption)captions.set(input,left.caption);}
   if(right?.caption)captions.set(output,right.caption);
   blocks.push(input,output);i+=right?2:1;
  }
  const sections=v.sections.slice();sections[4]={...section,blocks};return {...v,sections};
 });
 return {document,captions};
}
