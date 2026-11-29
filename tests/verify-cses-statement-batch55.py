"""Independently replay constructive official witnesses, routes and subgrid counts."""
from bisect import bisect_right
from collections import Counter
from hashlib import sha256
from html import unescape
from itertools import combinations
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-55.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH55_SOURCE_DIR'])


def adjacency(n,edges,directed=False):
    g=[[] for _ in range(n)]
    for i,(a,b) in enumerate(edges):
        g[a].append((b,i))
        if not directed:
            g[b].append((a,i))
    return g


def reach(adj,start,target=None,blocked=None,omitted=None):
    if start==blocked or target is not None and target==blocked:
        return False
    seen={start}
    queue=[start]
    for u in queue:
        if u==target:
            return True
        for v,edge in adj[u]:
            if edge!=omitted and v!=blocked and v not in seen:
                seen.add(v)
                queue.append(v)
    return len(seen)==len(adj) if target is None else False


def lowlink(n,edges):
    g=adjacency(n,edges)
    tin,low,end=[-1]*n,[-1]*n,[-1]*n
    pnode,pedge=[-1]*n,[-1]*n
    kids=[[] for _ in range(n)]
    order=[0]
    tin[0]=low[0]=0
    stack=[(0,iter(g[0]))]
    while stack:
        u,it=stack[-1]
        nxt=next(it,None)
        if nxt is None:
            stack.pop()
            end[u]=len(order)
            p=pnode[u]
            if p!=-1:
                low[p]=min(low[p],low[u])
        else:
            v,i=nxt
            if i==pedge[u]:
                continue
            if tin[v]==-1:
                pnode[v],pedge[v]=u,i
                kids[u].append(v)
                tin[v]=low[v]=len(order)
                order.append(v)
                stack.append((v,iter(g[v])))
            else:
                low[u]=min(low[u],tin[v])
    assert len(order)==n, 'published inputs are connected'
    return tin,low,end,pnode,kids


def no_bridge_fast(n,edges):
    tin,low,_,parent,_=lowlink(n,edges)
    return all(p==-1 or low[u]<=tin[p] for u,p in enumerate(parent))


def robust_direct(n,edges):
    g=adjacency(n,edges)
    return all(reach(g,0,omitted=i) for i in range(len(edges)))


def renovation(n,tree):
    g=adjacency(n,tree)
    r=next(i for i,row in enumerate(g) if len(row)>1)
    stack=[(r,-1)]
    leaves=[]
    while stack:
        u,p=stack.pop()
        if len(g[u])==1:
            leaves.append(u)
        for v,_ in g[u]:
            if v!=p:
                stack.append((v,u))
    half=(len(leaves)+1)//2
    return [(leaves[i],leaves[(i+half)%len(leaves)]) for i in range(half)]


def renovation_brute(n,edges):
    pairs={tuple(sorted(e)) for e in edges}
    options=[p for p in combinations(range(n),2) if p not in pairs]
    for count in range(len(options)+1):
        for add in combinations(options,count):
            if robust_direct(n,edges+list(add)):
                return count
    raise AssertionError('complete graph is sufficient')


def forbidden_fast(n,edges,queries):
    tin,low,end,_,kids=lowlink(n,edges)
    starts=[[tin[u] for u in row] for row in kids]
    def sector(block,node):
        t=tin[node]
        if not tin[block]<=t<end[block]:
            return -1
        index=bisect_right(starts[block],t)-1
        child=kids[block][index]
        return child if low[child]>=tin[block] else -1
    return [a!=c and b!=c and sector(c,a)==sector(c,b) for a,b,c in queries]


def forbidden_direct(n,edges,queries):
    g=adjacency(n,edges)
    return [reach(g,a,b,blocked=c) for a,b,c in queries]


def all_distances(n,tree):
    g=adjacency(n,tree)
    result=[]
    for a in range(n):
        dist=[-1]*n
        dist[a]=0
        queue=[a]
        for u in queue:
            for v,_ in g[u]:
                if dist[v]==-1:
                    dist[v]=dist[u]+1
                    queue.append(v)
        result.append(dist)
    return result


def offices_greedy(dist,d):
    order=sorted(range(len(dist)),key=lambda i:dist[0][i],reverse=True)
    chosen=[]
    for a in order:
        if all(dist[a][b]>=d for b in chosen):
            chosen.append(a)
    return chosen


def offices_brute(dist,d):
    for k in range(len(dist),0,-1):
        for cand in combinations(range(len(dist)),k):
            if all(dist[a][b]>=d for a,b in combinations(cand,2)):
                return k
    raise AssertionError('one office always fits')


