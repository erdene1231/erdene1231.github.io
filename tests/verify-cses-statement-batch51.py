"""Independently validate official graph witnesses, traversal semantics and bounds."""
from collections import Counter, deque
from hashlib import sha256
from heapq import heapify, heappop, heappush
from html import unescape
from itertools import permutations, product
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-51.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH51_SOURCE_DIR'])


def adjacency(n,edges,directed=False):
    out=[[] for _ in range(n)]
    for u,v in edges:
        out[u].append(v)
        if not directed:
            out[v].append(u)
    return out


def shop_fast(n,edges,shops):
    graph=adjacency(n,edges)
    best=[{} for _ in range(n)]
    queue=deque()
    for s in shops:
        best[s][s]=0
        queue.append((s,s,0))
    while queue:
        u,source,d=queue.popleft()
        for v in graph[u]:
            if len(best[v])<2 and source not in best[v]:
                best[v][source]=d+1
                queue.append((v,source,d+1))
    return [min((d for source,d in by_shop.items() if source!=v),default=-1)
            for v,by_shop in enumerate(best)]


def shop_direct(n,edges,shops):
    graph=adjacency(n,edges)
    result=[]
    for start in range(n):
        visited={start}
        queue=deque([(start,0)])
        answer=-1
        while queue:
            u,d=queue.popleft()
            if d and u in shops:
                answer=d
                break
            for v in graph[u]:
                if v not in visited:
                    visited.add(v)
                    queue.append((v,d+1))
        result.append(answer)
    return result


def edge_key(out):
    return Counter(tuple(sorted(e)) for e in out)


def prufer_decode(n,code):
    degree=[1]*n
    for u in code:
        degree[u]+=1
    leaves=[u for u in range(n) if degree[u]==1]
    heapify(leaves)
    output=[]
    for u in code:
        leaf=heappop(leaves)
        output.append((leaf,u))
        degree[leaf]-=1
        degree[u]-=1
        if degree[u]==1:
            heappush(leaves,u)
    output.append(tuple(leaves))
    return output


def prufer_encode_direct(n,edges):
    assert len(edges)==n-1 and len(edge_key(edges))==n-1
    graph=[set(xs) for xs in adjacency(n,edges)]
    result=[]
    for _ in range(n-2):
        leaf=next(u for u,adj in enumerate(graph) if len(adj)==1)
        neighbor=graph[leaf].pop()
        graph[neighbor].remove(leaf)
        result.append(neighbor)
    assert sum(map(len,graph))==2
    return result


def post_indexed(pre,ino):
    idx={u:i for i,u in enumerate(ino)}
    answer=[]
    pending=[(0,0,len(pre),False)]
    while pending:
        first,left,right,again=pending.pop()
        if left==right:
            continue
        root=pre[first]
        if again:
            answer.append(root)
        else:
            mid=idx[root]
            assert left<=mid<right
            pending.append((first,left,right,True))
            pending.append((first+mid-left+1,mid+1,right,False))
            pending.append((first+1,left,mid,False))
    return answer


def post_slicing(pre,ino):
    if not pre:
        return []
    root=pre[0]
    split=ino.index(root)
    return post_slicing(pre[1:split+1],ino[:split])+post_slicing(pre[split+1:],ino[split+1:])+[root]


def random_binary(n,rng):
    nodes=rng.sample(range(n),n)
    children=[[None,None] for _ in range(n)]
    slots=[(nodes[0],0),(nodes[0],1)]
    for u in nodes[1:]:
        p,side=slots.pop(rng.randrange(len(slots)))
        children[p][side]=u
        slots.extend([(u,0),(u,1)])
    def walk(u):
        if u is None:
            return [],[],[]
        a,b,c=walk(children[u][0])
        d,e,f=walk(children[u][1])
        return [u]+a+d,b+[u]+e,c+f+[u]
    return walk(nodes[0])


def positions(order):
    idx=[0]*len(order)
    for i,x in enumerate(order):
        idx[x]=i
    return idx


def schedule_fast(n,requirements):
    indegree_reverse=[0]*n
    incoming=[[] for _ in range(n)]
    for u,v in requirements:
        indegree_reverse[u]+=1
        incoming[v].append(u)
    available=[-i for i,d in enumerate(indegree_reverse) if not d]
    heapify(available)
    reversed_order=[]
    while available:
        u=-heappop(available)
        reversed_order.append(u)
        for v in incoming[u]:
            indegree_reverse[v]-=1
            if indegree_reverse[v]==0:
                heappush(available,-v)
    assert len(reversed_order)==n
    return reversed_order[::-1]


