"""Independent course/order, directed-route and functional-graph oracles."""
from collections import deque
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
from itertools import permutations
from json import loads
from math import inf
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-18.json').read_text())
MOD=10**9+7


def topological(n, edges):
    adjacency=[[] for _ in range(n+1)]
    incoming=[0]*(n+1)
    for a,b in edges:
        adjacency[a].append(b)
        incoming[b]+=1
    ready=deque(v for v in range(1,n+1) if incoming[v]==0)
    order=[]
    while ready:
        a=ready.popleft()
        order.append(a)
        for b in adjacency[a]:
            incoming[b]-=1
            if incoming[b]==0:
                ready.append(b)
    return (order,adjacency) if len(order)==n else (None,adjacency)


def ordered(n, edges, witness):
    if set(witness)!=set(range(1,n+1)) or len(witness)!=n:
        return False
    positions={v:i for i,v in enumerate(witness)}
    return all(positions[a]<positions[b] for a,b in edges)


def course_oracle(n, edges):
    return any(ordered(n,edges,p) for p in permutations(range(1,n+1)))


def dag_stats(n, edges):
    order,adj=topological(n,edges)
    assert order is not None
    count=[0]*(n+1)
    length=[None]*(n+1)
    count[1],length[1]=1,1
    for a in order:
        if length[a] is not None:
            for b in adj[a]:
                count[b]=(count[b]+count[a])%MOD
                length[b]=max(length[b] or 0,length[a]+1)
    return length[n],count[n]


def all_simple_paths(n, edges):
    adj=[[] for _ in range(n+1)]
    for a,b,c in edges:
        adj[a].append((b,c))

    def visit(nodes,total):
        if nodes[-1]==n:
            yield nodes,total
            return
        for b,c in adj[nodes[-1]]:
            if b not in nodes:
                yield from visit(nodes+(b,),total+c)

    return list(visit((1,),0))


def stats_oracle(n, edges):
    routes=all_simple_paths(n,edges)
    if not routes:
        return None
    cost=min(total for _,total in routes)
    sizes=[len(path)-1 for path,total in routes if total==cost]
    return cost,len(sizes)%MOD,min(sizes),max(sizes)


def cheapest_stats(n, edges):
    adj=[[] for _ in range(n+1)]
    for a,b,c in edges:
        assert c>0
        adj[a].append((b,c))
    cost=[inf]*(n+1)
    count=[0]*(n+1)
    fewest=[inf]*(n+1)
    most=[-inf]*(n+1)
    cost[1],count[1],fewest[1],most[1]=0,1,0,0
    queue=[(0,1)]
    while queue:
        d,a=heappop(queue)
        if d!=cost[a]:
            continue
        for b,c in adj[a]:
            new=d+c
            if new<cost[b]:
                cost[b],count[b],fewest[b],most[b]=new,count[a],fewest[a]+1,most[a]+1
                heappush(queue,(new,b))
            elif new==cost[b]:
                count[b]=(count[b]+count[a])%MOD
                fewest[b]=min(fewest[b],fewest[a]+1)
                most[b]=max(most[b],most[a]+1)
    return None if cost[n]==inf else (cost[n],count[n],fewest[n],most[n])


def jump_all(successor, queries):
    result=[v for v,_ in queries]
    jump=successor
    top=max((k for _,k in queries),default=0).bit_length()
    for bit in range(top):
        for i,(_,k) in enumerate(queries):
            if k>>bit&1:
                result[i]=jump[result[i]]
        if bit+1<top:
            jump=[jump[v] for v in jump]
    return result


def jump_oracle(successor, v, k):
    route=[]
    index={}
    while v not in index:
        index[v]=len(route)
        route.append(v)
        v=successor[v]
    if k<len(route):
        return route[k]
    entry=index[v]
    return route[entry+(k-entry)%(len(route)-entry)]


def to_planet(successor, target):
    pred=[[] for _ in successor]
    for x in range(1,len(successor)):
        pred[successor[x]].append(x)
    distance=[-1]*len(successor)
    distance[target]=0
    q=deque([target])
    while q:
        v=q.popleft()
        for x in pred[v]:
            if distance[x]==-1:
                distance[x]=distance[v]+1
                q.append(x)
    return distance


def first_arrival_oracle(successor, a, b):
    seen=set()
    while a not in seen:
        if a==b:
            return len(seen)
        seen.add(a)
        a=successor[a]
    return -1


