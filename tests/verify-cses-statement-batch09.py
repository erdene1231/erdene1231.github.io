"""Independent oracles for six exact samples and related differential cases."""
from bisect import bisect_right
from collections import Counter
from functools import lru_cache
from itertools import combinations
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-09.json').read_text())
MOD=10**9+7

def max_sum_brute(nums):
    return max(sum(nums[l:r]) for l,r in combinations(range(len(nums)+1),2))

def max_sum_kadane(nums):
    ending=answer=nums[0]
    for x in nums[1:]:
        ending=max(x,ending+x)
        answer=max(answer,ending)
    return answer

def stick_brute(nums):
    return min(sum(abs(x-y) for x in nums) for y in range(min(nums),max(nums)+1))

def stick_median(nums):
    median=sorted(nums)[len(nums)//2]
    return sum(abs(x-median) for x in nums)

def collect_scan(nums):
    need=1
    rounds=0
    while need<=len(nums):
        rounds+=1
        for x in nums:
            if x==need: need+=1
    return rounds

def collect_positions(nums):
    pos={n:i for i,n in enumerate(nums)}
    return 1+sum(pos[n]>pos[n+1] for n in range(1,len(nums)))

def towers_brute(nums):
    @lru_cache(None)
    def dfs(i,tops):
        if i==len(nums): return len(tops)
        x=nums[i]
        choices=[tuple(sorted(tops+(x,)))]
        for j,v in enumerate(tops):
            if v>x: choices.append(tuple(sorted(tops[:j]+(x,)+tops[j+1:])))
        return min(dfs(i+1,p) for p in choices)
    return dfs(0,())

def towers_sorted(nums):
    tops=[]
    for x in nums:
        j=bisect_right(tops,x)
        if j==len(tops): tops.append(x)
        else: tops[j]=x
    return len(tops)

def subarray_examples(nums):
    for l,r in combinations(range(len(nums)+1),2):
        possible=tuple(nums[l:r])
        if len(set(possible))==r-l: yield possible

def subarray_linear(nums):
    start=answer=0
    last={}
    for i,x in enumerate(nums):
        start=max(start,last.get(x,-1)+1)
        last[x]=i
        answer+=i-start+1
    return answer

def subsequence_examples(nums):
    for take in range(1,len(nums)+1):
        for subseq in combinations(nums,take):
            if len(set(subseq))==take: yield subseq

def subsequence_product(nums):
    count=1
    for v in Counter(nums).values(): count=count*(v+1)%MOD
    return (count-1)%MOD

checkers={
 '1643':max_sum_brute,'1074':stick_brute,'2216':collect_scan,
 '1073':towers_brute,'3420':lambda nums:sum(1 for _ in subarray_examples(nums)),
 '3421':lambda nums:sum(1 for _ in subsequence_examples(nums))%MOD,
}
for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    n,*nums=map(int,text.split())
    assert n==len(nums)
    assert f'{checkers[p["ref"]](nums)}\n'==want
    print(p['ref'],'official exact sample verified',flush=True)

nums=[1,2,1,3]
assert Counter(subarray_examples(nums))==Counter({(1,):2,(2,):1,(3,):1,(1,2):1,(2,1):1,(1,3):1,(2,1,3):1})
assert Counter(subsequence_examples(nums))==Counter({(1,):2,(2,):1,(3,):1,(1,2):1,(1,3):2,(2,1):1,(2,3):1,(1,2,3):1,(2,1,3):1})
rng=Random(3421)
for n in range(1,10):
    for _ in range(35):
        signed=[rng.randint(-10,15) for _ in range(n)]
        nums=[rng.randint(1,20) for _ in range(n)]
        permutation=rng.sample(range(1,n+1),n)
        assert max_sum_brute(signed)==max_sum_kadane(signed)
        assert stick_brute(nums)==stick_median(nums)
        assert collect_scan(permutation)==collect_positions(permutation)
        assert towers_brute(nums)==towers_sorted(nums)
        assert subarray_linear(nums)==sum(1 for _ in subarray_examples(nums))
        assert subsequence_product(nums)==sum(1 for _ in subsequence_examples(nums))%MOD
assert max_sum_kadane([-5,-9,-2])==-2
assert max_sum_kadane([10**9]*200_000)==200_000_000_000_000
assert stick_median([1]*100_000+[10**9]*100_000)==99_999_999_900_000
assert collect_positions(list(range(200_000,0,-1)))==200_000
assert towers_sorted([10**9]*200_000)==200_000
assert subarray_linear(list(range(1,200_001)))==20_000_100_000
assert subsequence_product(list(range(1,200_001)))==(pow(2,200_000,MOD)-1)%MOD
assert subsequence_product([10**9]*200_000)==200_000
print('PASS: six official exact sample pairs and independent differential and limit cases.')
