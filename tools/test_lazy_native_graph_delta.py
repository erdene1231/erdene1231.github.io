#!/usr/bin/env python3
"""Run offline: python3 tools/test_lazy_native_graph_delta.py"""
import copy
import json
import unittest
from pathlib import Path

from lazy_native_graph_delta import STATES, ARRAY_LEFT, CELL, GRAY, RED, BLUE, native_graph, transform

FIXTURE = Path(__file__).with_name('fixtures') / 'lazy-native-graph-panels-r11.json'
PARA = {'type': 'p', 'text': 'Unrelated material inserted after review.'}


def example():
    data = json.loads(FIXTURE.read_text(encoding='utf-8'))

    def panels(op, lang):
        out = copy.deepcopy(data[op]['panels'])
        if lang == 'en':
            for b, caption in zip(out, data[op]['en_captions'], strict=True):
                b['caption'] = caption
        return out

    def sections(lang):
        return [
            {'key': 'recursive', 'blocks': [PARA, *panels('query', lang), PARA, data['prose'][lang], PARA]},
            {'key': 'lazy', 'blocks': [PARA, *panels('initial', lang), PARA, data['update'][lang],
                                       PARA, *panels('propagation', lang), PARA]},
            {'key': 'dynamic', 'blocks': [PARA]},
        ]

    return {'id': 'lazy-segment-tree', 'sections': sections('mn'),
            'translations': {'en': {'sections': sections('en')}}}


class DeltaTests(unittest.TestCase):
    def test_only_the_four_figures_and_stale_paragraph_change_in_both_locales(self):
        source = {'body': example(), 'revision': 11, 'metadata': {'item': 'preserve'}}
        before = copy.deepcopy(source)
        result, receipt = transform(source)
        self.assertEqual(source, before)
        self.assertEqual(result['revision'], 11)
        self.assertEqual(result['metadata'], source['metadata'])
        expected = copy.deepcopy(source)
        for lang in ('mn', 'en'):
            r = result['body'] if lang == 'mn' else result['body']['translations']['en']
            e = expected['body'] if lang == 'mn' else expected['body']['translations']['en']
            e['sections'][0]['blocks'][7] = r['sections'][0]['blocks'][3]
            self.assertIn('7 + 8 + 20 + 8 = 43', r['sections'][0]['blocks'][3]['text'])
            e['sections'][0]['blocks'][1:6] = [native_graph('query')]
            e['sections'][1]['blocks'][9:14] = [native_graph('propagation')]
            e['sections'][1]['blocks'][7] = native_graph('update')
            e['sections'][1]['blocks'][1:6] = [native_graph('initial')]
            self.assertEqual(receipt['locales'][lang]['update']['start_block'], 7)
            for s in r['sections']:
                self.assertFalse(any('segmentTree' in b for b in s['blocks']))
        self.assertEqual(result, expected)
        self.assertEqual(transform(source), (result, receipt))
        with self.assertRaisesRegex(ValueError, 'already converted'):
            transform(result)

    def test_geometry_arrow_colors_and_native_metadata(self):
        for k, state in STATES.items():
            g = native_graph(k)
            nodes, edges, style = g['nodes'], g['edges'], g['edgeStyles']
            width, height = g['artboard']['width'], g['artboard']['height']
            px, py = lambda p: p*width/100, lambda p: p*height/100
            self.assertEqual((width, height), (989, 527 if k == 'initial' else 571))
            self.assertEqual(g['artboard']['fontSize'], 33)
            self.assertFalse(set(g) & {'rows', 'segmentTree', 'caption', 'description'})
            self.assertEqual([n['id'] for n in nodes], list(map(str, range(1, 32))))
            self.assertEqual([n['label'] for n in nodes], state['nodes']+state['leaves'])
            self.assertEqual({int(n['id']) for n in nodes if n.get('color') == GRAY}, state['gray'])
            self.assertEqual([n['form'] for n in nodes], ['circle']*15+['square']*16)
            self.assertEqual(edges, [[str(i//2), str(i)] for i in range(2, 32)])
            self.assertEqual({int(edge[1]) for edge, st in zip(edges, style) if st['direction'] == 'forward'},
                             state['path'])
            for st in style:
                self.assertEqual(st, {'direction':'none', 'width':1.95} if st['direction']=='none'
                                 else {'direction':'forward','color':RED,'width':4.8,'arrowhead':'open'})
            for i, n in enumerate(nodes[15:]):
                self.assertAlmostEqual(px(n['x'])-n['size']/2, ARRAY_LEFT+i*CELL, places=7)
                self.assertAlmostEqual(py(n['y'])-n['size']/2, 454, places=7)
                self.assertEqual(n['size'], CELL)
            for n in nodes[:15]:
                self.assertAlmostEqual(py(n['y']), 60 + (int(n['id']).bit_length()-1)*105, places=7)
                self.assertEqual(n['size'], 65 if k=='query' else 87)
            if k == 'initial':
                self.assertNotIn('shapes', g)
                continue
            l, r = state['range']
            brace, a, b, *extra = g['shapes']
            self.assertEqual(brace['type'], 'brace')
            self.assertAlmostEqual(px(brace['x1']), ARRAY_LEFT+l*CELL, places=7)
            self.assertAlmostEqual(px(brace['x2']), ARRAY_LEFT+r*CELL, places=7)
            self.assertAlmostEqual(py(brace['y1']), 523, places=7)
            self.assertAlmostEqual(py(brace['y2']), 523, places=7)
            self.assertAlmostEqual(px(a['x']), ARRAY_LEFT+(l+.5)*CELL, places=7)
            self.assertAlmostEqual(px(b['x']), ARRAY_LEFT+(r-.5)*CELL, places=7)
            self.assertEqual((a['text'], b['text'], a['italic'], b['italic']), ('a','b',True,True))
            if k == 'propagation':
                box, = extra
                self.assertEqual((box['type'], box['stroke']), ('rect', BLUE))
                self.assertNotIn('fill', box)
                self.assertAlmostEqual(px(box['x']), ARRAY_LEFT+8*CELL, places=7)
                self.assertAlmostEqual(px(box['w']), 4*CELL, places=7)
            else:
                self.assertFalse(extra)

    def test_refuses_unreviewed_panel_prose_or_original_figure_edits(self):
        for locale in ('mn', 'en'):
            for section, block in [(0,1), (0,7), (1,1), (1,7), (1,11)]:
                source = example()
                content = source if locale == 'mn' else source['translations']['en']
                content['sections'][section]['blocks'][block] = {'type': 'p', 'text': 'not reviewed'}
                with self.assertRaises(ValueError):
                    transform(source)

    def test_accepts_changed_positions_but_rejects_duplicate_group(self):
        source = example()
        for content in (source, source['translations']['en']):
            content['sections'].reverse()
        result, report = transform(source)
        self.assertEqual(result['sections'][0], source['sections'][0])
        self.assertEqual(report['locales']['en']['query']['section'], 2)
        source = example()
        blocks = source['sections'][0]['blocks']
        blocks.extend(blocks[1:6])
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            transform(source)


if __name__ == '__main__':
    unittest.main()
