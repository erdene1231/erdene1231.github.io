"""Verify official samples with independent bit/graph/string semantics."""
from collections import Counter, deque
from hashlib import sha256
from html import unescape
from itertools import combinations
from json import loads
from math import comb
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall
from string import ascii_uppercase

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-41.json').read_text())
IDS = ('cses-2136','cses-3360','cses-2137','cses-2138','cses-2143','cses-2072')


def hamming_scan(words):
    return min(sum(a!=b for a,b in zip(x,y)) for x,y in combinations(words,2))


def hamming_bits(words):
    masks = [int(word,2) for word in words]
    if len(set(masks))!=len(masks):
        return 0
    best = len(words[0])
    for a,b in combinations(masks,2):
        best = min(best,(a^b).bit_count())
        if best==1:
            break
    return best


def corners_scan(grid):
    found = Counter()
    n = len(grid)
    for a,b in combinations(range(n),2):
        for x,y in combinations(range(n),2):
            u = grid[a][x]
            if u==grid[a][y]==grid[b][x]==grid[b][y]:
                found[u] += 1
    return found


def bit_rows(grid,letter):
    trans = str.maketrans({c:'1' if c==letter else '0' for c in ascii_uppercase+'01'})
    return [(int(row.translate(trans),2),frequency) for row,frequency in Counter(grid).items()]


def corner_exists(grid,letter):
    masks = []
    for mask,frequency in bit_rows(grid,letter):
        if mask.bit_count()<2:
            continue
        if frequency>=2 or any((mask&previous).bit_count()>=2 for previous in masks):
            return True
        masks.append(mask)
    return False


def corner_count(grid):
    rows = bit_rows(grid,'1')
    same = sum(comb(freq,2)*comb(mask.bit_count(),2) for mask,freq in rows)
    others = sum(a*b*comb((x&y).bit_count(),2) for (x,a),(y,b) in combinations(rows,2))
    return same+others


def graph(n,edges):
    adj = [[] for _ in range(n)]
    for a,b in edges:
        adj[a-1].append(b-1)
    return adj


def reachable_bfs(adj,a):
    ans = {a}
    work = deque((a,))
    while work:
        v = work.popleft()
        for w in adj[v]:
            if w not in ans:
                ans.add(w)
                work.append(w)
    return ans


def topological_masks(adj):
    indegree = [0]*len(adj)
    for nodes in adj:
        for v in nodes:
            indegree[v] += 1
    order = [v for v,d in enumerate(indegree) if d==0]
    for v in order:
        for w in adj[v]:
            indegree[w] -= 1
            if indegree[w]==0:
                order.append(w)
    assert len(order)==len(adj)
    sets = [0]*len(adj)
    for v in reversed(order):
        bits = 1<<v
        for w in adj[v]:
            bits |= sets[w]
        sets[v] = bits
    return sets


def strongly_connected(adj):
    n = len(adj)
    prev = [[] for _ in range(n)]
    for v,neighbors in enumerate(adj):
        for w in neighbors:
            prev[w].append(v)
    used = set()
    finish = []
    for s in range(n):
        if s in used:
            continue
        walk = [(s,False)]
        while walk:
            v,end = walk.pop()
            if end:
                finish.append(v)
            elif v not in used:
                used.add(v)
                walk.append((v,True))
                walk.extend((w,False) for w in adj[v] if w not in used)
    ci = [-1]*n
    count = 0
    for root in reversed(finish):
        if ci[root]>=0:
            continue
        ci[root] = count
        frontier = [root]
        for v in frontier:
            for w in prev[v]:
                if ci[w]<0:
                    ci[w] = count
                    frontier.append(w)
        count += 1
    return count,ci


def reachability_scc(adj,queries):
    size,ci = strongly_connected(adj)
    dag = [set() for _ in range(size)]
    for v,neighbors in enumerate(adj):
        for w in neighbors:
            if ci[v]!=ci[w]:
                dag[ci[v]].add(ci[w])
    masks = topological_masks(dag)
    return [bool((masks[ci[a-1]]>>ci[b-1])&1) for a,b in queries]


def paste_scan(s,ops):
    for a,b in ops:
        s = s[:a-1]+s[b:]+s[a-1:b]
    return s


