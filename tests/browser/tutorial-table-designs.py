"""Published table appearance and detached Studio copies; no production writes."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from design_golden import serve
ROOT=Path(__file__).resolve().parents[2]
f=runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
row,_=f['fixture']()
small={'type':'table','headers':['Cell','Meaning'],'rows':[['A','$x$'],['B','Beta']],
 'gridPresentation':{'colors':[{'row':1,'col':1,'color':'#ef7a3c'}]}}
large={'type':'table','headers':['Index','Value'],'rows':[[str(x),f'Value {x}'] for x in range(1,22)]}
dp={'type':'diagram','kind':'dp','rows':[['A','B'],['C','D']], 'highlights':['0:1']}
shape={'type':'table','x':8,'y':12,'w':82,'h':75,'rows':[['a','b'],['c','d']],'merges':[], 'cellHighlights':['0,1'],'cellColors':{'1,1':'#aa3344'}}
native={'type':'diagram','kind':'graph','shapesOnly':True,'nodes':[{'id':'1','label':'1','x':50,'y':50}],'edges':[],
 'shapes':[shape],'artboard':{'width':400,'height':400,'font':'serif'}}
blocks=[small,large,dp,native]
row['body']['sections'][0]['blocks']=blocks
row['body']['translations']['en']['sections'][0]['blocks']=blocks
with sync_playwright() as p,serve(ROOT) as origin:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width,theme,lang in [(1440,'light','en'),(390,'dark','mn')]:
        page=b.new_page(viewport={'width':width,'height':850},color_scheme=theme);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=f['SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.testTutorials='+json.dumps([row])+';window.open=()=>null;localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
        page.goto(origin+'/#tutorial/'+row['body']['id'],wait_until='domcontentloaded')
        section=page.locator('#tutorial-content section').first
        semantic=section.locator('.tutorial-table-wrap table'); grids=section.locator('table.diagram-grid')
        expect(semantic).to_have_count(2);expect(grids).to_have_count(1)
        expect(semantic.first).to_have_attribute('data-lesson-table-design','information-slate')
        expect(semantic.nth(1).locator('tbody tr')).to_have_count(21)
        expect(semantic.first.locator('td').last).to_have_css('background-color','rgb(239, 122, 60)')
        expect(semantic.first.locator('th').first).not_to_have_css('background-color','rgba(0, 0, 0, 0)')
        expect(grids.first).to_have_attribute('data-lesson-table-design','diagram-blue')
        expect(grids.first.locator('.highlight')).to_have_count(1)
        assert grids.first.locator('.highlight').evaluate("el=>!el.style.backgroundColor")
        svg=section.locator('.tutorial-artboard svg').first
        expect(svg.locator('[data-cell="0,1"]')).to_have_attribute('data-highlight','')
        expect(svg.locator('[data-cell="1,1"] rect').first).to_have_attribute('fill','#aa3344')
        expect(svg.locator('[data-cell="1,0"] rect').first).not_to_have_attribute('fill','none')
        themed=[semantic.first.locator('th').first,grids.first.locator('td').first,svg.locator('[data-cell="1,0"] rect').first]
        props=['backgroundColor','backgroundColor','fill']
        paint=lambda:[node.evaluate('(e,p)=>getComputedStyle(e)[p]',prop) for node,prop in zip(themed,props)]
        before=paint()
        expected=['rgb(241, 244, 247)','rgb(252, 253, 255)','rgb(242, 246, 250)'] if theme=='light' else ['rgb(32, 44, 58)','rgb(19, 30, 43)','rgb(25, 39, 56)']
        assert before==expected,(before,expected)
        expect(section.locator('.tutorial-graph-play').first).to_have_css('border-top-color','rgba(0, 0, 0, 0)')
        page.locator('#theme-toggle').click()
        expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='light' else 'light')
        assert all(a!=b for a,b in zip(paint(),before)),(before,paint())
        expect(semantic.first.locator('td').last).to_have_css('background-color','rgb(239, 122, 60)')
        expect(svg.locator('[data-cell="1,1"] rect').first).to_have_css('fill','rgb(170, 51, 68)')
        assert grids.first.locator('.highlight').evaluate("el=>!el.style.backgroundColor")
        page.locator('#theme-toggle').click()
        assert paint()==before
        small_frame=section.locator('.lesson-visual-frame').filter(has=page.get_by_role('columnheader',name='Meaning',exact=True))
        small_frame.locator('.tutorial-graph-play').click()
        expect(small_frame.locator('.gs-cp-popup-fallback a')).to_be_visible()
        transfer=page.evaluate("""()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('erdene.graph-studio.v2.workspace.'));return JSON.parse(localStorage[k]).shapes[0]}""")
        assert transfer['rows']==small['rows'] and transfer['colLabels']==small['headers']
        assert transfer['cellColors']['1,1']=='#ef7a3c' and transfer['cellColors']['0,0']=='#f5f5f7'
        assert not section.locator('.lesson-visual-frame').filter(has=page.get_by_role('columnheader',name='Index',exact=True)).count(),'oversize table must not masquerade as a compatible import'
        assert page.evaluate('window.testTutorials[0].body.sections[0].blocks')==blocks
        assert not errors,errors
        print(f'{width}px {theme}/{lang}: semantic, native, highlighted and 21-row tables verified',flush=True)
        page.close()
    b.close()
