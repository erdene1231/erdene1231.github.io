"""Independent oracles for CSES weighted routes and directed round trips."""
from collections import deque
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
from json import loads
from math import inf
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-17.json').read_text())


def adjacency(n, edges):
    out=[[] for _ in range(n+1)]
    for a,b,w in edges:
        out[a].append((b,w))
    return out


def dijkstra(n, edges, source):
    adj=adjacency(n,edges)
    distance=[inf]*(n+1)
    distance[source]=0
    queue=[(0,source)]
    while queue:
        d,v=heappop(queue)
        if d!=distance[v]:
            continue
        for u,w in adj[v]:
            new=d+w
            if new<distance[u]:
                distance[u]=new
                heappush(queue,(new,u))
    return distance


def floyd(n, edges):
    dist=[[inf]*(n+1) for _ in range(n+1)]
    for v in range(1,n+1):
        dist[v][v]=0
    for a,b,w in edges:
        dist[a][b]=min(dist[a][b],w)
    for k in range(1,n+1):
        for a in range(1,n+1):
            for b in range(1,n+1):
                dist[a][b]=min(dist[a][b],dist[a][k]+dist[k][b])
    return dist


def high_score(n, edges):
    # Once a relaxation finishes after n steps, any strict improvement
    # must exploit a positive cycle; only improvements that can reach n count.
    adj=adjacency(n,[(b,a,w) for a,b,w in edges])
    reaches_end={n}
    stack=[n]
    while stack:
        for p,_ in adj[stack.pop()]:
            if p not in reaches_end:
                reaches_end.add(p)
                stack.append(p)
    best=[-inf]*(n+1)
    best[1]=0
    for k in range(n):
        nxt=best.copy()
        for a,b,w in edges:
            nxt[b]=max(nxt[b],best[a]+w)
        if nxt==best:
            return best[n]
        if k==n-1:
            return inf if any(nxt[v]>best[v] for v in reaches_end) else best[n]
        best=nxt
    raise AssertionError('missing graph')


def high_score_oracle(n, edges):
    adj=adjacency(n,edges)
    connectivity=floyd(n,[(a,b,1) for a,b,_ in edges])

    def enumerate_from(root, x, visited, score, cycles):
        if not cycles and x==n:
            yield score
        for y,w in adj[x]:
            if cycles and y==root:
                yield score+w
            elif y not in visited:
                yield from enumerate_from(root,y,visited|{y},score+w,cycles)

    for v in range(1,n+1):
        if connectivity[1][v]<inf and connectivity[v][n]<inf:
            if max(enumerate_from(v,v,{v},0,True),default=-inf)>0:
                return inf
    return max(enumerate_from(1,1,{1},0,False),default=-inf)


