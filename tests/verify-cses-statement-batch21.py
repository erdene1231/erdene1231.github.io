"""Independent verification of CSES flow, cut, matching, disjoint routes and ranges."""
from collections import Counter, deque
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import accumulate, combinations
from json import loads
from math import inf
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-21.json').read_text())


def capacity_flow(n, edges):
    assert n>=2
    cap=[[0]*(n+1) for _ in range(n+1)]
    for a,b,c in edges:
        cap[a][b]+=c
    row=[r[:] for r in cap]
    flow=0
    while True:
        prev=[0]*(n+1)
        prev[1]=1
        q=deque([1])
        while q and not prev[n]:
            v=q.popleft()
            for w in range(1,n+1):
                if not prev[w] and row[v][w]:
                    prev[w]=v
                    q.append(w)
        if not prev[n]:
            break
        v=n
        path=[]
        while v!=1:
            path.append((prev[v],v))
            v=prev[v]
        by=min(row[a][b] for a,b in path)
        for a,b in path:
            row[a][b]-=by
            row[b][a]+=by
        flow+=by
    net=Counter({(a,b):cap[a][b]-row[a][b] for a,b,_ in edges if cap[a][b]>row[a][b]})
    return flow,net


def cut_oracle(n, edges):
    candidates=range(1<<(n-2))
    def cost(bitset):
        side={1}|{i+2 for i in range(n-2) if bitset>>i&1}
        return sum(c for a,b,c in edges if a in side and b not in side)
    return min(map(cost,candidates))


def connected(n, roads):
    adj=[[] for _ in range(n+1)]
    for a,b in roads:
        adj[a].append(b)
        adj[b].append(a)
    visited={1}
    q=[1]
    while q:
        for b in adj[q.pop()]:
            if b not in visited:
                visited.add(b)
                q.append(b)
    return n in visited


def street_cut_bruteforce(n, roads):
    for k in range(len(roads)+1):
        for closed in combinations(roads,k):
            if not connected(n,set(roads)-set(closed)):
                return k
    raise AssertionError('closing every street must suffice')


def school_matching(n, m, possible):
    # Augment one student at a time; existing assignments may be redirected.
    by_boy=[[] for _ in range(n+1)]
    for a,b in possible:
        by_boy[a].append(b)
    boy_for_girl=[0]*(m+1)

    def augment(a, seen):
        for b in by_boy[a]:
            if b in seen:
                continue
            seen.add(b)
            if not boy_for_girl[b] or augment(boy_for_girl[b],seen):
                boy_for_girl[b]=a
                return True
        return False

    for a in range(1,n+1):
        augment(a,set())
    return [(a,b) for b,a in enumerate(boy_for_girl) if a]


def matching_oracle(n, possible):
    options=[[] for _ in range(n+1)]
    for a,b in possible:
        options[a].append(b)

    @cache
    def assign(a, taken):
        if a>n:
            return 0
        return max([assign(a+1,taken)]+[1+assign(a+1,taken|1<<b) for b in options[a] if not(taken>>b&1)])

    return assign(1,0)


def valid_matching(matching, compatible):
    return set(matching)<=set(compatible) and len({a for a,b in matching})==len({b for a,b in matching})==len(matching)


def extract_routes(n, edges):
    best,net=capacity_flow(n,[(a,b,1) for a,b in edges])
    routes=[]
    for _ in range(best):
        prev={1:None}
        q=deque([1])
        while q and n not in prev:
            v=q.popleft()
            for a,b in net:
                if a==v and net[a,b] and b not in prev:
                    prev[b]=a
                    q.append(b)
        assert n in prev
        path=[n]
        while path[-1]!=1:
            b=path[-1]
            a=prev[b]
            net[a,b]-=1
            path.append(a)
        routes.append(path[::-1])
    return routes


def valid_routes(n, paths, edges):
    if any(not path or path[0]!=1 or path[-1]!=n for path in paths):
        return False
    used=Counter(edge for path in paths for edge in zip(path,path[1:]))
    return used<=Counter(edges)


def routes_oracle(n, edges):
    adj=[[] for _ in range(n+1)]
    for i,(a,b) in enumerate(edges):
        adj[a].append((b,i))

    def enum(v,visited,used):
        if v==n:
            yield used
            return
        for b,i in adj[v]:
            if not (visited>>b&1):
                yield from enum(b,visited|1<<b,used|1<<i)

    subsets=set(enum(1,1<<1,0))
    options={0:0}
    for route in subsets:
        for previous,count in tuple(options.items()):
            if not route&previous:
                combined=route|previous
                options[combined]=max(options.get(combined,0),count+1)
    return max(options.values())


def range_sums(values, queries):
    prefix=list(accumulate(values,initial=0))
    return [prefix[b]-prefix[a-1] for a,b in queries]


def range_minima(values, queries):
    size=1<<(len(values)-1).bit_length()
    seg=[inf]*(size*2)
    seg[size:size+len(values)]=values
    for i in range(size-1,0,-1):
        seg[i]=min(seg[i*2],seg[i*2+1])
    result=[]
    for a,b in queries:
        l,r=size+a-1,size+b
        best=inf
        while l<r:
            if l%2:
                best=min(best,seg[l])
                l+=1
            if r%2:
                r-=1
                best=min(best,seg[r])
            l//=2
            r//=2
        result.append(best)
    return result


