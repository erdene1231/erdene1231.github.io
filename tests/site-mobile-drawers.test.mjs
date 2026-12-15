import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const src = await readFile(new URL('../site-mobile-drawers.js', import.meta.url), 'utf8');
const {edgeSwipe,eligibleSwipeOrigin,setupMobileDrawers} = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const start = {x:100,y:100};
test('dominant horizontal gestures in either direction', () => {
  assert.equal(edgeSwipe(start,{clientX:156,clientY:106}),'right');
  assert.equal(edgeSwipe(start,{clientX:30,clientY:130}),'left');
  assert.equal(edgeSwipe(start,{clientX:155,clientY:100}),null);
  assert.equal(edgeSwipe(start,{clientX:170,clientY:150}),null);
  assert.equal(edgeSwipe(start,{clientX:108,clientY:210}),null);
});
test('editable targets and horizontally scrolling ancestors are excluded', () => {
  const body={};
  const win={document:{body},getComputedStyle:n=>({overflowX:n.overflow ?? 'visible'})};
  const text={closest:s=>s.includes('textarea') ? text : null,parentElement:body};
  assert.equal(eligibleSwipeOrigin(text,win),false);
  const scroll={scrollWidth:410,clientWidth:300,overflow:'auto',parentElement:body};
  const child={closest:()=>null,parentElement:scroll};
  assert.equal(eligibleSwipeOrigin(child,win),false);
  scroll.scrollWidth=300;
  assert.equal(eligibleSwipeOrigin(child,win),true);
});
test('missing existing elements makes enhancement a no-op', () => {
  assert.equal(setupMobileDrawers({menu:null,detail:null,win:{},doc:{}}),undefined);
});
