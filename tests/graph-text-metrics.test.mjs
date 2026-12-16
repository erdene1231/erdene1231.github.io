import test from 'node:test';
import assert from 'node:assert/strict';
import {edgeWeightMetrics,vertexNoteMetrics} from '../graph-text-metrics.js';

test('weights follow endpoint geometry above a readable size floor and an asymmetric edge stays balanced',()=>{
  assert.deepEqual(edgeWeightMetrics({}, {}, {},16),{size:16,dy:-8});
  assert.equal(edgeWeightMetrics({}, {size:72}, {size:72},16).size,32);
  assert.equal(edgeWeightMetrics({}, {size:36}, {size:144},16).size,32);
  assert.ok(edgeWeightMetrics({}, {size:8}, {size:8},16).size>=12);
  assert.equal(edgeWeightMetrics({}, {form:'frame',size:160,height:160},{size:36},16).size,16);
  assert.ok(edgeWeightMetrics({}, {size:72},{size:72},16).dy<-8);
});

test('vertex notes follow rectangular and circular geometry; authored sizes and placements win',()=>{
  assert.deepEqual(vertexNoteMetrics({},14),{size:14,dy:-35});
  assert.equal(vertexNoteMetrics({form:'rect',size:144,height:36},14).size,28);
  assert.ok(vertexNoteMetrics({size:100,annotationSize:40}).dy<-70);
  assert.ok(vertexNoteMetrics({size:72},14).dy<-35);
  assert.deepEqual(vertexNoteMetrics({size:72,annotationSize:8,annotationDy:20},14),{size:8,dy:20});
  assert.deepEqual(edgeWeightMetrics({labelSize:8,labelDy:4},{size:144},{size:144},16),{size:8,dy:4});
});
