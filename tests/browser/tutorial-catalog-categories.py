"""Aliases are one filter; exact titles and IDs lead without changing lesson URLs."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[2]
g=runpy.run_path(str(root/'tests/browser/graph-artboard-frames.py'))
golden=runpy.run_path(str(root/'tests/browser/design_golden.py'))
def row(id,title,en,category,order):
    return {'revision':1,'body':{'id':id,'title':title,'category':category,'levelKey':'beginner','order':order,'sections':[{'title':'Example','blocks':[{'type':'p','text':'Sample content'}]}],'translations':{'en':{'title':en,'sections':[{'title':'Example','blocks':[{'type':'p','text':'Sample content'}]}]}}}}
rows=[row('graph-intro','Графын удиртгал','Intro to shortest paths','Graphs',1),row('shortest-paths','Богино зам','Shortest paths','Граф',2),row('prefix-strings','Мөрийн угтвар','String prefixes','String',3),row('string-search','Мөр хайх','String search','Strings',4)]
with sync_playwright() as p,golden['serve'](root) as origin:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    page=b.new_page()
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=g['SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.testTutorials='+json.dumps(rows)+';localStorage.setItem("erdene:site-language","en");')
    page.goto(origin+'/#tutorials',wait_until='domcontentloaded')
    cats=page.locator('#tutorial-category');card=page.locator('.tutorial-card')
    expect(cats.locator('option')).to_have_count(3)
    expect(cats.locator('option[value=graphs]')).to_have_text('Graphs')
    expect(cats.locator('option[value=strings]')).to_have_text('Strings')
    cats.select_option('graphs');expect(card).to_have_count(2)
    page.locator('#tutorial-search').fill('shortest paths');expect(card).to_have_count(2)
    expect(card.first).to_have_attribute('href','#tutorial/shortest-paths')
    page.locator('#tutorial-search').fill('shortest-paths');expect(card.first).to_have_attribute('href','#tutorial/shortest-paths')
    page.locator('#tutorial-search').fill('')
    page.locator('#site-language-toggle').click()
    expect(page.locator('html')).to_have_attribute('lang','mn')
    expect(cats).to_have_value('graphs');expect(cats.locator('option[value=graphs]')).to_have_text('Граф')
    cats.select_option('strings');expect(card).to_have_count(2)
    page.goto(origin+'/#tutorial/prefix-strings');expect(page.locator('#tutorial-title')).to_have_text('Мөрийн угтвар')
    b.close()
print('Tutorial aliases, exact-match ranking, locale, and existing lesson URLs passed')
