#!/usr/bin/env python3
"""Offline, guarded conversion of the lazy update's five panels into one diagram.

Read a fresh lesson body (or a wrapper with a body member). Write a NEW JSON file
in the same shape and a deterministic receipt to stdout. No database calls.
Input revision metadata is preserved, not incremented: the publishing caller
must still compare-and-swap against the live revision/body it actually read.
"""
import argparse
import copy
import hashlib
import json
import sys
from pathlib import Path

LESSON = 'lazy-segment-tree'
SOURCE_HASHES = {
    'post-H': {
        'mn': '639ca93dd2512bf8f464509715a1a80b1cef8162971bec2e6ea22520e291cb61',
        'en': '505cc7179e05bb4203c816b9fd755c4804fe2377ab7bec7ad487a125e43f4a0f',
    },
    'pre-H': {
        'mn': '19cfd2ca81776ed405ba69931888eddf4f2ec370707a9ba29819540d38dfc73a',
        'en': 'd2c60670f8edbcc8f697fe8ad161928edf39db6d8f4208fb320ec588d9d05456',
    },
}
CAPTIONS = {
    'mn': 'Индекс 5-аас 13 хүртэлх утга бүрд 2 нэмсний дараах мод. Оройн шошго нь хадгалсан нийлбэр / хүлээгдэж буй нэмэлт. Улаан сум нь явсан замыг заана.',
    'en': 'After adding 2 at indices 5 through 13. Each internal node shows its stored sum / pending addition. Red arrows trace the update.',
}
LEAVES = '5 8 6 3 2 9 2 6 7 1 7 5 6 2 3 2'.split()
NODES = '90/0 45/0 45/0 22/0 23/0 20/2 17/0 13/0 9/0 11/0 8/2 8/0 12/0 8/2 5/0'.split()
PATH = [2, 3, 5, 6, 7, 10, 11, 14, 21]  # child heap IDs; root has no incoming arrow
CHANGED = [5]
RANGE = [5, 14]  # half-open; the brace's b marks the last included cell


def digest(value):
    def integral(v):
        if isinstance(v, float) and v.is_integer():
            return int(v)
        if isinstance(v, list):
            return [integral(x) for x in v]
        if isinstance(v, dict):
            return {k: integral(x) for k, x in v.items()}
        return v

    data = json.dumps(integral(value), ensure_ascii=False, sort_keys=True,
                      separators=(',', ':'), allow_nan=False).encode()
    return hashlib.sha256(data).hexdigest()


def need(condition, message):
    if not condition:
        raise ValueError(message)


def fold(panels, lang, variant):
    labels, edges, red, painted_leaf, painted_internal = {}, set(), set(), set(), set()
    for panel in panels:
        need(panel['type'] == 'diagram' and panel['kind'] == 'graph', 'Expected graph panel.')
        for n in panel['nodes']:
            heap = int(n['id'])
            need(labels.setdefault(heap, n['label']) == n['label'], 'Conflicting duplicate node.')
            if n.get('color'):
                (painted_leaf if heap >= 16 else painted_internal).add(heap)
        for (s, t), style in zip(panel['edges'], panel['edgeStyles'], strict=True):
            parent, child = int(s), int(t)
            need(child // 2 == parent and child not in edges, 'Invalid heap edge.')
            edges.add(child)
            if style.get('color'):
                need(style['direction'] == 'forward' and style['color'] == '#c84a58',
                     'Unexpected traversal decoration.')
                red.add(child)
    need(set(labels) == set(range(1, 32)) and edges == set(range(2, 32)), 'Incomplete tree.')
    nodes = [labels[i] for i in range(1, 16)]
    leaves = [labels[i] for i in range(16, 32)]
    need(nodes == NODES and leaves == LEAVES, 'Stored sums, pending tags or leaves differ from the reference.')
    need(painted_internal == {6, 11, 14}, 'Pending-node marks differ from the reference.')
    if variant == 'post-H':
        path, changed = sorted(red), sorted(i-16 for i in painted_leaf)
        need(path == PATH and changed == CHANGED, 'Update trace differs from the reference.')
    else:  # Original panels encoded amounts/tags but did not yet draw the trace.
        need(not red and not painted_leaf, 'Unexpected pre-H colors.')
        path, changed = PATH[:], CHANGED[:]
    return {'type': 'diagram', 'kind': 'dp', 'rows': [leaves],
            'segmentTree': {'version': 1, 'nodes': nodes, 'path': path,
                            'changed': changed, 'range': RANGE[:]},
            'caption': CAPTIONS[lang]}


def transform(payload, *, allow_pre_h=False):
    result = copy.deepcopy(payload)
    body = result.get('body', result)
    need(body.get('id') == LESSON, 'Not the lazy-segment-tree lesson.')
    by_lang = {'mn': body, 'en': body['translations']['en']}
    prepared, variants = {}, set()
    for lang, content in by_lang.items():
        matches = [(i, section) for i, section in enumerate(content['sections']) if section.get('key') == 'lazy']
        need(len(matches) == 1, f'{lang}: expected exactly one lazy section.')
        section_index, section = matches[0]
        blocks = section['blocks']
        if any('segmentTree' in b for b in blocks):
            raise ValueError(f'{lang}: a native segmentTree already exists in this section; refusing replay.')
        # Locate the reviewed consecutive group by digest, not by a fixed offset.
        # Other chapters/blocks may have been edited or inserted after review.
        found = []
        for i in range(len(blocks)-4):
            panels = blocks[i:i+5]
            if not all(b.get('kind') == 'graph' for b in panels):
                continue
            h = digest(panels)
            for variant, approved in SOURCE_HASHES.items():
                if h == approved[lang]:
                    found.append((i, panels, variant, h))
        need(len(found) == 1, f'{lang}: expected exactly one reviewed five-panel update; missing, modified or duplicate.')
        i, panels, variant, h = found[0]
        need(variant != 'pre-H' or allow_pre_h,
             'Pre-H panels detected. Wait for the H publication; use --allow-pre-h only for offline preview.')
        variants.add(variant)
        prepared[lang] = (section_index, blocks, i, fold(panels, lang, variant), h)
    need(len(variants) == 1, 'The two languages are at different stages of the H update.')
    receipt = {'lesson': LESSON, 'source': variants.pop(), 'input_sha256': digest(payload), 'locales': {}}
    for lang, (section_index, blocks, i, block, h) in prepared.items():
        blocks[i:i+5] = [block]
        receipt['locales'][lang] = {'section': section_index, 'section_key': 'lazy',
                                    'start_block': i, 'removed': 5, 'inserted': 1,
                                    'source_panels_sha256': h, 'figure_sha256': digest(block)}
    receipt['output_sha256'] = digest(result)
    return result, receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--allow-pre-h', action='store_true', help='Allow a reviewed pre-H snapshot for offline preview.')
    args = parser.parse_args()
    try:
        result, receipt = transform(json.loads(args.source.read_text(encoding='utf-8')),
                                    allow_pre_h=args.allow_pre_h)
        # Exclusive creation prevents accidental replacement of the source or
        # an already reviewed candidate. Serialize before opening the file.
        encoded = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        with args.output.open('x', encoding='utf-8') as f:
            f.write(encoded)
        print(json.dumps(receipt, ensure_ascii=False, sort_keys=True, indent=2))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f'No candidate written: {exc}\n')


if __name__ == '__main__':
    main()
