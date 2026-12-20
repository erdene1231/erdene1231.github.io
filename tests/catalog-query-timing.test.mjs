import test from 'node:test';
import assert from 'node:assert/strict';
import {bindCatalogQuery} from '../catalog.js';

test('search commits once per pause, and clearing or closing drops stale requests',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const input=new EventTarget();input.value='';
 const applied=[],query=bindCatalogQuery(input,()=>applied.push(query.value));
 const type=value=>{input.value=value;input.dispatchEvent(new Event('input'));};
 type('a');t.mock.timers.tick(350);type('ab');t.mock.timers.tick(499);
 assert.equal(query.value,'');assert.deepEqual(applied,[]);
 t.mock.timers.tick(1);assert.deepEqual(applied,['ab']);
 type('ab');t.mock.timers.tick(500);assert.deepEqual(applied,['ab']);
 type('abc');type('ab');t.mock.timers.tick(500);assert.deepEqual(applied,['ab']);
 type('abc');input.value='';query.reset();t.mock.timers.tick(500);
 assert.equal(query.value,'');assert.deepEqual(applied,['ab']);
 type('next');query.destroy();t.mock.timers.tick(500);type('after close');t.mock.timers.tick(500);
 assert.deepEqual(applied,['ab']);
});

test('search waits until text composition completes before starting the 500 ms pause',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const input=new EventTarget();input.value='';const applied=[];
 const query=bindCatalogQuery(input,()=>applied.push(query.value));
 input.value='so';input.dispatchEvent(new Event('input'));t.mock.timers.tick(490);
 input.dispatchEvent(new Event('compositionstart'));
 input.value='сон';input.dispatchEvent(new Event('input'));t.mock.timers.tick(1000);
 assert.deepEqual(applied,[]);
 input.value='сонгох';input.dispatchEvent(new Event('compositionend'));
 input.dispatchEvent(new Event('input'));t.mock.timers.tick(499);assert.deepEqual(applied,[]);
 t.mock.timers.tick(1);assert.deepEqual(applied,['сонгох']);query.destroy();
});
