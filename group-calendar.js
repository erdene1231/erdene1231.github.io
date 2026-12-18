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
const minDate='0001-01-01', maxDate='9999-12-31';
const inCalendar=date=>validDate(date)&&date>=minDate&&date<=maxDate;
export function calendarDaysInMonth(date) {
    const last=dateObject(monthStart(date));
    last.setUTCMonth(last.getUTCMonth()+1,0);
    return last.getUTCDate();
}
export function calendarGrid(month) {
    const first=monthStart(month), left=(dateObject(first).getUTCDay()+6)%7;
    const length=Math.ceil((left+calendarDaysInMonth(month))/7)*7;
    return Array.from({length},(_,i)=>{
        const date=shiftDate(first,i-left);
        return inCalendar(date)?date:null;
    });
}
export function calendarCursor(date, month, min=minDate, max=maxDate) {
    const chosen=monthStart(month).slice(0,7)+'-'+String(Math.min(Number(date.slice(8)),calendarDaysInMonth(month))).padStart(2,'0');
    return chosen<min?min:chosen>max?max:chosen;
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
    const title=el('span','group-calendar-announcement');title.id=id+'-month';title.setAttribute('aria-live','polite');
    const controls=el('div','group-calendar-period'), monthWrap=el('span','group-calendar-month-wrap');
    const monthSelect=el('select','group-calendar-month'), yearInput=el('input','group-calendar-year');
    yearInput.type='number';yearInput.step='1';yearInput.inputMode='numeric';yearInput.autocomplete='off';
    monthWrap.append(monthSelect,uiIcon('chevron-down',13));controls.append(monthWrap,yearInput);
    head.append(prev,controls,next,title);
    const foot=el('div','group-calendar-footer'), clear=button('group-calendar-clear'), today=button('group-calendar-today');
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
    let month='', cursor='', wantedFocus=false, monthLocale='';
    function bounds(){
        const min=inCalendar(input.min)?input.min:minDate;
        const max=inCalendar(input.max)&&input.max>=min?input.max:maxDate;
        return {min,max};
    }
    function allowed(date){
        const {min,max}=bounds();
        return inCalendar(date)&&date>=min&&date<=max;
    }
    const opened=()=>popup.matches(':popover-open');
    function sync(){
        const value=input.value;
        caption.textContent=value
            ? (input.id==='group-day'?value.replaceAll('-','.'):value)
            : siteText('Огноо сонгох','Choose date');
        const labelText=input.dataset.calendarLabel||siteText('Огноо','Date');
        trigger.setAttribute('aria-label',labelText+': '+caption.textContent+(value&&input.id==='group-day'?' · '+siteText(weekday(value),format(value,{weekday:'long'})):''));
        trigger.disabled=input.disabled;
        if(opened()){
            const {min,max}=bounds();
            if(!allowed(cursor)){cursor=calendarCursor(cursor,month,min,max);month=monthStart(cursor);}
            render();
        }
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
        if(date&&!allowed(date))return;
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
        const {min,max}=bounds(), year=month.slice(0,4), monthValue=month.slice(5,7);
        const minYear=Number(min.slice(0,4)),maxYear=Number(max.slice(0,4));
        const announce=siteText(year+' оны '+Number(monthValue)+'-р сар',format(month,{month:'long',year:'numeric'}));
        if(title.textContent!==announce)title.textContent=announce;
        monthSelect.setAttribute('aria-label',siteText('Сар','Month'));
        yearInput.setAttribute('aria-label',siteText('Он','Year'));
        yearInput.min=minYear;yearInput.max=maxYear;
        if(monthLocale!==locale()){
            monthLocale=locale();
            monthSelect.replaceChildren(...Array.from({length:12},(_,i)=>{
                const number=String(i+1).padStart(2,'0');
                const option=el('option','',siteText((i+1)+'-р сар',format('2026-'+number+'-01',{month:'long'})));
                option.value=number;return option;
            }));
        }
        for(const option of monthSelect.options){
            const target=year+'-'+option.value+'-01';
            option.disabled=target<monthStart(min)||target>monthStart(max);
        }
        monthSelect.value=monthValue;
        if(document.activeElement!==yearInput||yearInput.value===yearInput.defaultValue){
            yearInput.value=String(Number(year));yearInput.defaultValue=yearInput.value;
        }
        prev.disabled=month<=monthStart(min);next.disabled=month>=monthStart(max);
        clear.textContent=siteText('Цэвэрлэх','Clear');clear.disabled=!input.value;
        today.textContent=siteText('Өнөөдөр','Today');today.disabled=!allowed(now);
        grid.replaceChildren();
        for(let i=0;i<7;i++){
            const day=shiftDate('2026-01-05',i);
            grid.append(el('span','group-calendar-weekday',siteText(['Да','Мя','Лх','Пү','Ба','Бя','Ня'][i],format(day,{weekday:'short'}))));
        }
        for(const date of calendarGrid(month)){
            if(!date){grid.append(el('span','group-calendar-blank'));continue;}
            const day=button('group-calendar-day',String(Number(date.slice(8))));
            day.dataset.date=date;
            day.disabled=!allowed(date);
            day.tabIndex=date===cursor&&!day.disabled?0:-1;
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
    function goToMonth(target, focus=false){
        if(!inCalendar(target))return;
        const {min,max}=bounds();
        cursor=calendarCursor(cursor,target,min,max);month=monthStart(cursor);render(focus);
    }
    function changeMonth(delta){
        if((delta<0&&prev.disabled)||(delta>0&&next.disabled))return;
        goToMonth(moveCalendarMonth(month,delta));
    }
    function commitYear(){
        if(!opened())return;
        const {min,max}=bounds(), value=yearInput.valueAsNumber;
        const year=Number.isFinite(value)?Math.max(Number(min.slice(0,4)),Math.min(Number(max.slice(0,4)),Math.trunc(value))):Number(month.slice(0,4));
        // Enter can be followed by a native change on blur. If it already
        // committed, do not replace a day that the user is now clicking.
        yearInput.value=yearInput.defaultValue;
        if(year===Number(month.slice(0,4)))return;
        goToMonth(String(year).padStart(4,'0')+month.slice(4));
    }
    monthSelect.onchange=()=>goToMonth(month.slice(0,4)+'-'+monthSelect.value+'-01');
    yearInput.onchange=commitYear;
    yearInput.onkeydown=event=>{
        if(event.key==='Enter'){event.preventDefault();commitYear();}
    };
    prev.onclick=()=>changeMonth(-1);
    next.onclick=()=>changeMonth(1);
    clear.onclick=()=>select('');
    today.onclick=()=>select(todayInMongolia());
    trigger.onclick=()=>{
        if(opened()){wantedFocus=true;popup.hidePopover();return;}
        const {min,max}=bounds(), current=inCalendar(input.value)?input.value:todayInMongolia();
        cursor=current<min?min:current>max?max:current;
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
        if(event.key==='PageUp'||event.key==='PageDown'){
            cursor=selected;goToMonth(moveCalendarMonth(selected,event.key==='PageUp'?-1:1),true);return;
        }
        const date=shiftDate(selected,step);
        if(!allowed(date))return;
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