def paste_treap(s,ops):
    n = len(s)
    rng = Random(2072)
    priorities = [0]+[rng.getrandbits(64) for _ in s]
    left,right,size = [0]*(n+1),[0]*(n+1),[0]*(n+1)
    stack = []
    for v in range(1,n+1):
        popped = 0
        while stack and priorities[v]>priorities[stack[-1]]:
            popped = stack.pop()
        left[v] = popped
        if stack:
            right[stack[-1]] = v
        stack.append(v)
    root = stack[0]

    def update(v):
        size[v] = 1+size[left[v]]+size[right[v]]

    children = [root]
    for v in children:
        if left[v]:
            children.append(left[v])
        if right[v]:
            children.append(right[v])
    for v in reversed(children):
        update(v)

    def split(v,k):
        if k==0:
            return 0,v
        if k==size[v]:
            return v,0
        length = size[left[v]]
        if length>=k:
            a,left[v] = split(left[v],k)
            update(v)
            return a,v
        right[v],b = split(right[v],k-length-1)
        update(v)
        return v,b

    def merge(a,b):
        if not a or not b:
            return a or b
        if priorities[a]>priorities[b]:
            right[a] = merge(right[a],b)
            update(a)
            return a
        left[b] = merge(a,left[b])
        update(b)
        return b

    for a,b in ops:
        if b<n:
            prefix,tail = split(root,a-1)
            detached,suffix = split(tail,b-a+1)
            root = merge(merge(prefix,suffix),detached)
    out = []
    stack = []
    while stack or root:
        if root:
            stack.append(root)
            root = left[root]
        else:
            v = stack.pop()
            out.append(s[v-1])
            root = right[v]
    return ''.join(out)


def parse_rows(rows):
    return [tuple(map(int,line.split())) for line in rows]


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH41_SOURCE_DIR')
    for p in PATCHES:
        doc,prov = p['statement'],p['statementProvenance']
        raw_in,raw_out = samples(doc)
        assert (raw_in,raw_out)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (raw_in,raw_out)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        h,*rows = raw_in.splitlines()
        n,*rest = map(int,h.split())
        pid = p['id']
        expected = raw_out.strip().split()
        if pid==IDS[0]:
            k, = rest
            assert len(rows)==n and all(len(w)==k for w in rows)
            assert hamming_scan(rows)==hamming_bits(rows)
            actual = [str(hamming_bits(rows))]
            for version in (doc,doc['translations']['en']):
                assert all(w in version['sections'][4]['blocks'][-1]['text'] for w in ('101000','001000'))
        elif pid==IDS[1]:
            k, = rest
            counts = corners_scan(rows)
            assert len(rows)==n and all(len(r)==n for r in rows)
            for a in ascii_uppercase[:k]:
                assert corner_exists(rows,a)==bool(counts[a])
            actual = ['YES' if counts[a] else 'NO' for a in ascii_uppercase[:k]]
        elif pid==IDS[2]:
            assert len(rows)==n and all(len(r)==n for r in rows)
            assert corners_scan(rows)['1']==corner_count(rows)
            actual = [str(corner_count(rows))]
        elif pid==IDS[3]:
            m, = rest
            assert len(rows)==m
            adj = graph(n,parse_rows(rows))
            brute = [len(reachable_bfs(adj,a)) for a in range(n)]
            assert brute==[mask.bit_count() for mask in topological_masks(adj)]
            actual = list(map(str,brute))
        elif pid==IDS[4]:
            m,q = rest
            edges,queries = parse_rows(rows[:m]),parse_rows(rows[m:])
            assert len(edges)==m and len(queries)==q
            adj = graph(n,edges)
            yes = [b-1 in reachable_bfs(adj,a-1) for a,b in queries]
            assert yes==reachability_scc(adj,queries)
            actual = ['YES' if x else 'NO' for x in yes]
        else:
            m, = rest
            s,*ops = rows
            operations = parse_rows(ops)
            assert len(s)==n and len(operations)==m
            assert paste_scan(s,operations)==paste_treap(s,operations)
            actual = [paste_treap(s,operations)]
        assert actual==expected,(pid,actual,expected)
        print(pid,' '.join(actual))