def official_samples():
    source_env=environ.get('CSES_BATCH21_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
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
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw
        header,*rows=[tuple(map(int,r.split())) for r in sample.splitlines()]
        out=[tuple(map(int,r.split())) for r in answer.splitlines()]
        n,m,*rest=header
        if ref=='1694':
            assert len(rows)==m and out==[(6,)]
            assert capacity_flow(n,rows)[0]==cut_oracle(n,rows)==6
        elif ref=='1695':
            assert len(rows)==m and out[0]==(2,)
            removed=out[1:]
            canon=lambda roads:{tuple(sorted(edge)) for edge in roads}
            assert len(removed)==len(canon(removed))==2
            assert canon(removed)<=canon(rows)
            assert not connected(n,canon(rows)-canon(removed))
            assert street_cut_bruteforce(n,rows)==2
        elif ref=='1696':
            k,=rest
            assert len(rows)==k and out[0]==(2,)
            assert len(out[1:])==2 and valid_matching(out[1:],rows)
            assert matching_oracle(n,rows)==len(school_matching(n,m,rows))==2
        elif ref=='1711':
            assert len(rows)==m and out[0]==(2,)
            assert len(out)==1+2*out[0][0]
            routes=[]
            for length,path in zip(out[1::2],out[2::2]):
                assert length==(len(path),)
                routes.append(path)
            assert valid_routes(n,routes,rows)
            assert len(extract_routes(n,rows))==routes_oracle(n,rows)==len(routes)==2
        else:
            assert len(rows)==m+1 and len(rows[0])==n and len(out)==m
            a,*queries=rows
            if ref=='1646':
                assert range_sums(a,queries)==[sum(a[l-1:r]) for l,r in queries]==[x[0] for x in out]==[11,2,24,4]
            else:
                assert ref=='1647'
                assert range_minima(a,queries)==[min(a[l-1:r]) for l,r in queries]==[x[0] for x in out]==[2,1,1,4]
        print(ref,'literal sample and numerical result/witness checked')


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(2,7)
        edges=[(a,b) for a in range(1,n+1) for b in range(1,n+1) if a!=b and rng.randrange(4)==0]
        capacities=[(a,b,rng.randint(1,7)) for a,b in edges]
        assert capacity_flow(n,capacities)[0]==cut_oracle(n,capacities)
        paths=extract_routes(n,edges)
        assert valid_routes(n,paths,edges)
        assert len(paths)==routes_oracle(n,edges)
        roads=[e for e in combinations(range(1,n+1),2) if rng.randrange(5)==0]
        two_way=[(u,v,1) for a,b in roads for u,v in ((a,b),(b,a))]
        assert capacity_flow(n,two_way)[0]==street_cut_bruteforce(n,roads)
        m=rng.randint(1,7)
        pairs=[(a,b) for a in range(1,n+1) for b in range(1,m+1) if rng.randrange(3)==0]
        witness=school_matching(n,m,pairs)
        assert valid_matching(witness,pairs) and len(witness)==matching_oracle(n,pairs)
        n=rng.randint(1,40)
        vals=[rng.randint(1,10**9) for _ in range(n)]
        queries=[]
        for _ in range(20):
            l=rng.randint(1,n)
            queries.append((l,rng.randint(l,n)))
        assert range_sums(vals,queries)==[sum(vals[l-1:r]) for l,r in queries]
        assert range_minima(vals,queries)==[min(vals[l-1:r]) for l,r in queries]


def boundaries():
    assert capacity_flow(2,[(1,2,10**9)]*1000)[0]==10**12
    assert capacity_flow(2,[(2,1,2)])[0]==0
    assert capacity_flow(4,[(1,2,5),(2,4,5),(1,3,5),(3,4,5),(4,1,20)])[0]==10
    assert street_cut_bruteforce(4,[(1,2),(3,4)])==0
    assert len(school_matching(2,2,[(1,1),(1,2),(2,1)]))==2
    assert len(school_matching(1,3,[(1,1),(1,2),(1,3)]))==1
    assert school_matching(2,2,[])==[]
    edges=[(1,2),(2,4),(1,3),(3,4),(4,5),(4,6),(5,7),(6,7)]
    routes=extract_routes(7,edges)
    assert len(routes)==2 and all(4 in path for path in routes) and valid_routes(7,routes,edges)
    assert not valid_routes(7,[routes[0],routes[0]],edges)
    assert extract_routes(3,[(2,1),(1,2)])==[]
    big=[10**9]*200_000
    qs=[(1,200_000),(1,1),(200_000,200_000)]
    assert range_sums(big,qs)==[2*10**14,10**9,10**9]
    big[-1]=1
    assert range_minima(big,qs)==[1,10**9,1]


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six exact official samples, 900 deterministic differential checks, capacity overflow bounds, shared vertices without reused edges, matching reroutes and inclusive singleton/full ranges.')
