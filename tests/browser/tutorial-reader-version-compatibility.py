"""Actual public reader routes from immutable v150 and the cbe1faf baseline.

Synthetic public RPC responses only; no production corpus or private data.
Run: CHROMIUM_PATH=/tmp/chromium python3 -u tests/browser/tutorial-reader-version-compatibility.py
"""
from copy import deepcopy
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
import math
import mimetypes
import os
from pathlib import Path
import subprocess
from threading import Lock, Thread
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('READER_COMPAT_EVIDENCE',ROOT/'audit/tutorial-reader-compatibility'))
OLD='a91afab';CURRENT='cbe1faf'
HEIGHTS={'height-100':100,'height-200':200,'height-50':50,'height-75':75,'height-99':99,'height-fractional':100.5}
HIDDEN='HIDDEN-LAYER-MARKER';VISIBLE='VISIBLE-LAYER-MARKER'
KMP='kmp-square';TABLE='semantic-table';LAYER='hidden-layer';EN_ONLY='english-short-only'
IDS=[*HEIGHTS,KMP,LAYER,TABLE,EN_ONLY]
OLD_VALID={'height-100','height-200',KMP,LAYER,TABLE}


def graph(height=100,marker='Board marker'):
    return dict(type='diagram',kind='graph',nodes=[dict(id='a',label='A',x=24,y=28,color='#2473a8',textColor='#ffffff'),
                dict(id='b',label='B',x=74,y=48)],edges=[['a','b']],edgeStyles=[dict(label='7',direction='forward',color='#745299')],
                artboard=dict(width=800,height=480,heightUnits=height),
                shapes=[dict(type='text',x=45,y=75,text=marker,size=24,textColor='#297765')])


def kmp(after):
    # This is only the published-candidate *geometry* case, not its real data.
    g=dict(type='diagram',kind='graph',nodes=[dict(id='a',label='Prefix',x=23,y=31,form='rect',size=112,height=44,color='#f5e9b0',textColor='#171717',
           annotation='ABAB prefix',annotationColor='#197454',annotationSize=18,annotationDy=-44),
           dict(id='b',label='Pattern',x=72,y=58,form='circle',size=72,color='#286b93',textColor='#ffffff',
           annotation='KMP synthetic label',annotationColor='#a35c23',annotationSize=24,annotationDy=49)],
           edges=[['a','b']],edgeStyles=[dict(direction='forward',label='k=2',color='#325585',width=2)],
           artboard=dict(width=560,height=560))
    if after:g['artboard']['heightUnits']=100
    return g


def hidden():
    g=graph(100,VISIBLE)
    g['shapes'].append(dict(type='text',x=50,y=86,text=HIDDEN,size=24,textColor='#cc3311'))
    g['layers']=[dict(name='Visible layer',members=[['node','a'],['node','b'],['edge',0],['shape',0]]),
                 dict(name='Authored hidden layer',members=[['shape',1]],hidden=True,locked=True)]
    return g


def semantic():
    return dict(type='diagram',kind='graph',nodes=[dict(id='canvas',label='·',x=50,y=50)],edges=[],edgeStyles=[],shapesOnly=True,
                artboard=dict(width=560,height=300),
                shapes=[dict(type='table',x=5,y=5,w=90,h=90,rows=[['Row A','11'],['Row B','22']],
                             colLabels=['Header One','Header Two'],merges=[])],
                lessonGrid=dict(version=1,kind='table',frame=[560,300,5,5,90,90]))


def lesson(id,main,en=None):
    def sections(block,lang):return [dict(title='Synthetic section',blocks=[
        dict(type='p',text=f'{id} {lang} PROSE-BEFORE'),deepcopy(block),dict(type='p',text=f'{id} {lang} PROSE-AFTER')])]
    return dict(id=id,title=f'Reader QA {id}',summary='Public synthetic fixture',category='Test',level='Анхан шат',levelKey='beginner',
                order=IDS.index(id)+1,related=[],prerequisiteIds=[],sections=sections(main,'mn'),
                translations=dict(en=dict(title=f'Reader QA {id}',summary='Public synthetic fixture',sections=sections(main if en is None else en,'en'))))


