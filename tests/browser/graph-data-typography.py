"""Real Graph Studio: edit independent cell, legend and value captions and size them in batches."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from graph_workbench_controls import inspector
ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
geo={'x':12,'y':12,'w':32,'h':32}
table={'type':'table',**geo,'rows':[['A','$b$'],['C','D']],'merges':[]}
series=[{'label':'$x_i$','value':7,'color':'#779966'},{'label':'Next','value':3,'color':'#994655'}]
doc={'type':'diagram','kind':'graph','nodes':[{'id':'x','label':'x'}],'edges':[],'shapesOnly':True,
     'shapes':[table,*[{'type':t,**geo,'series':series} for t in ('pie','bar')]]}
def run(browser,base,width):
    p=browser.new_page(viewport={'width':width,'height':900},accept_downloads=True)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p.add_init_script(f'if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(doc))});')
    p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    w=p.locator('.gs-workspace');inspector(w)
    picker=w.locator('select[aria-label="Засах элемент"]')
    typ=w.locator('.gs-typography')
    font=typ.get_by_label('Сонгосон бичвэрийн хэмжээ (px)',exact=True)
    btn=lambda el,s:el.get_by_role('button',name=s,exact=True)
    field=lambda el,s:el.get_by_label(s,exact=True)
    cell=lambda name:w.locator('.gs-data-grid [data-field="'+name+'"]')
    setval=lambda el,s:(el.fill(s),el.press('Tab'))
    draft=lambda:p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',KEY)
    # Selected range is mapped to just its live text, independently of geometry.
    picker.select_option('s0')
    expect(typ.get_by_role('checkbox')).to_have_count(4)
    cell('A1').click();cell('B1').click(modifiers=['Shift'])
    btn(w,'Сонгосон нүдний үсгийн хэмжээ').click()
    expect(font).to_be_focused()
    expect(typ.get_by_role('checkbox',checked=True)).to_have_count(2)
    setval(font,'27.5')
    assert draft()['shapes'][0]['cellFontSizes']=={'0,0':27.5,'0,1':27.5}
    cell('B1').click();btn(w,'Сонгосон нүдний үсгийн хэмжээ').click();setval(font,'42')
    cell('A1').click();cell('B1').click(modifiers=['Shift']);btn(w,'Нүд нэгтгэх').click()
    expect(typ.get_by_role('checkbox')).to_have_count(3)
    btn(w,'Сонгосон нүдний үсгийн хэмжээ').click();btn(typ,'Автомат хэмжээнд буцаах').click()
    assert draft()['shapes'][0]['cellFontSizes']=={'0,1':42}
    btn(w,'Нүд салгах').click();cell('B1').click();btn(w,'Сонгосон нүдний үсгийн хэмжээ').click()
    expect(font).to_have_value('42')
    setval(field(w,'Нүдний утга'),'🔥'*160);assert draft()['shapes'][0]['rows'][0][1]=='🔥'*160
    btn(w,'Сүүлийн багана хасах').click();assert 'cellFontSizes' not in draft()['shapes'][0]
    btn(w,'Буцаах').click();assert draft()['shapes'][0]['cellFontSizes']=={'0,1':42}
    for index in (1,2):
        picker.select_option('s'+str(index))
        caption=field(w,'Утгын бичвэр 1')
        category=field(w,'Ангилал 1')
        setval(caption,'$7^2$');setval(category,'$x_{123}$')
        expect(typ.get_by_role('checkbox')).to_have_count(4)
        btn(typ,'Бичвэрийн сонголтыг арилгах').click()
        typ.get_by_role('checkbox',name='$7^2$',exact=False).check()
        setval(font,'37')
        entry=draft()['shapes'][index]['series'][0]
        assert entry=={**series[0],'label':'$x_{123}$','valueSize':37,'valueText':'$7^2$'}
        btn(typ,'Бичвэрийн сонголтыг арилгах').click()
        typ.get_by_role('checkbox',name='$x_{123}$',exact=False).check()
        setval(font,'12.5')
        setval(field(w,'Утга 1'),'11')
        assert draft()['shapes'][index]['series'][0]['valueText']=='$7^2$'
        setval(caption,'')
        assert 'valueText' not in draft()['shapes'][index]['series'][0]
        expect(caption).to_have_attribute('placeholder','11')
        setval(caption,'$v_1$')
    # Batch edits span object types and have a single undo/redo entry.
    btn(w,'Олон сонгох').click()
    for i in (0,1,2): w.locator(f'[data-selection-key="s{i}"]').check()
    expect(typ.get_by_role('checkbox')).to_have_count(12)
    btn(typ,'Бүх бичвэрийг сонгох').click()
    before=draft();setval(font,'28');after=draft()
    assert after['shapes'][0]['cellFontSizes']=={k:28 for k in ('0,0','1,0','0,1','1,1')}
    for chart in after['shapes'][1:]:
        assert all(entry['labelSize']==28 and entry['valueSize']==28 for entry in chart['series'])
    btn(w,'Буцаах').click();assert draft()==before
    btn(w,'Сэргээх').click();assert draft()==after
    with p.expect_download() as event:
        p.locator('#gs-file-menu-toggle').click();btn(p,'JSON татах').click()
    saved=json.loads(Path(event.value.path()).read_text())
    assert saved['shapes']==after['shapes']
    p.locator('#gs-file').set_input_files({'name':'typography.json','mimeType':'application/json','buffer':json.dumps(saved).encode()})
    p.reload(wait_until='domcontentloaded');inspector(w)
    picker.select_option('s1')
    expect(field(w,'Утгын бичвэр 1')).to_have_value('$v_1$')
    expect(font).to_have_value('28')
    p.locator('#site-language').select_option('en');expect(w.get_by_label('Value caption 1',exact=True)).to_have_value('$v_1$')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    p.context.close()
if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1320,390):run(b,'http://127.0.0.1:'+str(server.server_port),width)
        print('PASS: chart category/value and table cell typography, range/merge/resize/caption math, mixed batch/undo/redo, JSON persistence and mobile translation')
    finally:server.shutdown();server.server_close()