def schedule_brute(n,requirements):
    winner=None
    for proposed in permutations(range(n)):
        rank=positions(proposed)
        if all(rank[a]<rank[b] for a,b in requirements):
            if winner is None or rank<winner:
                winner=rank
                order=list(proposed)
    assert winner is not None
    return order


def orient_dag(edges):
    return [(min(u,v),max(u,v)) for u,v in edges]


def is_dag(n,directed):
    g=adjacency(n,directed,directed=True)
    incoming=[0]*n
    for _,v in directed:
        incoming[v]+=1
    queue=[v for v in range(n) if incoming[v]==0]
    for u in queue:
        for v in g[u]:
            incoming[v]-=1
            if incoming[v]==0:
                queue.append(v)
    return len(queue)==n


def fully_connected(n,directed):
    for edges in (directed,[(v,u) for u,v in directed]):
        g=adjacency(n,edges,directed=True)
        seen={0}
        pending=[0]
        for u in pending:
            for v in g[u]:
                if v not in seen:
                    seen.add(v)
                    pending.append(v)
        if len(seen)!=n:
            return False
    return True


def orient_strong(n,edges):
    graph=[[] for _ in range(n)]
    for i,(u,v) in enumerate(edges):
        graph[u].append((v,i))
        graph[v].append((u,i))
    used=[False]*len(edges)
    tin=[-1]*n
    low=[0]*n
    parent=[-1]*n
    tin[0]=0
    time=1
    orientation=[]
    stack=[(0,iter(graph[0]))]
    while stack:
        u,f=stack[-1]
        edge=next(f,None)
        if edge is None:
            stack.pop()
            p=parent[u]
            if p!=-1:
                if low[u]>tin[p]:
                    return None
                low[p]=min(low[p],low[u])
            continue
        v,i=edge
        if used[i]:
            continue
        used[i]=True
        orientation.append((u,v))
        if tin[v]==-1:
            parent[v]=u
            tin[v]=low[v]=time
            time+=1
            stack.append((v,iter(graph[v])))
        else:
            low[u]=min(low[u],tin[v])
    return orientation if time==n else None


def orient_strong_brute(n,edges):
    for flips in product((False,True),repeat=len(edges)):
        answer=[edge[::-1] if flip else edge for edge,flip in zip(edges,flips,strict=True)]
        if fully_connected(n,answer):
            return answer
    return None


def parse_edges(lines):
    pairs=[tuple(int(x)-1 for x in line.split()) for line in lines]
    assert all(len(pair)==2 for pair in pairs)
    return pairs


def clean(math):
    return re.sub(r'\s+','',unescape(math)).replace(r'\dots',r'\ldots')


