// Only decoded, bounded raster images may become board image objects. Authors
// choose local files; readers never receive a remote, blob, or SVG URL.
export const MAX_IMAGE_SRC=48000, MAX_IMAGE_TOTAL=72000, MAX_IMAGES=12;
export const MAX_RASTER_FILE=12*1024*1024;
const sourceEdge=1200, uploadEdge=12000, uploadPixels=24000000;
const header='data:image/';
const base64Alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const sourcePattern=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const pngSig=[137,80,78,71,13,10,26,10];
export const imageErrors={
 format:'PNG, JPEG эсвэл хөдөлгөөнгүй WebP зураг сонгоно уу.',
 input:'Зураг 12 MB, 12,000 px эсвэл 24 сая пикселээс хэтэрсэн байна.',
 decode:'Зургийг уншиж чадсангүй.',
 compress:'Зургийг багтааж чадсангүй. Жижиг зураг сонгоно уу.',
 board:'Самбарын зургийн багтаамж хэтэрлээ. Өмнөх зургуудаас хасаж эсвэл жижиг зураг сонгоно уу.',
};
const matches=(b,bytes,start=0)=>b.length>=start+bytes.length&&bytes.every((v,i)=>b[start+i]===v);
const four=(b,i,s)=>b[i]===s.charCodeAt(0)&&b[i+1]===s.charCodeAt(1)&&b[i+2]===s.charCodeAt(2)&&b[i+3]===s.charCodeAt(3);
const big32=(b,i)=>b[i]*16777216+b[i+1]*65536+b[i+2]*256+b[i+3];
const little=(b,i,n)=>{let v=0;for(let k=0;k<n;k++)v+=b[i+k]*2**(8*k);return v;};
const big16=(b,i)=>b[i]*256+b[i+1];
const dimensions=(mime,width,height)=>Number.isInteger(width)&&width>0&&Number.isInteger(height)&&height>0?{mime,width,height}:null;

