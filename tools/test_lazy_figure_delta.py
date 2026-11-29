#!/usr/bin/env python3
"""Run offline: python3 tools/test_lazy_figure_delta.py"""
import copy
import json
import unittest
from pathlib import Path

from lazy_figure_delta import LEAVES, NODES, PATH, CHANGED, RANGE, transform


FIXTURE = Path(__file__).with_name('fixtures') / 'lazy-update-panels-post-h.json'


def example():
    fixture = json.loads(FIXTURE.read_text(encoding='utf-8'))
    mn_panels = fixture['panels']
    en_panels = copy.deepcopy(mn_panels)
    for b, caption in zip(en_panels, fixture['en_captions'], strict=True):
        b['caption'] = caption

    def parts(panels):
        return [
            {'key': 'first', 'title': 'Unrelated', 'blocks': []},
            {'key': 'lazy', 'title': 'Native', 'blocks': [
                {'type': 'p', 'text': 'before'}, *panels, {'type': 'p', 'text': 'after'}
            ]},
        ]
    return {'id': 'lazy-segment-tree', 'sections': parts(mn_panels),
            'translations': {'en': {'sections': parts(en_panels)}}}


class DeltaTests(unittest.TestCase):
    def test_exact_replacement_and_unchanged_everything_else(self):
        source = {'body': example(), 'revision': 10, 'extra': {'version': 'preserve'}}
        source['body']['independentEdit'] = [1, 2, 3]
        before = copy.deepcopy(source)
        result, receipt = transform(source)
        self.assertEqual(source, before)
        self.assertEqual(result['revision'], 10)
        self.assertEqual(receipt['source'], 'post-H')
        self.assertEqual(result['extra'], source['extra'])
        expected = copy.deepcopy(source)
        for lang in ('mn', 'en'):
            r_body = result['body'] if lang == 'mn' else result['body']['translations']['en']
            e_body = expected['body'] if lang == 'mn' else expected['body']['translations']['en']
            block = r_body['sections'][1]['blocks'][1]
            self.assertEqual(block['rows'], [LEAVES])
            self.assertEqual(block['segmentTree'], {'version': 1, 'nodes': NODES, 'path': PATH, 'changed': CHANGED, 'range': RANGE})
            self.assertEqual(receipt['locales'][lang]['start_block'], 1)
            e_body['sections'][1]['blocks'][1:6] = [block]
        self.assertEqual(expected, result)
        self.assertEqual(transform(source), (result, receipt))
        with self.assertRaisesRegex(ValueError, 'refusing replay'):
            transform(result)

    def test_normalized_json_key_order_and_integral_coordinates(self):
        source = example()
        # PostgreSQL JSONB serialization can change object-key order and 50→50.0.
        source['sections'][1]['blocks'][1]['nodes'][0]['x'] = 50.0
        a = transform(source)[0]
        b = transform(json.loads(json.dumps(source, sort_keys=True)))[0]
        self.assertEqual(a, b)

    def test_drift_refused_in_either_language(self):
        for locale in ('mn', 'en'):
            source = example()
            d = source if locale == 'mn' else source['translations']['en']
            d['sections'][1]['blocks'][2]['edges'].reverse()
            before = copy.deepcopy(source)
            with self.assertRaisesRegex(ValueError, 'missing, modified or duplicate'):
                transform(source)
            self.assertEqual(before, source)

    def test_duplicate_groups_sections_and_unrelated_target(self):
        b = example()
        b['sections'][1]['blocks'] *= 2
        with self.assertRaisesRegex(ValueError, 'missing, modified or duplicate'):
            transform(b)
        b = example()
        b['sections'].append(b['sections'][1])
        with self.assertRaisesRegex(ValueError, 'exactly one lazy section'):
            transform(b)
        b = example()
        b['id'] = 'not-the-target'
        with self.assertRaisesRegex(ValueError, 'Not the'):
            transform(b)


if __name__ == '__main__':
    unittest.main()
