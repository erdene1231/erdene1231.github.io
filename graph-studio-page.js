import {mountGraphStudio,sampleGraph} from './graph-studio.js?v=102';

const key='erdene.graph-studio.v1';
const storage=document.getElementById('gs-storage');
let initial=sampleGraph(),studio;
const options={onChange(){
  try{const doc=studio.value();localStorage.setItem(key,JSON.stringify(doc));storage.textContent='Ноорог энэ хөтөч дээр хадгалагдлаа.';}
  catch{storage.textContent='Энэ өөрчлөлт хадгалагдаагүй. Оройн текст хоосон эсэх, хөтчийн хадгалах эрхийг шалгана уу.';}
}};
try{
  const raw=localStorage.getItem(key);if(raw)initial=JSON.parse(raw);
  studio=mountGraphStudio(document.getElementById('gs-app'),initial,options);
}catch{
  studio=mountGraphStudio(document.getElementById('gs-app'),sampleGraph(),options);
  storage.textContent='Хадгалсан нооргийг уншиж чадсангүй. Жишээ граф нээлээ.';
}
const file=document.getElementById('gs-file');
document.getElementById('gs-import').onclick=()=>file.click();
file.onchange=async()=>{
  try{
    const f=file.files?.[0];if(!f)return;
    if(f.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
    studio.replace(JSON.parse(await f.text()));
  }catch(err){studio.message(err instanceof SyntaxError?'JSON файлын бүтэц буруу.':err.message);}
  finally{file.value='';}
};
document.getElementById('gs-export').onclick=()=>{
  try{const doc=studio.value(),blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});
    if(blob.size>100000)throw Error('Графын JSON файл 100KB-ээс ихгүй байна.');
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='graph.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    studio.message('Графыг JSON хэлбэрээр татлаа.');
  }catch(err){studio.message(err.message);}
};
