#!/usr/bin/env python3
"""Convert the four reviewed handbook trees to portable Graph Studio graphs.

Offline only: read a lesson/body snapshot, write a NEW candidate file, and
print a receipt. Live publication must still use compare-and-swap against the
actual input revision/body. All topology and drawing primitives are ordinary
Graph Studio values; this tool doesn't require a diagram-specific renderer.
"""
import argparse
import copy
import hashlib
import json
from pathlib import Path

LESSON = 'lazy-segment-tree'
START_LEAVES = '5 8 6 3 2 7 2 6 7 1 7 5 6 2 3 2'.split()
UPDATED_LEAVES = '5 8 6 3 2 9 2 6 7 1 7 5 6 2 3 2'.split()
QUERY_NODES = '72 39 33 22 17 20 13 13 9 9 8 8 12 8 5'.split()
UPDATE_NODES = '90/0 45/0 45/0 22/0 23/0 20/2 17/0 13/0 9/0 11/0 8/2 8/0 12/0 8/2 5/0'.split()
PROPAGATED_NODES = '90/0 45/0 45/0 22/0 23/0 28/0 17/0 13/0 9/0 11/0 8/2 8/2 12/2 8/2 5/0'.split()
UPDATE_PATH = {2, 3, 5, 6, 7, 10, 11, 14, 21}
STATES = {
    'query': {
        'section': 'recursive', 'page': 258, 'count': 5,
        'mn': '2d5f2b555542aed5a50a1747be2fec31e5b300b376b654087a8bfe6e6a8a4aa7',
        'en': '93907d6de6aeb80b856d5ec31b1d0429db7b9ab0ef7d00390ea395cd2188d206',
        'nodes': QUERY_NODES, 'leaves': START_LEAVES,
        'path': UPDATE_PATH, 'gray': {6, 11, 14, 21}, 'range': (5, 14), 'source_marks': {6, 11, 14, 21},
    },
    'initial': {
        'section': 'lazy', 'page': 259, 'count': 5,
        'mn': 'f7553584af77580ee5c95ca2a09619049a77d24906cc1729ee2dc2228fa71332',
        'en': 'c3e3e3262fb9667c5a4be3b5d3be98d15bb67bedd09c92b842a697774aca1d09',
        'nodes': [label+'/0' for label in QUERY_NODES], 'leaves': START_LEAVES,
        'path': set(), 'gray': set(), 'range': None, 'source_marks': {1},
    },
    'update': {
        'section': 'lazy', 'page': 259, 'count': 1,
        'mn': '8e28b636f623d42f9150cf86eb0f6a0bde185bb51a5a29ab5aa942c35acd3a0c',
        'en': '7b52efdba4c1033e69c396a9bf0c981e6955444410ec14a30b713b9f51b3065f',
        'nodes': UPDATE_NODES, 'leaves': UPDATED_LEAVES,
        'path': UPDATE_PATH, 'gray': {6, 11, 14, 21}, 'range': (5, 14),
    },
    'propagation': {
        'section': 'lazy', 'page': 260, 'count': 5,
        'mn': 'fb3a2df8b6f9c22a2188ecc47b07795deb0963e0675915b19ae6efac08899607',
        'en': '3b26ea7f39dc0708e5fb841f2e9e3fbc1603ac60f88d2dbb0743847289ab323d',
        'nodes': PROPAGATED_NODES, 'leaves': UPDATED_LEAVES,
        'path': {3, 6, 7, 13, 14}, 'gray': {13, 14}, 'range': (10, 14), 'source_marks': {6, 12, 13},
    },
}
OLD_QUERY_PARAGRAPH = {
    'mn': 'a8be4332b881cf98a13ab359cb712945ce421511ea9329d0855f429ab3a8f570',
    'en': 'd42d6c4ec3562058a37f6117f8310e79c687aef79043c6b0c13ed3876af433a3',
}
QUERY_PARAGRAPH = {
    'mn': 'Рекурс саарал тэмдэглэсэн дөрвөн хэсэг дээр зогсоно. Тэдгээр нь давхцахгүй бөгөөд [5,14) завсрыг бүтнээр нь бүрхэнэ. Нийлбэр нь 7 + 8 + 20 + 8 = 43.',
    'en': 'The recursion stops at the four gray-marked parts. They are disjoint and cover [5,14) exactly. Their sums add to 7 + 8 + 20 + 8 = 43.',
}
WIDTH, HEIGHT, ARRAY_LEFT, CELL = 989, 571, 74, 841/16
GRAY, GRAY_INK, RED, BLUE = '#bdbdbd', '#151515', '#ed130e', '#2138e6'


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


