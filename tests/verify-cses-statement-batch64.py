"""Check primary examples and independently derive answers for CSES batch 64."""
from collections import deque
from functools import lru_cache
from hashlib import sha256
from heapq import heappop, heappush, merge
from html import unescape
from itertools import accumulate, combinations, islice
import json
from math import comb
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-64.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH64_SOURCE_DIR'])


def knight_fast(x,y):
    a,b=sorted((x-1,y-1),reverse=True)
    if (a,b)==(1,0):
        return 3
    if (a,b) in ((1,1),(2,2)):
        return 4
    lower=max((a+1)//2,(a+b+2)//3)
    return lower+(lower+a+b)%2


@lru_cache(maxsize=2)
def knight_box(nx,ny):
    moves=[(a,b) for a in (-2,-1,1,2) for b in (-2,-1,1,2) if abs(a)+abs(b)==3]
    distances={(1,1):0}
    pending=[(1,1)]
    for x,y in pending:
        d=distances[x,y]
        for a,b in moves:
            at=(x+a,y+b)
            if 1<=at[0]<=nx and 1<=at[1]<=ny and at not in distances:
                pending.append(at)
                distances[at]=d+1
    return distances


def arbitrary_heap(a,k):
    baseline=sum(x for x in a if x<0)
    costs=sorted(map(abs,a))
    sums=[baseline]
    choices=[(costs[0],0)]
    while len(sums)<k:
        s,i=heappop(choices)
        sums.append(baseline+s)
        if i+1<len(costs):
            heappush(choices,(s+costs[i+1]-costs[i],i+1))
            heappush(choices,(s+costs[i+1],i+1))
    return sums


def subset_direct(a,k,m=None):
    sizes=range(len(a)+1) if m is None else (m,)
    return sorted(sum(items) for count in sizes for items in combinations(a,count))[:k]


def fixed_dp(a,m,k):
    if m==len(a)-1:
        total=sum(a)
        return [total-x for x in sorted(a,reverse=True)[:k]]
    bins=[[] for _ in range(m+1)]
    bins[0]=[0]
    for i,x in enumerate(a,1):
        for use in range(min(i,m),0,-1):
            updated=(v+x for v in bins[use-1])
            bins[use]=list(islice(merge(bins[use],updated),k))
    return bins[m]


def monotone_heap(a):
    heap=[]
    cost=0
    for x in a:
        heappush(heap,-x)
        heappush(heap,-x)
        cost+=-heappop(heap)-x
    return cost


def monotone_dp(a):
    values=list(range(min(a),max(a)+1))
    previous=[0]*len(values)
    for x in a:
        best=float('inf')
        row=[]
        for j,v in enumerate(values):
            best=min(best,previous[j])
            row.append(best+abs(v-x))
        previous=row
    return min(previous)


def food_median(a,b):
    net=list(accumulate(x-y for x,y in zip(a,b,strict=True)))
    assert net[-1]==0
    median=sorted(net)[len(net)//2]
    return sum(abs(x-median) for x in net)


def food_bfs(a,b):
    start,target=tuple(a),tuple(b)
    n=len(a)
    queue=deque([(start,0)])
    seen={start}
    while queue:
        now,cost=queue.popleft()
        if now==target:
            return cost
        for i,x in enumerate(now):
            if not x:
                continue
            for j in {(i-1)%n,(i+1)%n}-{i}:
                copied=list(now)
                copied[i]-=1
                copied[j]+=1
                state=tuple(copied)
                if state not in seen:
                    seen.add(state)
                    queue.append((state,cost+1))
    raise AssertionError((a,b))


def apply_round(a,swaps):
    out=a[:]
    for i,j in swaps:
        out[i],out[j]=out[j],out[i]
    return out


def verify_rounds(start,rounds):
    states=[]
    a=start[:]
    for swaps in rounds:
        used=[x for edge in swaps for x in edge]
        assert len(used)==len(set(used)) and all(0<=x<len(a) for x in used)
        a=apply_round(a,swaps)
        states.append(a)
    assert a==sorted(start)
    return states


def round_reflections(a):
    p=[x-1 for x in a]
    if all(i==x for i,x in enumerate(p)):
        return []
    if all(p[x]==i for i,x in enumerate(p)):
        return [[(i,x) for i,x in enumerate(p) if i<x]]
    seen=[False]*len(a)
    two=[[],[]]
    for i in range(len(a)):
        if seen[i]:
            continue
        j=i
        cycle=[]
        while not seen[j]:
            seen[j]=True
            cycle.append(j)
            j=p[j]
        for x in range(len(cycle)):
            for r in range(2):
                y=(r-x)%len(cycle)
                if x<y:
                    two[r].append((cycle[x],cycle[y]))
    return two


def matchings(values):
    if not values:
        yield ()
        return
    first,*rest=values
    yield from matchings(rest)
    for i,v in enumerate(rest):
        for tail in matchings(rest[:i]+rest[i+1:]):
            yield ((first,v),)+tail


@lru_cache(maxsize=10)
def from_goal(n):
    goal=list(range(1,n+1))
    available=list(matchings(list(range(n))))
    return available,{tuple(apply_round(goal,x)) for x in available}


def round_direct(a):
    n=len(a)
    if a==sorted(a):
        return 0
    available,near=from_goal(n)
    if tuple(a) in near:
        return 1
    assert any(tuple(apply_round(a,swaps)) in near for swaps in available)
    return 2


def norm(text):
    return re.sub(r'\s+','',unescape(text))


def verify_primary():
    notice=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in notice and b'input from standard input and write output to standard output' in notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        page=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in page
        assert '<b>Time limit:</b> 1.00 s' in page and '<b>Memory limit:</b> 512 MB' in page
        main=page.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:img|svg|figure)\b',main,re.I)
        bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',page,re.S).group(1)
        published=list(map(norm,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',page,re.S)]
        assert len(samples)==2
        for document in (item['statement'],item['statement']['translations']['en']):
            assert [b['text'] for b in document['sections'][4]['blocks'] if b['type']=='code']==samples
            native=list(map(norm,re.findall(r'\$([^$]+)\$',document['sections'][3]['blocks'][0]['text'])))
            assert native==published,ref
            note=document['sections'][4]['blocks'][-1]['text']
            if ref=='1698':
                native_trace=re.findall(r'\$(\[[\d,]+\])\$',note)
                source_trace=re.findall(r'<span class="math math-inline">(\[[\d,]+\])</span>',main)
                assert native_trace==source_trace
            if ref=='1189':
                assert re.findall(r'\$(\d+)\$',note)==['1','2','3']
        inp,out=samples
        lines=inp.splitlines()
        if ref=='3218':
            n=int(lines[0])
            points=[tuple(map(int,row.split())) for row in lines[1:]]
            expected=list(map(int,out.split()))
            assert len(points)==len(expected)==n
            box=knight_box(90,1342)
            assert [box[p] for p in points]==expected==[knight_fast(*p) for p in points]
        elif ref in ('3108','3109'):
            n,*dims=map(int,lines[0].split())
            a=list(map(int,lines[1].split()))
            assert len(a)==n
            k=dims[-1]
            ans=list(map(int,out.split()))
            if ref=='3108':
                assert len(ans)==k and ans==arbitrary_heap(a,k)==subset_direct(a,k)
            else:
                m=dims[0]
                assert len(ans)==k and ans==fixed_dp(a,m,k)==subset_direct(a,k,m)
        elif ref=='2132':
            n,*a=map(int,inp.split())
            assert n==len(a) and monotone_heap(a)==monotone_dp(a)==int(out)
        elif ref=='1189':
            n=int(lines[0])
            a,b=[list(map(int,row.split())) for row in lines[1:]]
            assert len(a)==len(b)==n and food_bfs(a,b)==food_median(a,b)==int(out)==2
            witness=a[:]
            for u,v in [(0,2),(1,2)]:
                assert (u-v)%n in (1,n-1) and witness[u]>0
                witness[u]-=1; witness[v]+=1
            assert witness==b
        elif ref=='1698':
            n,*a=map(int,inp.split())
            assert len(a)==n
            moves=iter(out.splitlines())
            rounds=int(next(moves))
            witness=[]
            for _ in range(rounds):
                count=int(next(moves))
                witness.append([tuple(int(i)-1 for i in next(moves).split()) for _ in range(count)])
            assert next(moves,None) is None
            actual=verify_rounds(a,witness)
            assert [a]+actual==[[5,2,1,3,4],[1,2,5,4,3],[1,2,3,4,5]]
            assert len(round_reflections(a))==round_direct(a)==rounds
        else:
            raise AssertionError(ref)
        print('PASS published source, exact limits and samples, verified answer/witness:',ref)


def generated():
    rng=random.Random(321831083109213211891698)
    box=knight_box(62,62)
    for _ in range(150):
        point=(rng.randint(1,54),rng.randint(1,54))
        assert knight_fast(*point)==box[point],point
        n=rng.randint(1,12)
        a=[rng.randrange(-9,11) for _ in range(n)]
        k=rng.randint(1,min(100,1<<n))
        assert arbitrary_heap(a,k)==subset_direct(a,k)
        n=rng.randint(2,12)
        a=[rng.randrange(-9,11) for _ in range(n)]
        m=rng.randint(1,n-1)
        k=rng.randint(1,min(100,comb(n,m)))
        assert fixed_dp(a,m,k)==subset_direct(a,k,m)
        a=rng.choices(range(1,20),k=rng.randint(1,30))
        assert monotone_heap(a)==monotone_dp(a)
        n=rng.randint(1,6)
        total=rng.randint(0,7)
        a=[0]*n
        b=a[:]
        for _ in range(total):
            a[rng.randrange(n)]+=1
            b[rng.randrange(n)]+=1
        assert food_median(a,b)==food_bfs(a,b)
        n=rng.randint(1,8)
        a=rng.sample(range(1,n+1),n)
        solution=round_reflections(a)
        verify_rounds(a,solution)
        assert len(solution)==round_direct(a)


def boundaries():
    box=knight_box(62,62)
    assert all(knight_fast(x,y)==box[x,y] for x in range(1,13) for y in range(1,13))
    assert [knight_fast(10**9,10**9) for _ in range(10**5)]==[666_666_666]*10**5
    # An explicit positive-board witness uses repeated (1,2)+(2,1) moves.
    blocks=333_333_333
    assert 1+3*blocks==10**9 and 2*blocks==666_666_666
    n=2*10**5
    k=n
    largest=10**9
    base=-n*largest
    assert arbitrary_heap([-largest]*n,k)==[base]+[base+largest]*(k-1)
    assert arbitrary_heap([0]*n,k)==[0]*k
    a=[largest]*(n-1)+[-largest]
    assert fixed_dp(a,n-1,k)==[(n-3)*largest]*(n-1)+[(n-1)*largest]
    assert monotone_heap([largest,1]*(n//2))==(n//2)*(largest-1)
    assert monotone_heap([1]*n)==0
    half=n//2
    nutrition=10**6
    assert food_median([nutrition]*half+[0]*half,[0]*half+[nutrition]*half)==half*half//2*nutrition
    assert food_median([5,0,0],[0,0,5])==5  # using circular wrap is cheaper
    complete_cycle=list(range(2,n+1))+[1]
    sol=round_reflections(complete_cycle)
    assert len(sol)==2
    verify_rounds(complete_cycle,sol)
    assert round_reflections([1,2,3])==[]
    assert len(round_reflections([2,1,4,3]))==1


if __name__=='__main__':
    verify_primary()
    generated()
    boundaries()
    print('PASS six literal primary pairs, 900 deterministic comparisons, all sample witnesses, signed multiplicities and published maximum sizes.')