def official_samples():
    source_env=environ.get('CSES_BATCH18_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
    for item in PATCHES:
        ref=item['ref']
        codes=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=codes(item['statement'])
        assert [sample,answer]==codes(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
        header,*rows=[tuple(map(int,line.split())) for line in sample.splitlines()]
        answers=list(map(int,answer.split()))
        if ref in ('1750','1160'):
            n,q=header
            successor=(0,*rows[0])
            queries=rows[1:]
            assert len(successor)==n+1 and len(queries)==q
            assert all(1<=v<=n for v in successor[1:])
            if ref=='1750':
                assert jump_all(successor,queries)==[jump_oracle(successor,*query) for query in queries]==answers==[1,2,4]
            else:
                assert [to_planet(successor,b)[a] for a,b in queries]==[first_arrival_oracle(successor,*query) for query in queries]==answers==[1,2,-1]
        else:
            n,m=header
            assert len(rows)==m
            if ref=='1679':
                order,_=topological(n,rows)
                assert ordered(n,rows,answers) and ordered(n,rows,order) and course_oracle(n,rows)
            elif ref in ('1680','1681'):
                routes=all_simple_paths(n,[(a,b,1) for a,b in rows])
                longest,count=dag_stats(n,rows)
                assert longest==max(len(path) for path,_ in routes) and count==len(routes)
                if ref=='1680':
                    k,*witness=answers
                    assert k==len(witness)==longest==4 and witness[0]==1 and witness[-1]==n
                    assert all(edge in rows for edge in zip(witness,witness[1:]))
                else:
                    assert answers==[count]==[3]
            else:
                assert ref=='1202' and tuple(answers)==cheapest_stats(n,rows)==stats_oracle(n,rows)==(5,2,1,2)
        print(ref,answers)


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(2,6)
        nodes=list(range(1,n+1))
        arbitrary=[(a,b) for a in nodes for b in nodes if rng.randrange(6)==0]
        order,_=topological(n,arbitrary)
        assert (order is not None)==course_oracle(n,arbitrary)
        if order is not None:
            assert ordered(n,arbitrary,order)

        rng.shuffle(nodes)
        dag=[(a,b) for i,a in enumerate(nodes) for b in nodes[i+1:] if rng.randrange(3)==0]
        enumerated=all_simple_paths(n,[(a,b,1) for a,b in dag])
        length,count=dag_stats(n,dag)
        assert length==max((len(path) for path,_ in enumerated),default=None)
        assert count==len(enumerated)

        priced=[(a,b,rng.randint(1,10)) for a,b in arbitrary]+[(1,n,rng.randint(1,10))]
        assert cheapest_stats(n,priced)==stats_oracle(n,priced)

        n=rng.randint(1,15)
        successor=[0]+[rng.randint(1,n) for _ in range(n)]
        queries=[(rng.randint(1,n),rng.randint(0,10**9)) for _ in range(8)]
        assert jump_all(successor,queries)==[jump_oracle(successor,v,k) for v,k in queries]
        destination=rng.randint(1,n)
        reverse=to_planet(successor,destination)
        assert reverse[1:]==[first_arrival_oracle(successor,a,destination) for a in range(1,n+1)]


def boundaries():
    assert topological(2,[(1,2),(2,1)])[0] is None
    assert dag_stats(4,[(2,3),(3,4)])==(None,0)
    assert dag_stats(4,[(2,1),(1,3),(3,4),(1,4)])==(3,2)
    assert cheapest_stats(2,[(1,2,7),(1,2,7)])==(7,2,1,1)
    assert cheapest_stats(4,[(1,4,3),(1,2,1),(2,3,1),(3,4,1)])==(3,2,1,3)
    assert cheapest_stats(1,[(1,1,1)])==(0,1,0,0)
    edges=[]
    base=1
    for _ in range(50):
        edges.extend([(base,base+1),(base,base+2),(base+1,base+3),(base+2,base+3)])
        base+=3
    assert dag_stats(base,edges)==(101,pow(2,50,MOD))
    assert cheapest_stats(base,[(a,b,1) for a,b in edges]+[(1,base,100)])==(100,(pow(2,50,MOD)+1)%MOD,1,100)
    chain=[(i,i+1) for i in range(1,100_000)]
    assert dag_stats(100_000,chain)==(100_000,1)
    assert cheapest_stats(100_000,[(a,b,10**9) for a,b in chain])==(99_999*10**9,1,99_999,99_999)
    assert jump_all([0,2,3,4,5,6,7,1],[(1,10**9),(4,0)])==[1+(10**9)%7,4]
    assert jump_all([0,1],[(1,0),(1,10**9)])==[1,1]
    assert to_planet([0,2,3,2,3,2],4)[1]==-1
    assert to_planet([0,2,3,2,3,2],4)[4]==0
    successor=[0]+list(range(2,200_001))+[200_000]
    assert to_planet(successor,200_000)[1]==199_999


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official samples, 900 deterministic differential checks, valid ordering/route witnesses, minimum-fare statistics and directed functional-graph boundaries.')
