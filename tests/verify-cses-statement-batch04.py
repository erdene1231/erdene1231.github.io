"""Independent verification of the six records' official samples and boundary semantics."""
from bisect import bisect_left
from functools import lru_cache
from heapq import heapify, heapreplace
from itertools import combinations, permutations, product
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-04.json').read_text())

def removal_minimax(numbers):
    @lru_cache(None)
    def dfs(l,r,first):
        if l>r: return 0
        if first: return max(numbers[l]+dfs(l+1,r,False),numbers[r]+dfs(l,r-1,False))
        return min(dfs(l+1,r,True),dfs(l,r-1,True))
    return dfs(0,len(numbers)-1,True)

def removal_diff(numbers):
    dp=list(numbers)
    for span in range(2,len(numbers)+1):
        for l in range(len(numbers)-span+1):
            r=l+span-1
            dp[l]=max(numbers[l]-dp[l+1],numbers[r]-dp[l])
    return (sum(numbers)+dp[0])//2

def queens_permutations(board):
    assert len(board)==8 and all(len(r)==8 and set(r)<={'.','*'} for r in board)
    return sum(all(board[r][c]=='.' for r,c in enumerate(cols))
               and all(abs(a-b)!=abs(cols[a]-cols[b]) for a,b in combinations(range(8),2))
               for cols in permutations(range(8)))

def query_formula(k):
    width=1
    count=9
    while k>width*count:
        k-=width*count
        width+=1
        count*=10
    q,r=divmod(k-1,width)
    return str(count//9+q)[r]

def rounds_scan(positions):
    rounds=0
    needed=1
    while needed<=len(positions):
        rounds+=1
        for x in positions:
            if x==needed: needed+=1
    return rounds

def rounds_inverse(array):
    inv={x:i for i,x in enumerate(array)}
    return 1+sum(inv[x]>inv[x+1] for x in range(1,len(array)))

def apple_brute(weights):
    total=sum(weights)
    return min(abs(total-2*sum(weights[i] for i in range(len(weights)) if mask>>i&1))
               for mask in range(1<<len(weights)))

def apple_mitm(weights):
    def subsums(xs):
        return sorted(sum(ys) for k in range(len(xs)+1) for ys in combinations(xs,k))
    m=len(weights)//2
    left,right=subsums(weights[:m]),subsums(weights[m:])
    total=sum(weights)
    answer=total
    for x in left:
        middle=bisect_left(right,(total+1)//2-x)
        for i in (middle-1,middle):
            if 0<=i<len(right):
                answer=min(answer,abs(total-2*(x+right[i])))
    return answer

def factory_events(speeds,need):
    events=[(s,s) for s in speeds]
    heapify(events)
    for _ in range(need-1):
        when,step=events[0]
        heapreplace(events,(when+step,step))
    return events[0][0]

def factory_binary(speeds,need):
    lo,hi=0,min(speeds)*need
    while hi-lo>1:
        mid=(lo+hi)//2
        if sum(mid//s for s in speeds)>=need: hi=mid
        else: lo=mid
    return hi

def check_removal(text,want):
    n,*nums=map(int,text.split())
    assert len(nums)==n and f'{removal_minimax(nums)}\n'==want

def check_queens(text,want):
    assert f'{queens_permutations(text.splitlines())}\n'==want

def check_digit(text,want):
    q,*indices=map(int,text.split())
    assert q==len(indices)
    reference=''.join(str(n) for n in range(1,max(indices)+1))
    assert ''.join(reference[k-1]+'\n' for k in indices)==want

def check_collect(text,want):
    n,m,*rest=map(int,text.split())
    arr,swaps=rest[:n],rest[n:]
    assert len(swaps)==2*m
    got=[]
    for a,b in zip(swaps[::2],swaps[1::2]):
        arr[a-1],arr[b-1]=arr[b-1],arr[a-1]
        got.append(f'{rounds_scan(arr)}\n')
    assert ''.join(got)==want

def check_apples(text,want):
    n,*nums=map(int,text.split())
    assert len(nums)==n and f'{apple_brute(nums)}\n'==want
    assert sorted([2,3,4,1,7])==sorted(nums) and sum([2,3,4])-sum([1,7])==int(want)

def check_factory(text,want):
    n,t,*speeds=map(int,text.split())
    assert len(speeds)==n and f'{factory_events(speeds,t)}\n'==want
    assert [int(want)//x for x in speeds]==[2,4,1]

checkers={'1097':check_removal,'1624':check_queens,'2431':check_digit,'2217':check_collect,'1623':check_apples,'1620':check_factory}
assert len(ITEMS)==6
for item in ITEMS:
    doc=item['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    checkers[item['ref']](*mn)
    print(item['ref'],'original sample verified')

rng=Random(20261129)
for n in range(1,10):
  for _ in range(30):
    nums=[rng.randint(-20,20) for i in range(n)]
    weights=[rng.randint(1,10**9) for i in range(n)]
    speeds=[rng.randint(1,30) for i in range(n)]
    target=rng.randint(1,100)
    assert removal_diff(nums)==removal_minimax(nums)
    assert apple_mitm(weights)==apple_brute(weights)
    assert factory_binary(speeds,target)==factory_events(speeds,target)
assert queens_permutations(['........']*8)==92
assert queens_permutations(['********']+['........']*7)==0
assert all(rounds_inverse(xs)==rounds_scan(xs) for n in range(1,8) for xs in permutations(range(1,n+1)))
assert rounds_scan([1])==1
reference=''.join(map(str,range(1,4000)))
assert all(query_formula(i)==digit for i,digit in enumerate(reference,1))
assert query_formula(10**18) in '0123456789'
assert factory_binary([10**9],10**9)==10**18
assert removal_diff([10**9]*10)==5*10**9 and apple_mitm([10**9])==10**9
print('PASS: 6 official pairs plus minimax, chessboard, digit indexing, cumulative swaps, partition and factory boundary cross-checks.')
