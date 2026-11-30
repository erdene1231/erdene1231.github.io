import test from 'node:test';
import assert from 'node:assert/strict';
import {graphMathRuns} from '../graph-math-label.js';
import {canonicalGraphDiagram} from '../graph-format.js';
import {validateGraphShapes} from '../graph-shapes.js';

test('only paired dollar delimiters are math; whitespace, raw markup and literal currency survive',()=>{
  assert.deepEqual(graphMathRuns('No math <b>3</b>'),[{text:'No math <b>3</b>'}]);
  assert.deepEqual(graphMathRuns('or $incomplete'),[{text:'or $incomplete'}]);
  assert.deepEqual(graphMathRuns('$$'),[{text:'$$'}]);
  assert.deepEqual(graphMathRuns(' A: $x^2$ ба $y_i$ '),[{text:' A: '},{tex:'x^2',source:'$x^2$'},{text:' ба '},{tex:'y_i',source:'$y_i$'},{text:' '}]);
  assert.deepEqual(graphMathRuns('$x$$y$'),[{tex:'x',source:'$x$'},{tex:'y',source:'$y$'}]);
  assert.deepEqual(graphMathRuns('$$a+b$$'),[{tex:'a+b',source:'$$a+b$$'}]);
  assert.deepEqual(graphMathRuns(String.raw`\$5; $x\$y$!`),[{text:'$5; '},{tex:String.raw`x\$y`,source:String.raw`$x\$y$`},{text:'!'}]);
});

test('single source string roundtrips without MathJax state or schema changes',()=>{
  const text=String.raw`Нийлбэр: $\sum_{i=1}^n i$`;
  const doc={type:'diagram',kind:'graph',caption:'',nodes:[{id:'1',label:'1',x:50,y:50}],edges:[],shapes:[{type:'text',x:50,y:25,text}]};
  validateGraphShapes(doc);
  assert.equal(canonicalGraphDiagram(doc).shapes[0].text,text);
});