export function rasterHeader(b){
  if(!b||b.length<14)return null;
  if(matches(b,pngSig)){
    if(b.length<33||big32(b,8)!==13||!four(b,12,'IHDR'))return null;
    // A still image decoder may allocate for APNG frames even if only frame
    // one is painted. Reject animation before decoding, including untrusted JSON.
    let end=false;
    for(let i=8;i+12<=b.length;){
      const len=big32(b,i),next=i+len+12;
      if(next>b.length||four(b,i+4,'acTL'))return null;
      if(four(b,i+4,'IEND')){end=len===0&&next===b.length;break;}
      i=next;
    }
    return end?dimensions('png',big32(b,16),big32(b,20)):null;
  }
  if(matches(b,[255,216,255])){
    const sof=new Set([192,193,194,195,197,198,199,201,202,203,205,206,207]);
    let i=2;
    while(i+3<b.length&&b[i]===255){
      while(b[i]===255)i++;
      const type=b[i++];if(type===217||type===218)break;
      const len=big16(b,i);
      if(len<2||i+len>b.length)break;
      if(sof.has(type)&&len>=8)return dimensions('jpeg',big16(b,i+5),big16(b,i+3));
      i+=len;
    }
    return null;
  }
  if(four(b,0,'RIFF')&&four(b,8,'WEBP')&&little(b,4,4)+8===b.length&&b.length>=25){
    const chunk=little(b,16,4);
    if(20+chunk>b.length)return null;
    if(four(b,12,'VP8L')&&b[20]===47&&chunk>=5){
      const v=little(b,21,4)>>>0;
      return v>>>29===0?dimensions('webp',(v&16383)+1,((v>>>14)&16383)+1):null;
    }
    if(four(b,12,'VP8 ')&&chunk>=10&&(b[20]&1)===0&&matches(b,[157,1,42],23))
      return dimensions('webp',little(b,26,2)&16383,little(b,28,2)&16383);
    if(four(b,12,'VP8X')&&chunk===10&&(b[20]&2)===0){
      const w=little(b,24,3)+1,h=little(b,27,3)+1;
      // A forged extended canvas isn't allowed to hide a larger coded frame.
      for(let i=30;i+8<=b.length;){
        const size=little(b,i+4,4),next=i+8+size+size%2;
        if(next>b.length||four(b,i,'ANIM')||four(b,i,'ANMF'))return null;
        let coded=null;
        if(four(b,i,'VP8 ')&&size>=10&&(b[i+8]&1)===0&&matches(b,[157,1,42],i+11))
          coded=dimensions('webp',little(b,i+14,2)&16383,little(b,i+16,2)&16383);
        else if(four(b,i,'VP8L')&&size>=5&&b[i+8]===47){
          const v=little(b,i+9,4)>>>0;
          if(v>>>29===0)coded=dimensions('webp',(v&16383)+1,((v>>>14)&16383)+1);
        }
        if(coded)return coded.width===w&&coded.height===h?coded:null;
        i=next;
      }
    }
  }
  return null;
}
const cache=new Map();
export function rasterSourceInfo(src){
  if(typeof src!=='string'||src.length>MAX_IMAGE_SRC)return null;
  if(cache.has(src))return cache.get(src);
  const m=sourcePattern.exec(src);
  if(!m||m[0].length!==src.length||m[2].length%4!==0)return null;
  const encoded=m[2],padding=encoded.endsWith('==')?2:encoded.endsWith('=')?1:0;
  if(padding&&base64Alphabet.indexOf(encoded.at(-padding-1))%(padding===2?16:4))return null;
  try{
    const raw=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(m[2]):Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));
    const info=rasterHeader(raw);
    if(!info||info.mime!==m[1]||Math.max(info.width,info.height)>sourceEdge)return null;
    if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(src,info);
    return info;
  }catch{return null;}
}
const fields=['type','x','y','w','h','src','lockAspect','alt','fit'];
const object=s=>s&&(Object.getPrototypeOf(s)===Object.prototype||Object.getPrototypeOf(s)===null);
const range=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const round=n=>Math.round(n*1e6)/1e6;
export function validateRasterShape(s,minHeight=1,minWidth=1){
  return object(s)&&s.type==='image'&&Object.keys(s).every(k=>fields.includes(k))
    &&['x','y','w','h','src','lockAspect'].every(k=>Object.hasOwn(s,k))
    &&range(s.x,0,100)&&range(s.y,0,100)&&range(s.w,minWidth-1e-8,100)&&range(s.h,minHeight<1?minHeight-1e-6:1,100)
    &&s.x+s.w<=100.000001&&s.y+s.h<=100.000001
    &&(!Object.hasOwn(s,'fit')||['contain','cover','stretch'].includes(s.fit))
    &&typeof s.lockAspect==='boolean'&&(!Object.hasOwn(s,'alt')||(typeof s.alt==='string'&&[...s.alt].length<=100))
    &&!!rasterSourceInfo(s.src);
}
export function imageBudget(shapes=[]){
  let count=0,size=0;
  for(const s of shapes)if(s?.type==='image'){
    count++;size+=typeof s.src==='string'?s.src.length:MAX_IMAGE_TOTAL+1;
  }
  return {count,size,valid:count<=MAX_IMAGES&&size<=MAX_IMAGE_TOTAL};
}
export const imageDescription=(shape,en)=>shape.alt?.trim()||(en?'Image':'Зураг');
export function fitImageBox(image,frame,center,{minHeight=1,viewport,zoom=1}={}){
  const actualW=Math.min(frame.w,(viewport?.w??frame.w)/zoom);
  const actualH=Math.min(frame.h,(viewport?.h??frame.h)/zoom);
  const goal=Math.min(actualW*.62/image.width,actualH*.62/image.height);
  const minScale=Math.max(frame.w/(100*image.width),frame.h*minHeight/(100*image.height));
  const maxScale=Math.min(frame.w/image.width,frame.h/image.height);
  const scale=Math.min(maxScale,Math.max(goal,minScale));
  const w=round(clamp(image.width*scale/frame.w*100,1,100));
  const h=round(clamp(image.height*scale/frame.h*100,minHeight,100));
  return {x:round(clamp(center.x-w/2,0,100-w)),y:round(clamp(center.y-h/2,0,100-h)),w,h};
}
// Keep the non-edited dimension proportional and anchor at the top-left.
export function resizeImageNumeric(s,key,value,minHeight=1){
  const ratio=s.h/s.w;
  const maxW=Math.min(100-s.x,(100-s.y)/ratio);
  const minW=Math.max(1,minHeight/ratio),wanted=key==='w'?value:value/ratio;
  const w=clamp(wanted,minW,maxW),h=w*ratio;
  return {...s,w:round(w),h:round(h)};
}

