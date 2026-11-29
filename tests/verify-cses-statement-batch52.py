"""Replay primary graph witnesses and compare unrelated algorithmic formulations."""
from collections import Counter, defaultdict, deque
from hashlib import sha256
from html import unescape
from itertools import combinations, groupby, product
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-52.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH52_SOURCE_DIR'])


class DSU:
    def __init__(self,n):
        self.roots=list(range(n))
        self.sizes=[1]*n
        self.parts=n

    def find(self,a):
        while self.roots[a]!=a:
            self.roots[a]=self.roots[self.roots[a]]
            a=self.roots[a]
        return a

    def union(self,a,b):
        a,b=self.find(a),self.find(b)
        if a==b:
            return False
        if self.sizes[a]<self.sizes[b]:
            a,b=b,a
        self.roots[b]=a
        self.sizes[a]+=self.sizes[b]
        self.parts-=1
        return True


def edge_multiset(edges):
    return Counter(tuple(sorted(edge)) for edge in edges)


def adjacency(n,edges):
    adj=[[] for _ in range(n)]
    for i,(a,b) in enumerate(edges):
        adj[a].append((b,i))
        adj[b].append((a,i))
    return adj


def valid_even(n,edges,witness):
    return (edge_multiset(edges)==edge_multiset(witness)
            and all(d%2==0 for d in Counter(a for a,_ in witness).values())
            and all(0<=a<n and 0<=b<n for a,b in witness))


def even_fast(n,edges):
    adj=adjacency(n,edges)
    marked=[False]*n
    tree=[False]*len(edges)
    parent=[None]*n
    roots=[]
    order=[]
    for seed in range(n):
        if marked[seed]:
            continue
        roots.append(seed)
        marked[seed]=True
        queue=[seed]
        for a in queue:
            for b,i in adj[a]:
                if not marked[b]:
                    marked[b]=tree[i]=True
                    parent[b]=a
                    queue.append(b)
        order+=queue
    directed=[edge for i,edge in enumerate(edges) if not tree[i]]
    parity=[0]*n
    for a,_ in directed:
        parity[a]^=1
    for a in reversed(order):
        b=parent[a]
        if b is None:
            continue
        if parity[a]:
            directed.append((a,b))
            parity[a]^=1
        else:
            directed.append((b,a))
            parity[b]^=1
    return None if any(parity[a] for a in roots) else directed


def even_brute(n,edges):
    for choice in product((0,1),repeat=len(edges)):
        directed=[e[::-1] if flip else e for e,flip in zip(edges,choice,strict=True)]
        if valid_even(n,edges,directed):
            return directed
    return None


def girth_fast(n,edges):
    adj=adjacency(n,edges)
    best=n+1
    for s in range(n):
        depth=[-1]*n
        parent_edge=[-1]*n
        depth[s]=0
        queue=[s]
        for a in queue:
            for b,i in adj[a]:
                if depth[b]<0:
                    depth[b]=depth[a]+1
                    parent_edge[b]=i
                    queue.append(b)
                elif i!=parent_edge[a] and i!=parent_edge[b]:
                    best=min(best,depth[a]+depth[b]+1)
        if best==1:
            break
    return best if best<=n else -1


def girth_direct(n,edges):
    adj=adjacency(n,edges)
    best=n+1
    for i,(a,b) in enumerate(edges):
        seen={a}
        queue=deque([(a,0)])
        while queue:
            u,d=queue.popleft()
            if u==b:
                best=min(best,d+1)
                break
            for v,j in adj[u]:
                if j!=i and v not in seen:
                    seen.add(v)
                    queue.append((v,d+1))
    return best if best<=n else -1


def parity_distances(adj,start):
    distance=[[-1,-1] for _ in adj]
    distance[start][0]=0
    queue=deque([(start,0)])
    while queue:
        a,parity=queue.popleft()
        other=parity^1
        for b,_ in adj[a]:
            if distance[b][other]==-1:
                distance[b][other]=distance[a][parity]+1
                queue.append((b,other))
    return distance


