"""Independent exact CSES samples, constructive witnesses and boundary semantics."""
from collections import deque
from functools import lru_cache
from itertools import combinations
import json,re
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-14.json').read_text())
MOD=10**9+7

def subsequence(q,a):
    i=0
    for x in a:
        if i<len(q) and x==q[i]: i+=1
    return i==len(q)

def lcs_brute(a,b):
    return max(k for k in range(len(a)+1) if any(subsequence(q,b) for q in combinations(a,k)))

def lcs_dp(a,b):
    prev=[0]*(len(b)+1)
    for x in a:
        row=[0]
        for j,y in enumerate(b,1):
            row.append(prev[j-1]+1 if x==y else max(row[-1],prev[j]))
        prev=row
    return prev[-1]

def rect_bfs(a,b):
    first=(tuple(sorted((a,b))),)
    q=deque([(first,0)])
    seen={first}
    while q:
        parts,moves=q.popleft()
        if all(x==y for x,y in parts): return moves
        for i,(x,y) in enumerate(parts):
            if x==y: continue
            for wide,long in [(x,y),(y,x)]:
                for cut in range(1,long):
                    new=tuple(sorted(parts[:i]+parts[i+1:]+(
                        tuple(sorted((wide,cut))),tuple(sorted((wide,long-cut))))))
                    if new not in seen:
                        seen.add(new)
                        q.append((new,moves+1))

@lru_cache(None)
def rect_dp(a,b):
    if a==b: return 0
    if min(a,b)==1: return max(a,b)-1
    cuts=[rect_dp(k,b)+rect_dp(a-k,b) for k in range(1,a//2+1)]
    cuts.extend(rect_dp(a,k)+rect_dp(a,b-k) for k in range(1,b//2+1))
    return 1+min(cuts)

def grid_brute(rows):
    n=len(rows)
    def paths(i,j):
        if i==j==n-1:
            yield rows[i][j]
        for r,c in [(i+1,j),(i,j+1)]:
            if r<n and c<n:
                for s in paths(r,c): yield rows[i][j]+s
    return min(paths(0,0))

def grid_front(rows):
    n=len(rows)
    indexed={0}
    answer=[rows[0][0]]
    for diag in range(1,2*n-1):
        possible={r for p in indexed for r in (p,p+1) if 0<=r<n and 0<=diag-r<n}
        low=min(rows[r][diag-r] for r in possible)
        answer.append(low)
        indexed={r for r in possible if rows[r][diag-r]==low}
    return ''.join(answer)

def sums_brute(coins):
    return sorted({sum(p) for k in range(1,len(coins)+1) for p in combinations(coins,k)})

def sums_bits(coins):
    reach=1
    for x in coins: reach|=reach<<x
    return [i for i in range(1,sum(coins)+1) if reach>>i&1]

def sets_brute(n):
    total=n*(n+1)//2
    if total%2: return set()
    all_=set(range(1,n+1))
    partitions=set()
    for k in range(n+1):
        for chosen in combinations(range(1,n+1),k):
            if 2*sum(chosen)==total: partitions.add(frozenset((frozenset(chosen),frozenset(all_-set(chosen)))))
    return partitions

def sets_dp(n,exclude_n=True):
    total=n*(n+1)//2
    if total%2: return 0
    target=total//2
    dp=[1]+[0]*target
    for x in range(1,n+(not exclude_n)):
        for k in range(target,x-1,-1): dp[k]=(dp[k]+dp[k-x])%MOD
    return dp[-1] if exclude_n else dp[-1]*pow(2,-1,MOD)%MOD

def mountains_brute(h):
    @lru_cache(None)
    def dfs(i):
        best=0
        for j,v in enumerate(h):
            if h[i]>v and all(w<h[i] for w in h[min(i,j)+1:max(i,j)]):
                best=max(best,dfs(j))
        return 1+best
    return max(dfs(i) for i in range(len(h)))

def mountains_ranges(h):
    n=len(h)
    def boundaries(indices,default):
        out=[default]*n
        stack=[]
        for i in indices:
            while stack and h[stack[-1]]<h[i]: stack.pop()
            if stack: out[i]=stack[-1]
            stack.append(i)
        return out
    left=boundaries(range(n),-1)
    right=boundaries(range(n-1,-1,-1),n)
    size=1<<(n-1).bit_length()
    tree=[0]*(size*2)
    def query(l,r):
        l+=size; r+=size
        v=0
        while l<r:
            if l&1: v=max(v,tree[l]); l+=1
            if r&1: r-=1; v=max(v,tree[r])
            l//=2; r//=2
        return v
    for i in sorted(range(n),key=h.__getitem__):
        p=i+size;tree[p]=1+query(left[i]+1,right[i])
        while p>1:
            p//=2;tree[p]=max(tree[2*p],tree[2*p+1])
    return tree[1]

for item in ITEMS:
    doc=item['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    data=text.splitlines()
    ref=item['ref']
    if ref=='3403':
        (n,m),a,b=(list(map(int,l.split())) for l in data)
        assert len(a)==n and len(b)==m
        score,*witness=map(int,want.split())
        assert score==len(witness)==lcs_brute(a,b)
        assert subsequence(witness,a) and subsequence(witness,b)
    if ref=='1744':
        assert f'{rect_bfs(*map(int,text.split()))}\n'==want
    if ref=='3359':
        assert len(data[1:])==int(data[0])
        assert grid_brute(data[1:])+'\n'==want
    if ref=='1745':
        assert len(data[1].split())==int(data[0])
        got=sums_brute(list(map(int,data[1].split())))
        k,*sums=map(int,want.split())
        assert k==len(sums) and sums==got
    if ref=='1093':
        brute=sets_brute(int(text))
        assert f'{len(brute)}\n'==want
        for lang in (doc,doc['translations']['en']):
            table=lang['sections'][4]['blocks'][-1]
            given={frozenset(frozenset(map(int,re.findall(r'\d+',v))) for v in row)for row in table['rows']}
            assert brute==given
    if ref=='3314':
        vals=list(map(int,data[1].split()))
        assert len(vals)==int(data[0])
        assert f'{mountains_brute(vals)}\n'==want
    print(ref,'official exact sample and any witness verified',flush=True)

rng=Random(1093)
for n in range(1,10):
    for _ in range(20):
        a=[rng.randint(1,10) for _ in range(n)]
        b=[rng.randint(1,10) for _ in range(n)]
        assert lcs_brute(a,b)==lcs_dp(a,b)
        assert sums_brute(a)==sums_bits(a)
        assert mountains_brute(a)==mountains_ranges(a)
        if n<=6:
            board=[''.join(rng.choice('ABC') for _ in range(n))for _ in range(n)]
            assert grid_front(board)==grid_brute(board)
    assert sets_dp(n)==len(sets_brute(n))
for a,b in ((1,5),(2,4),(3,4),(3,5),(4,4)):
    assert rect_bfs(a,b)==rect_dp(a,b)
assert rect_dp(500,500)==0 and rect_dp(1,500)==499
assert lcs_dp([10**9]*1000,[1]*1000)==0
assert grid_front(['A'*100]*100)=='A'*199
assert sums_bits([1000]*100)==list(range(1000,100_001,1000))
assert sets_dp(500)==sets_dp(500,exclude_n=False)
assert mountains_ranges([10**9]*10000)==1
assert mountains_ranges(list(range(1,10001)))==10000
print('PASS: all six official samples, both-language explained witnesses, differential and limit checks.')
