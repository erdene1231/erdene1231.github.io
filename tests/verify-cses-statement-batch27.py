"""Check literal official tree-query samples and independently test boundaries."""
from collections import deque
from hashlib import sha256
from html import unescape
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-27.json').read_text())
IDS = ('cses-1135','cses-1136','cses-1137','cses-1138','cses-2134','cses-1139')
LIMIT = 200_000
MAX_VALUE = 10**9


def adjacency(n,edges):
    rows = [[] for _ in range(n)]
    for a,b in edges:
        rows[a-1].append(b-1)
        rows[b-1].append(a-1)
    return rows


def scan_path(adj,start,end):
    """BFS witness; both endpoints and all intervening vertices."""
    start,end = start-1,end-1
    predecessor = {start:None}
    queue = deque([start])
    while end not in predecessor:
        v = queue.popleft()
        for w in adj[v]:
            if w not in predecessor:
                predecessor[w] = v
                queue.append(w)
    route = []
    while end is not None:
        route.append(end)
        end = predecessor[end]
    return route


def distance_scan(n,edges,pairs):
    adj = adjacency(n,edges)
    return [len(scan_path(adj,a,b))-1 for a,b in pairs]


def count_scan(n,edges,pairs):
    adj = adjacency(n,edges)
    out = [0]*n
    for a,b in pairs:
        for v in scan_path(adj,a,b):
            out[v] += 1
    return out


def query_scan(values,edges,ops,kind):
    a = values.copy()
    adj = adjacency(len(a),edges)
    result = []
    for op,s,*rest in ops:
        if op==1:
            a[s-1] = rest[0]
            continue
        if kind=='subtree':
            result.append(sum(w for i,w in enumerate(a,1) if s-1 in scan_path(adj,1,i)))
        elif kind=='root':
            result.append(sum(a[i] for i in scan_path(adj,1,s)))
        else:
            result.append(max(a[i] for i in scan_path(adj,s,rest[0])))
    return result


def subtree_scan(a,e,o): return query_scan(a,e,o,'subtree')
def root_scan(a,e,o): return query_scan(a,e,o,'root')
def maximum_scan(a,e,o): return query_scan(a,e,o,'maximum')


def color_scan(colors,edges):
    adj = adjacency(len(colors),edges)
    paths = [scan_path(adj,1,i) for i in range(1,len(colors)+1)]
    return [len({c for c,p in zip(colors,paths) if j in p}) for j in range(len(colors))]


class TreeIndex:
    """Iterative heavy-path and rooted-subtree index; external labels map v→v-1."""
    def __init__(self,n,edges):
        adj = self.adj = adjacency(n,edges)
        self.parent = [-1]*n
        self.depth = [0]*n
        order = [0]
        for v in order:
            for w in adj[v]:
                if w!=self.parent[v]:
                    self.parent[w] = v
                    self.depth[w] = self.depth[v]+1
                    order.append(w)
        self.order = order
        self.size = [1]*n
        heavy = [-1]*n
        for v in reversed(order):
            p = self.parent[v]
            if p<0:
                continue
            self.size[p] += self.size[v]
            if heavy[p]<0 or self.size[v]>self.size[heavy[p]]:
                heavy[p] = v
        self.head = [0]*n
        self.entry = [0]*n
        self.nodes = []
        stack = [0]
        while stack:
            start = v = stack.pop()
            while v>=0:
                self.head[v] = start
                self.entry[v] = len(self.nodes)
                self.nodes.append(v)
                stack.extend(w for w in adj[v] if w!=self.parent[v] and w!=heavy[v])
                v = heavy[v]

    def shortest_lca(self,v,w):
        while (a:=self.head[v]) != (b:=self.head[w]):
            if self.depth[a]>self.depth[b]:
                v = self.parent[a]
            else:
                w = self.parent[b]
        return min((v,w),key=self.depth.__getitem__)

    def segments(self,v,w):
        while (a:=self.head[v]) != (b:=self.head[w]):
            if self.depth[a]>=self.depth[b]:
                yield self.entry[a],self.entry[v]+1
                v = self.parent[a]
            else:
                yield self.entry[b],self.entry[w]+1
                w = self.parent[b]
        l,r = sorted((self.entry[v],self.entry[w]))
        yield l,r+1

    def subtree(self,v):
        left = self.entry[v]
        return left,left+self.size[v]


def distances(n,edges,pairs):
    t = TreeIndex(n,edges)
    return [t.depth[a-1]+t.depth[b-1]-2*t.depth[t.shortest_lca(a-1,b-1)] for a,b in pairs]