def walks_fast(n,edges,queries):
    graph=adjacency(n,edges)
    by_start=defaultdict(list)
    for i,(a,b,x) in enumerate(queries):
        by_start[a].append((i,b,x))
    result=[False]*len(queries)
    for a,items in by_start.items():
        distance=parity_distances(graph,a)
        for i,b,x in items:
            d=distance[b][x%2]
            result[i]=0<=d<=x
    return result


def walks_direct(n,edges,queries):
    graph=adjacency(n,edges)
    out=[]
    for a,b,steps in queries:
        frontier={a}
        for _ in range(steps):
            frontier={v for u in frontier for v,_ in graph[u]}
        out.append(b in frontier)
    return out


def transfer_fast(n,edges):
    ds=DSU(n)
    total=0
    for a,b,w in sorted(edges,key=lambda e:-e[2]):
        x,y=ds.find(a),ds.find(b)
        assert x!=y
        total+=w*ds.sizes[x]*ds.sizes[y]
        assert ds.union(a,b)
    return total


def transfer_direct(n,edges):
    graph=[[] for _ in range(n)]
    for a,b,w in edges:
        graph[a].append((b,w))
        graph[b].append((a,w))
    values={}
    for s in range(n):
        stack=[(s,-1,10**6)]
        while stack:
            u,p,lim=stack.pop()
            if s<u:
                values[s,u]=lim
            for v,w in graph[u]:
                if v!=p:
                    stack.append((v,u,min(lim,w)))
    return values


def sorted_indices(edges):
    return sorted(range(len(edges)),key=lambda i:edges[i][2])


def mst_weight(n,edges,required=()):
    ds=DSU(n)
    result=0
    required=set(required)
    for i in required:
        a,b,w=edges[i]
        if not ds.union(a,b):
            return None
        result+=w
    for i in sorted_indices(edges):
        a,b,w=edges[i]
        if i not in required and ds.union(a,b):
            result+=w
    return result if ds.parts==1 else None


def all_msts(n,edges):
    best=float('inf')
    trees=[]
    for ids in combinations(range(len(edges)),n-1):
        total=sum(edges[i][2] for i in ids)
        if total>best:
            continue
        ds=DSU(n)
        if all(ds.union(*edges[i][:2]) for i in ids) and ds.parts==1:
            if total<best:
                best,trees=total,[]
            trees.append(set(ids))
    assert trees
    return best,trees


def mst_single_fast(n,edges):
    ds=DSU(n)
    result=[False]*len(edges)
    for _,indices in groupby(sorted_indices(edges),key=lambda i:edges[i][2]):
        ids=list(indices)
        for i in ids:
            a,b,_=edges[i]
            result[i]=ds.find(a)!=ds.find(b)
        for i in ids:
            ds.union(*edges[i][:2])
    return result


def mst_set_fast(n,edges,queries):
    requested=defaultdict(lambda:defaultdict(list))
    result=[]
    for q,query in enumerate(queries):
        result.append(True)
        for i in query:
            requested[edges[i][2]][q].append(i)
    ds=DSU(n)
    for w,indices in groupby(sorted_indices(edges),key=lambda i:edges[i][2]):
        for q,targets in requested.get(w,{}).items():
            if not result[q]:
                continue
            # This query gets its own temporary DSU for equal-weight forced edges.
            vertices={}
            collapsed=[]
            for i in targets:
                roots=tuple(ds.find(a) for a in edges[i][:2])
                pair=tuple(vertices.setdefault(a,len(vertices)) for a in roots)
                collapsed.append(pair)
            local=DSU(len(vertices))
            result[q]=all(local.union(a,b) for a,b in collapsed)
        for i in indices:
            ds.union(*edges[i][:2])
    return result


def normalized_math(math):
    return re.sub(r'\s+','',unescape(math)).replace(r'\rightarrow',r'\to')


def parse_edges(lines,weighted=False):
    nums=[list(map(int,line.split())) for line in lines]
    if weighted:
        return [(a-1,b-1,w) for a,b,w in nums]
    return [(a-1,b-1) for a,b in nums]