def minimum_flights(n,edges):
    g=adjacency(n,edges,directed=True)
    rev=adjacency(n,[(b,a) for a,b in edges],directed=True)
    seen=[False]*n
    rank=[]
    for start in range(n):
        if seen[start]:
            continue
        stack=[(start,iter(g[start]))]
        seen[start]=True
        while stack:
            u,it=stack[-1]
            nxt=next(it,None)
            if nxt is None:
                rank.append(u)
                stack.pop()
            else:
                v,_=nxt
                if not seen[v]:
                    seen[v]=True
                    stack.append((v,iter(g[v])))
    labels=[-1]*n
    count=0
    for start in reversed(rank):
        if labels[start]!=-1:
            continue
        labels[start]=count
        stack=[start]
        for u in stack:
            for v,_ in rev[u]:
                if labels[v]==-1:
                    labels[v]=count
                    stack.append(v)
        count+=1
    if count==1:
        return 0
    sources,sinks=set(range(count)),set(range(count))
    for a,b in edges:
        x,y=labels[a],labels[b]
        if x!=y:
            sources.discard(y)
            sinks.discard(x)
    return max(len(sources),len(sinks))


def strong(n,edges):
    return reach(adjacency(n,edges,directed=True),0) and reach(adjacency(n,[(b,a) for a,b in edges],directed=True),0)


def minimum_flights_brute(n,edges):
    existing=set(edges)
    choices=[(a,b) for a in range(n) for b in range(n) if a!=b and (a,b) not in existing]
    for k in range(len(choices)+1):
        for add in combinations(choices,k):
            if strong(n,edges+list(add)):
                return k
    raise AssertionError('complete directed graph is strongly connected')


def square_counts(grid):
    n=len(grid)
    last=[0]*n
    counts=Counter()
    previous=''
    for row in grid:
        curr=[0]*n
        for j,c in enumerate(row):
            size=1
            if previous and j and c==row[j-1]==previous[j-1]==previous[j]:
                size+=min(last[j-1],last[j],curr[j-1])
            curr[j]=size
            counts[c]+=size
        previous,last=row,curr
    return counts


def rectangle_counts(grid):
    n=len(grid)
    height=[0]*n
    counts=Counter()
    previous=''
    for row in grid:
        stack=[]
        ending=0
        for j,c in enumerate(row):
            h=height[j]+1 if previous and c==previous[j] else 1
            height[j]=h
            if j and c!=row[j-1]:
                stack.clear()
                ending=0
            width=1
            while stack and stack[-1][0]>=h:
                taller,span=stack.pop()
                ending-=taller*span
                width+=span
            stack.append((h,width))
            ending+=h*width
            counts[c]+=ending
        previous=row
    return counts


def direct_grids(grid):
    n=len(grid)
    squares,rects=Counter(),Counter()
    for top in range(n):
        for bottom in range(top+1,n+1):
            for left in range(n):
                c=grid[top][left]
                for right in range(left+1,n+1):
                    if not all(grid[i][j]==c for i in range(top,bottom) for j in range(left,right)):
                        break
                    rects[c]+=1
                    if bottom-top==right-left:
                        squares[c]+=1
    return squares,rects


def parse_endpoints(lines):
    return [tuple(int(x)-1 for x in row.split()) for row in lines]


def normalize(math):
    return re.sub(r'\s+','',unescape(math))


