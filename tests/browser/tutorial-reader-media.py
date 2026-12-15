"""Native lesson copy controls, formula rendering and protected graph footer."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
g=runpy.run_path(str(HERE/'graph-artboard-frames.py'))
golden=runpy.run_path(str(HERE/'design_golden.py'))
row,graph=g['fixture']()
code='int main() {\n\treturn 0;\n}\n'+'// '+('long_code_'*40)+'\n'
long_math=r'\underbrace{'+r'x_1+x_2+'*25+r'x_3}_{\text{long example}}'
blocks=[
 {'type':'p','text':'This is a long reading line with inline $x_1$ notation. '*8},
 {'type':'code','language':'C++17','text':code},
 {'type':'code','language':'Input','text':'1\n8 3\n'},
 {'type':'code','language':'Output','text':'42\n'},
 {'type':'math','tex':long_math},graph,
 {'type':'table','headers':['Key','Value'],'rows':[['Root','1'],['Leaf','2']]},
]
row['body']['sections'][0]['blocks']=blocks
row['body']['translations']['en']['sections'][0]['blocks']=blocks

with sync_playwright() as p,golden['serve'](ROOT) as origin:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width,theme,lang in [(1440,'dark','mn'),(834,'light','en'),(390,'dark','en'),(390,'light','mn')]:
        page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme,has_touch=width<600)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=g['SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.testTutorials='+json.dumps([row])+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');Object.defineProperty(navigator,"clipboard",{value:{writeText:async s=>{if(window.failCopy)throw Error("fixture refused");window.exactCopy=s;}}});')
        page.goto(origin+'/#tutorial/'+row['body']['id'],wait_until='domcontentloaded')
        copy_link=page.locator('#tutorial-copy-link')
        expect(copy_link.locator('svg')).to_be_visible()
        expect(copy_link).to_have_attribute('aria-label','Copy link' if lang=='en' else 'Холбоос хуулах')
        copy_link.click();expect(copy_link).to_have_attribute('data-copied','')
        assert page.evaluate('window.exactCopy')==page.url
        article=page.locator('#tutorial-content')
        helper=article.locator('.tutorial-code .lesson-icon-button')
        expect(helper).to_be_visible()
        assert helper.inner_text()==''
        helper.click();expect(helper).to_have_attribute('data-copied','')
        assert page.evaluate('window.exactCopy')==code
        sample=article.locator('.sample-input .sample-copy')
        sample.click();expect(sample).to_have_attribute('data-copied','')
        assert page.evaluate('window.exactCopy')=='1\n8 3\n'
        page.evaluate('window.failCopy=true');sample.click()
        expect(article.locator('.sample-input [role=status]')).to_have_attribute('data-error','')
        assert article.locator('.tutorial-code pre').evaluate('e=>e.scrollWidth>e.clientWidth')
        assert article.locator('section>p').first.evaluate("e=>getComputedStyle(e).maxInlineSize!=='none' && e.getBoundingClientRect().width<=e.parentElement.getBoundingClientRect().width")
        expect(article.locator('.tutorial-math mjx-container[display=true]')).to_have_count(1,timeout=15000)
        expect(article.locator('mjx-merror')).to_have_count(0)
        frame=article.locator('.tutorial-diagram.lesson-visual-frame')
        play=frame.locator('.tutorial-graph-play')
        expect(play.locator('svg')).to_be_visible()
        assert play.evaluate("""b=>{
            const f=b.closest('figure'),v=f.querySelector('.graph-artboard-view,.diagram-graph'),r=b.getBoundingClientRect(),a=f.getBoundingClientRect(),g=v.getBoundingClientRect();
            return r.top>=g.bottom-.5 && r.bottom<=a.bottom && a.right-r.right<18;
        }""")
        expect(article.locator('.lesson-visual-frame>.tutorial-table-wrap+.tutorial-graph-action .tutorial-graph-play')).to_be_visible()
        page.evaluate('window.open=()=>null')
        play.click()
        expect(frame.locator('.tutorial-graph-action a')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.evaluate('window.testTutorials[0].body.sections[0].blocks[5]')==graph
        page.locator('#tutorial-language').select_option('mn' if lang=='en' else 'en')
        expect(article).to_have_attribute('lang','mn' if lang=='en' else 'en')
        page.locator('#site-language').select_option('mn' if lang=='en' else 'en')
        page.locator('#site-language').select_option(lang)
        expect(article).to_have_attribute('lang','mn' if lang=='en' else 'en')
        assert not errors,errors
        print(f'PASS {width}px {theme} {lang}: exact code and sample copy, MathJax, graph/footer bounds, language separation',flush=True)
        page.close()
    browser.close()