def discounted(n, edges):
    left=dijkstra(n,edges,1)
    right=dijkstra(n,[(b,a,p) for a,b,p in edges],n)
    return min((left[a]+p//2+right[b] for a,b,p in edges),default=inf)


def discounted_oracle(n, edges, use_at_most_one=True):
    two_states=[]
    for a,b,p in edges:
        two_states += [(a,b,p),(a,b+n,p//2),(a+n,b+n,p)]
    row=floyd(2*n,two_states)[1]
    return min(row[n],row[2*n]) if use_at_most_one else row[2*n]


def routes(n, edges, k):
    adj=adjacency(n,edges)
    queue=[(0,1)]
    seen=[0]*(n+1)
    answer=[]
    while queue and len(answer)<k:
        d,v=heappop(queue)
        if seen[v]>=k:
            continue
        seen[v]+=1
        if v==n:
            answer.append(d)
        for u,w in adj[v]:
            if seen[u]<k:
                heappush(queue,(d+w,u))
    return answer


def route_count_oracle(n, edges, k, cap):
    # Count flight sequences of each exact cost rather than deduplicating costs.
    # Positive prices guarantee one direction of dependency in the table.
    ways=[[0]*(n+1) for _ in range(cap+1)]
    ways[0][1]=1
    answer=[]
    for cost, row in enumerate(ways):
        if row[n]:
            answer.extend([cost]*min(row[n],k-len(answer)))
            if len(answer)==k:
                break
        for a,b,w in edges:
            if cost+w<=cap and row[a]:
                ways[cost+w][b]+=row[a]
    return answer


def cycle_directed(n, edges):
    edges=[(a,b,1) for a,b in edges if a!=b]
    adj=adjacency(n,edges)
    inc=[0]*(n+1)
    for _,b,_ in edges:
        inc[b]+=1
    queue=deque(v for v in range(1,n+1) if inc[v]==0)
    removed=0
    while queue:
        v=queue.popleft()
        removed+=1
        for u,_ in adj[v]:
            inc[u]-=1
            if inc[u]==0:
                queue.append(u)
    return removed!=n


def cycle_oracle(n, edges):
    d=floyd(n,[(a,b,1) for a,b in edges])
    return any(a!=b and d[a][b]<inf and d[b][a]<inf for a in range(1,n+1) for b in range(1,n+1))


def read_samples():
    source_path=environ.get('CSES_BATCH17_SOURCE_DIR')
    source=Path(source_path) if source_path else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
    for item in PATCHES:
        num=item['ref']
        code=lambda doc:[p['text'] for p in doc['sections'][4]['blocks'] if p['type']=='code']
        data,answer=code(item['statement'])
        assert [data,answer]==code(item['statement']['translations']['en'])
        if source:
            original=(source/(num+'.html')).read_bytes()
            assert sha256(original).hexdigest()==item['source_html_sha256']==item['statementProvenance']['sourceSha256']
            assert sha256(notice).hexdigest()==item['statementProvenance']['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',original.decode(),DOTALL)]==[data,answer]
        header,*rows=[list(map(int,line.split())) for line in data.splitlines()]
        n,m,*extra=header
        edges=rows[:m]
        answers=list(map(int,answer.split()))
        if num=='1671':
            assert len(edges)==len(rows)
            assert dijkstra(n,edges,1)[1:]==floyd(n,edges)[1][1:]==answers==[0,5,2]
        elif num=='1672':
            q,=extra
            queries=rows[m:]
            assert len(queries)==q
            roads=edges+[(b,a,w) for a,b,w in edges]
            all_pairs=floyd(n,roads)
            out=[]
            for a,b in queries:
                d=dijkstra(n,roads,a)[b]
                assert d==all_pairs[a][b]
                out.append(-1 if d==inf else d)
            assert out==answers==[5,5,8,-1,3]
        elif num=='1673':
            assert len(edges)==len(rows)
            assert high_score(n,edges)==high_score_oracle(n,edges)==5 and answers==[5]
        elif num=='1195':
            assert len(edges)==len(rows)
            assert discounted(n,edges)==discounted_oracle(n,edges)==2 and answers==[2]
        elif num=='1196':
            k,=extra
            assert len(edges)==len(rows)
            assert routes(n,edges,k)==route_count_oracle(n,edges,k,7)==answers==[4,4,7]
            fares={(a,b):p for a,b,p in edges}
            respective_paths=((1,3,4),(1,2,3,4),(1,2,4))
            assert [sum(fares[a,b] for a,b in zip(p,p[1:])) for p in respective_paths]==answers
        else:
            assert num=='1678' and len(edges)==len(rows)
            k,*witness=answers
            assert k==len(witness)==4 and witness[0]==witness[-1]
            assert len(set(witness[:-1]))==k-1>=2
            existing={tuple(e) for e in edges}
            assert all(1<=v<=n for v in witness) and all(pair in existing for pair in zip(witness,witness[1:]))
            assert cycle_directed(n,edges) and cycle_oracle(n,edges)
        print(num,answers)


def differential():
    rng=Random(20261129)
    for _ in range(120):
        n=rng.randint(2,7)
        edges=[(a,b,rng.randint(1,6)) for a in range(1,n+1) for b in range(1,n+1) if rng.randrange(5)==0]
        edges += [(1,n,rng.randint(1,6)),(1,2,1),(2,1,1)]
        assert dijkstra(n,edges,1)==floyd(n,edges)[1]
        two_way=edges+[(b,a,w) for a,b,w in edges]
        a=rng.randint(1,n)
        assert dijkstra(n,two_way,a)==floyd(n,two_way)[a]
        assert discounted(n,edges)==discounted_oracle(n,edges)==discounted_oracle(n,edges,False)
        k=rng.randint(1,10)
        assert routes(n,edges,k)==route_count_oracle(n,edges,k,25)
        gains=[(a,b,rng.randint(-7,7)) for a,b,_ in edges[:-2]]
        assert high_score(n,gains)==high_score_oracle(n,gains)
        unweighted=[(a,b) for a,b,_ in edges[:-3]]
        assert cycle_directed(n,unweighted)==cycle_oracle(n,unweighted)


def boundaries():
    weighted=[(1,2,8),(1,2,1),(2,3,4)]
    assert dijkstra(3,weighted,1)[1:]==[0,1,5]
    assert dijkstra(3,weighted,3)[1:]==[inf,inf,0]
    assert discounted(2,[(1,2,1)])==0
    assert discounted(3,[(1,2,5),(2,3,5)])==7  # floor one flight, not both or total
    assert routes(3,[(1,2,1),(2,1,1),(2,3,1)],4)==[2,4,6,8]
    assert routes(2,[(1,2,1),(1,2,1),(1,2,1)],3)==[1,1,1]
    assert high_score(4,[(1,4,-7),(1,2,0),(2,2,10)])==-7 # reached cycle, no path to n
    assert high_score(4,[(1,4,-7),(2,2,10),(2,4,0)])==-7 # cycle can reach n but not reached
    assert high_score(4,[(1,2,-6),(2,2,1),(2,4,-6)])==inf
    assert high_score(2,[(1,1,0),(1,2,-1)])==-1
    assert high_score(1,[(1,1,-7)])==0 and high_score(1,[(1,1,1)])==inf
    assert high_score(6,[(i,i+1,10**9) for i in range(1,6)])==5*10**9
    assert cycle_directed(2,[(1,2),(2,1)]) and not cycle_directed(2,[(1,2),(1,2)])
    assert not cycle_directed(1,[(1,1)])
    chain=[(i,i+1,10**9) for i in range(1,100_000)]
    assert dijkstra(100_000,chain,1)[-1]==99_999*10**9
    assert discounted(100_000,chain)==99_998*10**9+500_000_000


if __name__=='__main__':
    read_samples()
    differential()
    boundaries()
    print('PASS: six official samples, 720 differential checks, multi-route ties/cycles, source-to-destination infinity, one floored coupon, and upper-length cases.')
