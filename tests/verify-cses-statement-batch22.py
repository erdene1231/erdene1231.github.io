"""Independent sample/edge-case witnesses for the six CSES range/hotel statements."""
from collections.abc import Callable
from functools import reduce
from hashlib import sha256
from html import unescape
from itertools import accumulate
from json import loads
from operator import add, xor
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall


ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-22.json').read_text())
PROBLEM_IDS = ('cses-1648','cses-1649','cses-1650','cses-1651','cses-1652','cses-1143')
LIMIT = 200_000
MAX_VALUE = 10**9


def sum_scan(array, queries):
    return assignment_scan(array, queries, sum)


def min_scan(array, queries):
    return assignment_scan(array, queries, min)


def assignment_scan(array, queries, operation):
    a = array.copy()
    result = []
    for op, x, y in queries:
        if op == 1:
            a[x-1] = y
        else:
            result.append(operation(a[x-1:y]))
    return result


def xor_scan(array, queries):
    return [reduce(xor, array[a-1:b], 0) for a,b in queries]


def updates_scan(array, queries):
    a = array.copy()
    result = []
    for op, x, *rest in queries:
        if op == 1:
            b, u = rest
            for i in range(x-1,b):
                a[i] += u
        else:
            result.append(a[x-1])
    return result


def forest_scan(grid, queries):
    return [sum(row[x1-1:x2].count('*') for row in grid[y1-1:y2]) for y1,x1,y2,x2 in queries]


def hotels_scan(capacity, groups):
    c = capacity.copy()
    assignment = []
    for required in groups:
        hotel = next((i for i,free in enumerate(c) if free >= required), None)
        if hotel is not None:
            c[hotel] -= required
        assignment.append(hotel+1 if hotel is not None else 0)
    return assignment


class RangeTree:
    """Zero-based, half-open internal ranges; use independently of the scans."""
    def __init__(self, array, operation: Callable, identity):
        self.operation = operation
        self.identity = identity
        self.n = 1 << (len(array)-1).bit_length()
        self.tree = [identity]*(2*self.n)
        self.tree[self.n:self.n+len(array)] = array
        for i in range(self.n-1,0,-1):
            self.tree[i] = operation(self.tree[2*i], self.tree[2*i+1])

    def assign(self, i, value):
        i += self.n
        self.tree[i] = value
        while i > 1:
            i //= 2
            self.tree[i] = self.operation(self.tree[2*i], self.tree[2*i+1])

    def fold(self, a, b):
        a += self.n
        b += self.n
        total = self.identity
        while a < b:
            if a % 2:
                total = self.operation(total, self.tree[a])
                a += 1
            if b % 2:
                b -= 1
                total = self.operation(total, self.tree[b])
            a //= 2
            b //= 2
        return total


def assignment_tree(array, queries, operation, identity):
    tree = RangeTree(array, operation, identity)
    result = []
    for op,a,b in queries:
        if op == 1:
            tree.assign(a-1,b)
        else:
            result.append(tree.fold(a-1,b))
    return result


def sum_tree(array, queries):
    return assignment_tree(array, queries, add, 0)


def min_tree(array, queries):
    return assignment_tree(array, queries, min, MAX_VALUE+1)


def xor_prefix(array, queries):
    prefix = list(accumulate(array,xor,initial=0))
    return [prefix[b]^prefix[a-1] for a,b in queries]


def updates_difference(array, queries):
    n = len(array)
    fenwick = [0]*(n+1)
    result = []

    def change(i, difference):
        while i <= n:
            fenwick[i] += difference
            i += i & -i

    for op, x, *rest in queries:
        if op == 1:
            b, u = rest
            change(x,u)
            change(b+1,-u)
        else:
            value = array[x-1]
            while x:
                value += fenwick[x]
                x -= x & -x
            result.append(value)
    return result


def forest_prefix(grid, queries):
    n = len(grid)
    prefix = [[0]*(n+1)]
    for row in grid:
        previous = prefix[-1]
        prefix.append([t+c for t,c in zip(previous,accumulate((x=='*' for x in row),initial=0))])
    return [prefix[y2][x2]-prefix[y1-1][x2]-prefix[y2][x1-1]+prefix[y1-1][x1-1] for y1,x1,y2,x2 in queries]


def hotels_tree(capacity, groups):
    tree = RangeTree(capacity, max, 0)
    result = []
    for required in groups:
        if tree.tree[1] < required:
            result.append(0)
            continue
        i = 1
        while i < tree.n:
            i = 2*i + (tree.tree[2*i] < required)
        hotel = i-tree.n
        tree.assign(hotel,tree.tree[i]-required)
        result.append(hotel+1)
    return result


IMPLEMENTATIONS = (
    (sum_scan,sum_tree),(min_scan,min_tree),(xor_scan,xor_prefix),
    (updates_scan,updates_difference),(forest_scan,forest_prefix),(hotels_scan,hotels_tree),
)


def parse_sample(pid, sample):
    h, *lines = sample.splitlines()
    n, q = map(int,h.split())
    if pid == 'cses-1652':
        grid, operations = lines[:n], [tuple(map(int,row.split())) for row in lines[n:]]
        assert len(grid)==n and all(len(row)==n and set(row)<=set('*.') for row in grid)
        assert len(operations)==q and all(len(op)==4 and 1<=op[0]<=op[2]<=n and 1<=op[1]<=op[3]<=n for op in operations)
        return grid,operations
    initial = list(map(int,lines[0].split()))
    assert len(initial)==n
    if pid=='cses-1143':
        assert len(lines)==2
        groups = list(map(int,lines[1].split()))
        assert len(groups)==q
        return initial,groups
    operations = [tuple(map(int,row.split())) for row in lines[1:]]
    lengths = {
        'cses-1648':lambda op: 3 if op[0] in (1,2) else -1,
        'cses-1649':lambda op: 3 if op[0] in (1,2) else -1,
        'cses-1650':lambda op: 2,
        'cses-1651':lambda op: {1:4,2:2}.get(op[0],-1),
    }
    assert len(operations)==q and all(len(op)==lengths[pid](op) for op in operations)
    return initial,operations


