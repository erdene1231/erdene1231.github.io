"""24 Studio presets, focus, undo and persisted colors via the real editor."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
from design_golden import serve
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
F=runpy.run_path(str(HERE/'graph-table-cell-inspector.py'))
slot='bad2bccf-04d0-4ce4-816a-5ea4aa610a6d'
key='erdene.graph-studio.v2.workspace.'+slot
doc=F['DOC']
with sync_playwright() as p,serve(ROOT) as origin:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width,theme,lang in [(1320,'light','en'),(390,'dark','mn')]:
        page=b.new_page(viewport={'width':width,'height':900},color_scheme=theme,has_touch=width<500)
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script(f'if(!localStorage[{json.dumps(key)}])localStorage[{json.dumps(key)}]={json.dumps(json.dumps(doc))};localStorage.setItem("erdene:site-language",{json.dumps(lang)});localStorage.setItem("erdene-club:theme",{json.dumps(theme)});')
        page.goto(origin+'/graph-studio.html?workspace='+slot,wait_until='domcontentloaded')
        view=page.locator('.gs-document:visible')
        view.locator('.gs-canvas [data-cell="0,0"] rect').click(position={'x':7,'y':7})
        if width<500: view.get_by_role('button',name='Тохиргооны самбар',exact=True).click()
        gallery=view.locator('[data-table-design-gallery]')
        expect(gallery).to_be_visible()
        gallery.locator('summary').click()
        expect(gallery.locator('button[data-table-design]')).to_have_count(25)
        grid=gallery.locator('[data-table-design="diagram-blue"]')
        expect(grid).to_have_attribute('aria-label','Grid diagram' if lang=='en' else 'Хүснэгтэн диаграмм')
        grid.click()
        expect(grid).to_have_attribute('aria-pressed','true')
        expect(view.locator('[data-table-header-fill="0"]')).to_have_css('fill','rgb(229, 237, 246)' if theme=='light' else 'rgb(37, 54, 74)')
        view.locator('.gs-canvas').press('Control+z')
        assert 'cellColors' not in page.evaluate("k=>JSON.parse(localStorage[k]).shapes[0]",key)
        if not gallery.evaluate('e=>e.open'):gallery.locator('summary').click()
        swatch=gallery.locator('[data-table-design="information-slate"]')
        expect(swatch).to_have_attribute('aria-label','Information table' if lang=='en' else 'Мэдээллийн хүснэгт')
        swatch.click();expect(swatch).to_have_attribute('aria-pressed','true');expect(swatch).to_be_focused()
        head=view.locator('[data-table-header-fill="0"]')
        expect(head).to_have_count(1)
        expect(swatch.locator('[data-palette-mode]')).to_have_count(2)
        expect(view.locator('[data-table-row-rule]')).to_have_count(12)
        expect(head).to_have_css('stroke','none')
        before=head.evaluate('e=>getComputedStyle(e).fill')
        assert before==('rgb(241, 244, 247)' if theme=='light' else 'rgb(32, 44, 58)')
        original_doc=page.evaluate("k=>localStorage[k]",key)
        if width<500:
            # The mobile inspector overlays the board, but the toolbar toggle
            # is the same live event path as desktop.
            page.locator('#theme-toggle').evaluate('e=>e.click()')
        else:
            page.locator('#theme-toggle').click()
        expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='light' else 'light')
        assert head.evaluate('e=>getComputedStyle(e).fill')!=before
        assert page.evaluate("k=>localStorage[k]",key)==original_doc
        page.locator('#theme-toggle').evaluate('e=>e.click()')
        assert head.evaluate('e=>getComputedStyle(e).fill')==before
        stored=page.evaluate("k=>JSON.parse(localStorage[k]).shapes[0]",key)
        assert stored['rows']==F['SHAPE']['rows'] and stored['colLabels']==F['SHAPE']['colLabels']
        assert len(stored['cellColors'])==9
        assert stored['merges']==F['SHAPE']['merges']
        view.locator('.gs-canvas').press('Control+z')
        assert 'cellColors' not in page.evaluate("k=>JSON.parse(localStorage[k]).shapes[0]",key)
        view.locator('.gs-canvas').press('Control+Shift+z')
        assert page.evaluate("k=>JSON.parse(localStorage[k]).shapes[0]",key)==stored
        page.reload(wait_until='domcontentloaded')
        expect(view.locator('[data-table-header-fill="0"]')).to_have_count(1)
        assert page.evaluate("k=>JSON.parse(localStorage[k]).shapes[0]",key)==stored
        view.locator('.gs-canvas [data-cell="0,0"] rect').click(position={'x':7,'y':7})
        if width<500: view.get_by_role('button',name='Тохиргооны самбар',exact=True).click()
        expect(gallery).to_be_visible()
        if not gallery.evaluate('e=>e.open'): gallery.locator('summary').click()
        inverse=gallery.locator('[data-table-design="inverse-mono"]')
        expect(inverse).to_have_attribute('aria-label','Black ↔ White' if lang=='en' else 'Хар ↔ Цагаан')
        inverse.click()
        expect(inverse).to_have_attribute('aria-pressed','true')
        cell_rects=view.locator('.gs-canvas g[data-cell] > rect, .gs-canvas [data-table-header-fill]')
        cell_labels=view.locator('.gs-canvas [data-cell-text], .gs-canvas [data-col-label]')
        contents=page.evaluate("k=>localStorage[k]",key)
        for mode in ('light','dark'):
            if page.locator('html').get_attribute('data-theme')!=mode: page.locator('#theme-toggle').evaluate('e=>e.click()')
            fill='rgb(0, 0, 0)' if mode=='light' else 'rgb(255, 255, 255)'
            ink='rgb(255, 255, 255)' if mode=='light' else 'rgb(0, 0, 0)'
            assert cell_rects.count()==12 and set(cell_rects.evaluate_all('ns=>ns.map(e=>getComputedStyle(e).fill)'))=={fill}
            assert cell_labels.count()==11 and set(cell_labels.evaluate_all('ns=>ns.map(e=>getComputedStyle(e).fill)'))=={ink}
            assert page.evaluate("k=>localStorage[k]",key)==contents
        page.reload(wait_until='domcontentloaded')
        expect(view.locator('[data-table-header-fill="0"]')).to_have_count(1)
        assert page.evaluate("k=>localStorage[k]",key)==contents
        page.close();print(f'{width}px {theme}/{lang}: designs, canvas/header fill, undo and reload passed',flush=True)
    b.close()
