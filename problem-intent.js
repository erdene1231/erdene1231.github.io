// Private study reminders are not additional statuses in public progress.
export const problemIntentLabels={
 retry:['Дахин бодох','Solve again'],
 later:['Дараа бодох','Solve later'],
 skipped:['Алгасах','Skip']
};
export function problemIntent(record={},status='new'){
 if(record.intent==='retry'&&status==='solved')return 'retry';
 if(record.intent==='skipped')return 'skipped';
 return record.saved===true?'later':null;
}
export function planProblemChoice(record={},status,choice,{importOnly=false}={}){
 if(!Object.hasOwn(problemIntentLabels,choice)&&!['new','trying','solved'].includes(choice))return null;
 if(importOnly&&(choice==='new'||choice==='trying'))return null;
 const {intent,...rest}=record;
 const next={...rest,saved:choice==='later'};
 if(choice==='retry'||choice==='skipped')next.intent=choice;
 return {
  record:next,
  status:choice==='retry'?(status==='solved'?null:'solved'):
    Object.hasOwn(problemIntentLabels,choice)||importOnly||status===choice?null:choice
 };
}
export function toggleLaterBookmark(record={}){
 if(record.saved===true)return {...record,saved:false};
 const {intent,...rest}=record;
 return {...rest,saved:true};
}
