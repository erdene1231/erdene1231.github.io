import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const theme = read('theme.css').match(/html\[data-theme=dark\]\s*\{([^}]+)\}/)[1];
const board = read('graph-studio.css').match(/\.gs-page,\.gs-dialog\s*\{([^}]+)\}/)[1];
function hex(block, name) {
  const match = block.match(new RegExp('--' + name + ':\\s*(#[0-9a-f]{6})(?=[;\\s])', 'i'));
  assert.ok(match, 'Missing palette color: ' + name);
  return match[1];
}
function luminance(value) {
  const c = value.slice(1).match(/../g).map(h => parseInt(h,16) / 255)
    .map(n => n <= 0.04045 ? n/12.92 : ((n+0.055)/1.055)**2.4);
  return c[0]*0.2126 + c[1]*0.7152 + c[2]*0.0722;
}
function contrast(a, b) {
  const [lo, hi] = [a, b].map(name => luminance(hex(theme, name))).sort((x,y) => x-y);
  return (hi+0.05)/(lo+0.05);
}

test('shared dark workspace colors match the standalone Graph Studio reference', () => {
  for (const [site, studio] of Object.entries({
    paper:'gs-bg', 'dark-surface':'gs-panel', line:'gs-line', ink:'gs-ink', muted:'gs-dim', green:'gs-accent'
  })) assert.equal(hex(theme, site), hex(board, studio), site);
});

test('dark text, placeholder, primary actions, focus and control boundaries stay readable', () => {
  for (const [a,b,minimum] of [
    ['ink','dark-surface',4.5], ['muted','dark-surface',4.5], ['dark-placeholder','dark-control',4.5],
    ['on-accent','green',4.5], ['on-accent','accent-hover',4.5], ['green','dark-raised',3],
    ['dark-control-line','dark-control',3],
  ]) assert.ok(contrast(a,b) >= minimum, a + ' vs ' + b);
});