def verify_source():
    notice=(SOURCE/'2433.html').read_bytes()
    image=(SOURCE/'speed-tree.png').read_bytes()
    image_sha=sha256(image).hexdigest()
    assert b'Creative Commons BY-NC-SA 4.0' in notice
    assert b'input from standard input and write output to standard output' in notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        formal=list(map(normalized_math,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        for doc in (item['statement'],item['statement']['translations']['en']):
            blocks=doc['sections'][4]['blocks']
            assert [x['text'] for x in blocks if x['type']=='code']==samples
            native=list(map(normalized_math,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))
            assert native==formal,ref
            if ref=='3357':
                example=html.split('Explanation',1)[1]
                routes=[normalized_math(x) for x in re.findall(r'<span class="math math-inline">(.*?)</span>',example) if r'\rightarrow' in x]
                native_routes=[normalized_math(x) for x in re.findall(r'\$([^$]+)\$',' '.join(b['text'] for b in blocks[4:])) if r'\to' in x]
                assert native_routes==routes
            if ref=='3111':
                assert image_sha==prov['sourceFigureSha256']
                assert prov['sourceFigureUrl'].endswith('/'+image_sha)
                assert prov['sourceFigureUrl'].removeprefix('https://cses.fi') in html
                graph=blocks[4]
                assert graph['artboard']['width']==313 and graph['artboard']['height']==177
                assert tuple(node['label'] for node in graph['nodes'])==('1','2','3','4')
                assert [[int(a),int(b),int(edge['label'])] for (a,b),edge in zip(graph['edges'],graph['edgeStyles'],strict=True)]==[[1,2,5],[2,3,1],[2,4,2]]
                assert all(edge['direction']=='none' for edge in graph['edgeStyles'])
                assert len(graph['shapes'])==28 and all(shape['type']=='line' for shape in graph['shapes'])
                for node,xy in zip(graph['nodes'],((29,87),(164,87),(283,24),(283,130)),strict=True):
                    assert abs(node['x']*3.13-xy[0])<1e-6 and abs(node['y']*1.77-xy[1])<1e-6
            if ref=='3408':
                assert 'The total number of edges in all sets is at most' in html
                assert '$m=6$' in blocks[-1]['text'] and '$3+1+2+2=8$' in blocks[-1]['text']
        header,*lines=samples[0].splitlines()
        n,*extra=map(int,header.split())
        out=samples[1].splitlines()
        if ref=='2179':
            edges,witness=parse_edges(lines),parse_edges(out)
            assert len(edges)==len(witness)==extra[0]
            assert valid_even(n,edges,witness)
            assert valid_even(n,edges,even_fast(n,edges)) and even_brute(n,edges) is not None
        elif ref=='1707':
            edges=parse_edges(lines)
            assert len(edges)==extra[0] and girth_fast(n,edges)==girth_direct(n,edges)==int(out[0])
        elif ref=='3357':
            m,q=extra
            edges=parse_edges(lines[:m])
            queries=parse_edges(lines[m:],weighted=True)
            assert len(queries)==q
            result=[c=='YES' for c in out]
            assert walks_fast(n,edges,queries)==walks_direct(n,edges,queries)==result
            routes=[(0,[1,3,2]),(2,[1,3,2,1,3,4]),(5,[3,4,2,3,4,2,1,3,4])]
            graph=edge_multiset(edges)
            for index,route in routes:
                path=[v-1 for v in route]
                assert (path[0],path[-1],len(path)-1)==queries[index]
                assert all(tuple(sorted((u,v))) in graph for u,v in zip(path,path[1:]))
        elif ref=='3111':
            edges=parse_edges(lines,weighted=True)
            d=transfer_direct(n,edges)
            assert [d[a,b] for a,b in combinations(range(n),2)]==[5,1,2,1,2,1]
            assert sum(d.values())==transfer_fast(n,edges)==int(out[0])
        elif ref in ('3407','3408'):
            m=extra[0]
            edges=parse_edges(lines[:m],weighted=True)
            best,trees=all_msts(n,edges)
            if ref=='3407':
                queries=[{i} for i in range(m)]
                assert mst_single_fast(n,edges)==[x=='YES' for x in out]
            else:
                q=extra[1]
                parts=[(int(a),{int(x)-1 for x in b.split()}) for a,b in zip(lines[m::2],lines[m+1::2],strict=True)]
                assert len(parts)==q and all(size==len(ids) for size,ids in parts)
                assert m==6 and sum(size for size,_ in parts)==8>m # discrepancy is preserved, not corrected
                queries=[ids for _,ids in parts]
            exact=[any(group<=tree for tree in trees) for group in queries]
            assert exact==mst_set_fast(n,edges,queries)==[c=='YES' for c in out]
            assert exact==[mst_weight(n,edges,ids)==best for ids in queries]
        else:
            raise AssertionError(ref)
        print('PASS official IDs, complete bounds, sample bytes and independent outputs:',ref)


def run_random():
    rng=random.Random(217917073357311134073408)
    for _ in range(150):
        n=rng.randint(2,9)
        pairs=[(a,b) for b in range(n) for a in range(b)]
        edges=rng.sample(pairs,rng.randint(1,min(len(pairs),10)))
        a,b=even_fast(n,edges),even_brute(n,edges)
        assert (a is None)==(b is None)
        if a is not None:
            assert valid_even(n,edges,a)
        assert girth_fast(n,edges)==girth_direct(n,edges)
        tree=[(rng.randrange(u),u) for u in range(1,n)]
        connected=sorted(set(edges+tree))
        queries=[(rng.randrange(n),rng.randrange(n),rng.randint(0,22)) for _ in range(20)]
        assert walks_fast(n,connected,queries)==walks_direct(n,connected,queries)
        weighted=[(a,b,rng.randrange(1,10**6+1)) for a,b in tree]
        assert transfer_fast(n,weighted)==sum(transfer_direct(n,weighted).values())
        n=rng.randint(2,6)
        tree={(rng.randrange(u),u) for u in range(1,n)}
        pool=[(a,b) for b in range(n) for a in range(b) if (a,b) not in tree]
        tree.update(rng.sample(pool,rng.randrange(min(len(pool),10-(n-1))+1)))
        weighted=[(a,b,rng.randint(1,5)) for a,b in sorted(tree)]
        best,minimum=all_msts(n,weighted)
        memberships=[any(i in t for t in minimum) for i in range(len(weighted))]
        assert mst_single_fast(n,weighted)==memberships
        requests=[set(rng.sample(range(len(weighted)),rng.randint(0,len(weighted)))) for _ in range(9)]
        expected=[any(r<=t for t in minimum) for r in requests]
        assert mst_set_fast(n,weighted,requests)==expected==[mst_weight(n,weighted,r)==best for r in requests]


def boundaries():
    assert even_fast(4,[(0,1),(2,3)]) is None  # global parity does not imply per-component parity
    assert girth_fast(5,[(0,1),(2,3)])==-1
    assert walks_fast(2,[(0,1)],[(0,0,0),(0,1,0),(0,0,10**9),(0,1,10**9)])==[True,False,True,False]
    equal_triangle=[(0,1,2),(1,2,2),(2,0,2)]
    assert mst_single_fast(3,equal_triangle)==[True]*3
    assert mst_set_fast(3,equal_triangle,[{0,1,2},{1,2}])==[False,True]
    n=2500
    ring=[(i,(i+1)%n) for i in range(n)]
    assert girth_fast(n,ring)==n
    dense=ring+[(i,(i+2)%n) for i in range(n)]
    assert girth_fast(n,dense)==3
    queries=[(0,1,10**9)]*10**5
    assert walks_fast(n,dense,queries)==[True]*10**5
    n=2*10**5
    path=[(i,i+1,10**6) for i in range(n-1)]
    assert transfer_fast(n,path)==19_999_900_000_000_000
    n=10**5
    large=[(i,(i+1)%n) for i in range(n)]+[(i,(i+2)%n) for i in range(n)]
    assert len(large)==2*10**5
    assert valid_even(n,large,even_fast(n,large))
    weighted=[(a,b,10**9) for a,b in large]
    assert mst_single_fast(n,weighted)==[True]*len(weighted)
    assert mst_set_fast(n,weighted,({i} for i in range(len(weighted))))==[True]*len(weighted)
    assert mst_set_fast(n,weighted,[{0,1,n},{0,1}])==[False,True]


if __name__=='__main__':
    verify_source()
    run_random()
    boundaries()
    print('PASS six byte-identical official pairs, weighted graph/route proof, 900 seeded comparisons, and maximum graph/query/integer limits.')