def verify_panels(panels, operation):
    spec = STATES[operation]
    if operation == 'update':
        block = panels[0]
        tree = block['segmentTree']
        need(tree['version'] == 1 and tree['nodes'] == spec['nodes'] and block['rows'] == [spec['leaves']]
             and set(tree['path']) == spec['path'] and tree['changed'] == [5] and tuple(tree['range']) == spec['range'],
             'Released update diagram differs from the book.')
        return

    labels, edges, red, purple, marked = {}, set(), set(), set(), set()
    outlined = []
    for panel in panels:
        if panel.get('shapes'):
            outlined.append(int(panel['nodes'][0]['id']))
        for n in panel['nodes']:
            heap = int(n['id'])
            need(labels.setdefault(heap, n['label']) == n['label'], 'Conflicting duplicated node.')
            if n.get('color'):
                marked.add(heap)
        for (s, t), style in zip(panel['edges'], panel['edgeStyles'], strict=True):
            parent, child = int(s), int(t)
            need(child // 2 == parent and child not in edges, 'Invalid heap edge.')
            edges.add(child)
            color = style.get('color')
            if color:
                need(style.get('direction') == 'forward' and color in ('#c84a58', '#825fc0'), 'Unexpected edge color.')
                (red if color == '#c84a58' else purple).add(child)
    need(set(labels) == set(range(1, 32)) and edges == set(range(2, 32)), 'Incomplete tree.')
    need([labels[i] for i in range(1, 16)] == spec['nodes']
         and [labels[i] for i in range(16, 32)] == spec['leaves'], 'Stored values differ from the book.')
    need(marked == spec['source_marks'], 'Known node colors changed.')
    if operation == 'propagation':
        # H marked the propagation into both children in purple. On the
        # page, the red query trace continues only to the right child 13,
        # and the rectangle marks the changed parent and both children.
        need(red | {13} == spec['path'] and 13 not in red and purple == {12, 13} and outlined == [6],
             'Known propagation marks changed.')
    else:
        need(red == spec['path'] and not purple and not outlined, 'Known traversal colors changed.')


def native_graph(operation):
    spec = STATES[operation]
    labels = spec['nodes'] + spec['leaves']
    height = 527 if operation == 'initial' else HEIGHT
    def xp(px):
        return round(px/WIDTH*100, 10)
    def yp(px):
        return round(px/height*100, 10)
    def column(index):
        return ARRAY_LEFT + index*CELL

    nodes, edges, edge_styles, shapes = [], [], [], []
    for v, label in enumerate(labels, 1):
        depth = v.bit_length()-1
        count = 16 >> depth
        start = (v - (1 << depth))*count
        is_leaf = v >= 16
        node = {'id': str(v), 'label': label, 'x': xp(column(start + count/2)),
                'y': yp(454+CELL/2 if is_leaf else 60 + depth*105),
                'form': 'square' if is_leaf else 'circle',
                'size': CELL if is_leaf else 65 if operation == 'query' else 87}
        if v in spec['gray']:
            node.update(color=GRAY, textColor=GRAY_INK)
        nodes.append(node)
        if v != 1:
            edges.append([str(v//2), str(v)])
            edge_styles.append({'direction': 'forward', 'color': RED, 'width': 4.8, 'arrowhead': 'open'}
                               if v in spec['path'] else {'direction': 'none', 'width': 1.95})

    if spec['range']:
        l, r = spec['range']
        shapes.append({'type': 'brace', 'x1': xp(column(l)), 'y1': yp(523), 'x2': xp(column(r)), 'y2': yp(523),
                       'depth': 5, 'width': 3.4})
        shapes.extend({'type': 'text', 'x': xp(column(index+.5)), 'y': yp(545), 'text': label,
                       'italic': True, 'size': 30} for label, index in [('a', l), ('b', r-1)])
    if operation == 'propagation':
        shapes.append({'type': 'rect', 'x': xp(column(8)), 'y': yp(216.5), 'w': xp(4*CELL), 'h': yp(212),
                       'stroke': BLUE, 'width': 2.1})
    graph = {'type': 'diagram', 'kind': 'graph', 'nodes': nodes, 'edges': edges,
             'edgeStyles': edge_styles, 'artboard': {'width': WIDTH, 'height': height, 'font': 'serif', 'fontSize': 33}}
    if shapes:
        graph['shapes'] = shapes
    return graph


def locate(blocks, spec, locale, operation):
    count = spec['count']
    matches = []
    for i in range(len(blocks)-count+1):
        panels = blocks[i:i+count]
        if count == 1:
            if 'segmentTree' not in panels[0]:
                continue
            value = panels[0]
        else:
            if not all(p.get('kind') == 'graph' for p in panels):
                continue
            value = panels
        if digest(value) == spec[locale]:
            matches.append((i, panels))
    need(len(matches) == 1, f'{locale} {operation}: missing, changed, duplicate, or already converted reviewed diagram.')
    return matches[0]


def transform(payload):
    result = copy.deepcopy(payload)
    body = result.get('body', result)
    need(body.get('id') == LESSON, 'Not the lazy-segment-tree lesson.')
    receipt = {'lesson': LESSON, 'input_sha256': digest(payload), 'locales': {}}
    for locale, content in (('mn', body), ('en', body['translations']['en'])):
        sections, changes = {}, []
        summary = receipt['locales'][locale] = {}
        for key in ('recursive', 'lazy'):
            found = [(i, s['blocks']) for i, s in enumerate(content['sections']) if s.get('key') == key]
            need(len(found) == 1, f'{locale}: expected exactly one {key} section.')
            sections[key] = found[0]
        for operation, spec in STATES.items():
            key = spec['section']
            section_i, blocks = sections[key]
            i, panels = locate(blocks, spec, locale, operation)
            verify_panels(panels, operation)
            figure = native_graph(operation)
            changes.append((key, i, spec['count'], figure))
            summary[operation] = {'source_page': spec['page'], 'section': section_i, 'section_key': key,
                                  'start_block': i, 'old_sha256': spec[locale], 'new_sha256': digest(figure),
                                  'removed': spec['count'], 'inserted': 1}
        def end(op):
            return summary[op]['start_block'] + summary[op]['removed']
        need(end('initial') <= summary['update']['start_block'] and end('update') <= summary['propagation']['start_block'],
             f'{locale}: lazy figures are not in the reviewed initial/update/propagation order.')
        _, recursive = sections['recursive']
        matching = [i for i, b in enumerate(recursive) if digest(b) == OLD_QUERY_PARAGRAPH[locale]]
        need(len(matching) == 1 and matching[0] >= end('query'),
             f'{locale}: no unique reviewed paragraph about the former split diagram.')
        p = {'type': 'p', 'text': QUERY_PARAGRAPH[locale]}
        changes.append(('recursive', matching[0], 1, p))
        summary['query_paragraph'] = {'old_block': matching[0], 'old_sha256': OLD_QUERY_PARAGRAPH[locale], 'new_sha256': digest(p)}
        for key, i, count, block in sorted(changes, reverse=True):
            sections[key][1][i:i+count] = [block]
    receipt['output_sha256'] = digest(result)
    return result, receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    try:
        result, receipt = transform(json.loads(args.source.read_text(encoding='utf-8')))
        content = json.dumps(result, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        with args.output.open('x', encoding='utf-8') as out:
            out.write(content)
        print(json.dumps(receipt, sort_keys=True, indent=2))
    except (OSError, TypeError, ValueError, KeyError, AttributeError) as exc:
        parser.exit(1, f'No candidate written: {exc}\n')


if __name__ == '__main__':
    main()
