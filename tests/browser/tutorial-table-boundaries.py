"""Read-only reader regression checks for essential grid outlines and keyboard scroll.

Optionally pass TABLE_PUBLISHED_FIXTURES (directory containing anonymous published
RPC responses sorting.json, flood-fill.json, complexity.json) to recheck the
exact live documents in a local browser. TABLE_CATALOG_FIXTURES optionally
points to a JSON array of published responses from the same reader catalog.
No production requests are made.
"""
import json
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from design_golden import serve

ROOT=Path(__file__).resolve().parents[2]
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async(name,args)=>({data:name==='get_tutorials'?window.testTutorials:
  name==='get_published_tutorial'?window.testTutorials.find(row=>row.body.id===args.p_id):
  name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


def make_fixture():
    plain={'type':'table','headers':['Index','Value'],'rows':[['0','Sample']]}
    grid={'type':'diagram','kind':'dp',
          'rows':[['A','A','#','B','B'],['A','#','#','B','B'],['#','#','C','#','B'],['C','C','C','#','B']],
          'gridPresentation':{'colors':[
              {'row':0,'col':0,'color':'#7db7d8'}, {'row':0,'col':1,'color':'#7db7d8'},
              {'row':0,'col':3,'color':'#9dca9c'}, {'row':0,'col':4,'color':'#9dca9c'}]},
          'caption':'A, B and C'}
    sorted_array={'type':'diagram','kind':'array',
          'rows':[['8','2','3','4','5','6','7','1']],
          'gridPresentation':{'colors':[
              {'row':0,'col':2,'color':'#c9e4fa'}, {'row':0,'col':3,'color':'#ffe0aa'}]},
          'highlights':['0:2','0:3'],'caption':'Swap'}

    def row(slug,sections):
        return {'revision':1,'body':{'id':slug,'title':slug,'levelKey':'beginner','level':'Анхан шат','order':1,
            'sections':[{'title':'Хэсэг '+str(i+1),'blocks':b} for i,b in enumerate(sections)],
            'translations':{'en':{'title':slug,'sections':[
                {'title':'Section '+str(i+1),'blocks':b} for i,b in enumerate(sections)]}}}}
    return [row('flood-fill',[[plain],[plain],[plain],[grid]]),row('sorting',[[plain,sorted_array]])]


def contrast(first,second):
    def luminance(color):
        rgb=[float(x)/255 for x in re.findall(r'[\d.]+',color)[:3]]
        return sum(a*(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for a,c in zip((.2126,.7152,.0722),rgb))
    a,b=sorted((luminance(first),luminance(second)))
    return (b+.05)/(a+.05)


def paints(locator):
    return locator.evaluate("""e=>{const s=getComputedStyle(e);
        return {bg:s.backgroundColor,fg:s.color,edge:s.boxShadow,mark:e.classList.contains('highlight')};}""")


source=os.getenv('TABLE_PUBLISHED_FIXTURES')
rows=[json.loads((Path(source)/(id+'.json')).read_text()) for id in ['flood-fill','sorting','complexity']] if source else make_fixture()
catalog_source=os.getenv('TABLE_CATALOG_FIXTURES')
if catalog_source:
    rows=list({row['body']['id']:row for row in [*rows,*json.loads(Path(catalog_source).read_text())]}.values())

with sync_playwright() as pw, serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,1440):
        for lang in ('mn','en'):
            page=browser.new_page(viewport={'width':width,'height':850},color_scheme='light')
            page.set_default_timeout(10000)
            page.route('**/*',lambda req:req.fulfill(content_type='text/javascript',body=SDK)
                       if '@supabase/supabase-js' in req.request.url else req.continue_()
                       if req.request.url.startswith(origin+'/') else req.abort())
            page.add_init_script('window.testTutorials='+json.dumps(rows)+';'+
              f'localStorage.setItem("erdene:site-language","{lang}");localStorage.setItem("erdene:tutorial-content-language","{lang}");')
            for slug in ('flood-fill','sorting'):
                page.goto(origin+'/#tutorial/'+slug,wait_until='domcontentloaded')
                article=page.locator('#tutorial-content')
                expect(article).to_have_attribute('lang',lang)
                if slug=='flood-fill':
                    table=article.locator('#tutorial-flood-fill-3 .diagram-grid')
                    cell=table.locator('tr').first.locator('td').first
                    ordinary=article.locator('table td').first
                    expect(table.locator('tr')).to_have_count(4)
                    expect(table.locator('tr').first.locator('td')).to_have_count(5)
                    expect(cell).to_have_text('A')
                    if not source:
                        expect(article.get_by_role('columnheader',name='Index').first).to_have_attribute('scope','col')
                else:
                    table=article.locator('.diagram-grid').filter(has=page.locator('td.highlight')).first
                    cell=table.locator('td.highlight').first
                    ordinary=table.locator('td:not(.highlight)').first
                    expect(table.locator('td.highlight')).to_have_count(2)
                expect(table).to_have_attribute('aria-label',re.compile(r'\S'))
                css=[]
                for mode in ('light','dark'):
                    page.evaluate('(theme)=>document.documentElement.dataset.theme=theme',mode)
                    state=paints(cell)
                    assert 'rgb(0, 0, 0)' in state['edge'] and 'rgb(255, 255, 255)' in state['edge'],(slug,state)
                    assert max(contrast(state['bg'],c) for c in ('rgb(0,0,0)','rgb(255,255,255)'))>=3
                    assert contrast(state['bg'],state['fg'])>=4.5,(slug,mode,state)
                    assert paints(ordinary)['edge']=='none'
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    css.append(state['bg'])
                assert css[0]==css[1],(slug,css) # The authored explicit fill stays literal.
                if slug=='sorting' and width<400:
                    wrapper=table.locator('..')
                    expect(wrapper).to_have_attribute('tabindex','0')
                    expect(wrapper).to_have_attribute('role','region')
                    prefix='Scrollable table:' if lang=='en' else 'Гүйлгэж харах хүснэгт:'
                    expect(wrapper).to_have_attribute('aria-label',re.compile('^'+prefix))
                    wrapper.scroll_into_view_if_needed()
                    wrapper.focus()
                    expect(wrapper).to_be_focused()
                    assert wrapper.evaluate("e=>e.scrollWidth-e.clientWidth")>0
                    for _ in range(8):wrapper.press('ArrowRight')
                    page.wait_for_function("""e=>e.scrollLeft>0""",arg=wrapper.element_handle())
                    assert wrapper.evaluate("""e=>{e.scrollLeft=e.scrollWidth;
                      const r=e.getBoundingClientRect(),last=e.querySelector('td:last-child').getBoundingClientRect();
                      return last.right<=r.right+1;}""")
            if source:
                page.goto(origin+'/#tutorial/complexity',wait_until='domcontentloaded')
                table=page.locator('#tutorial-content table').nth(3)
                expect(table).to_be_visible()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if catalog_source and width==390:
                total=0
                for row in rows:
                    slug=row['body']['id']
                    page.goto(origin+'/#tutorial/'+slug,wait_until='domcontentloaded')
                    article=page.locator('#tutorial-content')
                    expect(article).to_have_attribute('lang',lang)
                    counts=[]
                    for mode in ('light','dark'):
                        page.evaluate('(theme)=>document.documentElement.dataset.theme=theme',mode)
                        counts.append(article.locator('.tutorial-table-wrap table,.diagram-grid-wrap table').count())
                        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(slug,lang,mode)
                    assert counts[0]==counts[1],(slug,lang,counts)
                    total+=counts[0]
                print(f'CATALOG {lang}: {total} native tables across {len(rows)} lessons, Light/Dark, 390px',flush=True)
            print(f'PASS {lang}, Light/Dark, {width}px, {"published bodies" if source else "synthetic fixtures"}',flush=True)
            page.close()
    browser.close()
