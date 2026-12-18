import test from 'node:test';
import assert from 'node:assert/strict';
import {effectiveTypographySize,fontSizeDisplay,showFontSize} from '../graph-studio-typography.js';
import {dataAutoFontSizes,drawDataShape} from '../graph-data-shapes.js';
import {newShape} from '../graph-shapes.js';

test('uses effective sizes and compares them before rounding display values',()=>{
  const auto={item:{},field:'labelSize',autoSize:14.26};
  const manual={...auto,item:{labelSize:14.26}};
  const source=[auto,manual], saved=structuredClone(source);
  assert.deepEqual(fontSizeDisplay(source.map(effectiveTypographySize)),{value:'14.3',mixed:false});
  assert.deepEqual(fontSizeDisplay([14.26,14.27]),{value:'',mixed:true});
  assert.deepEqual(fontSizeDisplay([14,14]),{value:'14',mixed:false});
  assert.deepEqual(fontSizeDisplay([]),{value:'',mixed:false});
  assert.deepEqual(source,saved);
});

test('font input shows a size, Mixed, and then an empty unselected state',()=>{
  const attrs=new Map(), events=[];
  const input={setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),dispatchEvent:e=>events.push(e.type)};
  showFontSize(input,[12.98]);assert.equal(input.value,'13');assert.equal(input.placeholder,'');
  showFontSize(input,[14,18]);assert.equal(input.value,'');assert.ok(input.placeholder);assert.ok(attrs.has('aria-description'));
  showFontSize(input,[]);assert.equal(input.value,'');assert.equal(input.placeholder,'');assert.ok(!attrs.has('aria-description'));
  assert.deepEqual(events,Array(3).fill('studio-size-sync'));
});

test('default chart and table font sizes match the rendered SVG before zoom',()=>{
  const frames=[{x:0,y:0,w:635,h:417,scale:.58},{x:80,y:40,w:420,h:600,scale:1.5}];
  const svg=(tag,attrs={})=>({tag,attrs,children:[],append(...items){this.children.push(...items)},querySelector:()=>null,setAttribute(k,v){this.attrs[k]=v}});
  const walk=node=>[node,...node.children.flatMap(walk)];
  const data=type=>newShape(type,{x:60,y:50},{x:10,y:7});
  const table={...data('table'),rowHeights:[1,2,3],columnWidths:[1,3,2],merges:[[0,0,1,2]],colLabels:['long column header','B','C']};
  for(const frame of frames)for(const shape of [table,data('table'),data('pie'),data('bar')]){
    const root=svg('g'),auto=dataAutoFontSizes(shape,frame);
    drawDataShape(root,shape,frame,'#111',svg,n=>n);
    for(const {tag,attrs:a} of walk(root))if(tag==='text'){
      const design=a['data-cell-text']!==undefined?auto.cell(...a['data-cell-text'].split(',').map(Number)):
        a['data-col-label']!==undefined?auto.column(a['data-col-label']):
        a['data-series-label']!==undefined?auto.label():auto.value(a['data-series-value']);
      assert.ok(Math.abs(a['font-size']/frame.scale-design)<1e-9,JSON.stringify(a));
    }
  }
});