def randomized():
    rng = Random(2136)
    for _ in range(140):
        n = rng.randint(2,20)
        k = rng.randint(1,30)
        words = [''.join(rng.choices('01',k=k)) for _ in range(n)]
        assert hamming_scan(words)==hamming_bits(words)
        n = rng.randint(1,10)
        letters = [''.join(rng.choices('ABCDE',k=n)) for _ in range(n)]
        bits = [''.join(rng.choices('01',k=n)) for _ in range(n)]
        want = corners_scan(letters)
        assert {a for a in 'ABCDEF' if corner_exists(letters,a)}==set(want)
        assert corner_count(bits)==corners_scan(bits)['1']
        n = rng.randint(2,25)
        order = list(range(1,n+1))
        rng.shuffle(order)
        edges = [(order[0],order[-1])]+[(a,b) for a,b in combinations(order,2) if rng.random()<.12 and (a,b)!=(order[0],order[-1])]
        dag = graph(n,edges)
        assert [x.bit_count() for x in topological_masks(dag)]==[len(reachable_bfs(dag,i)) for i in range(n)]
        more = edges+[(b,a) for a,b in combinations(order,2) if rng.random()<.10]
        adj = graph(n,more)
        asks = [(rng.choice(order),rng.choice(order)) for _ in range(30)]+[(1,1)]
        assert reachability_scc(adj,asks)==[b-1 in reachable_bfs(adj,a-1) for a,b in asks]
        text = ''.join(rng.choices(ascii_uppercase,k=n))
        cuts = [tuple(sorted(rng.choices(order,k=2))) for _ in range(35)]
        assert paste_scan(text,cuts)==paste_treap(text,cuts)
    print('PASS: 840 deterministic differential cases.')


def boundaries():
    assert hamming_scan(['00','00','11'])==hamming_bits(['00','00','11'])==0
    assert hamming_bits(['0'*30,'1'*30])==30
    assert hamming_bits([f'{i:030b}' for i in range(20_000)])==1

    assert not corner_exists(['Z'],'Z') and corner_count(['1'])==0
    assert corner_exists(['ABA','CCC','ACA'],'A')
    assert not corner_exists(['AB','BA'],'A')
    assert corner_count(['101','000','101'])==1
    assert corner_count(['110','110','101'])==1
    dense = ['1'*3000]*3000
    assert corner_count(dense)==20_236_502_250_000
    letters = ['A'*3000]*3000
    assert [c for c in ascii_uppercase if corner_exists(letters,c)]==['A']

    diamond = graph(5,[(1,2),(1,3),(2,4),(3,4)])
    assert [x.bit_count() for x in topological_masks(diamond)]==[4,2,2,1,1]
    n = 50_000
    path = graph(n,[(u,u-1) for u in range(2,n+1)])
    masks = topological_masks(path)
    assert all(x.bit_count()==i for i,x in enumerate(masks,1))
    del masks,path
    clusters = graph(n,[(a,b) for i in range(1,n,5) for a,b in combinations(range(i,i+5),2)])
    assert sum(map(len,clusters))==100_000
    assert [mask.bit_count() for mask in topological_masks(clusters)]==[5,4,3,2,1]*10_000
    c = graph(5,[(1,2),(2,3),(3,1),(3,4)])
    assert reachability_scc(c,[(1,4),(4,1),(5,5),(3,2),(5,1)])==[True,False,True,True,False]
    edges = [(a,b) for v in range(1,n) for a,b in ((v,v+1),(v+1,v))]+[(1,3),(3,1)]
    assert len(edges)==100_000
    asks = [(a,n+1-a) for a in range(1,n+1)]*2
    assert len(asks)==100_000 and all(reachability_scc(graph(n,edges),asks))

    assert paste_treap('Z',[(1,1)])=='Z'
    assert paste_treap('ABCDE',[(1,5),(3,5)])=='ABCDE'
    assert paste_treap('ABCDE',[(2,4),(2,4)])==paste_scan('ABCDE',[(2,4),(2,4)])=='ADEBC'
    cap = 200_000
    s = ('QWERTZASDFGHJKLYUIOPXCVBNM'*((cap//26)+1))[:cap]
    ops = [(1,1)]*(cap-1)+[(cap-2,cap-1)]
    rotated = s[-1:]+s[:-1]
    assert len(s)==len(ops)==cap
    assert paste_treap(s,ops)==paste_scan(rotated,ops[-1:])


if __name__=='__main__':
    verify_samples()
    randomized()
    boundaries()
    print('PASS: byte-exact samples, existence/count/witness distinctions, and full-size boundaries.')