def rows(after):
    out=[]
    for id in IDS:
        if id==KMP:g=kmp(after);en=None
        elif not after:g=graph(100,'INITIAL-SAFE-'+id);en=None
        elif id in HEIGHTS:g=graph(HEIGHTS[id],'UPDATED-'+id);en=None
        elif id==LAYER:g=hidden();en=None
        elif id==TABLE:g=semantic();en=None
        elif id==EN_ONLY:g=graph(100,'Mongolian safe board');en=graph(50,'English incompatible board')
        out.append(dict(body=lesson(id,g,en),revision=2 if after else 1,published=True))
    return out


# One persistent Git-cat-file per tree, so immutable source assets are served
# byte-for-byte without repeatedly launching Git for each JS module.
class GitAssets:
    def __init__(self,ref):
        self.ref=ref;self.files={};self.cache={};self.lock=Lock();self.served=set()
        entries=subprocess.check_output(['git','ls-tree','-r','-z',ref],cwd=ROOT).split(b'\0')
        for entry in entries:
            if not entry:continue
            meta,path=entry.split(b'\t',1);mode,typ,oid=meta.decode().split()
            if typ=='blob':self.files[path.decode()]=oid.encode()
        self.git=subprocess.Popen(['git','cat-file','--batch'],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    def read(self,path):
        with self.lock:
            if path not in self.files:return None
            if path not in self.cache:
                self.git.stdin.write(self.files[path]+b'\n');self.git.stdin.flush()
                header=self.git.stdout.readline().decode().split();assert header[1]=='blob',header
                self.cache[path]=self.git.stdout.read(int(header[2]));assert self.git.stdout.read(1)==b'\n'
            self.served.add(path);return self.cache[path]
    def close(self):self.git.stdin.close();self.git.wait(timeout=5)

class AssetsHandler(BaseHTTPRequestHandler):
    def __init__(self,*args,assets,**kwargs):self.assets=assets;super().__init__(*args,**kwargs)
    def log_message(self,*_):pass
    def do_GET(self):
        path=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html';data=self.assets.read(path)
        if data is None:self.send_error(404);return
        self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(len(data)));self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass

SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
 rpc:async(name,args={})=>(await fetch('/__reader_fixture_rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args})})).json()
};}"""

class TestRPC:
    def __init__(self):self.after=False;self.requests=[];self.initial=rows(False);self.updated=rows(True)
    def route(self,r,base,tag):
        url=r.request.url
        if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=SDK);return
        if url==base+'/__reader_fixture_rpc':
            request=r.request.post_data_json;name=request['name'];args=request.get('args',{})
            self.requests.append(dict(page=tag,name=name,revision=2 if self.after else 1))
            if name=='get_tutorials':data=self.updated if self.after else self.initial
            elif name=='get_catalog':data={'problems':[],'knownIds':[]}
            elif name=='is_admin':data=False
            elif name.startswith(('get_','list_','study_list_')):data=[]
            else:raise AssertionError('Public fixture attempted unexpected RPC '+name)
            r.fulfill(content_type='application/json',body=json.dumps({'data':data},ensure_ascii=False));return
        if url.startswith(base+'/'):r.continue_()
        else:r.abort()
    def pulls(self,tag):return [r['revision'] for r in self.requests if r['page']==tag and r['name']=='get_tutorials']


def mount(browser,base,tag,fixture,width,lang,path='#tutorials'):
    context=browser.new_context(viewport=dict(width=width,height=900),has_touch=width<700)
    context.route('**/*',lambda r:fixture.route(r,base,tag))
    context.add_init_script(f"localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');localStorage.setItem('erdene-club:theme','light');")
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/'+path,wait_until='domcontentloaded',timeout=30000)
    return context,page,errors


def cards(page):
    return sorted(page.locator('#tutorial-grid a.tutorial-card').evaluate_all("links=>links.map(a=>a.getAttribute('href').split('/').at(-1))"))


def navigate(page,id,lang,present):
    page.evaluate("id=>location.hash='#tutorial/'+id",id)
    if present:
        expect(page.locator('#tutorial-reader')).to_be_visible(timeout=15000)
        expect(page.locator('#tutorial-title')).to_have_text('Reader QA '+id,timeout=15000)
        expect(page.locator('#tutorial-content')).to_contain_text(f'{id} {lang} PROSE-BEFORE')
        expect(page.locator('#tutorial-content')).to_contain_text(f'{id} {lang} PROSE-AFTER')
    else:
        expect(page.locator('#tutorial-reader')).to_be_hidden(timeout=15000)
        expect(page.locator('#tutorial-message')).to_contain_text('Tutorial not found' if lang=='en' else 'Хичээл олдсонгүй',timeout=15000)
        assert id not in cards(page)


def list_route(page,count):
    page.evaluate("()=>location.hash='#tutorials'")
    expect(page.locator('#tutorial-grid a.tutorial-card')).to_have_count(count,timeout=20000)
    return cards(page)


def screenshot(page,tag,target='#tutorial-reader'):
    page.locator(target).screenshot(path=str(OUT/(tag+'.png')),timeout=15000,animations='disabled')

MEASURE="""root=>{
  const bounds=root.getBoundingClientRect(), round=n=>Math.round(n*100)/100;
  const objects=[...root.querySelectorAll('rect,circle,ellipse,text,path,line,polygon,polyline')].filter(e=>{
    const b=e.getBoundingClientRect();return b.width||b.height;
  }).map(e=>{
    const b=e.getBoundingClientRect(),s=getComputedStyle(e);let attrs={};
    for(const name of ['x','y','x1','y1','x2','y2','width','height','r','rx','ry','cx','cy','d','points','transform','font-size'])if(e.hasAttribute(name))attrs[name]=e.getAttribute(name);
    return {tag:e.localName,text:e.localName==='text'?e.textContent:'',attrs,fill:s.fill,stroke:s.stroke,font:e.localName==='text'?s.fontFamily:null,
            box:[b.x-bounds.x,b.y-bounds.y,b.width,b.height].map(round)};
  });
  return {viewBox:root.getAttribute('viewBox'),size:[bounds.width,bounds.height].map(round),objects};
}"""


def measure(page,id,lang,theme,tag=None):
    navigate(page,id,lang,True)
    page.evaluate("theme=>document.documentElement.dataset.theme=theme",theme)
    fig=page.locator('#tutorial-content svg.graph-artboard-view');expect(fig).to_have_count(1,timeout=10000)
    value=fig.evaluate(MEASURE)
    if tag:screenshot(page,tag,'#tutorial-content')
    return value


def compare(a,b,tolerance=1.0):
    assert a['viewBox']==b['viewBox']
    assert all(abs(x-y)<=tolerance for x,y in zip(a['size'],b['size'])),(a['size'],b['size'])
    assert len(a['objects'])==len(b['objects'])
    for x,y in zip(a['objects'],b['objects']):
        assert {k:v for k,v in x.items() if k!='box'}=={k:v for k,v in y.items() if k!='box'},(x,y)
        assert all(abs(p-q)<=tolerance for p,q in zip(x['box'],y['box'])),(x,y)


def classify_square():
    # The conservative planner's gate must agree with this measured pair.
    source='''import fs from 'node:fs';
      import {classifyArtboardReaderCompatibility} from './tools/tutorial-artboard-compatibility.mjs';
      const {before,after}=JSON.parse(fs.readFileSync(0,'utf8'));
      process.stdout.write(JSON.stringify(classifyArtboardReaderCompatibility(before,after)));'''
    result=json.loads(subprocess.check_output(['node','--input-type=module','-e',source],cwd=ROOT,
                          input=json.dumps(dict(before=kmp(False),after=kmp(True))),text=True))
    assert result['status']=='legacy-safe-candidate',result
    return result


def exercise(browser,old_base,current_base,width,lang):
    f=TestRPC();result={'width':width,'language':lang,'oldRef':OLD,'currentRef':CURRENT}
    old_ctx,old,old_errors=mount(browser,old_base,'old-loaded',f,width,lang)
    new_ctx,new,new_errors=mount(browser,current_base,'current',f,width,lang)
    reopened_ctx=None
    try:
        assert list_route(old,len(IDS))==sorted(IDS) and list_route(new,len(IDS))==sorted(IDS)
        assert f.pulls('old-loaded')==[1] and f.pulls('current')==[1]
        result['kmp']={}
        result['kmpClassifier']=classify_square()
        for theme in ('light','dark'):
            a=measure(old,KMP,lang,theme,f'{width}-old-kmp-before-{theme}')
            b=measure(new,KMP,lang,theme,f'{width}-current-kmp-before-{theme}')
            assert a['viewBox']=='0 0 560 560' and b['viewBox']=='0 0 560 560'
            compare(a,b);result['kmp'][theme]={'oldBefore':a,'currentBefore':b}
        # Backend has changed, but hash navigation within the loaded old tab
        # uses its existing validated topics and issues no get_tutorials.
        f.after=True
        navigate(old,'height-50',lang,True)
        expect(old.locator('#tutorial-content')).to_contain_text('INITIAL-SAFE-height-50')
        assert f.pulls('old-loaded')==[1]
        result['loadedOldBeforeReload']={'rendered':'INITIAL-SAFE-height-50','get_tutorials':f.pulls('old-loaded')}
        old.reload(wait_until='domcontentloaded');new.reload(wait_until='domcontentloaded')
        expect(old.locator('#tutorial-message')).to_contain_text('Tutorial not found' if lang=='en' else 'Хичээл олдсонгүй',timeout=20000)
        assert list_route(old,len(OLD_VALID))==sorted(OLD_VALID)
        assert list_route(new,len(IDS))==sorted(IDS)
        assert f.pulls('old-loaded')==[1,2] and f.pulls('current')==[1,2]
        result['oldReloadedCards']=cards(old);result['currentReloadedCards']=cards(new)
        # A completely fresh old client reopening the deep link independently
        # gets the same revision-2 payload and filters the same whole lesson.
        reopened_ctx,reopened,reopened_errors=mount(browser,old_base,'old-reopened',f,width,lang,'#tutorial/height-50')
        expect(reopened.locator('#tutorial-message')).to_contain_text('Tutorial not found' if lang=='en' else 'Хичээл олдсонгүй',timeout=20000)
        expect(reopened.locator('#tutorial-reader')).to_be_hidden()
        assert list_route(reopened,len(OLD_VALID))==sorted(OLD_VALID) and f.pulls('old-reopened')==[2]
        result['oldReopenedCards']=cards(reopened);assert not reopened_errors,reopened_errors
        reopened_ctx.close();reopened_ctx=None
        for theme in ('light','dark'):
            a=measure(old,KMP,lang,theme,f'{width}-old-kmp-after-{theme}')
            b=measure(new,KMP,lang,theme,f'{width}-current-kmp-after-{theme}')
            earlier=result['kmp'][theme];compare(earlier['oldBefore'],a);compare(earlier['currentBefore'],b);compare(a,b)
            earlier.update(oldAfter=a,currentAfter=b)
            hashes=[hashlib.sha256((OUT/f'{width}-{ref}-kmp-{phase}-{theme}.png').read_bytes()).hexdigest()
                    for ref in ('old','current') for phase in ('before','after')]
            assert len(set(hashes))==1,hashes
            earlier['allFourScreenshotSha256']=hashes[0]
        result['diagrams']={}
        for id,height in HEIGHTS.items():
            if id in OLD_VALID:
                a=measure(old,id,lang,'light');b=measure(new,id,lang,'light');compare(a,b)
                assert a['viewBox']==f'0 0 800 {800*height//100}'
                result['diagrams'][id]={'old':a,'current':b,'result':'parity'}
            else:
                navigate(old,id,lang,False)
                b=measure(new,id,lang,'light')
                assert math.isclose(b['size'][1]/b['size'][0],height/100,abs_tol=.002)
                assert b['viewBox']==f'0 0 800 {800*height/100:g}'
                result['diagrams'][id]={'old':'whole lesson excluded','current':b}
        navigate(old,'height-50',lang,False);screenshot(old,f'{width}-old-height50-not-found','#tutorial-browser')
        navigate(new,'height-50',lang,True);screenshot(new,f'{width}-current-height50','#tutorial-content')
        navigate(old,EN_ONLY,lang,False);navigate(new,EN_ONLY,lang,True)
        result['englishOnlyFormat']={'old':'whole bilingual lesson excluded','current':'visible'}
        navigate(old,LAYER,lang,True);navigate(new,LAYER,lang,True)
        expect(old.locator('#tutorial-content svg text').filter(has_text=HIDDEN)).to_be_visible()
        expect(new.locator('#tutorial-content svg text').filter(has_text=HIDDEN)).to_have_count(0)
        expect(old.locator('#tutorial-content svg text').filter(has_text=VISIBLE)).to_be_visible()
        expect(new.locator('#tutorial-content svg text').filter(has_text=VISIBLE)).to_be_visible()
        result['hiddenLayer']={'oldHiddenMarkerVisible':True,'currentHiddenMarkerVisible':False}
        screenshot(old,f'{width}-old-hidden-layer','#tutorial-content');screenshot(new,f'{width}-current-hidden-layer','#tutorial-content')
        navigate(old,TABLE,lang,True);navigate(new,TABLE,lang,True)
        expect(old.locator('#tutorial-content svg.graph-artboard-view')).to_have_count(1)
        expect(old.locator('#tutorial-content .tutorial-table-wrap table')).to_have_count(0)
        semantic_table=new.locator('#tutorial-content .tutorial-table-wrap table');expect(semantic_table).to_have_count(1)
        expect(semantic_table.locator('th')).to_have_text(['Header One','Header Two'])
        expect(semantic_table.locator('td')).to_have_text(['Row A','11','Row B','22'])
        result['semanticTable']={'old':'vector SVG fallback','current':'semantic HTML table'}
        screenshot(old,f'{width}-old-semantic-table','#tutorial-content');screenshot(new,f'{width}-current-semantic-table','#tutorial-content')
        result['publicRPCs']=[r for r in f.requests if r['name']=='get_tutorials']
        assert old.evaluate('document.documentElement.scrollWidth<=innerWidth') and new.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not old_errors and not new_errors,(old_errors,new_errors)
        print(f'PASS {width}px {lang}: old cached tab vs reloaded/reopened old, whole lesson validation, hidden layer visible only in v150, SVG/semantic table mismatch, 100/200 and exact 560×560 KMP parity',flush=True)
        return result
    finally:
        if reopened_ctx:reopened_ctx.close()
        old_ctx.close();new_ctx.close()

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    assets=[GitAssets(OLD),GitAssets(CURRENT)]
    servers=[ThreadingHTTPServer(('127.0.0.1',0),partial(AssetsHandler,assets=a)) for a in assets]
    for server in servers:Thread(target=server.serve_forever,daemon=True).start()
    bases=[f'http://127.0.0.1:{s.server_port}' for s in servers]
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            reports=[]
            for width,lang in [(1280,'mn'),(390,'en')]:
                reports.append(exercise(browser,*bases,width,lang));(OUT/'synthetic-reader-proof.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')
            for a in assets:assert {'index.html','app.js','tutorials.js','tutorial-model.js','tutorial-block-renderer.js'}<=a.served
            browser.close()
    finally:
        for s in servers:s.shutdown();s.server_close()
        for a in assets:a.close()
