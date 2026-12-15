"""21 Studio presets, focus, undo and persisted colors via the real editor."""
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
        page.add_init_script(f'if(!localStorage[{json.dumps(key)}])localStorage[{json.dumps(key)}]={json.dumps(json.dumps(doc))};localStorage.setItem("erdene:site-language",{json.dumps(lang)});')
        page.goto(origin+'/graph-studio.html?workspace='+slot,wait_until='domcontentloaded')
        view=page.locator('.gs-document:visible')
        view.locator('.gs-canvas [data-cell="0,0"] rect').click(position={'x':7,'y':7})
        if width<500: view.get_by_role('button',name='Тохиргооны самбар',exact=True).click()
        gallery=view.locator('[data-table-design-gallery]')
        expect(gallery).to_be_visible()
        gallery.locator('summary').click()
        expect(gallery.locator('button[data-table-design]')).to_have_count(22)
        swatch=gallery.locator('[data-table-design="dark-green"]')
        expect(swatch).to_have_attribute('aria-label','Dark · Green' if lang=='en' else 'Бараан · Ногоон')
        swatch.click();expect(swatch).to_have_attribute('aria-pressed','true');expect(swatch).to_be_focused()
        expect(view.locator('[data-table-header-fill="0"]')).to_have_count(1)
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
        page.close();print(f'{width}px {theme}/{lang}: designs, canvas/header fill, undo and reload passed',flush=True)
    b.close()
