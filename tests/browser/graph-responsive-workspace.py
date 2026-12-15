"""Graph Studio view bar, toolbar, canvas and dialogs at narrow breakpoints."""
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
serve=runpy.run_path(str(HERE/'design_golden.py'))['serve']


def bounds(locator):
    return locator.bounding_box()


with serve(ROOT) as origin,sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for language,theme in [('mn','dark'),('en','light')]:
        canvas_height={}
        for width,height in [(320,568),(375,812),(390,844),(412,860),(700,900),(701,900),(844,390),(1100,900),(1101,900)]:
            touch=width<600 or height<500
            context=browser.new_context(viewport={'width':width,'height':height},is_mobile=touch,has_touch=touch,color_scheme=theme)
            context.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={};') if r.request.url.startswith(origin+'/config.js?') else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            context.add_init_script(f"localStorage.setItem('erdene:site-language','{language}');")
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(origin+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
            expect(page.locator('html')).to_have_attribute('lang',language)
            drawing=page.locator('.gs-document:not([hidden]) .gs-drawing')
            expect(drawing).to_be_visible()
            viewport=page.evaluate('({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth})')
            assert viewport['w']==width and viewport['scroll']==width,viewport
            view=page.locator('.gs-document:not([hidden]) .gs-viewbar')
            assert view.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,language)
            controls=view.locator('.gs-inspector-toggle')
            button=bounds(controls)
            assert button['x']>=0 and button['x']+button['width']<=width,(width,language,button)
            for tool in ['node','edge','connector']:
                control=page.locator(f'.gs-document:not([hidden]) [data-mode-tool="{tool}"]')
                icon=control.locator('svg')
                expect(icon).to_be_visible()
                assert bounds(icon)['width']>=15,(width,tool,language)
                assert control.get_attribute('aria-label') and control.get_attribute('title')
                if touch:
                    assert bounds(control)['height']>=44,(width,tool,language)
            canvas=bounds(drawing)
            canvas_height[width]=canvas['height']
            if (width,height)==(844,390):
                assert canvas['height']>=170 and canvas['y']+canvas['height']<=height+1,canvas
            if width<=412 or (width,height)==(844,390):
                for tool in ['node','edge','connector']:
                    page.locator(f'.gs-document:not([hidden]) [data-mode-tool="{tool}"]').click()
                    expect(view.locator('.gs-contextual-options')).to_have_attribute('data-active-tool',tool)
                    assert view.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,language,tool)
                    rect=bounds(controls)
                    assert rect['x']+rect['width']<=width and rect['y']+rect['height']<=height+1,(width,language,tool,rect)
            if width<=412:
                menu=page.locator('#gs-file-menu-toggle')
                menu.click()
                panel=page.locator('#gs-file-menu .gs-file-actions')
                expect(panel).to_be_visible()
                pop=bounds(panel)
                assert pop['x']>=0 and pop['x']+pop['width']<=width,(width,language,pop)
                menu.click()
                page.locator('#gs-tab-new').click()
                dialog=page.locator('#gs-template-dialog')
                expect(dialog).to_be_visible()
                height_input=page.locator('#gs-new-height')
                expect(height_input).to_be_focused()
                assert dialog.evaluate('d=>d.scrollLeft===0 && d.scrollWidth<=d.clientWidth+1'),(width,language)
                for field in dialog.locator('.gs-new-controls label').all():
                    box=bounds(field)
                    pane=bounds(dialog)
                    assert box['x']>=pane['x'] and box['x']+box['width']<=pane['x']+pane['width'],(width,language,box,pane)
                page.keyboard.press('Escape')
                expect(dialog).to_be_hidden()
            assert not errors,errors
            print(f'PASS {width}x{height} {language} {theme}: {canvas["height"]:.1f}px drawing')
            context.close()
        assert abs(canvas_height[700]-canvas_height[701])<100,canvas_height
        assert abs(canvas_height[1100]-canvas_height[1101])<100,canvas_height
    browser.close()
