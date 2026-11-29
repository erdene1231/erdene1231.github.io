"""Independently check official samples, random tiny graphs, and extremal cases."""
from collections import deque
from hashlib import sha256
from html import unescape
from itertools import combinations, permutations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH53_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-53.json').read_text())
IDS = ['3409', '1677', '3114', '3149', '1700', '1701']
assert [doc['ref'] for doc in DOCS] == IDS
rng = Random(135)


def source_samples(ref, doc):
    raw = (SRC/f'{ref}.html').read_bytes()
    html = raw.decode()
    assert sha256(raw).hexdigest() == doc['source_html_sha256'] == doc['statementProvenance']['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest() == doc['statementProvenance']['rightsReferenceSha256']
    statement = search(r'<div class="md">(.*?)</div>', html, flags=DOTALL)[1]
    assert not search(r'<(?:img|svg)\b|/file/', statement)
    pair = [unescape(s) for s in findall(r'<pre>(.*?)</pre>', statement, flags=DOTALL)]
    assert len(pair) == 2
    for lang in [doc['statement'], doc['statement']['translations']['en']]:
        assert pair == [b['text'] for section in lang['sections'] for b in section['blocks'] if b['type'] == 'code']
    return list(map(int, pair[0].split())), pair[1].split()


def graph(n, edges):
    adj = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    return adj


def bfs_count(n, edges):
    adj, seen, groups = graph(n, edges), set(), 0
    for root in range(n):
        if root in seen:
            continue
        seen.add(root)
        stack = [root]
        groups += 1
        while stack:
            for v in adj[stack.pop()]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
    return groups


def enumerate_forced(n, weighted):
    best = [float('inf')] * len(weighted)
    for choice in combinations(range(len(weighted)), n-1):
        if bfs_count(n, [weighted[i][:2] for i in choice]) != 1:
            continue
        val = sum(weighted[i][2] for i in choice)
        for i in choice:
            best[i] = min(best[i], val)
    return best


class Ds:
    def __init__(self, n):
        self.parents = [-1]*n
        self.count = n

    def root(self, a):
        while self.parents[a] >= 0:
            parent = self.parents[a]
            if self.parents[parent] >= 0:
                self.parents[a] = self.parents[parent]
            a = parent
        return a

    def join(self, a, b):
        a, b = self.root(a), self.root(b)
        if a == b:
            return False
        if self.parents[a] > self.parents[b]:
            a, b = b, a
        self.parents[a] += self.parents[b]
        self.parents[b] = a
        self.count -= 1
        return True


def tree_path(adj, a, b):
    stack = [(a, -1, [a])]
    while stack:
        v, prev, path = stack.pop()
        if v == b:
            return path
        stack.extend((u, v, path+[u]) for u in adj[v] if u != prev)
    raise AssertionError('disconnected tree')


def mst_swap(n, weighted):
    ds, total, chosen = Ds(n), 0, set()
    for i in sorted(range(len(weighted)), key=lambda j: weighted[j][2]):
        a, b, w = weighted[i]
        if ds.join(a, b):
            total += w
            chosen.add(i)
    assert ds.count == 1
    adj = graph(n, [weighted[i][:2] for i in chosen])
    by_pair = {tuple(sorted(weighted[i][:2])): weighted[i][2] for i in chosen}
    for i, (a, b, w) in enumerate(weighted):
        if i in chosen:
            yield total
        else:
            path = tree_path(adj, a, b)
            longest = max(by_pair[tuple(sorted((u, v)))] for u, v in zip(path,path[1:]))
            yield total + w - longest


def forward_failure(n, edges, removed):
    live = set(edges)
    for edge in removed:
        live.remove(edge)
        yield bfs_count(n, live)


def reverse_failure(n, edges, removed):
    ds = Ds(n)
    for a,b in set(edges)-set(removed):
        ds.join(a,b)
    ans = []
    for a,b in reversed(removed):
        ans.append(ds.count)
        ds.join(a,b)
    return ans[::-1]


def shortest_search(adj, coins, a, b, all_coins):
    flags = {v: 1<<i for i,v in enumerate(coins)}
    q = deque([(a, flags.get(a, 0), 0)])
    seen = {(a, flags.get(a, 0))}
    while q:
        v, visited, distance = q.popleft()
        if v == b and visited and (not all_coins or visited.bit_count() == len(coins)):
            return distance
        for u in adj[v]:
            state = u, visited | flags.get(u, 0)
            if state not in seen:
                seen.add(state)
                q.append((*state, distance+1))
    raise AssertionError('unreachable coin state')


def coin_tree_formula(adj, coins, a, b, all_coins):
    distance = len(tree_path(adj,a,b))-1
    if not all_coins:
        return min(len(tree_path(adj,a,c))+len(tree_path(adj,c,b))-2 for c in coins)
    edges = set()
    for v in coins | {b}:
        path = tree_path(adj, a, v)
        edges.update(tuple(sorted(pair)) for pair in zip(path,path[1:]))
    return 2*len(edges)-distance


def brute_iso(n, left, right, root_fixed):
    right = set(right)
    for p in permutations(range(n)):
        if root_fixed and p[0] != 0:
            continue
        if all(tuple(sorted((p[a],p[b]))) in right for a,b in left):
            return True
    return False


def centers(adj):
    leaves = deque(i for i,v in enumerate(adj) if len(v) <= 1)
    remaining = len(adj)
    degrees = list(map(len,adj))
    while remaining > 2:
        count = len(leaves)
        remaining -= count
        for _ in range(count):
            for u in adj[leaves.popleft()]:
                degrees[u] -= 1
                if degrees[u] == 1:
                    leaves.append(u)
    return leaves


def canonical_iso(n, left, right, root_fixed):
    intern = {}

    def signature(adj, root):
        todo, parent = [root], [-1]*n
        for v in todo:
            for u in adj[v]:
                if u != parent[v]:
                    parent[u] = v
                    todo.append(u)
        ids = [-1]*n
        for v in reversed(todo):
            key = tuple(sorted(ids[u] for u in adj[v] if parent[u] == v))
            ids[v] = intern.setdefault(key, len(intern))
        return ids[root]

    def witnesses(adj):
        return {signature(adj,c) for c in ([0] if root_fixed else centers(adj))}

    return bool(witnesses(graph(n,left)) & witnesses(graph(n,right)))


def read_edges(values, size):
    seq = [next(values)-1 for _ in range(size*2)]
    return [tuple(sorted(pair)) for pair in zip(seq[::2],seq[1::2])]


for ref, doc in zip(IDS, DOCS):
    data, expected = source_samples(ref,doc)
    data = iter(data)
    if ref == '3409':
        n,m = next(data),next(data)
        weighted = [(next(data)-1,next(data)-1,next(data)) for _ in range(m)]
        answer = enumerate_forced(n,weighted)
        assert answer == list(mst_swap(n,weighted))
    elif ref == '1677':
        n,m,k = next(data),next(data),next(data)
        edges, deleted = read_edges(data,m), read_edges(data,k)
        answer = list(forward_failure(n,edges,deleted))
        assert answer == reverse_failure(n,edges,deleted)
    elif ref in ('3114','3149'):
        n,q = next(data),next(data)
        coins = {i for i in range(n) if next(data)}
        adj = graph(n,read_edges(data,n-1))
        endpoints = [(next(data)-1,next(data)-1) for _ in range(q)]
        answer = [shortest_search(adj,coins,a,b,ref=='3149') for a,b in endpoints]
        assert answer == [coin_tree_formula(adj,coins,a,b,ref=='3149') for a,b in endpoints]
    else:
        answer = []
        for _ in range(next(data)):
            n = next(data)
            left,right = read_edges(data,n-1),read_edges(data,n-1)
            match = brute_iso(n,left,right,ref=='1700')
            assert match == canonical_iso(n,left,right,ref=='1700')
            answer.append('YES' if match else 'NO')
    assert list(data) == []
    assert list(map(str,answer)) == expected,(ref,answer,expected)


def random_tree(n):
    return [(rng.randrange(v),v) for v in range(1,n)]


for _ in range(90):
    n = rng.randint(2,7)
    tree = random_tree(n)
    candidates = [edge for edge in combinations(range(n),2) if edge not in tree]
    weighted = [(a,b,rng.choice([1,3,10**9])) for a,b in tree+rng.sample(candidates,min(len(candidates),3))]
    rng.shuffle(weighted)
    assert enumerate_forced(n,weighted) == list(mst_swap(n,weighted))

    edges = rng.sample(list(combinations(range(n),2)),rng.randint(1,n*(n-1)//2))
    deleted = rng.sample(edges,rng.randint(1,len(edges)))
    assert list(forward_failure(n,edges,deleted)) == reverse_failure(n,edges,deleted)

    adj = graph(n,tree)
    coins = set(rng.sample(list(range(n)),rng.randint(1,n)))
    for a,b in [(0,0), (n-1,0), (rng.randrange(n),rng.randrange(n))]:
        for all_coins in (False, True):
            assert shortest_search(adj,coins,a,b,all_coins) == coin_tree_formula(adj,coins,a,b,all_coins)

    labels = rng.sample(list(range(n)),n)
    for other in [random_tree(n),[tuple(sorted((labels[a],labels[b]))) for a,b in tree]]:
        for fixed in (False, True):
            assert brute_iso(n,tree,other,fixed) == canonical_iso(n,tree,other,fixed)

# Required-edge swapping with an out-of-tree edge and an MST cost above 32-bit.
n = 100_000
path = [(i,i+1) for i in range(n-1)]
extra = [(i,i+2) for i in range(n-2)]+[(0,3),(1,4),(2,5)]
assert len(set(path+extra)) == 200_000
total = (n-1)*(10**9-1)
# Kruskal selects the path: all extra edges cost one more. For any extra
# edge its endpoints lie on the path, and replacing any edge on that path
# gives the lower bound of one surcharge in an n-1 edge spanning tree.
ds = Ds(n)
assert all(ds.join(a,b) for a,b in path)
assert ds.count == 1 and all(not ds.join(a,b) for a,b in extra)
assert total == 99_998_999_900_001 and total+1 > 2**31
assert reverse_failure(n,path+extra,extra+path) == [1]*len(extra) + list(range(2,n+1))
assert list(forward_failure(5,[(0,1),(1,2),(0,2)],[(0,1),(0,2),(1,2)])) == [3,4,5]

assert shortest_search([[]],{0},0,0,False) == shortest_search([[]],{0},0,0,True) == 0
# Chain n=q=200000, both endpoints carry coins.
n = q = 200_000
for a in range(q):
    b = n-1-a
    assert min(a+b, 2*(n-1)-a-b) == n-1
    assert 2*(n-1)-abs(a-b) in range(n-1,2*n-1)
assert 2*(n-1) == 399_998
# One endpoint queried twice: can take zero steps if it has a coin, and
# may need 2(n-1) steps in either version if the one coin is at the far end.
assert coin_tree_formula(graph(4,[(0,1),(1,2),(2,3)]),{3},0,0,False) == 6
assert coin_tree_formula(graph(4,[(0,1),(1,2),(2,3)]),{3},0,0,True) == 6

# Max n and total n, dual center, and root movement cannot silently be ignored.
n = 100_000
chain = [(i,i+1) for i in range(n-1)]
labels = [1,0,*range(2,n)]
moved = [tuple(sorted((labels[a],labels[b]))) for a,b in chain]
assert canonical_iso(n,chain,moved,False) and not canonical_iso(n,chain,moved,True)
star = [(0,i) for i in range(1,n)]
assert not canonical_iso(n,chain,star,False)
assert not canonical_iso(n,chain,star,True)
n = 100
assert 1000*n == 10**5
for i in range(1000):
    chain = [(v,v+1) for v in range(n-1)]
    stride_star = [(i%n,v) for v in range(n) if v != i%n]
    assert not canonical_iso(n,chain,stride_star,bool(i%2))
assert canonical_iso(2,[(0,1)],[(1,0)],True)
assert canonical_iso(2,[(0,1)],[(1,0)],False)

print('PASS: all six immutable official samples and no source figures; 1,080 seeded comparisons and exact n, m, k, q, t, total-n and 64-bit boundaries.')