async function decode(blob){
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(blob,{imageOrientation:'from-image'});}catch{}
  }
  const url=URL.createObjectURL(blob);
  try{const el=new Image();el.src=url;await el.decode();return el;}
  finally{URL.revokeObjectURL(url);}
}
function canvasBlob(canvas,mime,quality){return new Promise(resolve=>canvas.toBlob(resolve,mime,quality));}
function asUrl(bytes,mime){
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return header+mime+';base64,'+btoa(binary);
}
export async function prepareRasterImage(file,maxSrc=MAX_IMAGE_SRC){
  if(!file||file.size===0)throw Error(imageErrors.format);
  if(file.size>MAX_RASTER_FILE)throw Error(imageErrors.input);
  if(maxSrc<256)throw Error(imageErrors.board);
  const raw=new Uint8Array(await file.arrayBuffer()),detected=rasterHeader(raw);
  if(!detected)throw Error(imageErrors.format);
  if(Math.max(detected.width,detected.height)>uploadEdge||detected.width*detected.height>uploadPixels)
    throw Error(imageErrors.input);
  let bitmap;
  try{bitmap=await decode(new Blob([raw],{type:'image/'+detected.mime}));}
  catch{throw Error(imageErrors.decode);}
  const canvas=document.createElement('canvas');
  try{
    const width=bitmap.naturalWidth??bitmap.width,height=bitmap.naturalHeight??bitmap.height;
    if(width<1||height<1||Math.max(width,height)>uploadEdge||width*height>uploadPixels)throw Error(imageErrors.input);
    const k=Math.min(1,sourceEdge/Math.max(width,height));
    let w=Math.max(1,Math.round(width*k)),h=Math.max(1,Math.round(height*k));
    let alpha;
    for(let i=0;i<7;i++){
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{alpha:true});
      if(!ctx)throw Error(imageErrors.decode);
      ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,w,h);
      // Some browsers do not encode WebP; Canvas then returns PNG. Preserve
      // alpha on that fallback, but an opaque source can use JPEG for size.
      const attempts=[['image/webp',.83],['image/webp',.67],['image/webp',.48]];
      if(alpha===undefined){
        alpha=false;const bytes=ctx.getImageData(0,0,w,h).data;
        for(let a=3;a<bytes.length;a+=4)if(bytes[a]!==255){alpha=true;break;}
      }
      if(!alpha)attempts.push(['image/jpeg',.78],['image/jpeg',.61],['image/jpeg',.46]);
      for(const [mime,q] of attempts){
        const b=await canvasBlob(canvas,mime,q);
        if(!b||4*Math.ceil(b.size/3)+23>Math.min(maxSrc,MAX_IMAGE_SRC)+2)continue;
        const bytes=new Uint8Array(await b.arrayBuffer()),encoded=rasterHeader(bytes);
        if(!encoded)continue;
        const src=asUrl(bytes,encoded.mime);
        if(src.length<=Math.min(maxSrc,MAX_IMAGE_SRC)&&rasterSourceInfo(src))return {src,width:encoded.width,height:encoded.height};
      }
      if(w<=1&&h<=1)break;
      w=Math.max(1,Math.floor(w*.74));h=Math.max(1,Math.floor(h*.74));
    }
    throw Error(imageErrors.compress);
  }finally{bitmap.close?.();canvas.width=1;canvas.height=1;}
}
