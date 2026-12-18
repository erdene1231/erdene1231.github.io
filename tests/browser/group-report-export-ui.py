"""Actual group export workflow against an isolated multi-student roster."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
helper=runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden=helper['golden']
payload=json.loads(helper['fixture_payload'](root))
payload['students']=[{'user_id':f'00000000-0000-4000-8000-{200+i:012d}',
    'username':f'student_{i}', 'full_name':f'Learner {i}'+(' and a very long student name to wrap within its card' if i==2 else ''),
    'is_member':i!=14} for i in range(1,15)]
sdk=helper['SDK'].replace(
    "if(name==='study_report_data')return {data:[",
    "if(name==='study_journal_export_stats')return {data:args.p_dates.flatMap(date=>window.designFixture.students.filter(s=>s.is_member&&(!args.p_user_ids||args.p_user_ids.includes(s.user_id))).map(s=>({user_id:s.user_id,report_date:date,solved_count:3,rated_count:2,min_rating:1200,max_rating:1600,has_estimates:true})))};"
    "if(name==='study_report_data'&&window.fixtureDenyExport)return {error:{message:'Permission denied'}};"
    "if(name==='study_report_data'&&args.p_dates?.length)return {data:args.p_dates.flatMap(date=>window.designFixture.students.map(student=>({...student,report_date:date,has_report:true,solved_problems:student.username,notes:'fixture note'})))};"
    "if(name==='study_report_data')return {data:["
)
with sync_playwright() as pw,golden.serve(root) as origin:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844},color_scheme='dark',accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.designFixture='+json.dumps(payload)+";localStorage.setItem('erdene:site-language','en');")
    page.goto(origin+'/#groups/fixture-group',wait_until='domcontentloaded')
    launch=page.locator('#group-day-export')
    launch.click()
    modal=page.locator('#group-export-dialog')
    selected=modal.locator('#group-export-student-total')
    summary=modal.locator('#group-export-summary')
    download=modal.locator('#group-export-download')
    dates=modal.locator('.group-export-chip')
    search=modal.locator('#group-export-student-search')
    calendar=modal.locator('.group-export-single .group-calendar-trigger')
    popup=modal.locator('.group-export-single .group-calendar-popup')
    expect(selected).to_have_text('14 / 14')
    expect(summary).to_have_text('1 day · 14 students')
    expect(dates).to_have_count(1)
    expect(modal.get_by_text('Former member',exact=False).first).to_be_attached()
    search.fill('student_2')
    expect(modal.locator('.group-export-student')).to_have_count(1)
    modal.locator('.group-export-student input').uncheck()
    expect(selected).to_have_text('13 / 14')
    search.fill('student_1')
    expect(selected).to_have_text('13 / 14')
    search.fill('')
    expect(modal.locator('.group-export-student input:checked')).to_have_count(13)
    format_button=modal.locator('#group-export-format-open')
    format_menu=modal.locator('#group-export-format-menu')
    format_button.click()
    expect(format_menu.get_by_role('menuitemradio',name='Excel (.xlsx)',exact=False)).to_be_focused()
    page.keyboard.press('ArrowDown')
    expect(format_menu.get_by_role('menuitemradio',name='A4 LaTeX (.tex)',exact=False)).to_be_focused()
    page.keyboard.press('Enter')
    expect(format_button).to_be_focused()
    expect(download).to_contain_text('LaTeX')
    expect(selected).to_have_text('13 / 14')
    format_button.click()
    page.keyboard.press('Escape')
    expect(format_button).to_be_focused()
    expect(modal).to_be_visible()

    calendar.click()
    expect(popup).to_be_visible()
    day=popup.locator('button.group-calendar-day:not([data-outside]):not([aria-pressed=true])').last
    day.click()
    expect(popup).to_be_hidden()
    expect(dates).to_have_count(1)  # editing the input does not add a date
    modal.locator('#group-export-date-add').click()
    expect(dates).to_have_count(2)
    modal.locator('#group-export-date-add').click()
    expect(dates).to_have_count(2)
    expect(selected).to_have_text('13 / 14')
    dates.last.click()
    expect(dates).to_have_count(1)
    modal.locator('#group-export-clear').click()
    expect(dates).to_have_count(0)
    expect(download).to_be_disabled()

    def set_date(selector, value):
        modal.locator(selector).evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}",value)
    set_date('#group-export-start','2026-03-04')
    set_date('#group-export-end','2026-01-01')
    expect(modal.locator('#group-export-range-add')).to_be_disabled()
    expect(modal.locator('#group-export-range-error')).to_contain_text('cannot precede')
    set_date('#group-export-start','2026-01-01')
    set_date('#group-export-end','2026-03-04')
    modal.locator('#group-export-range-add').click()
    expect(dates).to_have_count(63)
    expect(download).to_be_disabled()
    expect(modal.locator('#group-export-count')).to_contain_text('no more than 62')
    dates.last.click()
    expect(dates).to_have_count(62)
    expect(download).to_be_enabled(timeout=10000)
    assert dates.evaluate_all("(items)=>items.every((e,i)=>!i||items[i-1].dataset.date<e.dataset.date)")
    for day in modal.locator('[data-export-weekday]').all():
        day.locator('xpath=following-sibling::span').click()
    expect(modal.locator('.group-export-chip[data-excluded=true]')).to_have_count(62)
    expect(download).to_be_disabled()
    modal.locator('[data-export-weekday][value="1"] + span').click()
    expect(download).to_be_enabled()
    expect(selected).to_have_text('13 / 14')
    modal.locator('#group-export-students-none').click()
    expect(download).to_be_disabled()
    modal.locator('#group-export-students-all').click()
    expect(selected).to_have_text('14 / 14')
    expect(download).to_be_enabled()
    page.evaluate('window.fixtureDenyExport=true')
    download.click()
    expect(modal.locator('#group-export-message')).to_contain_text('Permission denied')
    expect(selected).to_have_text('14 / 14')
    expect(download).to_be_enabled()
    page.evaluate('window.fixtureDenyExport=false')
    with page.expect_download(timeout=20000) as result:
        download.click()
    assert result.value.suggested_filename.endswith('.tex')
    content=result.value.path().read_text()
    assert 'Learner' in content and 'fixture note' in content
    assert r'\ReportField{Нийт бодлогын тоо}{3}' in content
    assert r'\ReportField{Бодлогын хүндрэл}{≈ 1200–1600 · 2/3 rated}' in content
    import zipfile
    format_button.click()
    format_menu.get_by_role('menuitemradio',name='Excel (.xlsx)',exact=False).click()
    with page.expect_download(timeout=20000) as excel:
        download.click()
    with zipfile.ZipFile(excel.value.path()) as wb:
        xml=wb.read('xl/worksheets/sheet1.xml').decode()
    assert '<c r="D4" s="3"><v>3</v></c>' in xml and '≈ 1200–1600 · 2/3 rated' in xml
    assert 'Нийт 39 бодлого (13 гишүүний тоо байгаа)' in xml
    page.keyboard.press('Escape')
    expect(modal).to_be_hidden()
    expect(launch).to_be_focused()
    assert not errors,errors
    print('PASS: filters, 62/63 limits, draft date selection, stable roster identities, keyboard format, denied export and retry')
