"""New Studio files start in the library; explicit workspace links bypass it.

Older Graph Studio editor fixtures can use /graph-studio.html?studio=graph
(or click #gs-local-graph) to open the existing browser canvas directly.
Tutorial editor fixtures can use ?studio=tutorial&tutorial-editor=ID#admin-tutorials.
"""
import json
import os
import runpy
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
t=runpy.run_path(str(HERE/'tutorial-studio-modes.py'))
serve=t['golden'].serve
workspace_id='07178013-c45d-4c83-afe7-2c090dc17b93'

def graph(browser,origin,width):
    page=browser.new_page(viewport={'width':width,'height':820},has_touch=width<500)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={};') if r.request.url.startswith(origin+'/config.js?') else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    url=origin+'/graph-studio.html'
    page.goto(url,wait_until='domcontentloaded')
    lib=page.locator('#gs-library')
    stage=page.locator('.gs-document:not([hidden]) .gs-canvas')
    expect(lib).to_be_visible()
    expect(stage).to_be_hidden()
    expect(page.get_by_role('tab')).to_have_count(0)
    assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')===null")
    page.locator('#gs-new-graph').click()
    new=page.locator('#gs-template-dialog')
    expect(new).to_be_visible()
    new.locator('#gs-template-close').click()
    expect(lib).to_be_visible()
    page.locator('#gs-new-graph').click()
    new.locator('#gs-template-apply').click()
    expect(stage).to_be_visible()
    expect(lib).to_be_hidden()
    expect(page.get_by_role('tab')).to_have_count(1)
    close=page.locator('.gs-document-tab button:not([role=tab])').first
    close.click()
    confirm=page.locator('#gs-tab-close-dialog')
    expect(confirm).to_be_visible()
    page.keyboard.press('Escape')
    expect(confirm).to_be_hidden()
    expect(stage).to_be_visible()
    expect(close).to_be_focused()
    close.click()
    confirm.locator('#gs-tab-close-discard').click()
    expect(lib).to_be_visible()
    expect(page.get_by_role('tab')).to_have_count(0)
    expect(page.locator('#gs-library-toggle')).to_be_focused()
    page.locator('#gs-local-graph').click()
    expect(stage.locator('[data-node]')).to_have_count(5)
    close.click()
    expect(lib).to_be_visible()
    assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')===null")
    transfer={'type':'diagram','kind':'graph','nodes':[{'id':'S','label':'Transfer','x':30,'y':40}],'edges':[]}
    page.evaluate('([id,doc])=>localStorage.setItem("erdene.graph-studio.v2.workspace."+id,JSON.stringify(doc))',[workspace_id,transfer])
    page.goto(url+'?workspace='+workspace_id,wait_until='domcontentloaded')
    expect(stage).to_be_visible()
    expect(stage.locator('[data-node]')).to_have_count(1)
    expect(lib).to_be_hidden()
    page.goto(url+'?studio=graph',wait_until='domcontentloaded')
    expect(stage.locator('[data-node]')).to_have_count(5)
    expect(lib).to_be_hidden()
    assert not errors,errors
    page.close()

def graph_account(browser,origin):
    page=browser.new_page(viewport={'width':1050,'height':800})
    uid='239ccf1c-21d3-4db7-bd4a-313ed7dfd584'
    sdk="""export function createClient(){
      const row={id:'"""+uid+"""',name:'My fixture graph',revision:3,
        document:{type:'diagram',kind:'graph',nodes:[{id:'S',label:'Saved',x:50,y:50}],edges:[]}};
      return {auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:'fixture'}}}})},
        async rpc(name){if(name==='list_my_studio_graphs')return {data:[row]};
          if(name==='get_my_studio_graph')return {data:row};
          throw Error('Unexpected write: '+name);
        }};
    }"""
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.goto(origin+'/graph-studio.html',wait_until='domcontentloaded')
    lib=page.locator('#gs-library')
    card=lib.locator(f'button[data-graph-id="{uid}"]')
    expect(card).to_be_visible()
    card.click()
    expect(page.locator('.gs-document:not([hidden]) .gs-canvas [data-node]')).to_have_count(1)
    expect(lib).to_be_hidden()
    page.locator('.gs-document-tab button:not([role=tab])').click()
    expect(lib).to_be_visible()
    expect(card).to_be_visible()
    page.close()

def tutorial(browser,origin,width):
    page=browser.new_page(viewport={'width':width,'height':820},has_touch=width<500)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    sdk=t['sdk'].replace("if(name==='admin_tutorial_document')return","if(name==='admin_tutorial_document'){window.requestedLessons.push(args.p_id);} if(name==='admin_tutorial_document')return")
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.designFixture='+json.dumps(t['data']())+';window.draftRevision=0;window.requestedLessons=[];')
    url=origin+'/index.html?studio=tutorial'
    page.goto(url+'#admin-tutorials',wait_until='domcontentloaded')
    lib=page.locator('#tutorial-studio-library')
    form=page.locator('#tutorial-admin-form')
    expect(lib).to_be_visible(timeout=15000)
    expect(form).to_be_hidden()
    expect(lib.locator('#tutorial-library-search')).to_be_focused()
    assert page.evaluate('window.requestedLessons')==[]
    lib.locator('#tutorial-library-new').click()
    expect(page.locator('#tutorial-new-form')).to_be_visible()
    page.locator('#tutorial-new-cancel').click()
    expect(lib).to_be_visible()
    lib.locator('[data-lesson-id=fixture-lesson]').click()
    expect(form.locator('#tutorial-admin-title')).to_have_value('Fixture Lesson')
    expect(lib).to_be_hidden()
    assert page.evaluate('window.requestedLessons')==['fixture-lesson']
    page.locator('.ts-tab-close').click()
    expect(lib).to_be_visible()
    expect(form).to_be_hidden()
    expect(page.locator('.ts-tab')).to_have_count(0)
    assert 'tutorial-editor=' not in page.url
    page.goto(url+'&tutorial-editor=fixture-lesson#admin-tutorials',wait_until='domcontentloaded')
    expect(form.locator('#tutorial-admin-title')).to_have_value('Fixture Lesson')
    expect(lib).to_be_hidden()
    assert not errors,errors
    page.close()

if __name__=='__main__':
    with serve(ROOT) as origin,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
        for width in [1440,390]:
            graph(browser,origin,width)
            tutorial(browser,origin,width)
            print(f'PASS {width}px: graph and tutorial library entry, cancel, last-tab return, and explicit edit links')
        graph_account(browser,origin)
        print("PASS authenticated graph: private library, open saved graph, last-tab return without writes")
        browser.close()