def counts(n,edges,pairs):
    t = TreeIndex(n,edges)
    delta = [0]*n
    for a,b in pairs:
        lca = t.shortest_lca(a-1,b-1)
        delta[a-1] += 1
        delta[b-1] += 1
        delta[lca] -= 1
        if (parent:=t.parent[lca])>=0:
            delta[parent] -= 1
    for v in reversed(t.order[1:]):
        delta[t.parent[v]] += delta[v]
    return delta


class Fenwick:
    def __init__(self,base):
        self.t = [0]+list(base)
        for p in range(1,len(self.t)):
            q = p+(p&-p)
            if q<len(self.t):
                self.t[q] += self.t[p]

    def add(self,p,value):
        p += 1
        while p<len(self.t):
            self.t[p] += value
            p += p&-p

    def prefix(self,p):
        total = 0
        while p:
            total += self.t[p]
            p -= p&-p
        return total


def subtree_sums(values,edges,ops):
    a = values.copy()
    t = TreeIndex(len(a),edges)
    b = Fenwick(a[i] for i in t.nodes)
    result = []
    for op,s,*rest in ops:
        v = s-1
        if op==1:
            x, = rest
            b.add(t.entry[v],x-a[v])
            a[v] = x
        else:
            l,r = t.subtree(v)
            result.append(b.prefix(r)-b.prefix(l))
    return result


def root_sums(values,edges,ops):
    a = values.copy()
    t = TreeIndex(len(a),edges)
    base = [0]*(len(a)+1)
    for v in t.nodes:
        l,r = t.subtree(v)
        base[l] += a[v]
        base[r] -= a[v]
    b = Fenwick(base)
    result = []
    for op,s,*rest in ops:
        v = s-1
        if op==1:
            x, = rest
            l,r = t.subtree(v)
            b.add(l,x-a[v])
            b.add(r,a[v]-x)
            a[v] = x
        else:
            result.append(b.prefix(t.entry[v]+1))
    return result


class MaximumTree:
    def __init__(self,base):
        self.n = 1<<(len(base)-1).bit_length()
        self.t = [0]*(2*self.n)
        self.t[self.n:self.n+len(base)] = base
        for i in range(self.n-1,0,-1):
            self.t[i] = max(self.t[2*i],self.t[2*i+1])

    def assign(self,p,x):
        p += self.n
        self.t[p] = x
        while p>=2:
            p //= 2
            self.t[p] = max(self.t[2*p],self.t[2*p+1])

    def fold(self,l,r):
        l,r = l+self.n,r+self.n
        answer = 0
        while l<r:
            if l%2:
                answer = max(answer,self.t[l])
                l += 1
            if r%2:
                r -= 1
                answer = max(answer,self.t[r])
            l,r = l//2,r//2
        return answer


def path_maxima(values,edges,ops):
    t = TreeIndex(len(values),edges)
    b = MaximumTree([values[i] for i in t.nodes])
    result = []
    for op,s,x in ops:
        if op==1:
            b.assign(t.entry[s-1],x)
        else:
            result.append(max(b.fold(l,r) for l,r in t.segments(s-1,x-1)))
    return result


def distinct_colors(colors,edges):
    t = TreeIndex(len(colors),edges)
    bags = [None]*len(colors)
    out = [0]*len(colors)
    for v in reversed(t.order):
        bag = {colors[v]}
        for w in t.adj[v]:
            if w==t.parent[v]:
                continue
            child = bags[w]
            if len(child)>len(bag):
                bag,child = child,bag
            bag.update(child)
            bags[w] = None
        bags[v] = bag
        out[v] = len(bag)
    return out


IMPLEMENTATIONS = (
    (distance_scan,distances),(count_scan,counts),(subtree_scan,subtree_sums),
    (root_scan,root_sums),(maximum_scan,path_maxima),(color_scan,distinct_colors),
)


def sample_args(pid,text):
    first,*rows = text.splitlines()
    n,*counts = map(int,first.split())
    if pid in IDS[:2]:
        edges = rows[:n-1]
        queries = rows[n-1:]
        assert len(queries)==counts[0]
        return (n,parse_rows(edges),parse_rows(queries))
    labels = list(map(int,rows[0].split()))
    assert len(labels)==n
    edges = parse_rows(rows[1:n])
    if pid==IDS[-1]:
        assert len(rows)==n
        return (labels,edges)
    commands = parse_rows(rows[n:])
    assert len(commands)==counts[0]
    assert all(op[0] in (1,2) and len(op)==(3 if op[0]==1 or pid=='cses-2134' else 2) for op in commands)
    return (labels,edges,commands)


