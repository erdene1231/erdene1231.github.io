import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const src = await readFile(new URL('../site-menu.js', import.meta.url), 'utf8');
const {setupSiteMenu} = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const create = () => {
  const handlers = new Map(), attrs = new Map();
  const current = {getBoundingClientRect: () => ({top:100,bottom:124})};
  const nav = {
    contains: x => x === current,
    getBoundingClientRect: () => ({top:0,bottom:100}),
    querySelector: () => current,
    scrollTop: 0
  };
  current.closest = () => current;
  const doc = {activeElement: current, addEventListener: (k,f) => handlers.set(k,f)};
  const trigger = {setAttribute:(k,v)=>attrs.set(k,v), focus: () => { doc.activeElement = trigger; }};
  const menu = {
    open: true,
    contains: x => x === current || x === trigger,
    querySelector: q => q === 'summary' ? trigger : nav,
    addEventListener: (k,f) => handlers.set(k,f),
  };
  let lang = 'en';
  const update = setupSiteMenu(menu,{doc,siteText:(mn,en)=>lang === 'en' ? en : mn});
  return {menu,nav,current,doc,trigger,handlers,attrs,localize: v => {lang=v;update();}};
};

test('current route scrolls into view without changing focus; Escape restores trigger', () => {
  const s = create();
  s.handlers.get('toggle')();
  assert.equal(s.nav.scrollTop,24);
  assert.equal(s.doc.activeElement,s.current);
  let blocked = false;
  s.handlers.get('keydown')({key:'Escape',preventDefault(){blocked=true;}});
  assert.ok(blocked);
  assert.equal(s.menu.open,false);
  assert.equal(s.doc.activeElement,s.trigger);
});

test('modified and right clicks preserve native link behavior', () => {
  for (const modifier of ['altKey','metaKey','ctrlKey','shiftKey']) {
    const s=create();
    s.handlers.get('click')({target:s.current,button:0,[modifier]:true});
    assert.equal(s.menu.open,true);
  }
  const s=create();
  s.handlers.get('click')({target:s.current,button:2});
  assert.equal(s.menu.open,true);
  s.handlers.get('click')({target:s.current,button:0});
  assert.equal(s.menu.open,false);
});

test('outside click can dismiss without stealing focus; label follows language', () => {
  const s=create();
  const outside={};
  s.doc.activeElement=outside;
  s.handlers.get('keydown')({key:'Escape'});
  assert.equal(s.menu.open,true);
  s.handlers.get('click')({target:outside,button:0});
  assert.equal(s.menu.open,false);
  assert.equal(s.doc.activeElement,outside);
  assert.equal(s.attrs.get('aria-label'),'Site menu');
  s.localize('mn');
  assert.equal(s.attrs.get('aria-label'),'Сайтын цэс');
});