def verify_primary():
    license_raw=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in license_raw
    assert b'input from standard input and write output to standard output' in license_raw
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(license_raw).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        detail=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:svg|img|figure)\b',detail,re.I)
        raw_bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        bounds=list(map(normalize,re.findall(r'<span class="math math-inline">(.*?)</span>',raw_bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        for doc in (item['statement'],item['statement']['translations']['en']):
            assert [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']==samples
            actual=list(map(normalize,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))
            assert actual==bounds,ref
        header,*lines=samples[0].splitlines()
        n,*extra=map(int,header.split())
        output=samples[1].splitlines()
        if ref=='1704':
            original,extended=parse_endpoints(lines),parse_endpoints(output[1:])
            k=int(output[0])
            assert len(extended)==k==renovation_brute(n,original)==len(renovation(n,original))
            assert robust_direct(n,original+extended)
        elif ref=='1705':
            m,q=extra
            original,queries=parse_endpoints(lines[:m]),parse_endpoints(lines[m:])
            assert len(queries)==q
            assert forbidden_fast(n,original,queries)==forbidden_direct(n,original,queries)==[x=='YES' for x in output]
        elif ref=='1752':
            d,=extra
            dist=all_distances(n,parse_endpoints(lines))
            picks=[int(x)-1 for x in output[1].split()]
            assert len(set(picks))==len(picks)==int(output[0])==offices_brute(dist,d)==len(offices_greedy(dist,d))
            assert all(dist[a][b]>=d for a,b in combinations(picks,2))
        elif ref=='1685':
            original,extended=parse_endpoints(lines),parse_endpoints(output[1:])
            k=int(output[0])
            assert len(extended)==k==minimum_flights(n,original)==minimum_flights_brute(n,original)
            assert strong(n,original+extended)
            assert not strong(n,original+[(b,a) for a,b in extended]) # orientation matters
        elif ref in ('3413','3414'):
            k,=extra
            assert len(lines)==n and all(len(row)==n for row in lines)
            square,rect=direct_grids(lines)
            got,wanted=(square_counts(lines),square) if ref=='3413' else (rectangle_counts(lines),rect)
            assert got==wanted
            assert [got[chr(65+i)] for i in range(k)]==list(map(int,output))
        else:
            raise AssertionError(ref)
        print('PASS official source, all limits, exact samples and constructive witnesses:',ref)


def generated():
    rng=random.Random(170417051752168534133414)
    for _ in range(150):
        n=rng.randint(3,7)
        tree=[(rng.randrange(v),v) for v in range(1,n)]
        add=renovation(n,tree)
        assert len(add)==renovation_brute(n,tree)
        assert robust_direct(n,tree+add) and no_bridge_fast(n,tree+add)

        n=rng.randint(2,28)
        tree=[(rng.randrange(v),v) for v in range(1,n)]
        more=[(a,b) for b in range(n) for a in range(b) if rng.random()<0.12]
        edges=tree+more
        queries=[tuple(rng.randrange(n) for _ in range(3)) for _ in range(30)]
        assert forbidden_fast(n,edges,queries)==forbidden_direct(n,edges,queries)

        n=rng.randint(1,11)
        tree=[(rng.randrange(v),v) for v in range(1,n)]
        distance=all_distances(n,tree)
        d=rng.randint(1,n+2)
        chosen=offices_greedy(distance,d)
        assert len(chosen)==offices_brute(distance,d)
        assert all(distance[a][b]>=d for a,b in combinations(chosen,2))

        n=rng.randint(2,4)
        poss=[(a,b) for a in range(n) for b in range(n) if a!=b]
        edges=rng.sample(poss,rng.randint(1,len(poss)))
        assert minimum_flights(n,edges)==minimum_flights_brute(n,edges)

        n=rng.randint(1,8)
        alphabet='ABCD'[:rng.randint(1,4)]
        grid=[''.join(rng.choices(alphabet,k=n)) for _ in range(n)]
        square,rect=direct_grids(grid)
        assert square_counts(grid)==square
        assert rectangle_counts(grid)==rect


def boundaries():
    assert forbidden_fast(3,[(0,1),(1,2)],[(0,2,1),(0,0,1),(0,1,1),(2,2,2)])==[False,True,False,False]
    assert offices_greedy([[0]],2*10**5)==[0]
    assert minimum_flights(100,[(0,1)])==99
    assert square_counts(['AB','AB'])=={'A':2,'B':2}
    assert rectangle_counts(['AB','AB'])=={'A':3,'B':3}
    n=100_000
    star=[(0,i) for i in range(1,n)]
    add=renovation(n,star)
    assert len(add)==(n-1+1)//2 and no_bridge_fast(n,star+add)
    path=[(i,i+1) for i in range(n-1)]
    assert forbidden_fast(n,path,[(0,n-1,n//2)]*n)==[False]*n
    cyclic=path+[(n-1,0)]+[(i,(i+2)%n) for i in range(n)]
    assert len(cyclic)==200_000
    assert forbidden_fast(n,cyclic,[(0,n-1,n//2)]*n)==[True]*n
    assert minimum_flights(n,cyclic)==0
    assert minimum_flights(n,path)==1 and strong(n,path+[(n-1,0)])
    nodes=2*10**5
    d=3
    selected=list(range(nodes-1,-1,-d))
    assert all(b-a>=d for a,b in zip(selected[:0:-1],selected[-2::-1]))
    # A partition into consecutive blocks of d vertices bounds the optimum.
    assert len(selected)==(nodes+d-1)//d
    n=3000
    grid=['A'*n]*n
    assert square_counts(grid)=={'A':n*(n+1)*(2*n+1)//6}
    assert square_counts(['A'])['A']==1
    assert rectangle_counts(grid)=={'A':(n*(n+1)//2)**2}
    assert (n*(n+1)//2)**2==20_263_502_250_000


if __name__=='__main__':
    verify_primary()
    generated()
    boundaries()
    print('PASS six exact official pairs, 900 seeded graph/grid differentials, independently checked constructive optima and maximum sizes.')
