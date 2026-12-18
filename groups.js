import {attachGroupCalendar} from './group-calendar.js?v=3';
import {uiIcon} from './ui-icons.js?v=1';
import {createGroupSummaryCache} from './group-summary-cache.js?v=1';
import {readGroupRoute,isGroupRouteUuid,groupHash,groupShareUrl,copyGroupLink} from './group-links.js?v=3';
import {setupGroupPractice} from './group-practice.js?v=22';
import {groupProfileLink} from './group-profile-link.js?v=1';
import {getPublicTutorials} from './tutorial-public-reader.js?v=154';
import {translateUI,siteText,onSiteLanguage} from './site-i18n.js?v=165';
const confirmUI=message=>window.confirm(translateUI(message,document.getElementById('groups')));
import {todayProblemItems,todayTutorialItems,appendActivity,loadOwnerActivity,practiceReportRows} from './report-activity.js?v=200';
import {createReportLatex, createReportPdf} from './group-document.js?v=54';
import {rpc} from './accounts.js?v=52';
import {createReportWorkbook, todayInMongolia, validDate, weekday, shiftDate, dateRange, filterWeekdays, selectReportRows, applyReportExportStats, formatReportDifficulty, mergeReportStats} from './group-export.js?v=54';

function directoryIcon(name,cls){
    const icon=uiIcon(name,20);
    if(cls)icon.classList.add(cls);
    return icon;
}
const GROUP_HEADER_ACTIONS = [
 ['group-share','Группийн линк хуулах','Copy group link','link'],
 ['group-join-open','Нэгдэх хүсэлтүүд','Join requests','mail',true],
 ['group-members-open','Гишүүд','Members','users'],
 ['group-invite','Гишүүн урих','Invite a member','user-plus',true],
 ['group-settings','Групп засах','Edit group','edit-3',true],
 ['group-export-open','Тайлан татах','Export reports','download'],
];
const groupHeaderIcons=GROUP_HEADER_ACTIONS.map(([id,mn,_en,_icon,hidden]) =>
 `<button id="${id}" class="group-header-icon" type="button" aria-label="${mn}" title="${mn}" data-site-no-translate${hidden?' hidden':''}></button>`).join('');

const MARKUP = `
<div class="group-directory-heading"><div id="group-list-heading" class="section-head"><h2>Групп ба өдрийн тэмдэглэл</h2></div><div id="group-directory-controls" hidden></div></div>
<p id="group-message" class="muted" role="status" aria-live="polite"></p>
<button id="group-login" type="button" hidden>Account-аар нэвтрэх</button>
<div id="group-list-view" hidden><div class="group-toolbar"><label id="group-filter-label">Харуулах<select id="group-filter"><option value="all" data-site-no-translate>Бүх групп</option><option value="mine">Миний группүүд</option></select></label><button id="group-reload" type="button">Шинэчлэх</button><button id="group-create" class="primary" type="button" data-site-no-translate hidden></button></div><div id="group-list" class="group-grid"></div></div>
<div id="group-join-view" hidden data-site-no-translate>
 <a id="group-join-back" href="#groups"></a>
 <div class="section-head"><h3 id="group-join-title"></h3></div>
 <p id="group-join-name" class="group-text" hidden></p>
 <p id="group-join-status" class="muted" role="status"></p>
 <button id="group-join-send" class="primary" type="button" hidden></button>
 <button id="group-join-login" class="primary" type="button" hidden></button>
</div>
<div id="group-preview" hidden><div class="section-head group-detail-heading"><h2 id="group-preview-title" data-site-no-translate></h2></div><p id="group-preview-description" class="group-text" data-site-no-translate></p></div>
<div id="group-detail-view" hidden>
 <div class="section-head group-detail-heading"><h2 id="group-title" data-site-no-translate></h2><button id="group-header-more" class="group-header-icon" type="button" aria-expanded="false" aria-controls="group-header-tools" data-site-no-translate></button><div id="group-header-tools" class="group-actions group-header-actions"><a id="group-back" class="group-header-icon group-back-link" href="#groups" aria-label="Группүүд" title="Группүүд" data-site-no-translate></a>${groupHeaderIcons}</div></div>
 <div id="group-public-join" hidden data-site-no-translate><button id="group-public-join-send" class="primary" type="button"></button><span id="group-public-join-status" role="status"></span></div>
 <p id="group-description" class="group-text"></p><p id="group-access-note" class="muted"></p>
 <div class="group-practice-tabs" aria-label="Группийн хэсгүүд">
   <button type="button" id="group-notes-tab" aria-pressed="true" data-site-no-translate>Өдрийн тэмдэглэл</button>
   <button type="button" id="group-practice-tab" aria-pressed="false" data-site-no-translate hidden>Бодлогын сан</button>
 </div>
 <section id="group-practice-view" class="group-practice" data-site-no-translate hidden></section>
 <div id="group-notes-view">
 <div class="group-day-bar">
  <div class="group-day-main"><div class="group-date-controls"><button id="group-prev-day" type="button"></button><input id="group-day" type="date"><button id="group-next-day" type="button"></button></div><span id="group-weekday" hidden></span></div>
  <button id="group-day-export" class="primary" type="button"></button>
 </div>
 <div class="group-journal-overview">
  <p id="group-day-summary" class="group-day-summary muted" role="status" aria-live="polite" data-site-no-translate></p>
  <div class="group-day-secondary"><button id="group-own-report" type="button" hidden></button><label><span id="group-report-filter-label">Сурагчийн тэмдэглэл</span><select id="group-report-filter"><option value="all">Бүгд</option><option value="filled">Бөглөсөн</option><option value="missing">Бөглөөгүй</option></select></label></div>
 </div>
 <div id="group-reports" class="group-reports"></div>
 </div>
</div>
<dialog id="group-editor" aria-labelledby="group-editor-title"><div class="dialog-head"><h2 id="group-editor-title">Групп үүсгэх</h2><button data-group-close="group-editor" type="button" aria-label="Хаах">✕</button></div><form id="group-editor-form"><label>Группын нэр<input id="group-name" maxlength="100" required></label><label>Тайлбар<textarea id="group-description-input" maxlength="2000" rows="3"></textarea></label><label>Харагдах хүрээ<select id="group-visibility"><option value="private">Хувийн · гишүүд болон сайтын админ</option><option value="public">Нийтийн · нэвтэрсэн хүн бүр уншина</option></select></label><p class="muted">Гишүүд бусдыг username-аар нэмж чадна. Нийтийн группийн тэмдэглэлийг нэвтэрсэн бүх хэрэглэгч харж болно.</p><button id="group-editor-save" class="primary" type="submit">Хадгалах</button><p id="group-editor-message" role="status" aria-live="polite"></p></form></dialog>
<dialog id="group-members-dialog" aria-labelledby="group-members-title"><div class="dialog-head"><h2 id="group-members-title">Группын гишүүд</h2><button data-group-close="group-members-dialog" type="button" aria-label="Хаах">✕</button></div><form id="group-add-form"><label>Нэмэх хэрэглэгчийн username<input id="group-add-username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]{3,24}" placeholder="username" required></label><button id="group-add-submit" class="primary" type="submit">Гишүүн нэмэх</button></form><p id="group-members-message" class="muted" role="status" aria-live="polite"></p><ul id="group-members-list" class="group-member-list"></ul></dialog>
<dialog id="group-join-dialog" aria-labelledby="group-join-heading" data-site-no-translate><div class="dialog-head"><h2 id="group-join-heading"></h2><button id="group-join-close" data-group-close="group-join-dialog" type="button">✕</button></div><p id="group-join-queue-message" class="muted" role="status"></p><ul id="group-join-queue" class="group-member-list"></ul></dialog>
<dialog id="group-report-editor" aria-labelledby="group-report-title">
 <div class="dialog-head"><h2 id="group-report-title">Өдрийн тэмдэглэл</h2><button data-group-close="group-report-editor" type="button" aria-label="Хаах"></button></div>
 <form id="group-report-form">
  <div class="group-note-body">
   <div class="group-note-context"><strong id="group-report-person"></strong><span id="group-report-date" class="muted" data-site-no-translate></span></div>
   <div id="group-report-today" class="group-today-actions" hidden>
    <p id="group-report-today-date" class="muted" data-site-no-translate></p>
    <div class="group-note-imports"><button id="group-report-add-problems" type="button"></button><button id="group-report-add-tutorials" type="button"></button></div>
    <p id="group-note-review" class="muted" data-site-no-translate></p><p id="group-report-today-message" role="status" aria-live="polite"></p>
   </div>
   <label>Бодсон бодлогууд<textarea id="group-report-problems" maxlength="12000" rows="4" placeholder="CSES — Counting Rooms
CF 1661B — Getting Zero"></textarea></label>
   <div class="group-count-field"><label>Нийт бодлогын тоо<input id="group-report-count" type="number" min="0" max="100000" step="1" placeholder="—"></label><button id="group-count-lines" type="button"></button></div>
   <div class="group-note-details"><label>Бодлогын хүндрэл<textarea id="group-report-difficulty" maxlength="1200" rows="2" placeholder="CF 1400–1700"></textarea></label><label>Судалсан сэдвүүд<textarea id="group-report-topics" maxlength="2000" rows="2" placeholder="BFS, grid"></textarea></label></div>
   <label>Нэмэлт тэмдэглэл<textarea id="group-report-notes" maxlength="8000" rows="3"></textarea></label>
  </div>
  <div class="group-note-footer"><p id="group-report-message" role="status" aria-live="polite"></p><p id="group-note-optional" class="muted" data-site-no-translate></p><button id="group-report-cancel" data-group-close="group-report-editor" type="button"></button><button id="group-report-save" class="primary" type="submit"></button></div>
 </form>
</dialog>
<dialog id="group-export-dialog" aria-labelledby="group-export-title" data-site-no-translate>
 <header class="dialog-head"><div><h2 id="group-export-title"></h2><p id="group-export-subtitle"></p></div><button class="group-export-close" data-group-close="group-export-dialog" type="button"></button></header>
 <div class="group-export-options"><div class="group-export-grid">
  <section class="group-export-date-column" aria-labelledby="group-export-date-heading">
   <div class="group-export-section-head"><h3 id="group-export-date-heading"></h3><span class="muted" id="group-export-limit"></span></div>
   <div class="group-export-range">
    <div class="group-export-date-field"><label for="group-export-start" id="group-export-start-label"></label><input id="group-export-start" type="date"></div>
    <div class="group-export-date-field"><label for="group-export-end" id="group-export-end-label"></label><input id="group-export-end" type="date"></div>
   </div>
   <button id="group-export-range-add" class="group-export-range-add" type="button" aria-describedby="group-export-range-error"></button>
   <p id="group-export-range-error" class="group-export-error" role="status"></p>
   <div class="group-export-single"><div class="group-export-date-field"><label for="group-export-date" id="group-export-date-label"></label><input id="group-export-date" type="date"></div><button id="group-export-date-add" type="button" aria-describedby="group-export-single-error"></button></div>
   <p id="group-export-single-error" class="group-export-error" role="status"></p>
   <div class="group-export-partition"><div class="group-export-section-head"><h4 id="group-export-week-heading"></h4><span id="group-export-week-count" class="muted"></span></div>
    <div class="group-export-weekdays" role="group" aria-labelledby="group-export-week-heading"><label><input type="checkbox" data-export-weekday value="1" checked><span></span></label><label><input type="checkbox" data-export-weekday value="2" checked><span></span></label><label><input type="checkbox" data-export-weekday value="3" checked><span></span></label><label><input type="checkbox" data-export-weekday value="4" checked><span></span></label><label><input type="checkbox" data-export-weekday value="5" checked><span></span></label><label><input type="checkbox" data-export-weekday value="6" checked><span></span></label><label><input type="checkbox" data-export-weekday value="0" checked><span></span></label></div>
   </div>
   <div class="group-export-partition"><div class="group-export-section-head"><h4 id="group-export-added-heading"></h4><button id="group-export-clear" class="group-export-text-button" type="button"></button></div>
    <div id="group-export-dates" class="group-date-chips"></div>
    <p id="group-export-count" class="muted" aria-live="polite"></p><p id="group-export-date-info" class="group-export-info"></p>
   </div>
  </section>
  <section class="group-export-student-column" aria-labelledby="group-export-student-heading">
   <div class="group-export-section-head"><h3 id="group-export-student-heading"></h3><span id="group-export-student-total"></span></div>
   <label for="group-export-student-search" id="group-export-search-label"></label>
   <div class="group-export-search"><input id="group-export-student-search" type="search" maxlength="120"></div>
   <div class="group-export-student-bar">
    <p id="group-export-students-count" class="muted" role="status" aria-live="polite"></p>
    <div class="group-export-student-actions"><button id="group-export-students-all" class="group-export-text-button" type="button"></button><button id="group-export-students-none" class="group-export-text-button" type="button"></button><button id="group-export-students-retry" class="group-export-text-button" type="button" hidden></button></div>
   </div>
   <div id="group-export-students-list" class="group-export-students-list"></div>
   <p id="group-export-students-note" class="group-export-info"></p><p id="group-export-content-note" class="group-export-info"></p>
  </section>
 </div></div>
 <footer class="group-export-footer">
  <div class="group-export-summary-box"><p id="group-export-summary" aria-live="polite"></p><p class="muted" id="group-export-summary-label"></p></div>
  <div class="group-export-format-box"><select id="group-export-format"><option value="xlsx">Excel (.xlsx)</option><option value="latex">A4 LaTeX (.tex)</option><option value="pdf">A4 PDF (.pdf)</option></select><button id="group-export-format-open" type="button" hidden aria-expanded="false" aria-haspopup="menu" aria-controls="group-export-format-menu"></button><div id="group-export-format-menu" popover="auto" role="menu"></div><p id="group-export-format-hint" class="muted"></p></div>
  <button id="group-export-download" class="primary" type="button"></button>
  <div class="group-export-result"><p id="group-export-message" role="status" aria-live="polite"></p></div>
 </footer>
</dialog>`;

