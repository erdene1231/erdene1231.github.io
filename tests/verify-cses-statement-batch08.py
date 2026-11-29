"""Cross-check the six official CSES examples and important boundary semantics."""
from bisect import bisect_right
from functools import lru_cache
from itertools import combinations
from pathlib import Path
from random import Random
import json

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-08.json').read_text())

def apartments_brute(desired,rooms,k):
    @lru_cache(None)
    def solve(i,mask):
        if i==len(desired): return 0
        best=solve(i+1,mask)
        for j,x in enumerate(rooms):
            if not (mask>>j&1) and abs(x-desired[i])<=k:
                best=max(best,1+solve(i+1,mask|(1<<j)))
        return best
    return solve(0,0)

def apartments_sorted(targets,rooms,k):
    targets=sorted(targets)
    rooms=sorted(rooms)
    hit=i=j=0
    while i<len(targets) and j<len(rooms):
        if rooms[j]<targets[i]-k: j+=1
        elif rooms[j]>targets[i]+k: i+=1
        else: hit+=1; i+=1; j+=1
    return hit

def wheel_brute(weights,total):
    @lru_cache(None)
    def solve(remaining):
        if not remaining: return 0
        lead,*rest=remaining
        best=1+solve(tuple(rest))
        for i,other in enumerate(rest):
            if lead+other<=total:
                best=min(best,1+solve(tuple(rest[:i]+rest[i+1:])))
        return best
    return solve(tuple(weights))

def wheel_sorted(weights,limit):
    weights=sorted(weights)
    i,j=0,len(weights)-1
    gondolas=0
    while i<=j:
        if i<j and weights[i]+weights[j]<=limit: i+=1
        j-=1; gondolas+=1
    return gondolas

def tickets_brute(prices,limits):
    tickets=list(prices)
    out=[]
    for cap in limits:
        val=max((x for x in tickets if x<=cap),default=-1)
        out.append(val)
        if val!=-1: tickets.remove(val)
    return out

def tickets_sorted(prices,limits):
    tickets=sorted(prices)
    out=[]
    for cap in limits:
        i=bisect_right(tickets,cap)
        out.append(tickets.pop(i-1) if i else -1)
    return out

def diners_brute(visits):
    return max(sum(a<=t<b for a,b in visits) for t,_ in visits)

def diners_sweep(visits):
    events=sorted([(a,1) for a,_ in visits]+[(b,-1) for _,b in visits])
    count=best=0
    for _,delta in events:
        count+=delta;best=max(best,count)
    return best

def movies_brute(intervals):
    for k in range(len(intervals),-1,-1):
        for chosen in combinations(intervals,k):
            order=sorted(chosen)
            if all(a[1]<=b[0] for a,b in zip(order,order[1:])): return k

def movies_sorted(intervals):
    count=end=0
    for a,b in sorted(intervals,key=lambda z:z[1]):
        if a>=end: count+=1; end=b
    return count

def two_sum_brute(nums,target):
    return any(a+b==target for a,b in combinations(nums,2))

def two_sum_hash(nums,target):
    seen={}
    for j,x in enumerate(nums,1):
        if target-x in seen: return seen[target-x],j
        seen[x]=j
    return None

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    lines=[list(map(int,line.split())) for line in text.splitlines()]
    ref=p['ref']
    if ref=='1084':
        (n,m,k),a,b=lines
        assert len(a)==n and len(b)==m and f'{apartments_brute(a,b,k)}\n'==want
    if ref=='1090':
        (n,x),weights=lines
        assert len(weights)==n and f'{wheel_brute(weights,x)}\n'==want
    if ref=='1091':
        (n,m),prices,limits=lines
        assert len(prices)==n and len(limits)==m
        assert ''.join(f'{p}\n' for p in tickets_brute(prices,limits))==want
    if ref in ['1619','1629']:
        (n,),*intervals=lines
        assert len(intervals)==n
        got=(diners_brute if ref=='1619' else movies_brute)(intervals)
        assert f'{got}\n'==want
    if ref=='1640':
        (n,target),nums=lines
        i,j=map(int,want.split())
        assert n==len(nums) and 1<=i<=n and 1<=j<=n and i!=j
        assert nums[i-1]+nums[j-1]==target and two_sum_brute(nums,target)
    print(ref,'official sample verified',flush=True)

rng=Random(1630)
for n in range(1,9):
    for _ in range(35):
        desired=[rng.randint(1,20) for _ in range(n)]
        rooms=[rng.randint(1,20) for _ in range(rng.randint(1,8))]
        k=rng.randint(0,4)
        assert apartments_brute(desired,rooms,k)==apartments_sorted(desired,rooms,k)
        cap=rng.randint(1,20)
        weights=[rng.randint(1,cap) for _ in range(n)]
        assert wheel_brute(weights,cap)==wheel_sorted(weights,cap)
        assert tickets_brute(desired,rooms)==tickets_sorted(desired,rooms)
        times=rng.sample(range(1,80),2*n)
        intervals=[sorted([a,b]) for a,b in zip(times[::2],times[1::2])]
        assert diners_brute(intervals)==diners_sweep(intervals)
        a=[rng.randint(1,19) for _ in range(n)]
        intervals=[(v,v+rng.randint(1,8)) for v in a]
        assert movies_brute(intervals)==movies_sorted(intervals)
        proof=two_sum_hash(desired,cap)
        assert (proof is not None)==two_sum_brute(desired,cap)
        if proof:
            i,j=proof
            assert 1<=i<j<=n and desired[i-1]+desired[j-1]==cap
assert tickets_sorted([5,5],[5,5,5])==[5,5,-1]
assert apartments_sorted([5,5],[5],0)==1
assert apartments_sorted([10**9],[1],10**9)==1
assert wheel_sorted([1,1,1],1)==3
assert movies_sorted([(1,4),(4,7),(7,10**9)])==3
assert two_sum_hash([10**9],10**9) is None
assert two_sum_hash([5,5],10)==(1,2)
print('PASS: six original sample pairs and independent edge/differential cases.')
