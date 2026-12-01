"""Rich native grid through the actual lesson reader, independent Studio, and JSON edit/export/reimport."""
import functools,http.server,json,os,runpy,threading
from pathlib import Path
from urllib.parse import parse_qs,urlparse
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import inspector,workspace_popup

F=runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
ROOT=Path(__file__).resolve().parents[2]
rows=[[str(c+r*12) for c in range(12)] for r in range(12)]
rows[0][0]=rows[0][1]='$x^2$'
rows[10][11]='Long title intact'
shape={'type':'table','x':2,'y':2,'w':96,'h':96,'rows':rows,'merges':[[0,0,1,2]],'cellHighlights':['0,1'],
       'cellColors':{'0,0':'#111111','0,1':'#111111','10,11':'#ffeeaa'},'cellFontSizes':{'0,0':18,'0,1':18},
       'colLabels':['$2$' if i==2 else str(i) for i in range(12)],'colLabelFontSizes':{'2':22}}
doc={'type':'diagram','kind':'graph','nodes':[{'id':'1','label':'1','x':50,'y':50}],'edges':[],'edgeStyles':[],
     'shapesOnly':True,'artboard':{'width':850,'height':650},'shapes':[shape],'caption':'Editable matrix'}
def run(browser,base,width):
    ctx=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True)
    def route(r):
        if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=F['SDK'])
        elif r.request.url.startswith(base):r.continue_()
        else:r.abort()
    ctx.route('**/*',route)
    row,_=F['fixture']()
    for body in [row['body'],row['body']['translations']['en']]:body['sections'][0]['blocks']=[doc]
    ctx.add_init_script(f"window.testTutorials={json.dumps([row])};localStorage.setItem('erdene:site-language','mn');")
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'/#tutorial/'+row['body']['id'],wait_until='domcontentloaded')
    fig=p.locator('#tutorial-content .tutorial-artboard')
    expect(fig.locator('[data-cell]')).to_have_count(143)
    expect(fig.locator('[data-cell="0,0"]')).to_have_attribute('data-highlight','')
    expect(fig.locator('[data-cell="0,0"] rect').first).to_have_attribute('fill','#111111')
    expect(fig.locator('[data-cell-text="0,0"]')).to_have_attribute('fill','#ffffff')
    expect(fig.locator('[data-col-label="2"] [data-graph-math-glyphs]')).to_have_count(1,timeout=18000)
    expect(fig.locator('[data-cell-text="0,0"] [data-graph-math-glyphs]')).to_have_count(1)
    expect(fig.locator('[data-cell-text="10,11"]')).to_have_text('Long title intact')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    c=workspace_popup(p,p.locator('#tutorial-content').get_by_role('button',name='Graph Studio-д харах',exact=True))
    c.on('pageerror',lambda e:errors.append(str(e)))
    w=c.locator('.gs-workspace');inspector(w)
    key='erdene.graph-studio.v2.workspace.'+parse_qs(urlparse(c.url).query)['workspace'][0]
    current=lambda:c.evaluate('k=>JSON.parse(localStorage[k])',key)
    assert current()==doc
    w.locator('select[aria-label="Засах элемент"]').select_option('s0')
    btn=lambda label:w.get_by_role('button',name=label,exact=True)
    field=lambda label:w.get_by_label(label,exact=True)
    setval=lambda field,value:(field.fill(value),field.press('Tab'))
    w.locator('.gs-data-grid [data-field=L11]').click()
    setval(field('Нүдний утга'),'$2^3$')
    setval(field('Баганын гарчиг'),'Total')
    color=field('Нүдний өнгө');color.fill('#223344');color.dispatch_event('change')
    btn('Нүд тодруулах').click()
    s=current()['shapes'][0];assert s['cellColors']['10,11']=='#223344' and '10,11' in s['cellHighlights']
    assert s['colLabels'][-1]=='Total' and s['rows'][10][11]=='$2^3$'
    btn('Нүдний тодруулгыг арилгах').click()
    assert '10,11' not in current()['shapes'][0]['cellHighlights']
    btn('Өнгө арилгах').click();assert '10,11' not in current()['shapes'][0]['cellColors']
    typ=w.locator('.gs-typography');btn('Бичвэрийн сонголтыг арилгах').click()
    typ.get_by_role('checkbox',name='Total',exact=False).check()
    setval(typ.get_by_label('Үсгийн хэмжээ (px)',exact=True),'33')
    assert current()['shapes'][0]['colLabelFontSizes']=={'2':22,'11':33}
    with c.expect_download() as event:
        c.locator('#gs-file-menu-toggle').click();c.get_by_role('button',name='JSON татах',exact=True).click()
    saved=json.loads(Path(event.value.path()).read_text());assert saved==current()
    c.locator('#gs-file').set_input_files({'name':'rich-grid.json','mimeType':'application/json','buffer':json.dumps(saved).encode()})
    c.reload(wait_until='domcontentloaded')
    expect(c.locator('.gs-canvas [data-cell-text="10,11"] [data-graph-math-glyphs]')).to_have_count(1,timeout=18000)
    expect(c.locator('.gs-canvas [data-col-label="11"]')).to_have_text('Total')
    assert current()==saved and c.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    ctx.close()
if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(F['Quiet'],directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1320,390):run(b,'http://127.0.0.1:'+str(server.server_port),width)
            b.close()
        print('PASS rich grid: real reader → Studio, merged color and highlight, header/cell MathJax, high-index edits and typography, JSON export/reimport + reopen, 1320/390px')
    finally:server.shutdown();server.server_close()
