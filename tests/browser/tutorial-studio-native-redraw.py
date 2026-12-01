"""Render every prepared tutorial redraw at desktop and mobile in Chromium."""
import functools
import http.server
import json
import os
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass


def test(base,plan):
    counts={}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
          args=['--no-sandbox','--disable-dev-shm-usage'])
        for width in (390,1280):
            page=browser.new_page(viewport={'width':width,'height':820})
            errors=[]
            page.on('pageerror',lambda x:errors.append(str(x)))
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
            page.route(base+'/redraw-test', lambda r:r.fulfill(content_type='text/html',body='''<!doctype html><meta charset="utf-8">
              <link rel="stylesheet" href="/tutorial-blocks.css"><link rel="stylesheet" href="/graph-artboard.css">
              <main id="test-root"></main>'''))
            page.goto(base+'/redraw-test', wait_until='domcontentloaded')
            page.evaluate('''async()=>{const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
              const {splitGraphForLibrary}=await import('/graph-format.js');
              window.renderBlock=renderExtendedBlock;window.split=splitGraphForLibrary;}''')
            count=0
            for lesson in plan['lessons']:
                results=page.evaluate('''changes=>{
                  const root=document.getElementById('test-root'),result=[];
                  const serif=stack=>stack?.split(',').some(name=>name.trim()==='serif')??false;
                  if(serif('system-ui, sans-serif'))throw Error('Serif check matched sans-serif');
                  for(const {document:d,path} of changes){
                    root.replaceChildren();const lang=path[0]==='translations'?path[1]:'mn';
                    renderBlock(d,root,lang,{draftPreview:true});
                    const figure=root.querySelector('figure'),svg=root.querySelector('svg.graph-artboard-view'),table=root.querySelector('table');
                    if(!svg&&!table)result.push([path,'missing graphic']);
                    if(d.caption && figure?.querySelector('figcaption')?.textContent!==d.caption)result.push([path,'caption']);
                    if(svg){
                      if(!serif(svg.getAttribute('font-family')))result.push([path,'font']);
                      const count=(q)=>svg.querySelectorAll(q).length;
                      if(!d.shapesOnly&&(count('[data-node-id]')!==d.nodes.length||count('[data-graph-edge]')!==d.edges.length))
                        result.push([path,'topology']);
                      if((d.shapes??[]).length!==count('[data-shape-index]'))result.push([path,'shape count']);
                    }
                    if(table&&!serif(getComputedStyle(table).fontFamily))result.push([path,'grid font']);
                    const copy=split(d).document;
                    if(copy.artboard?.font!=='serif')result.push([path,'editable copy font']);
                  }
                  return result;
                }''',lesson['changes'])
                assert not results,(width,lesson['id'],results[:4])
                count+=len(lesson['changes'])
            if width==390:
                page.evaluate(r'''()=>{const root=document.querySelector('#test-root');root.replaceChildren();
                  const text='Өргөн Үзүүлэлт $\\frac{a_i}{b_i+1}$';
                  renderBlock({type:'diagram',kind:'graph',nodes:[],edges:[],
                    artboard:{width:320,height:160,font:'serif'},
                    shapes:[{type:'text',text,x:50,y:50,size:19}]
                  },root,'mn',{draftPreview:true});}''')
                page.wait_for_function("document.querySelector('.graph-math-label[data-math-ready=true]')",timeout=20000)
                contained=page.evaluate('''()=>{
                  const svg=document.querySelector('.graph-artboard-view'),label=svg.querySelector('.graph-math-label');
                  const a=svg.getBoundingClientRect(),b=label.getBoundingClientRect(),words=label.querySelector('g > text');
                  return words?.textContent.includes('Өргөн Үзүүлэлт')&&getComputedStyle(words).fontFamily.split(',').some(f=>f.trim()==='serif')&&
                    b.left>=a.left&&b.right<=a.right&&b.top>=a.top&&b.bottom<=a.bottom;
                }''')
                assert contained,'Mixed Cyrillic and MathJax label should fit the Serif artboard'
            assert not errors,errors
            counts[width]=count
            page.close()
        browser.close()
    return counts


if __name__=='__main__':
    plan=json.loads(Path(sys.argv[1]).read_text())
    assert plan['mode']=='offline-review' and not plan['exceptions']
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        print(test('http://127.0.0.1:'+str(server.server_port),plan))
    finally:
        server.shutdown()
