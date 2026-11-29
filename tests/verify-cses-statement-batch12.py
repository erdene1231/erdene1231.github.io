"""Validate six literal CSES examples with independent oracles and edge checks."""
from bisect import bisect_right, insort
from collections import Counter, deque
from functools import lru_cache
from itertools import accumulate, combinations
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-12.json').read_text())
MOD=10**9+7

def split_brute(values,k):
    return min(max(sum(values[a:b]) for a,b in zip([0,*cuts],[*cuts,len(values)]))
               for cuts in combinations(range(1,len(values)),k-1))

def split_binary(values,k):
    lo,hi=max(values)-1,sum(values)
    def feasible(limit):
        pieces=1
        value=0
        for x in values:
            if value+x>limit:
                value=0
                pieces+=1
            value+=x
        return pieces<=k
    while hi-lo>1:
        mid=(hi+lo)//2
        if feasible(mid): hi=mid
        else: lo=mid
    return hi

def festival_brute(movies,k):
    shows=sorted(movies)
    @lru_cache(None)
    def dp(i,until):
        if i==len(shows): return 0
        a,b=shows[i]
        best=dp(i+1,until)
        for j,last in enumerate(until):
            if last<=a:
                best=max(best,1+dp(i+1,tuple(sorted(until[:j]+(b,)+until[j+1:]))))
        return best
    return dp(0,(0,)*k)

def festival_greedy(movies,k):
    deadlines=[0]*k
    count=0
    for a,b in sorted(movies,key=lambda m:m[1]):
        j=bisect_right(deadlines,a)-1
        if j>=0:
            deadlines.pop(j)
            insort(deadlines,b)
            count+=1
    return count

def bounded_brute(values,a,b):
    return max(sum(values[l:r]) for l,r in combinations(range(len(values)+1),2) if a<=r-l<=b)

def bounded_linear(values,a,b):
    pre=list(accumulate(values,initial=0))
    queue=deque()
    best=float('-inf')
    for right in range(a,len(pre)):
        start=right-a
        while queue and pre[queue[-1]]>=pre[start]: queue.pop()
        queue.append(start)
        while queue[0]<right-b: queue.popleft()
        best=max(best,pre[right]-pre[queue[0]])
    return best

def ways_of(target,coins):
    if target==0:
        yield ()
    else:
        for coin in coins:
            if coin<=target:
                for way in ways_of(target-coin,coins):
                    yield (coin,*way)

def minimum_bfs(coins,target):
    q=deque([(0,0)])
    seen={0}
    while q:
        score,coins_so_far=q.popleft()
        if score==target: return coins_so_far
        for c in coins:
            nxt=score+c
            if nxt<=target and nxt not in seen:
                seen.add(nxt)
                q.append((nxt,coins_so_far+1))
    return -1

def minimum_dp(coins,target):
    dp=[0]+[target+1]*target
    for x in range(1,target+1):
        dp[x]=min((1+dp[x-c] for c in coins if c<=x),default=target+1)
    return dp[-1] if dp[-1]<=target else -1

def ordered_dp(coins,target):
    dp=[1]+[0]*target
    for x in range(1,target+1):
        dp[x]=sum(dp[x-c] for c in coins if c<=x)%MOD
    return dp[-1]

def fibonacci_pair(n):
    if n==0: return 0,1
    a,b=fibonacci_pair(n//2)
    x,y=a*(2*b-a)%MOD,(a*a+b*b)%MOD
    return ((x,y) if n%2==0 else (y,(x+y)%MOD))

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    header,*rows=(list(map(int,line.split())) for line in text.splitlines())
    n,*extra=header
    ref=p['ref']
    if ref=='1085':
        values=rows[0]
        assert n==len(values)
        result=split_brute(values,*extra)
        assert [sum(values[:2]),values[2],sum(values[3:])]==[6,7,8]
    elif ref=='1632':
        assert n==len(rows)
        result=festival_brute(rows,*extra)
    elif ref=='1644':
        values=rows[0]
        assert n==len(values)
        result=bounded_brute(values,*extra)
    elif ref=='1633':
        choices=list(ways_of(n,range(1,7)))
        assert set(choices)=={(1,1,1),(1,2),(2,1),(3,)}
        result=len(choices)
    elif ref=='1634':
        assert n==len(rows[0])
        result=minimum_bfs(rows[0],*extra)
        assert sum([5,5,1])==extra[0]
    elif ref=='1635':
        assert n==len(rows[0])
        choices=list(ways_of(*extra,rows[0]))
        counts=Counter(tuple(sorted(s)) for s in choices)
        assert counts==Counter({(2,2,5):3,(3,3,3):1,(2,2,2,3):4})
        result=len(choices)%MOD
    else: raise AssertionError(ref)
    assert f'{result}\n'==want
    print(ref,'independent original sample verified',flush=True)

rng=Random(1635)
for n in range(1,10):
    for _ in range(30):
        vals=[rng.randint(1,25) for i in range(n)]
        signed=[rng.randint(-25,25) for _ in range(n)]
        a,b=sorted(rng.randint(1,n) for _ in range(2))
        k=rng.randint(1,n)
        movies=[(rng.randint(1,12),rng.randint(13,25)) if i%2 else (i+1,i+2) for i in range(n)]
        assert split_binary(vals,k)==split_brute(vals,k)
        assert festival_greedy(movies,k)==festival_brute(movies,k)
        assert bounded_linear(signed,a,b)==bounded_brute(signed,a,b)
        coins=rng.sample(range(1,13),rng.randint(1,8))
        target=rng.randint(1,15)
        assert minimum_dp(coins,target)==minimum_bfs(coins,target)
        assert ordered_dp(coins,target)==sum(1 for _ in ways_of(target,coins))%MOD
assert split_binary([10**9]*200_000,1)==200_000_000_000_000
assert split_binary([5],1)==5
assert festival_greedy([(1,5),(5,7),(7,8)],1)==3
assert bounded_linear([-10**9]*200_000,200_000,200_000)==-200_000_000_000_000
assert minimum_dp([2,6],7)==-1
assert minimum_dp([1],10**6)==10**6
assert ordered_dp([1,2],10**6)==fibonacci_pair(10**6+1)[0]
print('PASS: six official samples, exact explained witnesses, differential and limit checks.')