def verify_primary():
    source_notice=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in source_notice
    assert b'input from standard input and write output to standard output' in source_notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(source_notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        detail=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:svg|img|figure)\b',detail,re.I)
        raw_bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        formal=list(map(clean,re.findall(r'<span class="math math-inline">(.*?)</span>',raw_bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        for doc in (item['statement'],item['statement']['translations']['en']):
            native_samples=[x['text'] for x in doc['sections'][4]['blocks'] if x['type']=='code']
            assert native_samples==samples
            native_bounds=list(map(clean,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))
            assert native_bounds==formal,ref
        header,*lines=samples[0].splitlines()
        n,*extra=map(int,header.split())
        out=samples[1].splitlines()
        if ref=='3303':
            m,k=extra
            shops={int(x)-1 for x in lines[0].split()}
            edges=parse_edges(lines[1:])
            assert len(edges)==m and len(shops)==k
            assert shop_direct(n,edges,shops)==shop_fast(n,edges,shops)==list(map(int,out[0].split()))
        elif ref=='1134':
            code=[int(x)-1 for x in lines[0].split()]
            expected=parse_edges(out)
            assert prufer_encode_direct(n,expected)==code
            assert edge_key(prufer_decode(n,code))==edge_key(expected)
        elif ref=='1702':
            pre,ino=([int(x)-1 for x in line.split()] for line in lines)
            assert len(pre)==len(ino)==n
            assert post_indexed(pre,ino)==post_slicing(pre,ino)==[int(x)-1 for x in out[0].split()]
        elif ref=='1757':
            edges=parse_edges(lines)
            assert len(edges)==extra[0]
            assert schedule_fast(n,edges)==schedule_brute(n,edges)==[int(x)-1 for x in out[0].split()]
        elif ref=='1756':
            edges,expected=parse_edges(lines),parse_edges(out)
            assert len(edges)==len(expected)==extra[0] and edge_key(edges)==edge_key(expected)
            assert is_dag(n,expected)
            assert is_dag(n,orient_dag(edges))
        elif ref=='2177':
            edges,expected=parse_edges(lines),parse_edges(out)
            assert len(edges)==len(expected)==extra[0] and edge_key(edges)==edge_key(expected)
            assert fully_connected(n,expected)
            result=orient_strong(n,edges)
            assert result is not None and edge_key(result)==edge_key(edges) and fully_connected(n,result)
            assert orient_strong_brute(n,edges) is not None
        else:
            raise AssertionError(ref)
        print('PASS source, raw limit and sample bytes, independent output/witness:',ref)


def verify_generated():
    rng=random.Random(330311341702175717562177)
    for _ in range(150):
        n=rng.randint(1,15)
        edges=[(a,b) for b in range(n) for a in range(b) if rng.random()<0.25]
        shops=set(rng.sample(range(n),rng.randint(1,n)))
        assert shop_direct(n,edges,shops)==shop_fast(n,edges,shops)

        n=rng.randint(3,35)
        code=rng.choices(range(n),k=n-2)
        tree=prufer_decode(n,code)
        assert prufer_encode_direct(n,tree)==code

        pre,ino,post=random_binary(rng.randint(1,80),rng)
        assert post_indexed(pre,ino)==post_slicing(pre,ino)==post

        n=rng.randint(2,7)
        permutation=rng.sample(range(n),n)
        requirements=[(permutation[i],permutation[j]) for j in range(n)
                      for i in range(j) if rng.random()<0.30] or [(permutation[-2],permutation[-1])]
        assert schedule_fast(n,requirements)==schedule_brute(n,requirements)

        n=rng.randint(2,7)
        edges=[(a,b) for b in range(n) for a in range(b)]
        rng.shuffle(edges)
        edges=edges[:rng.randint(1,min(len(edges),10))]
        dag_edges=edges+edges[:rng.randrange(len(edges)+1)]
        forward=orient_dag(dag_edges)
        assert edge_key(forward)==edge_key(dag_edges) and is_dag(n,forward)

        slow=orient_strong_brute(n,edges)
        fast=orient_strong(n,edges)
        assert (slow is None)==(fast is None)
        if fast is not None:
            assert edge_key(fast)==edge_key(edges) and fully_connected(n,fast)


def verify_boundaries():
    assert shop_fast(4,[],{1,2})==[-1,-1,-1,-1]
    assert shop_fast(4,[(0,1),(1,2)],{1})==[1,-1,1,-1]
    assert schedule_fast(4,[(3,0)])==[3,0,1,2]
    assert orient_strong(4,[(0,1),(1,2),(2,0),(2,3)]) is None  # bridge
    assert orient_strong(6,[(0,1),(1,2),(2,0),(3,4),(4,5),(5,3)]) is None
    n=10**5
    path=[(u,u+1) for u in range(n-1)]
    assert shop_fast(n,path,{0})==[-1]+list(range(1,n))
    ring=path+[(n-1,0)]
    dense=ring+[(i,(i+2)%n) for i in range(n)]
    assert len(dense)==200000
    assert shop_fast(n,dense,set(range(n)))==[1]*n
    directed=orient_dag(dense)
    assert len(directed)==len(dense) and is_dag(n,directed)
    directed=orient_strong(n,dense)
    assert directed is not None and len(directed)==len(dense) and fully_connected(n,directed)
    chain=[(v,u) for u,v in path]+[(i+2,i) for i in range(n-2)]+[(n-1,v) for v in range(3)]
    assert len(chain)==200000
    assert schedule_fast(n,chain)==list(range(n-1,-1,-1))
    assert post_indexed(list(range(n)),list(range(n)))==list(range(n-1,-1,-1))
    n=2*10**5
    star=prufer_decode(n,[n-1]*(n-2))
    assert len(star)==n-1 and all(y==n-1 and 0<=x<y for x,y in star)
    assert {x for x,y in star}==set(range(n-1))


if __name__=='__main__':
    verify_primary()
    verify_generated()
    verify_boundaries()
    print('PASS six official pairs, 900 seeded differentials, distinct city/priority/orientation cases, and maximum graph and tree bounds.')
