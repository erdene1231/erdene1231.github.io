"""Exhaustive and constructive sample checks for six exact official CSES examples."""
from collections import Counter, deque
from itertools import combinations, permutations, product
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-11.json').read_text())

def reading_brute(times):
    # Enumerate both readers' book orders and who reads each individual book
    # first. For each, evaluate earliest finishing times in its precedence DAG.
    n=len(times)
    orders=list(permutations(range(n)))
    best=2*sum(times)
    def precedences(orders,mask):
        a,b=orders
        edges=list(zip(a,a[1:]))+[(n+i,n+j) for i,j in zip(b,b[1:])]
        edges += [(i,n+i) if mask>>i&1 else (n+i,i) for i in range(n)]
        graph=[[] for _ in times+times]
        incoming=[0]*(2*n)
        for u,v in edges:
            graph[u].append(v)
            incoming[v]+=1
        q=deque(i for i,d in enumerate(incoming) if d==0)
        end=[times[i%n] for i in range(2*n)]
        done=0
        while q:
            u=q.popleft()
            done+=1
            for v in graph[u]:
                end[v]=max(end[v],end[u]+times[v%n])
                incoming[v]-=1
                if incoming[v]==0: q.append(v)
        return max(end) if done==2*n else best
    for pair in product(orders,repeat=2):
        for mask in range(1<<n):
            best=min(best,precedences(pair,mask))
    return best

def reading_formula(times):
    return max(sum(times),2*max(times))

def choose_sum_brute(values,target,k):
    return any(sum(values[i] for i in choice)==target for choice in combinations(range(len(values)),k))

def choose_sum3(values,target):
    for i,x in enumerate(values):
        seen={}
        for j,v in enumerate(values[i+1:],i+1):
            if target-x-v in seen: return i,seen[target-x-v],j
            seen[v]=j
    return None

def choose_sum4(values,target):
    pairs={}
    for i,x in enumerate(values):
        for j,y in enumerate(values[i+1:],i+1):
            if target-x-y in pairs: return (*pairs[target-x-y],i,j)
        for j,y in enumerate(values[:i]):
            pairs[x+y]=(j,i)
    return None

def segments_brute(values,predicate):
    return sum(predicate(values[i:j]) for i,j in combinations(range(len(values)+1),2))

def sum_prefix(values,target):
    seen=Counter({0:1})
    answer=at=0
    for x in values:
        at+=x
        answer+=seen[at-target]
        seen[at]+=1
    return answer

def sum_positive_window(values,target):
    left=score=answer=0
    for x in values:
        score+=x
        while score>target:
            score-=values[left]
            left+=1
        answer+=int(score==target)
    return answer

def distinct_window(values,k):
    left=answer=0
    stock=Counter()
    for right,v in enumerate(values):
        stock[v]+=1
        while len(stock)>k:
            x=values[left]
            stock[x]-=1
            if not stock[x]: del stock[x]
            left+=1
        answer+=right-left+1
    return answer

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    header,*values=(list(map(int,line.split())) for line in text.splitlines())
    nums=values[0]
    n,*params=header
    assert n==len(nums)
    ref=p['ref']
    if ref=='1631':
        assert f'{reading_brute(nums)}\n'==want
    elif ref in ['1641','1642']:
        indices=list(map(int,want.split()))
        k=3 if ref=='1641' else 4
        assert len(indices)==len(set(indices))==k and all(1<=i<=n for i in indices)
        assert sum(nums[i-1] for i in indices)==params[0] and choose_sum_brute(nums,params[0],k)
    elif ref in ['1660','1661']:
        assert f'{segments_brute(nums,lambda a:sum(a)==params[0])}\n'==want
    elif ref=='2428':
        assert f'{segments_brute(nums,lambda a:len(set(a))<=params[0])}\n'==want
    else: raise AssertionError(ref)
    print(ref,'original exact sample and any constructive witness verified',flush=True)

rng=Random(1660)
for n in range(1,5):
    for _ in range(5):
        books=[rng.randint(1,20) for _ in range(n)]
        assert reading_formula(books)==reading_brute(books)
assert reading_formula([1_000_000_000])==2_000_000_000
assert reading_formula([1_000_000_000]*200_000)==200_000_000_000_000
for n in range(1,13):
    for _ in range(40):
        positive=[rng.randint(1,12) for _ in range(n)]
        signed=[rng.randint(-12,12) for _ in range(n)]
        target=rng.randint(1,40)
        for k,search in [(3,choose_sum3),(4,choose_sum4)]:
            choice=search(positive,target)
            assert (choice is not None)==choose_sum_brute(positive,target,k)
            if choice: assert len(set(choice))==k and sum(positive[i] for i in choice)==target
        assert sum_positive_window(positive,target)==segments_brute(positive,lambda a:sum(a)==target)
        assert sum_prefix(signed,target-20)==segments_brute(signed,lambda a:sum(a)==target-20)
        k=rng.randint(1,n)
        assert distinct_window(positive,k)==segments_brute(positive,lambda a:len(set(a))<=k)
assert sum_prefix([0]*200_000,0)==20_000_100_000
assert distinct_window([10**9]*200_000,1)==20_000_100_000
assert choose_sum3([10**9]*3,10**9) is None and choose_sum4([10**9]*4,10**9) is None
assert choose_sum4([1,1,1,1],4)==(0,1,2,3)
print('PASS: all six exact official samples; exhaustive scheduling, index uniqueness, signed sums and repeated-value edges.')
