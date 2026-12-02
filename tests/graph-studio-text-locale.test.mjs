import test from 'node:test';
import assert from 'node:assert/strict';
import {graphLocale,graphPatterns} from '../site-locale-graph.js';

const translate=text=>{
  if(Object.hasOwn(graphLocale,text))return graphLocale[text];
  for(const [pattern,replacement] of graphPatterns)if(pattern.test(text)){const out=text.replace(pattern,replacement);if(out!==text)return out;}
  return text;
};

test('color HEX and reset labels translate from their known parts',()=>{
  assert.equal(translate('Бичгийн өнгө HEX'),'Text color HEX');
  assert.equal(translate('Дүүргэлтийн өнгө анхны өнгө'),'Reset fill color');
});
test('text and size controls translate per text kind',()=>{
  assert.equal(translate('Оройн утга · бичвэр'),'Vertex value text');
  assert.equal(translate('Оройн утга · үсгийн хэмжээ'),'Vertex value font size');
  assert.equal(translate('Бичвэр ба хэмжээ'),'Text and size');
});
test('labels with an unknown part are left whole instead of half-translated',()=>{
  assert.equal(translate('Тодорхойгүй зүйл анхны өнгө'),'Тодорхойгүй зүйл анхны өнгө');
  assert.equal(translate('Тодорхойгүй зүйл HEX'),'Тодорхойгүй зүйл HEX');
});
