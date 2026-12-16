"""Graph Studio uploads resample local files, resize and round trip safely."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
from io import BytesIO
import json
import os
import re
from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def button(scope,name):return scope.get_by_role('button',name=name,exact=True)
def field(scope,name,val):
    box=scope.get_by_label(name,exact=True)
    box.fill(str(val));box.press('Tab')
def png():
    raster=Image.new('RGBA',(1600,960),(0,0,0,0))
    raster.paste((35,110,190,255),(0,0,800,960))
    out=BytesIO();raster.save(out,format='PNG');return out.getvalue()

def sample(as_format):
    mode='RGBA' if as_format=='WEBP' else 'RGB'
    col=(0,82,140,140) if mode=='RGBA' else (100,155,48)
    buf=BytesIO();Image.new(mode,(220,180),col).save(buf,format=as_format);return buf.getvalue()

def chooser(page,scope,language='mn',raw=None,name='chart.png',expected_mime='image/png'):
    scope.locator('.gs-insert-launch').click()
    dlg=scope.locator('.gs-insert-dialog')
    expect(dlg).to_be_visible();dlg.locator('[data-insert-category=image]').click()
    en=language=='en'
    expect(dlg.locator('[data-insert-item=image-file]')).to_have_text('Image from file' if en else 'Файлаас зураг')
    with page.expect_file_chooser() as ev:
        button(dlg,'Choose image' if en else 'Зураг сонгох').click()
    ev.value.set_files({'name':name,'mimeType':expected_mime,'buffer':raw if raw is not None else png()})
    expect(dlg).to_be_hidden()

def download(page):
    with page.expect_download() as ev:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(ev.value.path()).read_text())
def json_upload(page,doc):
    page.locator('#gs-file').set_input_files({'name':'viz.json','mimeType':'application/json',
        'buffer':json.dumps(doc).encode('utf-8')})

def test_studio(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    work=page.locator('.gs-document:visible .gs-workspace')
    root=work.locator('.gs-canvas')
    images=root.locator('[data-shape-type=image] image')
    chooser(page,work)
    expect(images).to_have_count(1)
    hit=root.locator('[data-shape-type=image] .gs-shape-hit')
    expect(hit).to_have_attribute('aria-hidden','true')
    assert hit.evaluate('e=>e.tagName.toLowerCase()')=='rect' and hit.get_attribute('href') is None
    expect(work.get_by_role('heading',name='Зургийн тохиргоо')).to_be_visible()
    lock=work.get_by_label('Зургийн харьцааг түгжих',exact=True)
    expect(lock).to_be_checked()
    a=download(page);img=a['shapes'][0]
    assert img['lockAspect'] and len(img['src'])<=48000
    shape=images.first.bounding_box()
    assert abs(shape['width']/shape['height']-1600/960)<.015
    stats=page.evaluate("""async src => {
      const i=new Image();i.src=src;await i.decode();
      const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
      return [i.width,i.height,ctx.getImageData(3,3,1,1).data[3],ctx.getImageData(i.width-4,3,1,1).data[3]];
    }""",img['src'])
    assert max(stats[:2])<=1200 and stats[2:]==[255,0],stats
    field(work,'Зургийн тайлбар','Curve & <tag>')
    expect(images.first).to_have_attribute('aria-label','Curve & <tag>')
    field(work,'Өргөн',30)
    b=download(page)['shapes'][0]
    assert abs(b['w']/b['h']-img['w']/img['h'])<1e-5 and b['w']==30
    lock.uncheck();field(work,'Өндөр',9)
    c=download(page)['shapes'][0]
    assert c['w']==30 and c['h']==9 and c['lockAspect'] is False
    assert c['src']==img['src'] and c['alt']=='Curve & <tag>'
    chooser(page,work,raw=b'<svg xmlns="http://www.w3.org/2000/svg"><script>no</script></svg>')
    expect(work.locator('.gs-status')).to_contain_text('PNG, JPEG')
    expect(images).to_have_count(1)
    doc=download(page)
    hostile={**doc,'shapes':[{**c,'src':'https://example.invalid/tracker.png'}]}
    json_upload(page,hostile)
    expect(root.locator('image[href^="https"]')).to_have_count(0)
    expect(images).to_have_count(1)
    json_upload(page,doc);expect(images).to_have_count(1)
    assert download(page)==doc

    for width in (390,320):
        page.set_viewport_size({'width':width,'height':850})
        page.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",'en')
        fmt='JPEG' if width==390 else 'WEBP'
        chooser(page,work,'en',raw=sample(fmt),name='sample.'+fmt.lower(),expected_mime='image/'+fmt.lower())
        expect(images).to_have_count(2 if width==390 else 3)
        expect(work.get_by_label('Lock image aspect ratio',exact=True)).to_be_checked()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    return doc
def test_reader(page,base,doc):
    page.evaluate("localStorage.setItem('erdene:site-language','mn')")
    page.set_viewport_size({'width':1250,'height':875})
    page.goto(base+'/index.html')
    page.evaluate("""async doc=>{
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      const root=document.createElement('main');document.body.replaceChildren(root);
      window.sections=[{key:'s',title:'Images',blocks:[{...doc,key:'image-diagram'}]}];
      mountBlockEditor(root,sections,{changed:()=>{}});
    }""",doc)
    button(page,'Graph Visualizer Studio').click()
    studio=page.locator('dialog.gs-dialog:not(.gs-insert-dialog)')
    chooser(page,studio)
    expect(studio.locator('.gs-canvas image')).to_have_count(2)
    button(studio,'Хэрэглэх').click()
    expect(studio).to_be_hidden()
    assert page.evaluate('sections[0].blocks[0].shapes.length')==2
    assert page.evaluate('sections[0].blocks[0].shapes[1].lockAspect') is True

    page.evaluate("""async doc=>{
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const normal=document.createElement('article'),fixed=document.createElement('article'),invalid=document.createElement('article');
      normal.id='normal';fixed.id='fixed';invalid.id='invalid';
      document.body.replaceChildren(normal,fixed,invalid);
      renderExtendedBlock({...doc,shapesOnly:true},normal);
      renderExtendedBlock({...doc,artboard:{width:720,height:410},shapesOnly:true},fixed);
      const s={...doc.shapes[0],src:'https://example.invalid/tracker.png'};
      renderExtendedBlock({...doc,shapes:[s],shapesOnly:true},invalid);
    }""",doc)
    for id in ('normal','fixed'):
        expect(page.locator('#'+id+' image')).to_have_attribute('aria-label','Curve & <tag>')
        expect(page.locator('#'+id+' image')).to_have_attribute('href',re.compile('^data:image/'))
    expect(page.locator('#fixed desc')).to_contain_text('Curve & <tag>')
    expect(page.locator('#normal :is(.graph-accessible-summary,desc)')).to_contain_text('Curve & <tag>')
    expect(page.locator('#invalid image')).to_have_count(0)

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        page=browser.new_page(accept_downloads=True,viewport={'width':1280,'height':910})
        base=f'http://127.0.0.1:{server.server_port}';errors=[];unsafe=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:unsafe.append(r.url) if 'example.invalid' in r.url else None)
        page.route('**/*',lambda r:r.abort() if not r.request.url.startswith(base)
          else r.fulfill(body='',content_type='text/javascript') if '/app.js?' in r.request.url else r.continue_())
        doc=test_studio(page,base);test_reader(page,base,doc)
        assert not errors,errors;assert not unsafe,unsafe
        print('PASS: local file gallery, alpha-safe downsample and fit, aspect/alt edits, JSON restore, hostile input/no network, 320/390 bilingual, tutorial Apply and both readers.')
    finally:server.shutdown();server.server_close()
if __name__=='__main__':run()
