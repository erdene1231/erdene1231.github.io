"""Independently validate the six official samples and important CSES semantic boundaries."""
from collections import deque
from functools import lru_cache
from itertools import combinations
from math import comb
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-13.json').read_text())
MOD=10**9+7

def coins_select(values,target):
    if target==0:
        yield ()
    elif values:
        v,*rest=values
        for c in range(target//v+1):
            for selection in coins_select(rest,target-c*v):
                yield (v,)*c+selection

def coins_dp(coins,target):
    dp=[1]+[0]*target
    for v in coins:
        for j in range(v,target+1):
            dp[j]=(dp[j]+dp[j-v])%MOD
    return dp[target]

def remove_bfs(n):
    q=deque([(n,0)])
    seen={n}
    while q:
        x,d=q.popleft()
        if x==0: return d
        for c in set(str(x)) - {'0'}:
            nxt=x-int(c)
            if nxt not in seen:
                seen.add(nxt)
                q.append((nxt,d+1))
    raise AssertionError('unreachable zero')

def remove_dp(n):
    dp=[0]+[None]*n
    for v in range(1,n+1):
        dp[v]=1+min(dp[v-int(x)] for x in str(v) if x!='0')
    return dp[n]

def grid_brute(board):
    n=len(board)
    def split(r,c):
        if r==n or c==n or board[r][c]=='*': return 0
        if r==c==n-1: return 1
        return split(r+1,c)+split(r,c+1)
    return split(0,0)

def grid_dp(board):
    dp=[1]+[0]*(len(board)-1)
    for row in board:
        for i,v in enumerate(row):
            dp[i]=0 if v=='*' else (dp[i]+(dp[i-1] if i else 0))%MOD
    return dp[-1]

def book_brute(prices,pages,total):
    books=list(zip(prices,pages))
    return max(sum(s for _,s in subset) for k in range(len(books)+1) for subset in combinations(books,k)
               if sum(p for p,_ in subset)<=total)

def book_dp(prices,pages,total):
    dp=[0]*(total+1)
    for p,s in zip(prices,pages):
        for i in range(total,p-1,-1):
            dp[i]=max(dp[i],s+dp[i-p])
    return dp[total]

def towers_tile(n):
    cells=n*2
    @lru_cache(None)
    def place(mask):
        if mask==(1<<cells)-1: return 1
        first=next(i for i in range(cells) if not (mask>>i&1))
        r,c=divmod(first,2)
        total=0
        for height in range(1,n-r+1):
            for width in range(1,3-c):
                tile=sum(1<<(i*2+j) for i in range(r,r+height) for j in range(c,c+width))
                if not tile&mask:
                    total+=place(mask|tile)
        return total
    return place(0)

def towers_scalar(n):
    if n==1: return 2
    a,b=2,8
    for _ in range(3,n+1):
        a,b=b,(6*b-7*a)%MOD
    return b

def towers_matrix(n):
    # Two boundary states: top row split into two rectangles or joined.
    a=(4,1,1,2)
    v=(1,1)
    power=n-1
    while power:
        x,y,z,w=a
        if power&1: v=((x*v[0]+y*v[1])%MOD,(z*v[0]+w*v[1])%MOD)
        a=((x*x+y*z)%MOD,(x*y+y*w)%MOD,(z*x+w*z)%MOD,(z*y+w*w)%MOD)
        power//=2
    return sum(v)%MOD

def edit_brute(s,t):
    possible=set(s+t)
    q=deque([(s,0)])
    seen={s}
    while q:
        x,dist=q.popleft()
        if x==t: return dist
        candidates={x[:i]+x[i+1:] for i in range(len(x))}
        candidates.update(x[:i]+c+x[i+1:] for i in range(len(x)) for c in possible)
        if len(x)<max(len(s),len(t)):
            candidates.update(x[:i]+c+x[i:] for i in range(len(x)+1) for c in possible)
        for y in candidates-seen:
            seen.add(y)
            q.append((y,dist+1))
    raise AssertionError('unreachable string')

def edit_dp(s,t):
    prev=list(range(len(t)+1))
    for i,a in enumerate(s,1):
        row=[i]
        for j,b in enumerate(t,1):
            row.append(min(prev[j]+1,row[j-1]+1,prev[j-1]+(a!=b)))
        prev=row
    return prev[-1]

for item in ITEMS:
    doc=item['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    data=text.splitlines()
    ref=item['ref']
    if ref=='1636':
        n,x=map(int,data[0].split());coins=list(map(int,data[1].split()))
        assert n==len(coins)
        choices=list(coins_select(coins,x))
        assert set(choices)=={(2,2,5),(3,3,3),(2,2,2,3)}
        actual=f'{len(choices)}\n'
    if ref=='1637':
        actual=f'{remove_bfs(int(text))}\n'
        for a,b in zip([27,20,18,10,9],[20,18,10,9,0]): assert str(a-b) in str(a)
    if ref=='1638':
        assert len(data[1:])==int(data[0])
        actual=f'{grid_brute(data[1:])}\n'
    if ref=='1158':
        n,x=map(int,data[0].split())
        p,s=[list(map(int,a.split())) for a in data[1:]]
        assert n==len(p)==len(s) and p[0]+p[2]==9<=x and s[0]+s[2]==13
        actual=f'{book_brute(p,s,x)}\n'
    if ref=='2413':
        n=[int(a) for a in data[1:]]
        assert int(data[0])==len(n)
        ans=[towers_tile(h) if h<=6 else towers_matrix(h) for h in n]
        assert ans==[towers_scalar(h) for h in n]
        actual=''.join(f'{x}\n' for x in ans)
    if ref=='1639':
        a,b=data
        actual=f'{edit_brute(a,b)}\n'
        assert 'M'+a[1:]=='MOVE' and 'MOV'+'I'+'E'==b
    assert actual==want,(ref,actual,want)
    print(ref,'official exact sample verified',flush=True)

rng=Random(2413)
for h in range(1,9):
    assert towers_tile(h)==towers_scalar(h)==towers_matrix(h)
assert towers_matrix(10**6)==towers_scalar(10**6)
for n in range(1,8):
    for _ in range(20):
        coins=rng.sample(range(1,12),rng.randint(1,n))
        x=rng.randint(1,30)
        assert coins_dp(coins,x)==sum(1 for _ in coins_select(coins,x))%MOD
        m=rng.randint(1,300)
        assert remove_bfs(m)==remove_dp(m)
        h=[rng.randint(1,15) for _ in range(n)]
        s=[rng.randint(1,20) for _ in range(n)]
        assert book_brute(h,s,x)==book_dp(h,s,x)
        board=[''.join(rng.choice('...*') for _ in range(n))for _ in range(n)]
        assert grid_brute(board)==grid_dp(board)
        a=''.join(rng.choice('AB') for _ in range(rng.randint(1,4)))
        b=''.join(rng.choice('AB') for _ in range(rng.randint(1,4)))
        assert edit_brute(a,b)==edit_dp(a,b)
assert grid_dp(['*'])==0 and grid_dp(['.'])==1
assert grid_dp(['.'*1000]*1000)==comb(1998,999)%MOD
assert book_dp([2,2],[20,10],10)==30
assert coins_dp([1,2],10**6)==500_001
assert edit_dp('A'*5000,'BAB')==4999
print('PASS: six exact sample pairs, independent rectangle enumeration and differential/limit checks.')
