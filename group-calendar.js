import {uiIcon} from './ui-icons.js?v=1';
import {siteText} from './site-i18n.js?v=165';
import {todayInMongolia, validDate, shiftDate, weekday} from './group-export.js?v=53';

const dateObject = date => new Date(date+'T12:00:00Z');
const locale = () => siteText('mn-MN','en-GB');
const format = (date, options) => new Intl.DateTimeFormat(locale(),{timeZone:'UTC',...options}).format(dateObject(date));
export const monthStart = date => date.slice(0,7)+'-01';
export function moveCalendarMonth(date,delta) {
    const next=dateObject(monthStart(date));
    next.setUTCMonth(next.getUTCMonth()+delta);
    return next.toISOString().slice(0,10);
}
export function calendarGrid(month) {
    const first=monthStart(month), left=(dateObject(first).getUTCDay()+6)%7;
    return Array.from({length:42},(_,i)=>shiftDate(first,i-left));
}

let serial=0;
const el=(tag,cls,txt)=>{
    const node=document.createElement(tag);
    node.className=cls||'';
    if(txt!==undefined)node.textContent=txt;
    return node;
};
const button=(cls,txt,icon)=>{
    const b=el('button',cls,txt);
    b.type='button';
    if(icon)b.prepend(uiIcon(icon,17));
    return b;
};
export function attachGroupCalendar(input) {
    // Keep the native form and value contract, with the browser's picker as fallback.
    if(!('showPopover' in HTMLElement.prototype))return {sync(){},close(){},destroy(){}};
    const id='group-calendar-'+(++serial);
    const wrap=el('span','group-calendar-control');
    wrap.dataset.siteNoTranslate='';
    const trigger=button('group-calendar-trigger',undefined,'calendar-days');
    const caption=el('span');
    trigger.append(caption);
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-controls',id);
    trigger.setAttribute('aria-expanded','false');
    const popup=el('div','group-calendar-popup');
    popup.id=id;
    popup.setAttribute('popover','auto');
    popup.setAttribute('role','dialog');
    popup.setAttribute('aria-labelledby',id+'-month');
    const head=el('div','group-calendar-head'), grid=el('div','group-calendar-grid');
    const prev=button('group-calendar-arrow',undefined,'chevron-left');
    const next=button('group-calendar-arrow',undefined,'chevron-right');
    const title=el('strong');title.id=id+'-month';title.setAttribute('aria-live','polite');
    head.append(prev,title,next);
    const foot=el('div','group-calendar-footer'), clear=button(''), today=button('');
    foot.append(clear,today);
    popup.append(head,grid,foot);wrap.append(trigger,popup);
    input.after(wrap);input.classList.add('group-calendar-native');input.tabIndex=-1;input.setAttribute('aria-hidden','true');
    // The button is adjacent to the real input, and is not wrapped by its implicit label.
    const label=input.closest('label');
    if(label){
        if(!input.id)input.id=id+'-value';
        label.htmlFor=input.id;
        label.append(wrap);
        label.addEventListener('click',event=>{
            if(event.target===label){event.preventDefault();trigger.focus();}
        });
    }
    let month='', cursor='', wantedFocus=false;
    const opened=()=>popup.matches(':popover-open');
    function sync(){
        const value=input.value;
        caption.textContent=value
            ? value+(input.id==='group-day'?' · '+siteText(weekday(value),format(value,{weekday:'long'})):'')
            : siteText('Огноо сонгох','Choose date');
        const labelText=input.dataset.calendarLabel||siteText('Огноо','Date');
        trigger.setAttribute('aria-label',labelText+': '+caption.textContent);
        trigger.disabled=input.disabled;
        if(opened())render();
    }
    function position(){
        if(!opened())return;
        if(!trigger.getClientRects().length){popup.hidePopover();return;}
        const vv=window.visualViewport, leftBound=vv?.offsetLeft??0, topBound=vv?.offsetTop??0;
        const width=vv?.width??document.documentElement.clientWidth, height=vv?.height??innerHeight;
        const box=trigger.getBoundingClientRect(), pad=8, gap=6;
        popup.style.maxWidth=Math.max(0,width-2*pad)+'px';
        popup.style.maxHeight=Math.max(0,height-2*pad)+'px';
        const w=popup.offsetWidth,h=popup.offsetHeight;
        const left=Math.max(leftBound+pad,Math.min(box.left,leftBound+width-w-pad));
        const bottom=box.bottom+gap, top=box.top-gap-h;
        const y=bottom+h<=topBound+height-pad?bottom:top>=topBound+pad?top:Math.max(topBound+pad,topBound+height-h-pad);
        popup.style.left=left+'px';popup.style.top=y+'px';
    }
    function select(date) {
        if(date && !validDate(date))return;
        input.value=date;
        wantedFocus=true;
        popup.hidePopover();
        sync();
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    function render(focus=false){
        const now=todayInMongolia();
        prev.title=siteText('Өмнөх сар','Previous month');prev.setAttribute('aria-label',prev.title);
        next.title=siteText('Дараагийн сар','Next month');next.setAttribute('aria-label',next.title);
        title.textContent=siteText(month.slice(0,4)+' оны '+Number(month.slice(5,7))+'-р сар',format(month,{month:'long',year:'numeric'}));
        clear.textContent=siteText('Цэвэрлэх','Clear');
        today.textContent=siteText('Өнөөдөр','Today');
        grid.replaceChildren();
        for(let i=0;i<7;i++){
            const day=shiftDate('2026-01-05',i);
            grid.append(el('span','group-calendar-weekday',siteText(['Да','Мя','Лх','Пү','Ба','Бя','Ня'][i],format(day,{weekday:'short'}))));
        }
        for(const date of calendarGrid(month)){
            const day=button('group-calendar-day',String(Number(date.slice(8))));
            day.dataset.date=date;
            day.tabIndex=date===cursor?0:-1;
            day.setAttribute('aria-label',siteText(date+' · '+weekday(date),format(date,{dateStyle:'full'})));
            day.setAttribute('aria-pressed',String(input.value===date));
            if(date.slice(0,7)!==month.slice(0,7))day.dataset.outside='';
            if(now===date)day.setAttribute('aria-current','date');
            day.onclick=()=>select(date);
            grid.append(day);
        }
        if(focus)grid.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
        position();
    }
    function changeMonth(delta){
        if((delta<0&&month==='0001-01-01')||(delta>0&&month==='9999-12-01'))return;
        month=moveCalendarMonth(month,delta);cursor=month;render();
    }
    prev.onclick=()=>changeMonth(-1);
    next.onclick=()=>changeMonth(1);
    clear.onclick=()=>select('');
    today.onclick=()=>select(todayInMongolia());
    trigger.onclick=()=>{
        if(opened()){wantedFocus=true;popup.hidePopover();return;}
        cursor=validDate(input.value)?input.value:todayInMongolia();
        month=monthStart(cursor);
        render();
        popup.showPopover({source:trigger});
        trigger.setAttribute('aria-expanded','true');
        position();
        grid.querySelector('[tabindex="0"]')?.focus({preventScroll:true});
    };
    popup.addEventListener('toggle',()=>{
        trigger.setAttribute('aria-expanded',String(opened()));
        if(!opened()&&wantedFocus)trigger.focus({preventScroll:true});
        wantedFocus=false;
    });
    popup.addEventListener('keydown',event=>{
        if(event.key==='Escape'){event.stopPropagation();event.preventDefault();wantedFocus=true;popup.hidePopover();return;}
        if(!event.target.matches('[data-date]'))return;
        const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if(!delta&&!['Home','End','PageUp','PageDown'].includes(event.key))return;
        event.preventDefault();
        const selected=event.target.dataset.date;
        const weekDay=(dateObject(selected).getUTCDay()+6)%7;
        const step=delta??(event.key==='Home'?-weekDay:6-weekDay);
        const date=event.key==='PageUp'||event.key==='PageDown' ? moveCalendarMonth(selected,event.key==='PageUp'?-1:1) : shiftDate(selected,step);
        if(!validDate(date))return;
        cursor=date;month=monthStart(date);render(true);
    });
    input.addEventListener('change',sync);
    input.form?.addEventListener('reset',()=>queueMicrotask(sync));
    input.addEventListener('invalid',()=>trigger.focus());
    const surrounding=wrap.closest('dialog');
    surrounding?.addEventListener('close',()=>{if(opened())popup.hidePopover();});
    const observer=new AbortController();
    const {signal}=observer;
    window.addEventListener('resize',position,{signal});
    window.addEventListener('scroll',position,{capture:true,signal});
    window.visualViewport?.addEventListener('resize',position,{signal});
    window.visualViewport?.addEventListener('scroll',position,{signal});
    window.addEventListener('erdene:site-language',sync,{signal});
    sync();
    const close=()=>{if(opened())popup.hidePopover();};
    return {sync,close,destroy(){close();observer.abort();wrap.remove(); input.classList.remove('group-calendar-native');input.removeAttribute('tabindex');input.removeAttribute('aria-hidden');}};
}