def samples(doc):
    return tuple(block['text'] for block in doc['sections'][4]['blocks'] if block['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==PROBLEM_IDS
    source_dir = environ.get('CSES_BATCH22_SOURCE_DIR')
    for patch,(scan,fast) in zip(PATCHES,IMPLEMENTATIONS):
        doc = patch['statement']
        statement_provenance = patch['statementProvenance']
        raw_input, raw_output = samples(doc)
        assert (raw_input, raw_output)==samples(doc['translations']['en'])
        if source_dir:
            sources = Path(source_dir)
            notice = (sources/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==statement_provenance['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (sources/(patch['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==statement_provenance['sourceSha256']==patch['source_html_sha256']
            assert (raw_input,raw_output)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        parsed = parse_sample(patch['id'],raw_input)
        expected = list(map(int,raw_output.split()))
        assert scan(*parsed)==expected==fast(*parsed),(patch['id'],expected)
        print(patch['id'],expected)


def verify_boundaries():
    # Swapping endpoints to half-open, interpreting replacement as addition,
    # or accidentally updating the neighboring element gives distinct results.
    cases = [
        ([8,1,5],[(2,1,1),(1,1,2),(2,1,3),(1,3,9),(2,3,3)],[8,8,9]),
        ([2,2,5],[(2,1,3),(1,1,9),(2,1,3),(1,2,8),(2,1,3),(2,3,3)],[2,2,5,5]),
        ([512,9,512],[(1,3),(2,2),(1,2),(3,3)],[9,9,521,512]),
        ([11,12,13],[(1,2,3,3),(1,3,3,5),(2,1),(2,2),(2,3)],[11,15,21]),
        (['**.','...','..*'],[(1,1,1,2),(1,1,2,1),(3,3,3,3),(1,1,3,3),(2,2,2,2)],[2,1,1,3,0]),
        ([3,6,6],[4,6,3,2,1,1],[2,3,1,2,0,0]),
    ]
    for (a,b,expected),(scan,fast) in zip(cases,IMPLEMENTATIONS):
        assert scan(a,b)==expected==fast(a,b)
    # A failure cannot combine rooms across hotels or change future capacities.
    assert hotels_scan([3,3],[5,3,3])==hotels_tree([3,3],[5,3,3])==[0,1,2]
    assert xor_prefix([1,1],[(1,2)])==[0]
    assert updates_difference([1,2,3],[(1,1,3,7),(1,1,2,3),(2,3)])==[10]
    assert sum_tree([MAX_VALUE]*LIMIT,[(2,1,LIMIT),(1,LIMIT,1),(2,1,LIMIT)])==[200_000_000_000_000,199_999_000_000_001]
    assert min_tree([MAX_VALUE]*LIMIT,[(2,1,LIMIT),(1,LIMIT,1),(2,1,LIMIT),(2,LIMIT-1,LIMIT-1)])==[MAX_VALUE,1,MAX_VALUE]
    assert xor_prefix([MAX_VALUE]*LIMIT,[(1,LIMIT),(1,LIMIT-1),(LIMIT,LIMIT)])==[0,MAX_VALUE,MAX_VALUE]
    assert updates_difference([MAX_VALUE],[(1,1,1,MAX_VALUE)]*(LIMIT-1)+[(2,1)])==[200_000_000_000_000]
    assert forest_prefix(['*'*1000]*1000,[(1,1,1000,1000),(1000,1000,1000,1000)])==[1_000_000,1]
    assert hotels_tree([MAX_VALUE]*LIMIT,[MAX_VALUE]*LIMIT)==list(range(1,LIMIT+1))


def differential():
    random = Random(1143)
    for _ in range(120):
        n = random.randint(1,17)
        data = [random.choice([1,5,15,MAX_VALUE,random.randint(1,MAX_VALUE)]) for _ in range(n)]
        q = random.randint(1,45)
        pairs = [tuple(sorted(random.choices(range(1,n+1),k=2))) for _ in range(q)]
        assign = [(1,a,data[b-1]) if random.randrange(2) else (2,a,b) for a,b in pairs]
        updates = [(1,a,b,data[b-1]) if random.randrange(2) else (2,b) for a,b in pairs]
        forest = [''.join(random.choices('.*',k=n)) for _ in range(n)]
        rect = [(r1,c1,r2,c2) for (r1,r2),(c1,c2) in zip(pairs,reversed(pairs))]
        groups = random.choices((1,4,5,10,MAX_VALUE),k=q)
        fixtures = [(data,assign),(data,assign),(data,pairs),(data,updates),(forest,rect),(data,groups)]
        for (scan,fast),fixture in zip(IMPLEMENTATIONS,fixtures):
            assert scan(*fixture)==fast(*fixture),(scan.__name__,fixture)


if __name__=='__main__':
    verify_samples()
    verify_boundaries()
    differential()
    print('PASS: six immutable source samples, 720 differential streams and edge/max-bound cases.')
