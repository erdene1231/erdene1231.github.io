"""Official samples and independent witness, differential, and bound checks."""
from bisect import bisect_left
from collections import Counter,deque
from hashlib import sha256
from html import unescape
from itertools import combinations,combinations_with_replacement
from json import loads
from math import gcd,lcm
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL,findall,search

ROOT=Path(__file__).resolve().parents[1]
SRC=Path(environ['CSES_BATCH63_SOURCE_DIR'])
DOCS=loads((ROOT/'audit/cses-statements/statement-patches-63.json').read_text())
IDS=['1147','1162','1191','2414','3215','3216']
assert [d['ref'] for d in DOCS]==IDS
RNG=Random(150)


def sample(ref,doc):
    raw=(SRC/f'{ref}.html').read_bytes()
    prov=doc['statementProvenance']
    assert sha256(raw).hexdigest()==doc['source_html_sha256']==prov['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest()==prov['rightsReferenceSha256']
    body=search(r'<div class="md">(.*?)</div>',raw.decode(),flags=DOTALL)[1]
    assert not search(r'<img\b|<svg\b|/file/',body)
    pair=[unescape(text) for text in findall(r'<pre>(.*?)</pre>',body,flags=DOTALL)]
    assert len(pair)==2
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert pair==[b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    return pair


def building_brute(board):
    n,m=len(board),len(board[0])
    best=0
    for a,b in combinations(range(n+1),2):
        for l,r in combinations(range(m+1),2):
            if all('*' not in board[i][l:r] for i in range(a,b)):
                best=max(best,(b-a)*(r-l))
    return best


def building_histogram(board):
    m=len(board[0])
    heights=[0]*(m+1)
    best=0
    for row in board:
        for i,c in enumerate(row):
            heights[i]=heights[i]+1 if c=='.' else 0
        stack=[]
        for i,height in enumerate(heights):
            start=i
            while stack and stack[-1][1]>height:
                start,h=stack.pop()
                best=max(best,h*(i-start))
            if not stack or stack[-1][1]!=height:
                stack.append((start,height))
    return best


def sort_reverse_distances(n,method):
    root=tuple(range(1,n+1))
    q=deque([root])
    seen={root:0}
    while q:
        state=q.popleft()
        if method==0:
            options=[(i,i+1) for i in range(n-1)]
        elif method in (1,2):
            options=list(combinations(range(n),2))
        else:
            options=[(0,i) for i in range(1,n)]
        for i,j in options:
            if method<2:
                nxt=list(state)
                nxt[i],nxt[j]=nxt[j],nxt[i]
                variants=[tuple(nxt)]
            else:
                variants=[state[:i]+state[i+1:j+1]+(state[i],)+state[j+1:]]
                if method==2:
                    variants.append(state[:i]+(state[j],)+state[i:j]+state[j+1:])
            for nxt in variants:
                if nxt not in seen:
                    seen[nxt]=seen[state]+1
                    q.append(nxt)
    return seen


def sort_counts(p):
    n=len(p)
    fenwick=[0]*(n+1)
    inv=0
    for i,v in enumerate(p):
        k=v
        smaller=0
        while k:
            smaller+=fenwick[k]
            k-=k&-k
        inv+=i-smaller
        k=v
        while k<=n:
            fenwick[k]+=1
            k+=k&-k
    seen=[False]*n
    cycles=0
    for i in range(n):
        if seen[i]:
            continue
        cycles+=1
        while not seen[i]:
            seen[i]=True
            i=p[i]-1

    lis=[]
    for v in p:
        pos=bisect_left(lis,v)
        if pos==len(lis):
            lis.append(v)
        else:
            lis[pos]=v

    target=n
    for v in reversed(p):
        if v==target:
            target-=1
    return inv,n-cycles,n-len(lis),target


def cycle_brute(values,k):
    n=len(values)
    best=n
    for i in range(n):
        arr=values[i:]+values[:i]
        dp=[0]+[n]*(n)
        for right in range(1,n+1):
            height=0
            for left in range(right-1,-1,-1):
                height+=arr[left]
                if height>k:
                    break
                dp[right]=min(dp[right],1+dp[left])
        best=min(best,dp[n])
    return best


def cycle_jumps(values,k):
    n=len(values)
    if sum(values)<=k:
        return 1
    twice=values+values
    nxt=[2*n]*(2*n+1)
    right,total=0,0
    for i in range(2*n):
        while right<2*n and total+twice[right]<=k:
            total+=twice[right]
            right+=1
        nxt[i]=right
        total-=twice[i]
    levels=[nxt]
    for _ in range(1,n.bit_length()):
        last=levels[-1]
        levels.append([last[x] for x in last])
    best=n
    for i in range(n):
        target=i+n
        j,moved=i,0
        for bit in range(len(levels)-1,-1,-1):
            step=levels[bit][j]
            if step<target:
                j=step
                moved+=1<<bit
        best=min(best,moved+1)
    return best


def pairs(arr):
    return Counter(a+b for a,b in combinations(arr,2))


def reconstruct(n,sums):
    ordered=sorted(sums)
    first,second=ordered[:2]
    for s in sorted(set(ordered)):
        twice=first+second-s
        if twice%2 or twice<2:
            continue
        x=twice//2
        found=[x]
        remain=Counter(ordered)
        scan=0
        while len(found)<n:
            while scan<len(ordered) and not remain[ordered[scan]]:
                scan+=1
            if scan==len(ordered):
                break
            y=ordered[scan]-x
            if y<found[-1] or y>10**9:
                break
            valid=True
            for a in found:
                if remain[a+y]==0:
                    valid=False
                    break
                remain[a+y]-=1
            if not valid:
                break
            found.append(y)
        if len(found)==n and not any(remain.values()):
            return found
    return None


def bounce_walk(n,m):
    row,col,dr,dc,turns=1,1,1,1,0
    yield row,col,turns
    while True:
        row+=dr
        col+=dc
        vert=row in (1,n)
        horiz=col in (1,m)
        if vert:
            dr=-dr
        if horiz:
            dc=-dc
        turns+=vert or horiz
        yield row,col,turns


def bounce_one(n,m,k):
    a,b=n-1,m-1
    row,col=k%(2*a),k%(2*b)
    return 1+min(row,2*a-row),1+min(col,2*b-col),k//a+k//b-k//lcm(a,b)


def cycle_walk(n,m):
    visited={(1,1)}
    walk=bounce_walk(n,m)
    next(walk)
    for i,(row,col,_) in enumerate(walk,1):
        if (row,col)==(1,1):
            return i,len(visited)
        visited.add((row,col))


def cycle_arithmetic(n,m):
    # CRT on the two folded trails: a zero-based cell is reachable if
    # row and column agree up to sign modulo 2*gcd(n-1,m-1).
    a,b=n-1,m-1
    d=gcd(a,b)
    p,q=a//d,b//d
    return 2*a*q,(d-1)*p*q+(p//2+1)*(q//2+1)+(p+1)//2*((q+1)//2)


for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref=='1147':
        size,*board=text.splitlines()
        n,m=map(int,size.split())
        assert len(board)==n and all(len(row)==m for row in board)
        assert building_brute(board)==building_histogram(board)==int(out)
    elif ref=='1162':
        n,*arr=map(int,text.split())
        assert len(arr)==n
        want=tuple(map(int,out.split()))
        assert sort_counts(arr)==want
        assert tuple(sort_reverse_distances(n,method)[tuple(arr)] for method in range(4))==want
    elif ref=='1191':
        n,k,*arr=map(int,text.split())
        assert len(arr)==n and cycle_brute(arr,k)==cycle_jumps(arr,k)==int(out)
        groups=[[2,2,1],[3,1],[2,1,2]]
        assert max(map(sum,groups))<=k and sum(groups,[])==arr[1:]+arr[:1]
    elif ref=='2414':
        n,*sums=map(int,text.split())
        got=list(map(int,out.split()))
        assert len(got)==n and pairs(got)==Counter(sums)
        assert pairs(reconstruct(n,sums))==Counter(sums)
        assert list(got) in [[1,3,3,3],[2,2,2,4]]
        accepted={a for a in combinations_with_replacement(range(1,7),n) if pairs(a)==Counter(sums)}
        assert accepted=={(1,3,3,3),(2,2,2,4)}
    else:
        t,*raw=text.splitlines()
        cases=[tuple(map(int,line.split())) for line in raw]
        want=[tuple(map(int,line.split())) for line in out.splitlines()]
        assert len(cases)==int(t)==len(want)
        if ref=='3215':
            assert [bounce_one(*args) for args in cases]==want
            for (n,m,k),item in zip(cases[:5],want):
                walk=bounce_walk(n,m)
                for _ in range(k):
                    next(walk)
                assert next(walk)==item
        else:
            assert [cycle_arithmetic(*args) for args in cases]==[cycle_walk(*args) for args in cases]==want

checks=0
for n in range(1,7):
    tables=[sort_reverse_distances(n,mode) for mode in range(4)]
    for arr in tables[0]:
        assert sort_counts(arr)==tuple(t[arr] for t in tables)
        checks+=4

for _ in range(150):
    n,m=RNG.randint(1,8),RNG.randint(1,8)
    board=[''.join(RNG.choices('.*',k=m)) for _ in range(n)]
    assert building_brute(board)==building_histogram(board)
    n=RNG.randint(1,15)
    arr=RNG.choices(range(1,20),k=n)
    k=RNG.randint(max(arr),sum(arr))
    assert cycle_brute(arr,k)==cycle_jumps(arr,k)
    n=RNG.randint(3,10)
    arr=RNG.choices(range(1,9),k=n)
    sums=list(pairs(arr).elements())
    RNG.shuffle(sums)
    reconstructed=reconstruct(n,sums)
    assert len(reconstructed)==n and min(reconstructed)>=1 and pairs(reconstructed)==Counter(sums)
    checks+=3

for n in range(2,18):
    for m in range(2,18):
        for i,v in zip(range(90),bounce_walk(n,m)):
            assert bounce_one(n,m,i)==v
            checks+=1
        assert cycle_arithmetic(n,m)==cycle_walk(n,m)
        checks+=1

n=1000
assert building_histogram(['.'*n]*n)==n*n
assert building_histogram(['*'*n]*n)==0
assert building_brute(['.*.'])==building_histogram(['.*.'])==1

n=200_000
assert sort_counts(tuple(range(n,0,-1)))==(n*(n-1)//2,n//2,n-1,n-1)
assert sum([10**9]*n)>2**31
assert cycle_jumps([10**9]*n,10**18)==1
assert cycle_jumps([10**9]*n,3*10**9)==(n+2)//3
assert cycle_jumps([6,2,2,6],8)==2

n=100
for arr in [[10**9]*n,[1]+[10**9-1]*(n-2)+[10**9],list(range(10**9-n+1,10**9+1))]:
    pools=pairs(arr)
    assert sum(pools.values())==4950
    ans=reconstruct(n,list(pools.elements()))
    assert len(ans)==n and all(1<=x<=10**9 for x in ans) and pairs(ans)==pools

n=10**9
assert bounce_one(2,2,0)==(1,1,0)
assert bounce_one(2,2,10**18)==(1,1,10**18)
assert bounce_one(3,3,2)==(3,3,1)
assert cycle_arithmetic(n,n)==(2*(n-1),n)
assert cycle_arithmetic(n,n-1)==(2*(n-1)*(n-2),n*(n-1)//2)
max_step_case=(n,n,10**18)
max_cycle_case=(n,n-1)
assert len([bounce_one(*max_step_case) for _ in range(1000)])==1000
assert len([cycle_arithmetic(*max_cycle_case) for _ in range(1000)])==1000

print(f'PASS: six exact primary samples, all source witnesses and {checks:,} differential checks, no source figures, and large integer/size boundaries.')