def parse_rows(rows):
    return [tuple(map(int,row.split())) for row in rows]


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def validate_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH27_SOURCE_DIR')
    for p,(oracle,alt) in zip(PATCHES,IMPLEMENTATIONS):
        doc,prov = p['statement'],p['statementProvenance']
        raw_input,raw_output = samples(doc)
        assert (raw_input,raw_output)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (raw_input,raw_output)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        args = sample_args(p['id'],raw_input)
        expected = list(map(int,raw_output.split()))
        assert oracle(*args)==expected==alt(*args),(p['id'],expected)
        print(p['id'],expected)


def differential():
    rng = Random(1139)
    for _ in range(140):
        n = rng.randint(1,18)
        p = list(range(1,n+1))
        rng.shuffle(p)
        edges = [(p[i],p[rng.randrange(i)]) for i in range(1,n)]
        rng.shuffle(edges)
        q = rng.randint(1,35)
        values = rng.choices([1,9,12,123,MAX_VALUE],k=n)
        endpoints = [tuple(rng.choices(p,k=2)) for _ in range(q)]
        ops = [(1,a,rng.choice(values)) if rng.randrange(2) else (2,a) for a,_ in endpoints]
        max_ops = [(1,a,rng.choice(values)) if rng.randrange(2) else (2,a,b) for a,b in endpoints]
        colors = rng.choices([1,7,128,MAX_VALUE],k=n)
        args = [(n,edges,endpoints)]*2 + [(values,edges,ops)]*2 + [(values,edges,max_ops),(colors,edges)]
        for (oracle,alt), fixture in zip(IMPLEMENTATIONS,args):
            assert oracle(*fixture)==alt(*fixture),(oracle.__name__,fixture)


def boundaries():
    # Endpoint identity, duplicate queries, off-path sibling exclusion and
    # root and leaf inclusion, including changes after smaller assignments.
    e = [(3,2),(2,1),(1,4),(2,5)]
    pairs = [(3,4),(3,4),(5,5),(1,1)]
    values = [9,5,2,17,8]
    point = [(2,1),(2,4),(2,2),(1,2,1),(2,2),(1,1,10),(2,3)]
    maximum = [(2,3,5),(2,4,1),(2,2,2),(1,2,20),(2,3,5),(1,2,1),(2,5,3)]
    assert distances(5,e,pairs)==[3,3,0,0]
    assert counts(5,e,pairs)==[3,2,2,2,1]
    assert subtree_sums(values,e,point)==[41,17,15,11,2]
    assert root_sums(values,e,point)==[9,26,14,10,13]
    assert path_maxima(values,e,maximum)==[8,17,5,20,8]
    assert distinct_colors([7,9,9,7,7],e)==[2,2,1,1,1]
    assert [distances(1,[],[(1,1)]),counts(1,[],[(1,1)]),distinct_colors([MAX_VALUE],[])]==[[0],[1],[1]]
    assert [subtree_sums([2],[],[(2,1),(1,1,4),(2,1)]),root_sums([2],[],[(2,1),(1,1,4),(2,1)]),path_maxima([2],[],[(2,1,1),(1,1,4),(2,1,1)])]==[[2,4]]*3

    # Maximal-depth tree exercises nonrecursive handling, final endpoints and
    # sums beyond signed 32-bit. All-equal and all-distinct color boundaries.
    chain = [(i,i+1) for i in range(1,LIMIT)]
    a = [MAX_VALUE]*LIMIT
    assert distances(LIMIT,chain,[(1,LIMIT),(LIMIT,LIMIT)])==[LIMIT-1,0]
    assert counts(LIMIT,chain,[(1,LIMIT)]*LIMIT)==[LIMIT]*LIMIT
    assert subtree_sums(a,chain,[(2,1),(1,LIMIT,1),(2,1),(2,LIMIT)])==[200_000_000_000_000,199_999_000_000_001,1]
    assert root_sums(a,chain,[(2,LIMIT),(1,1,1),(2,LIMIT),(2,1)])==[200_000_000_000_000,199_999_000_000_001,1]
    assert path_maxima(a,chain,[(2,1,LIMIT),(1,LIMIT,1),(2,LIMIT,LIMIT),(2,1,LIMIT)])==[MAX_VALUE,1,MAX_VALUE]
    assert distinct_colors(a,chain)==[1]*LIMIT
    assert distinct_colors(list(range(LIMIT,0,-1)),chain)==list(range(LIMIT,0,-1))


if __name__=='__main__':
    validate_samples()
    differential()
    boundaries()
    print('PASS: six exact samples, 840 differential streams, inclusive endpoints and 64-bit/depth bounds.')
