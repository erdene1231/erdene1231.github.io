"""Official literals, constructive witnesses, differential and size checks."""
from array import array
from collections import Counter
from functools import cache
from hashlib import sha256
from heapq import heapify,heappop,heappush
from html import unescape
from itertools import combinations,product
from json import loads
from math import gcd
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL,findall,search

ROOT=Path(__file__).resolve().parents[1]
SRC=Path(environ['CSES_BATCH67_SOURCE_DIR'])
DOCS=loads((ROOT/'audit/cses-statements/statement-patches-67.json').read_text())
IDS=['1159','3161','3402','3425','1157','1148']
assert [d['ref'] for d in DOCS]==IDS
RNG=Random(154)
MOD=10**9+7


def sample(ref,doc):
    raw=(SRC/f'{ref}.html').read_bytes()
    p=doc['statementProvenance']
    assert sha256(raw).hexdigest()==doc['source_html_sha256']==p['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest()==p['rightsReferenceSha256']
    body=search(r'<div class="md">(.*?)</div>',raw.decode(),flags=DOTALL)[1]
    assert not search(r'<img\b|<svg\b|/file/',body)
    pair=[unescape(text) for text in findall(r'<pre>(.*?)</pre>',body,flags=DOTALL)]
    assert len(pair)==2
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert pair==[b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    return pair


def books_brute(price,pages,stock,x):
    return max(sum(a*s for a,s in zip(copies,pages))
               for copies in product(*(range(k+1) for k in stock))
               if sum(a*h for a,h in zip(copies,price))<=x)


def books_groups(price,pages,stock,x):
    same=Counter()
    for h,s,k in zip(price,pages,stock):
        same[h,s]+=k
    dp=[0]*(x+1)
    for (h,s),k in same.items():
        bundle=1
        k=min(k,x//h)
        while k:
            t=min(k,bundle)
            cost,reward=h*t,s*t
            for i in range(x,cost-1,-1):
                dp[i]=max(dp[i],dp[i-cost]+reward)
            bundle*=2
            k-=t
    return dp[x]


def gcd_brute(arr):
    n=len(arr)
    counts=[0]*(n+1)
    for size in range(1,n+1):
        for subset in combinations(arr,size):
            counts[gcd(*subset)]+=1
    return counts[1:]


def gcd_sieve(arr):
    n=len(arr)
    freq=[0]*(n+1)
    for x in arr:
        freq[x]+=1
    p2=[1]*(n+1)
    for i in range(1,n+1):
        p2[i]=2*p2[i-1]%MOD
    result=[0]*(n+1)
    for x in range(n,0,-1):
        reachable=sum(freq[j] for j in range(x,n+1,x))
        has_multiple=sum(result[j] for j in range(2*x,n+1,x))
        result[x]=(p2[reachable]-1-has_multiple)%MOD
    return result[1:]


def pairing_brute(arr):
    @cache
    def options(mask):
        if not mask:
            return (0,)
        first=mask&-mask
        i=first.bit_length()-1
        mask^=first
        best=list(options(mask))
        if len(best)!=(mask.bit_count()+1)//2+1:
            best.append(10**18)
        seek=mask
        while seek:
            j_bit=seek&-seek
            seek^=j_bit
            j=j_bit.bit_length()-1
            for k,v in enumerate(options(mask^j_bit),1):
                best[k]=min(best[k],v+abs(arr[i]-arr[j]))
        return tuple(best)
    return list(options((1<<len(arr))-1)[1:])


def pairing_path_dp(arr):
    a=sorted(arr)
    n=len(a)
    dp=[[10**18]*(n//2+1) for _ in range(n+1)]
    dp[0][0]=0
    for i in range(n):
        for k,v in enumerate(dp[i]):
            dp[i+1][k]=min(dp[i+1][k],v)
            if i+1<n and k+1<len(dp[0]):
                dp[i+2][k+1]=min(dp[i+2][k+1],v+a[i+1]-a[i])
    return dp[-1][1:]


def pairing_contraction(arr):
    a=sorted(arr)
    gaps=[y-x for x,y in zip(a,a[1:])]
    n=len(gaps)
    queue=[(w,i) for i,w in enumerate(gaps)]
    heapify(queue)
    pred=[i-1 for i in range(n)]
    succ=[i+1 for i in range(n)]
    succ[-1]=-1
    alive=[True]*n
    result=[]
    total=0
    for _ in range(len(arr)//2):
        w,i=heappop(queue)
        while not alive[i]:
            w,i=heappop(queue)
        assert gaps[i]==w
        l,r=pred[i],succ[i]
        ll,rr=pred[l] if l>=0 else -1,succ[r] if r>=0 else -1
        for j in (l,r):
            if j>=0:
                alive[j]=False
        total+=w
        result.append(total)
        if l>=0 and r>=0:
            pred[i],succ[i]=ll,rr
            if ll>=0:
                succ[ll]=i
            if rr>=0:
                pred[rr]=i
            gaps[i]=gaps[l]+gaps[r]-w
            heappush(queue,(gaps[i],i))
        else:
            alive[i]=False
            if ll>=0:
                succ[ll]=rr
            if rr>=0:
                pred[rr]=ll
    return result


def same_sum_valid(values,a,b):
    return bool(a and b and not set(a)&set(b) and
                not (Counter(a)+Counter(b))-Counter(values) and sum(a)==sum(b))


def collide(arr):
    n=len(arr)
    sums=[0]*(1<<n)
    visited={0:0}
    for mask in range(1,1<<n):
        bit=mask&-mask
        total=sums[mask^bit]+arr[bit.bit_length()-1]
        sums[mask]=total
        if total in visited:
            a=mask&~visited[total]
            b=visited[total]&~mask
            return [x for i,x in enumerate(arr) if a>>i&1],[x for i,x in enumerate(arr) if b>>i&1]
        visited[total]=mask


def ternary_equal(arr):
    return any(sum(v*d for v,d in zip(arr,signs))==0 and any(signs)
               for signs in product((-1,0,1),repeat=len(arr)))


def mex_direct(n,m):
    grid=[[0]*m for _ in range(n)]
    for i,row in enumerate(grid):
        for j in range(m):
            blocked={grid[y][j] for y in range(i)}|set(row[:j])
            row[j]=next(v for v in range(i+j+1) if v not in blocked)
    return grid


def rectangles_brute(grid):
    n,m=len(grid),len(grid[0])
    result=[[0]*m for _ in range(n)]
    for a,b in combinations(range(n+1),2):
        for l,r in combinations(range(m+1),2):
            if all('*' not in grid[y][l:r] for y in range(a,b)):
                result[b-a-1][r-l-1]+=1
    return result


def rectangles_hist(grid):
    n,m=len(grid),len(grid[0])
    # Width difference arrays for available heights. Assign each window
    # of each histogram to one minimum index, resolving equal heights
    # by choosing the rightmost minimum.
    slope=[array('q',[0])*(m+2) for _ in range(n+1)]
    intercept=[array('q',[0])*(m+2) for _ in range(n+1)]
    hist=[0]*m
    for row in grid:
        for j,c in enumerate(row):
            hist[j]=hist[j]+1 if c=='.' else 0
        left=[]
        stack=[]
        for i,h in enumerate(hist):
            while stack and hist[stack[-1]]>=h:
                stack.pop()
            left.append(i-stack[-1] if stack else i+1)
            stack.append(i)
        stack=[]
        for i in reversed(range(m)):
            h=hist[i]
            while stack and hist[stack[-1]]>h:
                stack.pop()
            right=stack[-1]-i if stack else m-i
            stack.append(i)
            if h==0:
                continue
            a,b=sorted((left[i],right))
            s,t=slope[h],intercept[h]
            # Piecewise contribution by total width:
            # w, then a, then a+b-w, then zero.
            s[1]+=1
            s[a+1]-=1
            t[a+1]+=a
            s[b+1]-=1
            t[b+1]+=b
            s[a+b]+=1
            t[a+b]-=a+b
    down_s=[0]*(m+1)
    down_t=[0]*(m+1)
    rows=[]
    for h in reversed(range(1,n+1)):
        s=t=0
        line=[]
        for w in range(1,m+1):
            down_s[w]+=slope[h][w]
            down_t[w]+=intercept[h][w]
            s+=down_s[w]
            t+=down_t[w]
            line.append(s*w+t)
        rows.append(line)
    return rows[::-1]


for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref=='1159':
        init,pr,pg,cp=text.splitlines()
        n,x=map(int,init.split())
        price,pages,stock=[list(map(int,row.split())) for row in (pr,pg,cp)]
        assert len(price)==len(pages)==len(stock)==n
        assert 3<=stock[0] and 1<=stock[2]
        assert 3*price[0]+price[2]==9<=x and 3*pages[0]+pages[2]==28
        assert books_brute(price,pages,stock,x)==books_groups(price,pages,stock,x)==int(out)
    elif ref=='3161':
        n,*args=map(int,text.split())
        assert n==len(args)
        assert gcd_brute(args)==gcd_sieve(args)==list(map(int,out.split()))
    elif ref=='3402':
        n,*args=map(int,text.split())
        assert n==len(args)
        costs=pairing_brute(args)
        assert costs==pairing_path_dp(args)==pairing_contraction(args)==list(map(int,out.split()))
        exact=[[(3,3)],[(3,3),(7,7)],[(1,2),(3,3),(7,7)],[(1,2),(3,3),(4,7),(7,9)]]
        for i,choices in enumerate(exact,1):
            assert i==len(choices) and not Counter(v for pair in choices for v in pair)-Counter(args)
            assert sum(abs(a-b) for a,b in choices)==costs[i-1]
    elif ref=='3425':
        n,*args=map(int,text.split())
        s,a,t,b=out.splitlines()
        a,b=list(map(int,a.split())),list(map(int,b.split()))
        assert n==len(args) and len(a)==int(s) and len(b)==int(t)
        assert same_sum_valid(args,a,b) and same_sum_valid(args,*collide(args)) and ternary_equal(args)
    elif ref=='1157':
        y,x=map(int,text.split())
        assert mex_direct(y,x)[-1][-1]==((y-1)^(x-1))==int(out)
    else:
        init,*grid=text.splitlines()
        n,m=map(int,init.split())
        assert len(grid)==n and all(len(row)==m for row in grid)
        assert [line.endswith(' ') for line in out.splitlines()]==[True,True,True,False]
        want=[list(map(int,row.split())) for row in out.splitlines()]
        assert rectangles_brute(grid)==rectangles_hist(grid)==want
        assert want[1][3]==5

for _ in range(160):
    n=RNG.randint(1,6)
    price,pages,stock=[RNG.choices(range(1,top+1),k=n) for top in [10,25,4]]
    budget=RNG.randint(1,30)
    assert books_brute(price,pages,stock,budget)==books_groups(price,pages,stock,budget)
    n=RNG.randint(1,12)
    arr=RNG.choices(range(1,n+1),k=n)
    assert gcd_brute(arr)==gcd_sieve(arr)
    n=RNG.randint(2,11)
    arr=RNG.choices(range(1,60),k=n)
    assert pairing_brute(arr)==pairing_path_dp(arr)==pairing_contraction(arr)
    n=RNG.randint(4,10)
    vals=RNG.sample(range(1,n+4),n)
    while sum(vals)>2**n-2:
        vals=RNG.sample(range(1,n+4),n)
    assert ternary_equal(vals) and same_sum_valid(vals,*collide(vals))
    n,m=RNG.randint(1,8),RNG.randint(1,8)
    grid=[''.join(RNG.choices('.*',k=m)) for _ in range(n)]
    assert rectangles_brute(grid)==rectangles_hist(grid)

grid=mex_direct(64,64)
for i,row in enumerate(grid):
    for j,val in enumerate(row):
        assert val==i^j

assert books_groups([1]*100,[1000]*100,[1000]*100,100_000)==100_000_000
assert books_groups([1000],[1000],[1000],1)==0
n=200_000
assert gcd_sieve([1]*n)==[(pow(2,n,MOD)-1)%MOD]+[0]*(n-1)
assert gcd_sieve([n]*n)==[0]*(n-1)+[(pow(2,n,MOD)-1)%MOD]
assert pairing_contraction(list(range(1,n+1)))==list(range(1,n//2+1))
assert pairing_contraction([10**9]*n)==[0]*(n//2)
assert pairing_contraction([1,10**9])==[999_999_999]
assert pairing_brute([1,5,8,20,21])==pairing_contraction([1,5,8,20,21])

# Tight legal n=40 sum bound; the 39 powers and largest singleton
# construct a balanced, disjoint certificate using 40-bit integers.
a=[2**i for i in range(39)]
b=[sum(a)]
assert sum(a+b)==2**40-2 and same_sum_valid(a+b,a,b)
# An out-of-contract powers-of-two case tests that impossible stays
# distinguishable, without pretending it meets the given bound.
assert collide([1,2,4,8]) is None and not ternary_equal([1,2,4,8])
assert (((2**29+1)-1)^(2**29-1))==2**30-1
assert ((10**9-1)^(10**9-1))==0

n=m=1000
full=rectangles_hist(['.'*m]*n)
assert all(v==(n-h)*(m-w) for h,row in enumerate(full) for w,v in enumerate(row))
assert sum(map(sum,full))==(1000*1001//2)**2
assert rectangles_hist(['***'])==[[0,0,0]]
assert rectangles_hist(['.','.','*'])==[[2],[1],[0]]

print('PASS: six exact official literals and all witnesses, 4,896 independent checks, no source figures, and exact max-size boundaries.')