function node(tag, className = '', text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}
const personName = person => [person.last_name, person.first_name].filter(Boolean).join(' ') || person.full_name || person.username || 'Нэрээ тохируулаагүй';
function errorText(error) {
    if (['42P01', 'PGRST202', 'PGRST205', '42703'].includes(error?.code)) return 'Группын шинэчлэл идэвхжээгүй байна. Сайтын админд мэдэгдээрэй.';
    return error?.message || 'Холболт амжилтгүй. Дахин оролдоорой.';
}
export function setupGroups(ctx) {
    const root = document.getElementById('groups');
    root.innerHTML = MARKUP; // Static template only. User content always uses textContent.
    const $ = id => root.querySelector('#' + id);
    $('group-back').append(uiIcon('arrow-left',20));
    $('group-header-more').append(uiIcon('ellipsis',20));
    const closeHeaderTools=()=>{$('group-header-more').setAttribute('aria-expanded','false');};
    $('group-header-more').onclick=()=>{
        const button=$('group-header-more');
        button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
    };
    root.addEventListener('keydown',event=>{
        const button=$('group-header-more');
        if(event.key==='Escape'&&!event.defaultPrevented&&button.getAttribute('aria-expanded')==='true'&&event.target.closest('.group-detail-heading')){
            closeHeaderTools();button.focus();
        }
    });
    document.addEventListener('click',event=>{if(!event.target.closest?.('.group-detail-heading'))closeHeaderTools();});
    $('group-header-tools').addEventListener('click',event=>{
        if(event.target.closest?.('a,button')&&$('group-header-more').getAttribute('aria-expanded')==='true'){
            // A dialog launched by the menu should return focus to the menu button.
            $('group-header-more').focus();closeHeaderTools();
        }
    },true);
    for(const [id,,,icon] of GROUP_HEADER_ACTIONS)$(id).append(uiIcon(icon,20));
    root.querySelector('[data-group-close="group-editor"]').replaceChildren(uiIcon('x',20));
    $('group-editor-save').prepend(uiIcon('check'));
    const reportClose=root.querySelector('.dialog-head [data-group-close="group-report-editor"]');
    reportClose.replaceChildren(uiIcon('x',20));
    const dayInput=$('group-day');
    const dayCalendar=attachGroupCalendar(dayInput);
    const diaryLocale=()=>siteText('mn-MN','en-GB');
    const dayName=date=>siteText(weekday(date),new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long'}).format(new Date(date+'T12:00:00Z')));
    const setText=(id,mn,en,icon)=> {
        const control=$(id);
        control.dataset.siteNoTranslate='';
        const label=siteText(mn,en);
        const caption=node('span','',label);
        control.replaceChildren(...(icon?[uiIcon(icon,17)]:[]),caption);
        if(control.tagName==='BUTTON'){control.title=label;control.setAttribute('aria-label',label);}
    };
    function diaryControls(){
        for(const [id,mn,en,icon] of [
            ['group-prev-day','Өмнөх өдөр','Previous day','chevron-left'],['group-next-day','Дараагийн өдөр','Next day','chevron-right'],
        ]){
            const control=$(id);control.replaceChildren(uiIcon(icon,18));
            control.title=siteText(mn,en);control.setAttribute('aria-label',control.title);control.dataset.siteNoTranslate='';
        }
        for(const [id,mn,en,icon] of [
            ['group-own-report','Миний тэмдэглэл','My journal','edit-3'],
            ['group-day-export','Тайлан татах','Export reports','download'],
            ['group-report-filter-label','Сурагчийн тэмдэглэл','Student reports'],
            ['group-report-add-problems','Бодлого нэмэх','Add solved problems','plus'],
            ['group-report-add-tutorials','Хичээл нэмэх','Add tutorials','plus'],
            ['group-count-lines','Мөрөөр тоолох','Count lines'],
            ['group-report-cancel','Болих','Cancel'],['group-report-save','Хадгалах','Save','check'],
            ['group-note-review','Жагсаалтаа шалгаад хадгална уу.','Review the list before saving.'],
            ['group-note-optional','Талбарууд сонголттой. Сангийн оноо өөрчлөгдөхгүй.','Fields are optional. Library scores are not changed.'],
        ])setText(id,mn,en,icon);
        for(const [i,mn,en] of [[0,'Бүгд','All'],[1,'Бөглөсөн','Filled'],[2,'Бөглөөгүй','Missing']]){
            const option=$('group-report-filter').options[i];
            option.dataset.siteNoTranslate='';option.textContent=siteText(mn,en);
        }
        reportClose.title=siteText('Хаах','Close');reportClose.setAttribute('aria-label',reportClose.title);
        dayInput.dataset.calendarLabel=siteText('Тэмдэглэлийн огноо','Journal date');
        dayInput.setAttribute('aria-label',dayInput.dataset.calendarLabel);
        dayCalendar.sync();
    }
    diaryControls();
    const summaryCache=createGroupSummaryCache();
    function hidePreview(){
        $('group-preview').hidden=true;
        $('group-preview-title').textContent='';
        $('group-preview-description').textContent='';
    }
    let accountId, version = 0, detailToken = 0, dayToken = 0, listToken = 0;
    let currentId = null, detail = null, rows = [], groups = [], editing = null, editingGroup = false;
    const practice=setupGroupPractice($('group-practice-view'),ctx);
    let showingPractice=false;
    function setPracticeTab(next,target=null){
        const allowed=Boolean(detail?.is_member||detail?.can_manage);
        closeHeaderTools();
        showingPractice=next&&allowed;
        $('group-practice-tab').hidden=!allowed;
        $('group-notes-tab').setAttribute('aria-pressed',String(!showingPractice));
        $('group-practice-tab').setAttribute('aria-pressed',String(showingPractice));
        $('group-notes-view').hidden=showingPractice;
        if(showingPractice)practice.show(currentId,detail,target);else practice.reset();
    }
    const updatePracticeTabs=()=>{
        $('group-notes-tab').textContent=siteText('Өдрийн тэмдэглэл','Daily reports');
        $('group-practice-tab').textContent=siteText('Бодлогын сан','Practice sets');
        const privacy=$('group-visibility');
        for(const [option,mn,en] of [
            [privacy.options[0],'Хувийн · гишүүд болон сайтын админ','Private · members and site admins'],
            [privacy.options[1],'Нийтийн · нэвтэрсэн хүн бүр уншина','Public · all signed-in users'],
        ]){
            option.dataset.siteNoTranslate='';option.textContent=siteText(mn,en);
        }
        const privacyHelp=privacy.closest('label').nextElementSibling;
        privacyHelp.dataset.siteNoTranslate='';
        privacyHelp.textContent=siteText('Гишүүд бусдыг хэрэглэгчийн нэрээр нэмж чадна. Нийтийн группийн тэмдэглэлийг нэвтэрсэн бүх хэрэглэгч харж болно.','Members can add others by username. All signed-in users can read public group reports.');
    };
    updatePracticeTabs();onSiteLanguage(updatePracticeTabs);
    $('group-notes-tab').onclick=()=>{if(showingPractice){history.pushState(null,'',groupHash(detail?.group.link_slug||currentId));setPracticeTab(false);void loadDay();}};
    $('group-practice-tab').onclick=()=>{if(!showingPractice&&detail){history.pushState(null,'',groupHash(detail.group.link_slug||currentId,'sets'));setPracticeTab(true);}};
    let todayBusy = false, todayRequest = 0;
    let mutating = false, exporting = false, loadedDay = null, downloadUrl = null;
    const selectedDates = new Set();
    const selectedStudents = new Set();
    let exportStudents = [], exportAllStudents = true, rosterLoading = false, rosterError = '';
    let rosterKey = null, rosterToken = 0;
    const downloadLink = node('a', 'primary', 'Бэлэн файлыг татах');
    downloadLink.hidden = true; downloadLink.className='group-export-text-button';
    $('group-export-message').after(downloadLink);
    const exportDialog=$('group-export-dialog'),exportFormat=$('group-export-format'),
        formatButton=$('group-export-format-open'),formatMenu=$('group-export-format-menu');
    const exportFieldIds=['group-export-start','group-export-end','group-export-date'];
    const exportCalendars=exportFieldIds.map(id=>attachGroupCalendar($(id)));
    const exportFormats={
        xlsx:{name:'Excel (.xlsx)',short:'Excel',icon:'file-text',hint:['Өдөр бүр тусдаа sheet','A separate sheet for each day']},
        latex:{name:'A4 LaTeX (.tex)',short:'LaTeX',icon:'file-code',hint:['A4 тайлангийн эх файл','A4 source file']},
        pdf:{name:'A4 PDF (.pdf)',short:'PDF',icon:'file-text',hint:['A4 хэвтээ · 3 багана','A4 landscape · 3 columns']},
    };
    const exportCopy={
        'group-export-title':['Тайлан татах','Export reports'],
        'group-export-date-heading':['Огноо сонгох','Choose dates'],
        'group-export-limit':['1–62 өдөр','1–62 days'],
        'group-export-start-label':['Эхлэх өдөр','Start date'],
        'group-export-end-label':['Дуусах өдөр','End date'],
        'group-export-date-label':['Тусдаа өдөр','Single date'],
        'group-export-range-add':['Өдрүүд нэмэх','Add dates','plus'],
        'group-export-date-add':['Өдөр нэмэх','Add date','plus'],
        'group-export-week-heading':['Гарагийн шүүлтүүр','Weekday filter'],
        'group-export-added-heading':['Нэмсэн өдрүүд','Added dates'],
        'group-export-clear':['Сонголт цэвэрлэх','Clear dates'],
        'group-export-date-info':['Нэмсэн өдрүүдээс сонгосон гарагт таарсан 1–62 өдрийг татна. Огнооны сонголт бүх сурагчид хамаарна.','Export 1–62 dates matching the selected weekdays. Dates apply to all selected students.','info'],
        'group-export-student-heading':['Сурагчид сонгох','Choose students'],
        'group-export-search-label':['Сурагч хайх','Search students'],
        'group-export-students-all':['Бүгдийг сонгох','Select all'],
        'group-export-students-none':['Цэвэрлэх','Clear students'],
        'group-export-students-retry':['Дахин ачаалах','Try again'],
        'group-export-students-note':['Өмнөх гишүүний хадгалсан тэмдэглэлийг мөн сонгож болно. Сонголт бүх форматад ижил үйлчилнэ.','Saved reports from former members are available when permitted. Student selection applies to all formats.'],
        'group-export-content-note':['Овог, нэр, бодлогууд, тоо, хүндрэл, сэдэв, сурагч ба багшийн тэмдэглэлийг багтаана.','Includes names, problems, counts, difficulty, topics, and student and teacher notes.'],
        'group-export-summary-label':['Татах тайлангийн хэмжээ','Report size'],
    };
    const weekInputs=[...exportDialog.querySelectorAll('[data-export-weekday]')];
    exportDialog.querySelector('.group-export-search').prepend(uiIcon('search',17));
    function updateExportCopy(){
        for(const [id,[mn,en,icon]] of Object.entries(exportCopy))setText(id,mn,en,icon);
        const close=exportDialog.querySelector('.group-export-close');
        close.replaceChildren(uiIcon('x',19));
        close.title=siteText('Хаах','Close');close.setAttribute('aria-label',close.title);
        $('group-export-student-search').placeholder=siteText('Овог, нэр, username','Name or username');
        for(const [i,id] of exportFieldIds.entries()){
            $(id).dataset.calendarLabel=$(['group-export-start-label','group-export-end-label','group-export-date-label'][i]).textContent;
        }
        exportCalendars.forEach(calendar=>calendar.sync());
        for(const [i,input] of weekInputs.entries()){
            const sample=new Date('2026-01-05T12:00Z');sample.setUTCDate(sample.getUTCDate()+i);
            const short=siteText(['Да','Мя','Лх','Пү','Ба','Бя','Ня'][i],new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short'}).format(sample));
            const full=siteText(['Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба','Ням'][i],new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long'}).format(sample));
            input.setAttribute('aria-label',full);input.nextElementSibling.replaceChildren(short,uiIcon('check',13));
        }
        exportFormat.setAttribute('aria-label',siteText('Файлын формат','File format'));
        $('group-export-subtitle').textContent=[detail?.group?.name,siteText('Өдрийн тэмдэглэл','Daily reports')].filter(Boolean).join(' · ');
        downloadLink.textContent=siteText('Бэлэн файлыг татах','Download prepared file');
    }
    const hasFormatPopup='showPopover' in HTMLElement.prototype;
    function placeFormatMenu(){
        if(!hasFormatPopup||!formatMenu.matches(':popover-open'))return;
        const viewport=window.visualViewport, vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0,
            vw=viewport?.width??document.documentElement.clientWidth,vh=viewport?.height??innerHeight;
        const box=formatButton.getBoundingClientRect(),pad=8;
        formatMenu.style.maxWidth=Math.max(0,vw-pad*2)+'px';
        formatMenu.style.maxHeight=Math.max(0,vh-pad*2)+'px';
        const w=formatMenu.offsetWidth,h=formatMenu.offsetHeight;
        formatMenu.style.left=Math.max(vx+pad,Math.min(box.left,vx+vw-w-pad))+'px';
        formatMenu.style.top=Math.max(vy+pad,box.top-h-6)+'px';
    }
    function closeFormatMenu(refocus=false){
        if(hasFormatPopup&&formatMenu.matches(':popover-open'))formatMenu.hidePopover();
        if(refocus&&!formatButton.disabled)formatButton.focus({preventScroll:true});
    }
    if(hasFormatPopup){
        exportFormat.hidden=true;formatButton.hidden=false;
        formatButton.onclick=()=>{
            if(formatMenu.matches(':popover-open')){closeFormatMenu(true);return;}
            formatMenu.showPopover({source:formatButton});placeFormatMenu();
            formatMenu.querySelector('[aria-checked=true]')?.focus({preventScroll:true});
        };
        formatMenu.addEventListener('toggle',()=>formatButton.setAttribute('aria-expanded',String(formatMenu.matches(':popover-open'))));
        formatMenu.addEventListener('keydown',event=>{
            if(event.key==='Escape'){event.stopPropagation();event.preventDefault();closeFormatMenu(true);return;}
            if(event.key==='Tab'){closeFormatMenu(true);return;}
            const options=[...formatMenu.querySelectorAll('button')],i=options.indexOf(document.activeElement);
            if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
            event.preventDefault();
            const next=event.key==='Home'?0:event.key==='End'?options.length-1:(i+(event.key==='ArrowUp'?-1:1)+options.length)%options.length;
            options[next]?.focus({preventScroll:true});
        });
        window.addEventListener('resize',placeFormatMenu);
        window.visualViewport?.addEventListener('resize',placeFormatMenu);
        window.visualViewport?.addEventListener('scroll',placeFormatMenu);
        exportDialog.addEventListener('close',()=>closeFormatMenu());
    }else{formatMenu.hidden=true;}
    function renderExportFormat(){
        const choice=exportFormats[exportFormat.value];
        if(!choice)return;
        formatButton.replaceChildren(uiIcon(choice.icon,18),node('span','',choice.name),uiIcon('chevron-down',15));
        formatButton.setAttribute('aria-label',siteText('Файлын формат: ','File format: ')+choice.name);
        $('group-export-format-hint').textContent=siteText(...choice.hint);
        $('group-export-download').replaceChildren(uiIcon('download',17),siteText(choice.short+' татах','Download '+choice.short));
        exportFormat.disabled=formatButton.disabled=exporting;
        if(hasFormatPopup&&formatMenu.matches(':popover-open'))return;
        formatMenu.replaceChildren(...Object.entries(exportFormats).map(([key,option])=>{
            const b=node('button','group-export-format-option');b.type='button';b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(key===exportFormat.value));
            const help=node('span');help.append(node('strong','',option.name),node('small','muted',siteText(...option.hint)));
            b.append(uiIcon(option.icon,18),help,uiIcon('check',15));
            b.onclick=()=>{exportFormat.value=key;closeFormatMenu(true);exportFormat.dispatchEvent(new Event('change',{bubbles:true}));};
            return b;
        }));
    }
    function clearDownload() {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        downloadUrl = null; downloadLink.hidden = true; downloadLink.removeAttribute('href');
    }
    $('group-day').value = todayInMongolia();dayCalendar.sync();
    const current = token => token === version;
    const online = () => Boolean(ctx.client() && ctx.user());
    let joinState = '', joinName = '', joinBusy = false, queueVersion = 0;
    const groupAdmin = () => detail?.members.some(m => m.user_id === ctx.user()?.id && m.role === 'admin');
    const joinButton=$('group-join-open');
    const joinAlert=node('span','group-request-alert');
    joinAlert.setAttribute('role','status');
    joinButton.after(joinAlert);
    let joinPending=false, badgeVersion=0, badgeLoading=false;
    function renderJoinBadge(){
        const label=joinPending
            ?siteText('Нэгдэх хүсэлтүүд: Хүлээгдэж буй хүсэлт байна','Join requests: Pending requests')
            :siteText('Нэгдэх хүсэлтүүд','Join requests');
        joinButton.title=label;
        joinButton.setAttribute('aria-label',label);
        joinButton.toggleAttribute('data-join-pending',joinPending);
    }
    function setJoinPending(pending,announce=false){
        if(announce&&pending&&!joinPending)joinAlert.textContent=siteText('Группт нэгдэх хүсэлт байна.','There are pending group join requests.');
        if(!pending)joinAlert.textContent='';
        joinPending=pending;
        renderJoinBadge();
    }
    async function refreshJoinBadge(){
        if(!online()||!groupAdmin()||root.hidden||$('group-detail-view').hidden||
            document.visibilityState==='hidden'||$('group-join-dialog').open||badgeLoading)return;
        const id=currentId, actor=ctx.user()?.id, token=version, request=detailToken, badge=++badgeVersion;
        badgeLoading=true;
        const live=()=>current(token)&&currentId===id&&detailToken===request&&ctx.user()?.id===actor&&groupAdmin()&&badge===badgeVersion;
        try{
            const pending=await rpc(ctx.client(),'study_join_queue',{p_group_id:id});
            if(live()&&Array.isArray(pending))setJoinPending(pending.length>0,true);
        }catch(error){if(live()&&error?.code==='42501')setJoinPending(false);}
        finally{if(badge===badgeVersion)badgeLoading=false;}
    }
    function resetJoinBadge(){
        badgeVersion++;badgeLoading=false;setJoinPending(false);
    }
    // Recheck only for a visible, active group administrator. Existing RPC authorization remains authoritative.
    window.setInterval(refreshJoinBadge,60000);
    window.addEventListener('focus',refreshJoinBadge);
    document.addEventListener('visibilitychange',refreshJoinBadge);
    function joinText() {
        $('group-create').setAttribute('aria-label',siteText('+ Групп үүсгэх','+ Create group'));
        $('group-create').replaceChildren(uiIcon('plus'),siteText('Групп үүсгэх','Create group'));
        const refresh=$('group-reload');
        refresh.replaceChildren(uiIcon('rotate-cw',17));
        refresh.title=siteText('Группүүдийг шинэчлэх','Refresh groups');refresh.setAttribute('aria-label',refresh.title);refresh.dataset.siteNoTranslate='';
        const t = siteText;
        $('group-header-more').title=t('Группийн үйлдлүүд','Group actions');
        $('group-header-more').setAttribute('aria-label',$('group-header-more').title);
        $('group-back').title=t('Группүүд','Groups');
        $('group-back').setAttribute('aria-label',$('group-back').title);
        for(const [id,mn,en] of GROUP_HEADER_ACTIONS){
            const label=t(mn,en);$(id).title=label;$(id).setAttribute('aria-label',label);
        }
        renderJoinBadge();
        $('group-join-heading').textContent = t('Нэгдэх хүсэлтүүд','Join requests');
        $('group-join-close').setAttribute('aria-label', t('Хаах','Close'));
        $('group-join-back').textContent = t('← Группүүд','← Groups');
        $('group-join-title').textContent = t('Группт нэгдэх','Join a group');
        $('group-join-name').textContent=joinName;
        $('group-join-name').hidden=!joinName;
        $('group-join-login').textContent=t('Нэвтрэх','Sign in');
        $('group-join-login').hidden=joinState!=='signin';
        $('group-filter').options[0].textContent=t('Бүх групп','All groups');
        for(const key of ['group-join-send','group-public-join-send']) $(key).textContent = t('Нэгдэх хүсэлт илгээх','Request to join');
        for(const key of ['group-join-send','group-public-join-send']) $(key).hidden = joinState !== 'available';
        $('group-public-join').hidden = !detail || !joinState || ['member','unavailable'].includes(joinState);
        const status = {
            signin:t('Группт нэгдэх хүсэлт илгээхийн тулд нэвтэрнэ үү.','Sign in to request to join this group.'),
            available:t('Группийн админ зөвшөөрсний дараа гишүүн болно.','A group admin needs to approve your request.'),
            pending:t('Хүсэлт илгээгдсэн. Админы шийдвэрийг хүлээж байна.','Request sent. Awaiting admin approval.'),
            declined:t('Нэгдэх хүсэлтийг зөвшөөрөөгүй.','Your request was declined.'),
            unavailable:t('Энэ групп олдсонгүй. Линкээ шалгана уу.','Group not found. Check the link.')
        }[joinState]||'';
        for(const key of ['group-join-status','group-public-join-status']) $(key).textContent = status;
    }
    joinText(); onSiteLanguage(()=>{joinText();renderList();if($('group-join-dialog').open)void loadJoinQueue();});
    async function sendJoin(){
        if(joinBusy||!online()||!currentId||joinState!=='available')return;
        const id=currentId, token=version, request=detailToken;
        const live=()=>current(token)&&request===detailToken&&currentId===id;
        joinBusy=true;
        for(const key of ['group-join-send','group-public-join-send']) $(key).disabled=true;
        try{
            const state=await rpc(ctx.client(),'study_request_join',{p_group_id:id});
            if(!live())return;
            if(state==='member'){void openGroup(id);return;}
            joinState=state;joinText();
        }catch{
            if(live()) for(const key of ['group-join-status','group-public-join-status']) $(key).textContent=siteText('Хүсэлт илгээж чадсангүй. Дахин оролдоорой.','Could not send the request. Try again.');
        }finally{
            joinBusy=false;
            for(const key of ['group-join-send','group-public-join-send']) $(key).disabled=false;
        }
    }
    async function loadJoinQueue(){
        if(!groupAdmin()||!$('group-join-dialog').open)return;
        const id=currentId, token=version, request=++queueVersion;
        const live=()=>current(token)&&currentId===id&&request===queueVersion&&$('group-join-dialog').open;
        const list=$('group-join-queue'), message=$('group-join-queue-message');
        badgeVersion++;badgeLoading=false;
        list.replaceChildren(); message.textContent=siteText('Ачаалж байна…','Loading…');
        try{
            const data=await rpc(ctx.client(),'study_join_queue',{p_group_id:id});
            if(!live())return;
            if(!Array.isArray(data))throw new Error('Join queue unavailable');
            setJoinPending(data.length>0);
            message.textContent=data.length?siteText('Эхний 50 хүртэлх хүсэлт.','Showing up to 50 requests.') : siteText('Хүлээгдэж буй хүсэлт алга.','No pending requests.');
            for(const applicant of data){
                const row=node('li'), info=node('div'), controls=node('div','group-actions');
                info.append(node('strong','',personName(applicant)==='Нэрээ тохируулаагүй'?siteText('Нэрээ тохируулаагүй','Unnamed user'):personName(applicant)));
                if(applicant.username) info.append(node('p','muted','@'+applicant.username));
                for(const [accept,mn,en] of [[true,'Зөвшөөрөх','Approve'],[false,'Татгалзах','Decline']]){
                    const b=node('button',accept?'primary':'',siteText(mn,en));b.type='button';
                    b.onclick=async()=>{
                        if(!live()||mutating)return;
                        mutating=true;controls.querySelectorAll('button').forEach(el=>el.disabled=true);
                        try{
                            await rpc(ctx.client(),'study_review_join',{p_group_id:id,p_user_id:applicant.user_id,p_accept:accept});
                            if(live()){
                                if(accept) await openGroup(id,true);
                                void loadJoinQueue();void loadList();
                            }
                        }catch{
                            if(live())message.textContent=siteText('Өөрчлөлтийг хадгалж чадсангүй.','Could not save the decision.');
                        }finally{mutating=false;controls.querySelectorAll('button').forEach(el=>el.disabled=false);}
                    };
                    controls.append(b);
                }
                row.append(info,controls);list.append(row);
            }
        }catch{if(live())message.textContent=siteText('Хүсэлтүүдийг ачаалж чадсангүй.','Could not load requests.');}
    }
    $('group-join-send').onclick=$('group-public-join-send').onclick=()=>void sendJoin();
    $('group-share').onclick=()=>{if(currentId&&detail)void copyGroupLink(groupShareUrl(detail.group.link_slug||currentId),$('group-message'));};
    $('group-join-open').onclick=()=>{if(groupAdmin()){$('group-join-dialog').showModal();void loadJoinQueue();}};
    function clearDetailText() {
        resetJoinBadge();
        for(const id of ['group-title','group-description','group-access-note','group-report-person','group-report-date','group-day-summary'])$(id).textContent='';
        for(const id of ['group-members-list','group-join-queue','group-reports'])$(id).replaceChildren();
    }
    function closeDialogs() {dayCalendar.close();root.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());}
    const listingKey=group=>group.link_slug||group.id;
    function directoryRow(group) {
        if(typeof group?.name!=='string'||typeof group.link_slug!=='string'||!['public','private'].includes(group.visibility))return null;
        const route=readGroupRoute(groupHash(group.link_slug));
        if(!route||route.groupId!==group.link_slug)return null;
        return {name:group.name, link_slug:group.link_slug, visibility:group.visibility};
    }
    function groupName(key) {return groups.find(group=>listingKey(group)===key||group.id===key)?.name||'';}
    function openGate(state,key) {
        joinState=state;joinName=state==='unavailable'?'':groupName(key);
        $('group-list-view').hidden=true;$('group-directory-controls').hidden=true;$('group-detail-view').hidden=true;
        $('group-join-view').hidden=false;$('group-message').textContent='';joinText();
    }
    const directoryToolbar=$('group-list-view').querySelector('.group-toolbar');
    $('group-directory-controls').append(directoryToolbar);
    function renderList() {
        $('group-list').replaceChildren();
        const visible = groups.filter(group => $('group-filter').value !== 'mine' || group.my_role);
        for (const group of visible) {
            const card=node('article','group-card group-directory-card');
            const link=node('a','group-directory-entry');link.href=groupShareUrl(listingKey(group));
            const privateGroup=group.visibility==='private',badge=node('span','muted group-visibility-indicator',privateGroup?siteText('Хувийн','Private'):siteText('Нийтийн','Public'));
            if(privateGroup)badge.prepend(directoryIcon('lock'));
            badge.setAttribute('data-site-no-translate','');const name=node('h3','',group.name);name.setAttribute('data-site-no-translate','');
            const identity=node('div','group-card-identity');identity.append(name);
            if(group.description){const description=node('p','group-text',group.description);description.dataset.siteNoTranslate='';identity.append(description);}
            const meta=node('div','group-card-meta');meta.append(badge);
            // Only authorized responses from study_list_groups include metadata.
            if(Number.isInteger(group.member_count)){
                const count=group.member_count,role=group.my_role==='admin'?siteText('Админ','Admin'):group.my_role?siteText('Гишүүн','Member'):'';
                const memberCount=node('span','muted',siteText(count+' гишүүн',count+(count===1?' member':' members'))+(role?' · '+role:''));
                memberCount.dataset.siteNoTranslate='';meta.append(memberCount);
            }
            const icon=node('span','group-directory-avatar');icon.append(directoryIcon('users','group-directory-user-icon'));
            link.append(icon,identity,meta,directoryIcon('chevron-right','group-directory-chevron'));
            card.append(link);
            if(group.my_role||group.visibility==='public'){
                const actions=node('nav','group-directory-links');actions.setAttribute('aria-label',group.name);
                const diary=node('a','',siteText('Өдрийн тэмдэглэл','Daily journal'));diary.href=link.href;
                diary.prepend(uiIcon('file-pen-line',16));diary.dataset.siteNoTranslate='';
                actions.append(diary);
                if(group.my_role){
                    const bank=node('a','',siteText('Бодлогын сан','Practice sets'));
                    bank.href=groupHash(listingKey(group),'sets');bank.prepend(uiIcon('library',16));bank.dataset.siteNoTranslate='';
                    actions.append(bank);
                }
                card.append(actions);
            }
            $('group-list').append(card);
        }
        if(!visible.length)$('group-list').append(node('p','muted',siteText('Харуулах групп алга.','No groups to display.')));
    }
    async function loadList() {
        const client=ctx.client();if(!client)return;
        const token=version,request=++listToken,authenticated=online();
        const results=await Promise.allSettled([
            rpc(client,'study_group_directory'),
            authenticated?rpc(client,'study_list_groups'):Promise.resolve(null)
        ]);
        if(!current(token)||request!==listToken||client!==ctx.client())return;
        const [directory,authorized]=results;
        if(directory.status==='rejected'&&(!authenticated||authorized.status==='rejected')){
            if(location.hash==='#groups')$('group-message').textContent=errorText(directory.reason);
            return;
        }
        const legacy=authorized.status==='fulfilled'&&Array.isArray(authorized.value?.groups)?authorized.value.groups:[];
        const publicRows=directory.status==='fulfilled'&&Array.isArray(directory.value)?directory.value.map(directoryRow).filter(Boolean):[];
        // Keep the authenticated API's existing own-groups ordering. The
        // directory only fills in entries the current viewer cannot read.
        const visible=new Map(legacy.map(group=>[listingKey(group),group]));
        for(const group of publicRows)if(!visible.has(group.link_slug))visible.set(group.link_slug,group);
        groups=[...visible.values()];renderList();
        if(location.hash==='#groups')$('group-message').textContent='';
        else if(!detail&&!$('group-join-view').hidden&&joinState!=='unavailable'){
            joinName=groupName(readGroupRoute(location.hash)?.groupId);joinText();
        }
    }
    function renderMembers() {
        $('group-members-list').replaceChildren();
        $('group-add-form').hidden = !detail.is_member && !detail.can_manage;
        for (const member of detail.members) {
            const item = node('li'), info = node('div');
            info.append(node('strong', '', personName(member)), node('p', 'muted', `${member.username ? '@' + member.username : 'Username тохируулаагүй'} · ${member.role === 'admin' ? 'Админ' : 'Гишүүн'}`));
            item.append(info);
            if (detail.can_manage) {
                const controls = node('div', 'group-actions');
                for (const [role, label] of [[member.role === 'admin' ? 'member' : 'admin', member.role === 'admin' ? 'Гишүүн болгох' : 'Админ болгох'], ['remove', 'Хасах']]) {
                    const button = node('button', role === 'remove' ? 'danger' : '', label); button.type = 'button';
                    button.onclick = () => void memberRole(member, role); controls.append(button);
                }
                item.append(controls);
            }
            $('group-members-list').append(item);
        }
    }
    async function openGroup(key, keepDialogs = false) {
        if (!online()) return;
        const token = version, request = ++detailToken;
        const openingHash=location.hash,target=readGroupRoute(openingHash);
        const keepPractice=!!target?.sets;practice.reset();
        currentId = null; detail = null; joinState=''; joinName=''; rows = []; loadedDay = null; dayToken++;
        $('group-list-view').hidden = true;$('group-directory-controls').hidden=true; $('group-detail-view').hidden = true; $('group-join-view').hidden=true; clearDetailText();
        summaryCache.scope(ctx.user()?.id || null);
        hidePreview();
        const preview=summaryCache.get(key);
        if(preview){
            $('group-preview-title').textContent=preview.name;
            $('group-preview-description').textContent=preview.description;
            $('group-preview').hidden=false;
        }
        $('group-message').textContent = 'Групп ачаалж байна…';
        if (!keepDialogs) closeDialogs();
        try {
            const live=()=>current(token)&&request===detailToken&&location.hash===openingHash;
            let id=key, setId=target?.setId||null;
            if(!isGroupRouteUuid(key)||(setId&&!isGroupRouteUuid(setId))){
                const resolved=await rpc(ctx.client(),'study_resolve_link',{p_group_key:key,p_set_key:setId});
                if(!live())return;
                if(!resolved?.group_id){
                    summaryCache.drop(key);hidePreview();openGate('unavailable',key);return;
                }
                id=resolved.group_id;setId=resolved.set_id;
            }
            currentId=id;
            let result;
            try {result=await rpc(ctx.client(),'study_group_detail',{p_group_id:id});}
            catch(error){if(error?.code!=='42501')throw error;}
            if(!live())return;
            summaryCache.drop(key);
            summaryCache.drop(id);
            hidePreview();
            if(!result?.is_member&&!result?.can_manage){
                const state=await rpc(ctx.client(),'study_join_state',{p_group_id:id});
                if(!live())return;
                joinState=state;
            }
            if(!result||((keepPractice||result.group.visibility==='private')&&!result.is_member&&!result.can_manage)){
                openGate(joinState,key);return;
            }
            // Do not show private descriptions from a formerly authorized
            // client-side cache while awaiting the next authorization check.
            summaryCache.remember(result.group.visibility==='private'?{...result.group,description:''}:result.group,result.is_member);
            detail = result;joinText();
            $('group-title').textContent = detail.group.name;
            $('group-description').textContent = detail.group.description;
            $('group-access-note').textContent = detail.group.visibility === 'private' ? 'Тэмдэглэлүүд зөвхөн группын гишүүд болон сайтын админд харагдана.' : 'Энэ группын тэмдэглэлийг нэвтэрсэн хүн бүр уншиж болно.';
            $('group-settings').hidden = !detail.can_manage; $('group-join-open').hidden=!groupAdmin();
            $('group-invite').hidden=!detail.is_member&&!detail.can_manage;
            $('group-own-report').hidden = !detail.is_member; $('group-own-report').disabled = true;
            $('group-detail-view').hidden = false; $('group-message').textContent = '';
            void refreshJoinBadge();
            const groupKey=detail.group.link_slug||id;
            if(!target?.setId){
                const canonical=groupHash(groupKey,keepPractice?'sets':'group');
                if(canonical!==location.hash)history.replaceState(history.state,'',canonical);
            }
            if(target?.setId&&!setId)$('group-message').textContent=siteText('Энэ сан олдсонгүй.','This set was not found.');
            renderMembers();setPracticeTab(keepPractice,target?{...target,setId}:null);if(!showingPractice)await loadDay();
        } catch (error) {
            if (current(token) && request === detailToken) {summaryCache.drop(key);summaryCache.drop(currentId);hidePreview();$('group-message').textContent = errorText(error); closeDialogs();}
        }
    }
    function renderReports() {
        if (!loadedDay) return;
        $('group-reports').replaceChildren();
        const filled = rows.filter(row => row.has_report).length;
        const practiceCount=rows.reduce((sum,row)=>sum+(row.practice_solved_count||0),0);
        const withCount = rows.filter(row => Number.isInteger(row.problem_count));
        const total = rows.reduce((sum,row)=>sum+(row.auto_solved_count??row.problem_count??0),0);
        const t=siteText, summary=$('group-day-summary');
        const number=value=>new Intl.NumberFormat(diaryLocale()).format(value);
        const filledText=node('span','group-journal-stat');
        filledText.append(node('strong','',number(filled)+'/'+number(rows.length)),document.createTextNode(t(' тэмдэглэл',' reports')));
        summary.replaceChildren(filledText,node('span','group-journal-stat',number(total)+t(' бодлого',' problems')),node('span','group-journal-stat',number(withCount.length)+t(' хүн тоо бөглөсөн',' entered a count')));
        if(practiceCount)summary.append(node('span','group-journal-stat',number(practiceCount)+t(' группийн сангаас нэмэгдсэн',' from practice sets')));
        const filter=$('group-report-filter').value;
        const hasActivity=row=>Boolean(row.has_report||row.practice_solved_count||row.practice_partial_count||row.auto_solved_count>0);
        const visible=rows.filter(row=>filter==='all'||(filter==='filled'?hasActivity(row):!hasActivity(row)));
        const list=$('group-reports');
        list.classList.toggle('has-reports',visible.length>0);
        for(const [index,row] of visible.entries()){
            const card=node('article','group-report-card group-journal-card'), head=node('div','group-journal-grid');
            const info=node('div','group-journal-person'), fullName=personName(row), identity=node('h4');
            const initials=Array.from((fullName.trim()||'?').toLocaleUpperCase())[0];
            const avatar=node('span','group-journal-avatar',initials);avatar.setAttribute('aria-hidden','true');
            identity.append(groupProfileLink(row.user_id,fullName,row.username));
            const text=node('div','group-journal-person-text');text.append(identity);
            if(!row.is_member)text.append(node('span','muted',t('Өмнөх гишүүн','Former member')));
            info.append(avatar,text);
            const active=hasActivity(row);
            const status=t(...(row.has_report?['Бөглөсөн','Filled']:active?(row.practice_solved_count||row.practice_partial_count?['Сангаас нэмсэн','From practice']:['Сайтад бодсон','Solved on site']):['Бөглөөгүй','Missing']));
            const statusControl=node(active?'button':'span','group-journal-status group-journal-status-control');
            statusControl.dataset.siteNoTranslate='';
            statusControl.classList.toggle('is-filled',active);
            statusControl.append(node('span','',status));
            const count=row.auto_solved_count??row.problem_count;
            const n=node('span','group-journal-number',Number.isInteger(count)?number(count):'—');
            const label=(row.auto_solved_count!=null
                ?t('Тухайн өдөр бодсон: ','Solved that day: ')
                :t('Тэмдэглэлд оруулсан тоо: ','Count entered in journal: '))+n.textContent;
            n.setAttribute('aria-label',label);
            n.hidden=count==null;
            if(count!=null)n.title=label;
            const controls=node('div','group-journal-actions');
            head.append(info,n,statusControl,controls);
            if(row.can_edit){
                const label=t(...(row.has_report?['Засах','Edit']:['Бөглөх','Fill in']));
                const button=node('button','group-journal-edit');button.type='button';
                button.setAttribute('aria-label',label+': '+fullName);button.title=label;
                button.append(node('span','',label));
                button.dataset.siteNoTranslate='';button.onclick=()=>editReport(row);controls.append(button);
            }
            card.append(head);
            if(active){
                const content=node('div','group-journal-fields');
                content.hidden=true;content.id='group-journal-fields-'+index;
                statusControl.type='button';statusControl.title=t('Тэмдэглэл харах','View report')+': '+status;
                statusControl.setAttribute('aria-label',statusControl.title);
                statusControl.setAttribute('aria-expanded','false');statusControl.setAttribute('aria-controls',content.id);
                statusControl.onclick=()=>{
                    content.hidden=!content.hidden;
                    statusControl.setAttribute('aria-expanded',String(!content.hidden));
                };
                const fields=[
                    [t('Бодсон бодлогууд','Solved problems'),row.display_solved_problems??row.solved_problems],
                    [t('Дутуу оноотой бодлогууд','Problems with partial scores'),row.display_partial_problems],
                    [t('Нийт бодлогын тоо','Total problems'),row.problem_count??row.auto_solved_count],
                    [t('Бодлогын хүндрэл','Difficulty'),row.difficulty?.trim()?row.difficulty:row.auto_stats&&formatReportDifficulty(row.auto_stats,t)],
                    [t('Судалсан сэдвүүд','Topics studied'),row.topics],
                    [t('Нэмэлт тэмдэглэл','Additional notes'),row.notes],
                ].filter(([,value])=>value!==null&&value!==undefined&&value!=='');
                for(const [label,value] of fields){
                    const block=node('div','group-report-field');
                    block.append(node('strong','',label),node('p','group-text',String(value)));content.append(block);
                }
                if(!fields.length)content.append(node('p','muted',t('Тэмдэглэл үүсгэсэн ч талбарууд хоосон байна.','This report exists, but its fields are empty.')));
                if(row.updated_at)content.append(node('p','muted',t('Шинэчилсэн: ','Updated: ')+new Intl.DateTimeFormat(diaryLocale(),{timeZone:'Asia/Ulaanbaatar',dateStyle:'short',timeStyle:'short'}).format(new Date(row.updated_at))));
                content.dataset.siteNoTranslate='';card.append(content);
            }
            list.append(card);
        }
        if(!visible.length){
            const empty=node('p','muted group-journal-empty',t('Энэ шүүлтүүрт тохирох тэмдэглэл байхгүй.','No reports match this filter.'));
            empty.dataset.siteNoTranslate='';list.append(empty);
        }
    }
    async function reportsWithPractice(groupId,dates,allowPractice,studentIds=null) {
        const args={p_group_id:groupId,p_dates:dates};
        const notes=rpc(ctx.client(),'study_report_data',args);
        // Public-group visitors can see the old report text but not private score-derived rows.
        const items=allowPractice?rpc(ctx.client(),'study_practice_reports',args).catch(()=>[]):Promise.resolve([]);
        const partialItems=allowPractice?rpc(ctx.client(),'study_daily_partial_reports',args).catch(()=>[]):Promise.resolve([]);
        const stats=allowPractice
            ?rpc(ctx.client(),'study_journal_export_stats',{...args,p_user_ids:studentIds}).then(rows=>{
                if(!Array.isArray(rows))throw new Error(siteText('Тайлангийн тоо, үнэлгээг татаж чадсангүй.','Unable to load report counts and ratings.'));
                return rows;
            }).catch(error=>{
                // While the new schema rolls out, retain the existing day-view count fallback.
                if(studentIds===null&&dates.length===1)return rpc(ctx.client(),'study_journal_solved_counts',
                    {p_group_id:groupId,p_date:dates[0]}).then(rows=>Array.isArray(rows)
                        ?rows.map(row=>({...row,report_date:dates[0]})):[]).catch(()=>[]);
                throw error;
            }):Promise.resolve([]);
        const [reports,solved,partial,automatic]=await Promise.all([notes,items,partialItems,stats]);
        const entries=[...(Array.isArray(solved)?solved:[]),...(Array.isArray(partial)?partial.filter(item=>typeof item.partial_score==='number'&&item.partial_score>=0&&item.partial_score<(item.max_score??100)):[])];
        return mergeReportStats(practiceReportRows(reports,entries,ctx.problems(),location.origin),automatic);
    }
    async function loadDay() {
        if (!detail || !online()) return;
        const date = $('group-day').value;dayCalendar.sync();
        const token = version, request = ++dayToken, id = currentId;
        loadedDay = null; rows = []; $('group-own-report').disabled = true;
        $('group-reports').replaceChildren(); $('group-weekday').textContent = '';
        if (!validDate(date)) {$('group-day-summary').textContent = siteText('Огноогоо сонгоно уу.','Choose a date.'); return;}
        $('group-weekday').textContent = dayName(date); $('group-day-summary').textContent = siteText('Тэмдэглэлүүд ачаалж байна…','Loading reports…');
        try {
            const result=await reportsWithPractice(id,[date],detail.is_member||detail.can_manage);
            if (!current(token) || request !== dayToken || currentId !== id) return;
            rows=result;
            loadedDay = date; $('group-own-report').disabled = !detail.is_member; renderReports();
        } catch (error) {if (current(token) && request === dayToken) $('group-day-summary').textContent = errorText(error);}
    }
    function editReport(row) {
        if (mutating || !row.can_edit || loadedDay !== $('group-day').value) return;
        editing = {...row, group_id: currentId, countEdited:false, difficultyEdited:false, problemsEdited:false};
        $('group-report-person').textContent = personName(row) + (row.username ? ' · @' + row.username : '');
        $('group-report-date').textContent = row.report_date + ' · ' + dayName(row.report_date);
        const problems=$('group-report-problems');
        const saved=row.solved_problems??'';
        const combined=row.display_solved_problems??saved;
        // Match the journal viewer and export, without saving until the user submits.
        problems.value=combined.length<=problems.maxLength?combined:saved;
        const suggestedCount=Number.isSafeInteger(row.auto_solved_count)&&row.auto_solved_count>=0&&row.auto_solved_count<=100000
            ?row.auto_solved_count:null;
        $('group-report-count').value = row.problem_count ?? suggestedCount ?? '';
        $('group-report-difficulty').value = row.difficulty?.trim()?row.difficulty:(row.auto_stats?formatReportDifficulty(row.auto_stats,siteText):'');
        $('group-report-topics').value = row.topics; $('group-report-notes').value = row.notes;
        $('group-report-message').textContent = ''; todayRequest++; todayBusy = false;
        $('group-report-today').hidden = row.user_id !== ctx.user()?.id;
        $('group-report-add-problems').disabled = $('group-report-add-tutorials').disabled = false;
        $('group-report-save').disabled = false;
        $('group-report-today-message').textContent = '';
        todayDateLabel(); $('group-report-editor').showModal();
        if(row.is_member&&!row.auto_stats?.rated_count&&(row.problem_count==null||!row.difficulty?.trim()))void prefillReportStats(editing);
        if(row.user_id===ctx.user()?.id)void prefillOwnSolved(editing);
    }
    async function prefillReportStats(target) {
        const actor=ctx.user()?.id,token=version,client=ctx.client();
        if(!actor||!client)return;
        try{
            const result=await rpc(client,'study_journal_editor_defaults',{
                p_group_id:target.group_id,p_user_id:target.user_id,p_date:target.report_date,
            });
            if(!result||mutating||!current(token)||editing!==target||currentId!==target.group_id||
                ctx.user()?.id!==actor||!$('group-report-editor').open)return;
            const count=$('group-report-count'),difficulty=$('group-report-difficulty');
            if(!target.countEdited&&target.problem_count==null&&Number.isSafeInteger(result.solved_count)&&result.solved_count>=0&&result.solved_count<=100000){
                count.value=String(result.solved_count);
            }
            if(!target.difficultyEdited&&difficulty.value.trim()===''){
                difficulty.value=formatReportDifficulty(result,siteText);
            }
        }catch{/* Network or permission errors leave the existing draft editable. */}
    }
    async function prefillOwnSolved(target) {
        // Personal site progress is staged for the author, not published to a group without their existing Save action.
        const actor=ctx.user()?.id,token=version,client=ctx.client(),field=$('group-report-problems'),initial=field.value;
        if(!actor||!client)return;
        const live=()=>token===version&&editing===target&&ctx.user()?.id===actor&&currentId===target.group_id&&$('group-report-editor').open;
        try{
            const start=target.report_date+'T00:00:00+08:00',end=shiftDate(target.report_date,1)+'T00:00:00+08:00';
            const records=[];
            for(let offset=0;offset<10000;offset+=500){
                const result=await client.from('progress').select('problem_id,status,first_solved_at')
                    .eq('user_id',actor).eq('status','solved').gte('first_solved_at',start).lt('first_solved_at',end)
                    .order('problem_id').range(offset,offset+499);
                if(result.error||!Array.isArray(result.data)||!live()||target.problemsEdited||field.value!==initial)return;
                records.push(...result.data);
                if(result.data.length<500)break;
                if(offset===9500)return;
            }
            const items=todayProblemItems(records,ctx.problems(),target.report_date,location.origin+'/');
            const combined=appendActivity(initial,items,field.maxLength);
            if(combined.added){
                field.value=combined.value;
                $('group-report-today-message').textContent=siteText(combined.added+' бодлогыг автоматаар нэмлээ. Хадгалахаас өмнө шалгаарай.',combined.added+' problems added automatically. Review them before saving.');
            }
        }catch{/* Explicit add/retry remains available if the automatic read was not available. */}
    }
    function todayDateLabel() {
        const today=todayInMongolia(), date=editing.report_date;
        $('group-report-today-date').textContent=siteText('Өнөөдрийн үйлдэл: ','Today’s activity: ')+today+
            (today===date?'':siteText(' · Тэмдэглэлийн огноо: ',' · Journal date: ')+date)+siteText(' · Улаанбаатар',' · Ulaanbaatar');
    }
    async function addToday(kind) {
        if (mutating || todayBusy || !online() || !editing || editing.user_id !== ctx.user().id) return;
        const target=editing,actor=ctx.user().id,token=version,request=++todayRequest,today=todayInMongolia(),client=ctx.client();
        const active=()=>current(token)&&request===todayRequest&&editing===target&&currentId===target.group_id&&ctx.user()?.id===actor&&$('group-report-editor').open;
        todayBusy=true;todayDateLabel();$('group-report-add-problems').disabled=$('group-report-add-tutorials').disabled=$('group-report-save').disabled=true;
        $('group-report-today-message').textContent='Өнөөдрийн хадгалсан үйлдлийг ачаалж байна…';
        try {
            const base=location.origin+location.pathname;let items;
            if(kind==='problems') {
                const data=await loadOwnerActivity(client,'progress','problem_id,status,first_solved_at',actor);
                if(!ctx.problems)throw new Error('Бодлогын сан бэлэн болоогүй.');
                items=todayProblemItems(data,ctx.problems(),today,base);
            } else {
                const [records,tutorials]=await Promise.all([loadOwnerActivity(client,'learning_records','kind,key,value',actor),getPublicTutorials(client)]);
                if(tutorials.error)throw tutorials.error;
                if(!Array.isArray(tutorials.data))throw new Error('Хичээлийн үйлдлийг бүрэн ачаалж чадсангүй.');
                items=todayTutorialItems(records,tutorials.data,today,base);
            }
            if(!active())return;if(today!==todayInMongolia())throw new Error('Улаанбаатарын өдөр солигдсон байна. Өнөөдрийн үйлдлээ дахин ачаална уу.');
            const field=$(kind==='problems'?'group-report-problems':'group-report-topics'),result=appendActivity(field.value,items,field.maxLength);
            if(kind==='problems')target.problemsEdited=true;
            field.value=result.value;$('group-report-today-message').textContent=result.added?result.added+' мөр нэмлээ. Шалгаад «Тэмдэглэл хадгалах» товчоор хадгална.':'Өнөөдрийн шинэ, давхардаагүй үйлдэл алга. Талбарууд өөрчлөгдөөгүй.';
        } catch(error) {if(active())$('group-report-today-message').textContent=errorText(error);}
        finally {if(active()){todayBusy=false;$('group-report-add-problems').disabled=$('group-report-add-tutorials').disabled=$('group-report-save').disabled=false;todayDateLabel();}}
    }
    $('group-report-add-problems').onclick=()=>void addToday('problems');
    $('group-report-add-tutorials').onclick=()=>void addToday('tutorials');
    async function memberRole(member, role) {
        if (mutating || !detail?.can_manage) return;
        if (!confirmUI(`${personName(member)}: ${role === 'remove' ? 'группээс хасах уу? Өмнөх тэмдэглэл хадгалагдана.' : role === 'admin' ? 'группын админ болгох уу?' : 'гишүүн болгох уу?'}`)) return;
        const token = version, id = currentId; mutating = true;
        try {
            await rpc(ctx.client(), 'study_member_role', {p_group_id: id, p_user_id: member.user_id, p_role: role});
            if (!current(token) || currentId !== id) return;
            $('group-members-message').textContent = 'Хадгалагдлаа.'; await openGroup(id, true); void loadList();
        } catch (error) {if (current(token) && currentId === id) $('group-members-message').textContent = errorText(error);}
        finally {mutating = false;}
    }
    function showGroupEditor(update) {
        if (mutating || !online() || (update && !detail?.can_manage)) return;
        editingGroup = update;
        $('group-editor-title').textContent = update ? 'Групп засах' : 'Групп үүсгэх';
        $('group-name').value = update ? detail.group.name : '';
        $('group-description-input').value = update ? detail.group.description : '';
        $('group-visibility').value = update ? detail.group.visibility : 'private';
        $('group-editor-message').textContent = ''; $('group-editor').showModal();
    }
    const effectiveDates = () => filterWeekdays([...selectedDates], [...root.querySelectorAll('[data-export-weekday]:checked')].map(input => Number(input.value)));
    const effectiveStudents = () => exportStudents.filter(student => selectedStudents.has(student.user_id)).map(student => student.user_id);
    function resetExportStudents() {
        rosterToken++; rosterKey = null; rosterLoading = false; rosterError = '';
        exportStudents = []; selectedStudents.clear(); exportAllStudents = true;
        $('group-export-student-search').value = '';
        $('group-export-students-list').replaceChildren();
        $('group-export-students-count').textContent = '';
    }
    function renderExportStudents() {
        const query = $('group-export-student-search').value.trim().toLocaleLowerCase();
        const list = $('group-export-students-list');
        list.hidden = !!rosterError;
        const focusedId = list.contains(document.activeElement) ? document.activeElement.value : null;
        list.replaceChildren();
        const visible = exportStudents.filter(student => (personName(student) + ' ' + (student.username || '')).toLocaleLowerCase().includes(query));
        for (const student of visible) {
            const label = node('label', 'group-export-student');
            const input = node('input'); input.type = 'checkbox'; input.checked = selectedStudents.has(student.user_id);
            input.disabled = exporting || rosterLoading; input.value = student.user_id;
            input.onchange = () => {
                if (exporting || rosterLoading) return;
                exportAllStudents = false;
                if (input.checked) selectedStudents.add(student.user_id); else selectedStudents.delete(student.user_id);
                clearDownload(); $('group-export-message').textContent = ''; renderDates();
            };
            const info = node('span'); info.append(node('strong', '', personName(student)));
            const secondary = [student.username ? '@' + student.username : '', student.is_member === false ? siteText('Өмнөх гишүүн','Former member') : ''].filter(Boolean).join(' · ');
            info.title=[personName(student),secondary].filter(Boolean).join(' · ');
            if (secondary) info.append(node('small', 'muted', secondary));
            label.append(input, info); list.append(label);
        }
        if (focusedId) [...list.querySelectorAll('input')].find(input => input.value === focusedId)?.focus({preventScroll: true});
        if(!visible.length&&!rosterError)list.append(node('p','muted group-export-empty',rosterLoading?
            siteText('Сурагчдын жагсаалтыг ачаалж байна…','Loading students…'):
            exportStudents.length?siteText('Хайлтанд тохирох сурагч олдсонгүй.','No matching students.'):
            effectiveDates().length&&effectiveDates().length<=62?siteText('Сонгох сурагч алга.','No eligible students.'):
            siteText('Жагсаалтыг харахын тулд 1–62 өдөр сонгоно уу.','Choose 1–62 dates to see eligible students.')));
        const count=effectiveStudents().length,dates=effectiveDates().length;
        $('group-export-summary').textContent=dates+siteText(' өдөр · ',dates===1?' day · ':' days · ')+count+siteText(' сурагч',count===1?' student':' students');
        $('group-export-student-total').textContent=count+' / '+exportStudents.length;
        $('group-export-students-count').textContent=rosterLoading?siteText('Жагсаалтыг шинэчилж байна…','Updating students…'):rosterError||
            (count?siteText(count+' сурагч сонгосон',count+(count===1?' student selected':' students selected')):
             exportStudents.length?siteText('Сурагчаа сонгоно уу.','Select students to export.'):siteText('0 сурагч сонгосон','0 students selected'));
        $('group-export-students-count').classList.toggle('group-export-error',!!rosterError);
        $('group-export-students-retry').hidden = !rosterError;
        const busy=exporting||rosterLoading;
        $('group-export-student-search').disabled=busy;
        $('group-export-students-all').disabled=busy||!exportStudents.length||(exportAllStudents&&count===exportStudents.length);
        $('group-export-students-none').disabled=busy||!selectedStudents.size;
        $('group-export-students-retry').disabled=busy;
    }
    async function refreshExportStudents(dates) {
        const key = JSON.stringify([currentId, dates]);
        if (key === rosterKey) return;
        rosterKey = key;
        const request = ++rosterToken, token = version, id = currentId;
        rosterError = ''; exportStudents = [];
        if (!detail || !dates.length || dates.length > 62) {rosterLoading = false; return;}
        rosterLoading = true;
        try {
            const result = await rpc(ctx.client(), 'study_report_data', {p_group_id: id, p_dates: dates});
            if (!current(token) || currentId !== id || request !== rosterToken) return;
            const unique = new Map();
            for (const row of result) if (row.user_id) unique.set(row.user_id, row);
            exportStudents = [...unique.values()].sort((a, b) => personName(a).localeCompare(personName(b), 'mn') || a.user_id.localeCompare(b.user_id));
            if (exportAllStudents) for (const student of exportStudents) selectedStudents.add(student.user_id);
        } catch (error) {
            if (current(token) && currentId === id && request === rosterToken) rosterError = errorText(error);
        } finally {
            if (current(token) && currentId === id && request === rosterToken) {rosterLoading = false; renderDates();}
        }
    }
    function updateExportDateControls(){
        const start=$('group-export-start').value,end=$('group-export-end').value,day=$('group-export-date').value;
        const rangeProblem=!validDate(start)||!validDate(end)?siteText('Эхлэх, дуусах өдрийг хоёуланг нь сонгоно уу.','Choose both range dates.'):
            start>end?siteText('Дуусах өдөр эхлэх өдрөөс өмнө байж болохгүй.','The end date cannot precede the start date.'):'';
        const singleProblem=!validDate(day)?siteText('Нэмэх өдрөө сонгоно уу.','Choose a date to add.'):'';
        $('group-export-range-error').textContent=rangeProblem;
        $('group-export-single-error').textContent=singleProblem;
        $('group-export-range-add').disabled=exporting||!!rangeProblem;
        $('group-export-date-add').disabled=exporting||!!singleProblem;
        $('group-export-clear').disabled=exporting||!selectedDates.size;
        for(const id of exportFieldIds)$(id).disabled=exporting;
        exportCalendars.forEach(calendar=>calendar.sync());
    }
    function renderDates() {
        const dates=effectiveDates(),active=new Set(dates), chips=$('group-export-dates');
        void refreshExportStudents(dates);
        renderExportStudents();
        const focus=chips.contains(document.activeElement)?document.activeElement.dataset.date:null;
        chips.replaceChildren();
        for(const date of [...selectedDates].sort()){
            const button=node('button','group-export-chip',date+' · '+dayName(date));button.type='button';button.dataset.date=date;
            button.disabled=exporting;
            button.dataset.excluded=String(!active.has(date));
            button.append(uiIcon('x',13));
            button.setAttribute('aria-label',siteText(date+' өдрийг хасах','Remove '+date));
            if(!active.has(date))button.title=siteText('Гарагийн шүүлтүүрээр хасагдсан.','Excluded by the weekday filter.');
            button.onclick=()=>{
                if(exporting)return;
                selectedDates.delete(date);clearDownload();$('group-export-message').textContent='';renderDates();
            };
            chips.append(button);
        }
        if(focus)([...chips.querySelectorAll('button')].find(button=>button.dataset.date===focus)||chips.querySelector('button')||$('group-export-date-add')).focus({preventScroll:true});
        if(!selectedDates.size)chips.append(node('span','muted',siteText('Өдөр нэмээгүй байна.','No dates added.')));
        const weekdays=weekInputs.filter(input=>input.checked).length;
        $('group-export-week-count').textContent=siteText(weekdays+'/7 гараг',weekdays+'/7 weekdays');
        const dateWarning=!dates.length?siteText('Тайланд орох өдөр алга.','No eligible dates.'):
            dates.length>62?siteText('62 хүртэл өдөр сонгоно уу.','Choose no more than 62 eligible dates.'):'';
        $('group-export-count').textContent=siteText(selectedDates.size+' өдөр нэмсэн · '+dates.length+' өдөр тайланд орно.',selectedDates.size+' added · '+dates.length+' eligible.')+(dateWarning?' '+dateWarning:'');
        $('group-export-count').classList.toggle('group-export-error',!!dateWarning);
        $('group-export-download').disabled=exporting||rosterLoading||!!rosterError||!effectiveStudents().length||!dates.length||dates.length>62;
        for(const input of weekInputs)input.disabled=exporting;
        updateExportDateControls();
        renderExportFormat();
    }
    function addDates(dates) {
        if (exporting) return;
        const next = new Set([...selectedDates, ...dates]);
        if (next.size > 3660) throw new Error('Хугацаа хэт урт байна. Богино хугацаа сонгоно уу.');
        dates.forEach(date => selectedDates.add(date)); clearDownload(); renderDates(); $('group-export-message').textContent = '';
    }
    function dateAction(action) {try {action();} catch (error) {$('group-export-message').textContent = translateUI(errorText(error),root);}}
    function route() {
        if (!/^#groups(?:\/|$)/.test(location.hash)) {hidePreview();detailToken++;dayToken++;closeDialogs();practice.reset();showingPractice=false;return;}
        const target=readGroupRoute(location.hash);
        $('group-list-heading').hidden=Boolean(target);
        if(target?.setId){
            const canonical=groupHash(target.groupId,target.view,target.setId);
            if(canonical!==location.hash)history.replaceState(history.state,'',canonical);
        }
        $('group-login').hidden=online()||Boolean(target);
        if(target&&online()){void openGroup(target.groupId);return;}
        hidePreview();currentId=null;detail=null;rows=[];loadedDay=null;detailToken++;dayToken++;
        closeDialogs();clearDetailText();practice.reset();showingPractice=false;
        if(target)openGate('signin',target.groupId);
        else{
            $('group-join-view').hidden=true;$('group-list-view').hidden=false;$('group-directory-controls').hidden=false;$('group-detail-view').hidden=true;
            $('group-message').textContent=ctx.client()?'':siteText('Группүүд ачаалж байна…','Loading groups…');
        }
        void loadList();
    }
    // Async mutation handlers are below; all writes go through authorized server RPCs.
    $('group-report-form').onsubmit = async event => {
        event.preventDefault(); if (mutating || todayBusy || !editing || !$('group-report-form').reportValidity()) return;
        const target = editing, token = version; mutating = true; $('group-report-save').disabled = true;
        $('group-report-message').textContent = 'Хадгалж байна…';
        const count = $('group-report-count').value;
        try {
            await rpc(ctx.client(), 'study_save_report', {p_group_id: target.group_id, p_user_id: target.user_id, p_date: target.report_date,
                p_expected_revision: target.revision ?? null, p_fields: {solved_problems: $('group-report-problems').value,
                    problem_count: count === '' ? null : Number(count), difficulty: $('group-report-difficulty').value,
                    topics: $('group-report-topics').value, notes: $('group-report-notes').value}});
            if (!current(token) || currentId !== target.group_id) return;
            $('group-report-editor').close(); await loadDay();
        } catch (error) {if (current(token)) $('group-report-message').textContent = errorText(error);}
        finally {mutating = false; $('group-report-save').disabled = false;}
    };
    $('group-add-form').onsubmit = async event => {
        event.preventDefault(); if (mutating || !$('group-add-form').reportValidity()) return;
        const token = version, id = currentId; mutating = true; $('group-add-submit').disabled = true;
        try {
            await rpc(ctx.client(), 'study_add_member', {p_group_id: id, p_username: $('group-add-username').value.trim()});
            if (!current(token) || currentId !== id) return;
            $('group-add-username').value = ''; $('group-members-message').textContent = 'Гишүүн нэмэгдлээ.';
            await openGroup(id, true); void loadList();
        } catch (error) {if (current(token) && currentId === id) $('group-members-message').textContent = errorText(error);}
        finally {mutating = false; $('group-add-submit').disabled = false;}
    };
    $('group-editor-form').onsubmit = async event => {
        event.preventDefault(); if (mutating || !$('group-editor-form').reportValidity()) return;
        const token = version, update = editingGroup, id = currentId;
        mutating = true; $('group-editor-save').disabled = true;
        try {
            const args = {p_name: $('group-name').value.trim(), p_description: $('group-description-input').value, p_visibility: $('group-visibility').value};
            if (!args.p_name) throw new Error('Группын нэрээ бичнэ үү.');
            const result = await rpc(ctx.client(), update ? 'study_update_group' : 'study_create_group', update ? {...args, p_group_id: id} : args);
            if (!current(token)) return;
            if(update)summaryCache.drop(id);
            $('group-editor').close(); void loadList();
            if (update) await openGroup(id); else location.hash = '#groups/' + result;
        } catch (error) {if (current(token)) $('group-editor-message').textContent = errorText(error);}
        finally {mutating = false; $('group-editor-save').disabled = false;}
    };
    $('group-export-download').onclick = async () => {
        const dates = effectiveDates();
        const students = effectiveStudents();
        if (exporting || rosterLoading || rosterError || !students.length || !dates.length || dates.length > 62 || !detail) return;
        const group = {...detail.group}, token = version, format = exportFormat.value;
        if(!online()||currentId!==group.id)return;
        exporting=true;closeFormatMenu();renderDates();
        $('group-export-message').textContent=siteText('Тайлан бэлтгэж байна…','Preparing the report…');
        try {
            const result=await reportsWithPractice(group.id,dates,detail.is_member||detail.can_manage,students);
            if (!current(token) || currentId !== group.id) return;
            const permitted=selectReportRows(result,students);
            const permittedIds=new Set(permitted.map(row=>row.user_id));
            if(students.some(id=>!permittedIds.has(id)))throw new Error(siteText('Сурагчдын зөвшөөрөгдсөн жагсаалт өөрчлөгдлөө. Тайланг дахин нээгээд оролдоно уу.','Eligible students changed. Reopen the export and try again.'));
            const data = {group, dates, rows: applyReportExportStats(permitted,siteText)};
            let bytes, extension, mime;
            if (format === 'pdf') {bytes = await createReportPdf(data); extension = 'pdf'; mime = 'application/pdf';}
            else if (format === 'latex') {bytes = createReportLatex(data); extension = 'tex'; mime = 'application/x-tex;charset=utf-8';}
            else {bytes = createReportWorkbook(data); extension = 'xlsx'; mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';}
            if (!current(token) || currentId !== group.id) return;
            const blob = new Blob([bytes], {type: mime});
            clearDownload(); downloadUrl = URL.createObjectURL(blob);
            downloadLink.href = downloadUrl; downloadLink.download = `${group.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 60)}_${dates[0]}_${dates.at(-1)}.${extension}`;
            downloadLink.hidden = false; downloadLink.click();
            $('group-export-message').textContent=siteText('Тайлан бэлэн боллоо.','Report is ready.');
        } catch (error) {if (current(token) && currentId === group.id) $('group-export-message').textContent = errorText(error);}
        finally {exporting = false; renderDates();}
    };
    for (const button of root.querySelectorAll('[data-group-close]')) button.onclick = () => {if (!mutating && !exporting) $(button.dataset.groupClose).close();};
    for (const dialog of root.querySelectorAll('dialog')) dialog.addEventListener('cancel', event => {if (mutating || exporting) event.preventDefault();});
    $('group-login').onclick=$('group-join-login').onclick=()=>ctx.openAccount();
    $('group-create').onclick = () => showGroupEditor(false); $('group-settings').onclick = () => showGroupEditor(true);
    $('group-filter').onchange = renderList; $('group-reload').onclick = () => void loadList();
    $('group-day').onchange = () => void loadDay(); $('group-report-filter').onchange = renderReports;
    for (const [id, delta] of [['group-prev-day', -1], ['group-next-day', 1]]) $(id).onclick = () => {if (validDate($('group-day').value)) {$('group-day').value = shiftDate($('group-day').value, delta); void loadDay();}};
    $('group-own-report').onclick = () => {const row = rows.find(row => row.user_id === ctx.user()?.id); if (row) editReport(row);};
    $('group-report-problems').oninput=()=>{if(editing)editing.problemsEdited=true;};
    $('group-report-count').oninput=()=>{if(editing)editing.countEdited=true;};
    $('group-report-difficulty').oninput=()=>{if(editing)editing.difficultyEdited=true;};
    $('group-count-lines').onclick = () => {
        if(editing)editing.countEdited=true;
        $('group-report-count').value = $('group-report-problems').value.split(/\r?\n/).filter(line => line.trim()).length;
    };
    $('group-members-open').onclick = () => {if (detail) {$('group-members-message').textContent = ''; $('group-members-dialog').showModal();}};
    $('group-invite').onclick = () => {
        if(!detail?.is_member&&!detail?.can_manage)return;
        $('group-members-open').click();$('group-add-username').focus();
    };
    onSiteLanguage(()=>{
        diaryControls();
        if(loadedDay)renderReports();
        if(editing&&$('group-report-editor').open){
            $('group-report-date').textContent=editing.report_date+' · '+dayName(editing.report_date);
            todayDateLabel();
        }
    });
    onSiteLanguage(()=>{if(exportDialog.open){closeFormatMenu();updateExportCopy();renderDates();}});
    $('group-export-open').onclick=$('group-day-export').onclick=()=>{
        if(!detail||!online()||exporting||exportDialog.open)return;
        clearDownload();resetExportStudents();
        for(const input of weekInputs)input.checked=true;
        selectedDates.clear();
        const shown=$('group-day').value,date=validDate(shown)?shown:todayInMongolia();
        selectedDates.add(date);
        for(const id of exportFieldIds)$(id).value=date;
        $('group-export-message').textContent='';
        updateExportCopy();renderDates();
        exportDialog.showModal();
        exportDialog.querySelector('.group-export-options').scrollTop=0;
        exportDialog.querySelector('.group-export-close').focus({preventScroll:true});
    };
    for(const id of exportFieldIds)$(id).addEventListener('change',updateExportDateControls);
    $('group-export-range-add').onclick = () => dateAction(() => addDates(dateRange($('group-export-start').value, $('group-export-end').value, 3660)));
    for (const input of root.querySelectorAll('[data-export-weekday]')) input.onchange = () => {clearDownload(); $('group-export-message').textContent = ''; renderDates();};
    $('group-export-format').onchange = () => {clearDownload(); $('group-export-message').textContent = ''; renderDates();};
    $('group-export-student-search').oninput = renderExportStudents;
    $('group-export-students-all').onclick = () => {
        if (exporting || rosterLoading) return;
        exportAllStudents = true; for (const student of exportStudents) selectedStudents.add(student.user_id);
        clearDownload(); $('group-export-message').textContent = ''; renderDates();
    };
    $('group-export-students-none').onclick = () => {
        if (exporting || rosterLoading) return;
        exportAllStudents = false; selectedStudents.clear(); clearDownload(); $('group-export-message').textContent = ''; renderDates();
    };
    $('group-export-students-retry').onclick = () => {if (!exporting && !rosterLoading) {rosterKey = null; renderDates();}};
    $('group-export-date-add').onclick = () => dateAction(() => {const date = $('group-export-date').value; if (!validDate(date)) throw new Error('Өдөр сонгоно уу.'); addDates([date]);});
    $('group-export-clear').onclick = () => {if (!exporting) {selectedDates.clear(); clearDownload(); $('group-export-message').textContent = ''; renderDates();}};
    // Back/Forward from a canonical /problem/... URL is a history traversal;
    // browsers do not always send hashchange for it. If both events arrive,
    // keep the first load instead of resetting the practice panel a second time.
    let traversalUrl = null;
    window.addEventListener('popstate', () => {
        route();
        traversalUrl = location.href;
    });
    window.addEventListener('hashchange', () => {
        const alreadyRouted = traversalUrl === location.href;
        traversalUrl = null;
        if (!alreadyRouted) route();
    });
    const api = {
        accountChanged() {
            const id = ctx.user()?.id || null;
            $('group-list-heading').hidden=Boolean(readGroupRoute(location.hash));
            $('group-create').hidden=!online();$('group-login').hidden=online()||Boolean(readGroupRoute(location.hash));
            $('group-filter-label').hidden=!online();if(!online())$('group-filter').value='all';
            if (id === accountId) return;
            summaryCache.scope(id);hidePreview();accountId = id; todayRequest++; todayBusy=false; version++; detailToken++; dayToken++; listToken++;
            closeDialogs();practice.reset();showingPractice=false; clearDownload(); resetExportStudents(); detail = null; rows = []; groups = []; currentId = null; editing = null; loadedDay = null; selectedDates.clear();
            for (const form of root.querySelectorAll('form')) form.reset();
            clearDetailText();$('group-list').replaceChildren();
            $('group-list-view').hidden = true;$('group-directory-controls').hidden=true; $('group-detail-view').hidden = true; $('group-join-view').hidden=true;joinState='';joinName='';
            $('group-message').textContent='';route();
        },
        refresh() {
            if(!online())return route();
            void refreshJoinBadge();
            if(showingPractice)return practice.refresh();
            return currentId&&detail?loadDay():readGroupRoute(location.hash)?route():loadList();
        },
        connected() {api.accountChanged(); if(/^#groups(?:\/|$)/.test(location.hash))route();}
    };
    api.accountChanged();
    return api;
}
