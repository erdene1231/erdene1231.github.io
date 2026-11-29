"""Official sample literals, constructive witnesses, and independent oracles."""
from collections import Counter
from functools import cache
from hashlib import sha256
from heapq import heappop,heappush
from html import unescape
from itertools import combinations,product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL,findall,search

ROOT=Path(__file__).resolve().parents[1]
SRC=Path(environ['CSES_BATCH65_SOURCE_DIR'])
DOCS=loads((ROOT/'audit/cses-statements/statement-patches-65.json').read_text())
IDS=['2430','1706','1709','3312','2426','2174']
assert [d['ref'] for d in DOCS]==IDS
RNG=Random(152)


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


def subsequences(s):
    seq={''}
    for ch in s:
        seq|={prefix+ch for prefix in seq}
    seq.remove('')
    return seq


def subsequence_count(s):
    a=b=1
    for ch in s:
        if ch=='0':
            a+=b
        else:
            b+=a
    return a+b-2


def shortest_binary(target):
    n=target+2
    opt=target
    found=(1,n-1)
    for a in range(1,n//2+1):
        b=n-a
        p,q=a,b
        moves=-1
        while q:
            k,r=divmod(p,q)
            moves+=k
            if moves>=opt:
                break
            p,q=q,r
        if q==0 and p==1 and moves<opt:
            opt,found=moves,(a,b)
    p,q=found
    then=[]
    while p!=q:
        if p>q:
            p-=q
            then.append('0')
        else:
            q-=p
            then.append('1')
    assert p==q==1 and len(then)==opt
    return ''.join(reversed(then))


def excursion_brute(n,edges):
    counts=set()
    for selected in range(1<<n):
        if all((selected>>a&1)==(selected>>b&1) for a,b in edges):
            counts.add(selected.bit_count())
    return ''.join('1' if i in counts else '0' for i in range(1,n+1))


def excursion_groups(n,edges):
    disjoint=[-1]*n
    def root(v):
        while disjoint[v]>=0:
            p=disjoint[v]
            if disjoint[p]>=0:
                disjoint[v]=disjoint[p]
            v=p
        return v
    for a,b in edges:
        a,b=root(a),root(b)
        if a==b:
            continue
        if disjoint[a]>disjoint[b]:
            a,b=b,a
        disjoint[a]+=disjoint[b]
        disjoint[b]=a
    bits=1
    for size,count in Counter(-s for s in disjoint if s<0).items():
        burst=1
        while count:
            b=min(burst,count)
            bits|=bits<<(b*size)
            burst*=2
            count-=b
    return bin(bits)[2:][::-1][1:]


def board_edges(board):
    return {(r,c) for r,row in enumerate(board) for c,x in enumerate(row) if x=='o'}


def covers(edges,moves):
    rows={i for typ,i in moves if typ==1}
    cols={i for typ,i in moves if typ==2}
    return all(r in rows or c in cols for r,c in edges)


def coin_brute(n,edges):
    available=[(typ,i) for typ in (1,2) for i in range(n)]
    return next(k for k in range(n+1) if any(covers(edges,choice) for choice in combinations(available,k)))


def coin_cover(n,edges):
    adj=[[] for _ in range(n)]
    for r,c in edges:
        adj[r].append(c)
    right=[-1]*n
    def augment(u,seen):
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                if right[v]<0 or augment(right[v],seen):
                    right[v]=u
                    return True
        return False
    match=sum(augment(i,set()) for i in range(n))
    left={u:v for v,u in enumerate(right) if u>=0}
    todo=[i for i in range(n) if i not in left]
    seen_left=set(todo)
    seen_right=set()
    for u in todo:
        for v in adj[u]:
            if left.get(u)==v or v in seen_right:
                continue
            seen_right.add(v)
            assert right[v]>=0
            if right[v] not in seen_left:
                seen_left.add(right[v])
                todo.append(right[v])
    witness=[(1,i) for i in range(n) if i not in seen_left]+[(2,j) for j in sorted(seen_right)]
    assert len(witness)==match and covers(edges,witness)
    return match,witness


def grid_valid(old,new):
    n,m=len(old),len(old[0])
    if len(new)!=n or any(len(row)!=m for row in new):
        return False
    for i in range(n):
        for j in range(m):
            a=new[i][j]
            if a not in 'ABC' or a==old[i][j] or (i and a==new[i-1][j]) or (j and a==new[i][j-1]):
                return False
    return True


def grid_brute(old):
    n,m=len(old),len(old[0])
    return any(grid_valid(old,[''.join(xs[i*m:(i+1)*m]) for i in range(n)])
               for xs in product(*[tuple(c for c in 'ABC' if c!=a) for a in ''.join(old)]))


def grid_sat(old):
    n,m=len(old),len(old[0])
    choices=[tuple(c for c in 'ABC' if c!=a) for a in ''.join(old)]
    adj=[[] for _ in range(2*n*m)]
    rev=[[] for _ in adj]
    def arc(a,b):
        adj[a].append(b)
        rev[b].append(a)
    for r in range(n):
        for c in range(m):
            u=r*m+c
            for v in ([u+m] if r+1<n else [])+([u+1] if c+1<m else []):
                for a,ch in enumerate(choices[u]):
                    if ch in choices[v]:
                        b=choices[v].index(ch)
                        x,y=2*u+a,2*v+b
                        arc(x,y^1)
                        arc(y,x^1)

    seen=set()
    finish=[]
    for r in range(len(adj)):
        if r in seen:
            continue
        seen.add(r)
        dfs=[(r,iter(adj[r]))]
        while dfs:
            u,links=dfs[-1]
            v=next(links,None)
            if v is None:
                finish.append(u)
                dfs.pop()
            elif v not in seen:
                seen.add(v)
                dfs.append((v,iter(adj[v])))
    comp=[-1]*len(adj)
    for s,u in enumerate(reversed(finish)):
        if comp[u]>=0:
            continue
        comp[u]=s
        q=[u]
        for v in q:
            for parent in rev[v]:
                if comp[parent]<0:
                    comp[parent]=s
                    q.append(parent)
    if any(comp[i]==comp[i+1] for i in range(0,len(comp),2)):
        return None
    grid=[choices[i//2][int(comp[i]<comp[i+1])] for i in range(0,len(comp),2)]
    witness=[''.join(grid[i*m:(i+1)*m]) for i in range(n)]
    assert grid_valid(old,witness)
    return witness


def hire_brute(a,b,people):
    answer=0
    for programmers in combinations(range(len(people)),a):
        left=[i for i in range(len(people)) if i not in programmers]
        for artists in combinations(left,b):
            answer=max(answer,sum(people[i][0] for i in programmers)+sum(people[j][1] for j in artists))
    return answer


def hire_split(a,b,people):
    ordered=sorted(people,key=lambda p:p[0]-p[1],reverse=True)
    def strongest(sequence,k,which):
        heap=[]
        sums=[None if k else 0]
        total=0
        for person in sequence:
            x=person[which]
            heappush(heap,x)
            total+=x
            if len(heap)>k:
                total-=heappop(heap)
            sums.append(total if len(heap)==k else None)
        return sums
    programming=strongest(ordered,a,0)
    art=strongest(reversed(ordered),b,1)[::-1]
    return max(x+y for x,y in zip(programming,art) if x is not None and y is not None)


def digit_dp(n):
    opt=[0]*(n+1)
    for i in range(1,n+1):
        opt[i]=1+min(opt[i-int(c)] for c in str(i) if c!='0')
    return opt


def digit_single(n):
    steps=0
    while n:
        n-=int(max(str(n)))
        steps+=1
    return steps


@cache
def drain(width,prefix_max,suffix):
    # Process this suffix until subtraction first leaves its numerical
    # block. The returned deficit determines where the lower block starts.
    # A deficit of zero instead means the whole value has reached zero.
    if width==1:
        steps=0
        while suffix>=0:
            d=max(prefix_max,suffix)
            if not d:
                return steps,0
            suffix-=d
            steps+=1
        return steps,-suffix
    place=10**(width-1)
    leading,tail=divmod(suffix,place)
    total=0
    for digit in range(leading,-1,-1):
        size,deficit=drain(width-1,max(prefix_max,digit),tail)
        total+=size
        if deficit==0:
            return total,0
        tail=place-deficit
    return total,deficit


def digit_batched(n):
    answer,deficit=drain(len(str(n)),0,n)
    assert deficit==0
    return answer


for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref=='2430':
        n=int(text)
        witness=out.strip()
        assert subsequences(witness)=={'0','1','01','10','11','101'}
        assert len(shortest_binary(n))==len(witness)
        assert all(len(subsequences(''.join(s)))!=n for length in range(len(witness)) for s in product('01',repeat=length))
    elif ref=='1706':
        n,m,*raw=map(int,text.split())
        edges=[(a-1,b-1) for a,b in zip(raw[::2],raw[1::2])]
        assert len(edges)==m
        assert excursion_brute(n,edges)==excursion_groups(n,edges)==out.strip()
        assert [i for i,bit in enumerate(out.strip(),1) if bit=='1']==[1,4,5]
    elif ref=='1709':
        head,*grid=text.splitlines()
        n=int(head)
        assert len(grid)==n and all(len(row)==n for row in grid)
        exact,*raw=map(int,out.split())
        certificate=[(kind,i-1) for kind,i in zip(raw[::2],raw[1::2])]
        assert len(certificate)==exact and all(1<=kind<=2 and 0<=i<n for kind,i in certificate)
        assert covers(board_edges(grid),certificate)
        assert coin_brute(n,board_edges(grid))==coin_cover(n,board_edges(grid))[0]==exact
    elif ref=='3312':
        size,*old=text.splitlines()
        n,m=map(int,size.split())
        assert len(old)==n and all(len(row)==m for row in old)
        assert grid_valid(old,out.splitlines())
        assert grid_sat(old) is not None and grid_brute(old)
    elif ref=='2426':
        a,b,n,*raw=map(int,text.split())
        people=list(zip(raw[::2],raw[1::2]))
        assert len(people)==n
        assert hire_brute(a,b,people)==hire_split(a,b,people)==int(out)==20
        assert people[1][0]+people[3][0]+people[0][1]==20
    else:
        n=int(text)
        path=[27,20,18,10,9,0]
        assert all(str(a-b) in str(a) and a>b for a,b in zip(path,path[1:]))
        assert digit_dp(n)[n]==digit_single(n)==digit_batched(n)==len(path)-1==int(out)

count=0
shortest={0:0}
for k in range(1,12):
    for payload in product('01',repeat=k):
        word=''.join(payload)
        count+=1
        n=subsequence_count(word)
        assert n==len(subsequences(word))
        shortest.setdefault(n,k)
for n,k in shortest.items():
    if n:
        word=shortest_binary(n)
        assert len(word)==k and subsequence_count(word)==n

for _ in range(160):
    n=RNG.randint(1,12)
    wishes=[(RNG.randrange(n),RNG.randrange(n)) for _ in range(RNG.randint(0,18))]
    assert excursion_brute(n,wishes)==excursion_groups(n,wishes)
    n=RNG.randint(1,7)
    edges={(i,j) for i,j in product(range(n),repeat=2) if RNG.random()<.55}
    assert coin_brute(n,edges)==coin_cover(n,edges)[0]
    n,m=RNG.randint(1,4),RNG.randint(1,4)
    old=[''.join(RNG.choices('ABC',k=m)) for _ in range(n)]
    solvable=grid_brute(old)
    assert (grid_sat(old) is not None)==solvable
    n=RNG.randint(1,10)
    a=RNG.randint(0,n)
    b=RNG.randint(0,n-a)
    scores=[(RNG.randint(1,15),RNG.randint(1,15)) for _ in range(n)]
    assert hire_brute(a,b,scores)==hire_split(a,b,scores)
    count+=4

# Explicit impossibility, a singleton, and a one-row strip.
impossible=['AABC','BCCA','ABAC','BCBA']
assert not grid_brute(impossible) and grid_sat(impossible) is None
assert grid_valid(['A'],grid_sat(['A']))
assert grid_valid(['ABCCBA'],grid_sat(['ABCCBA']))

max_n=10**6
max_witness=shortest_binary(max_n)
assert 1<=len(max_witness)<=30 and subsequence_count(max_witness)==max_n
assert shortest_binary(1) in ('0','1')
n=100_000
assert excursion_groups(n,[])=='1'*n
assert excursion_groups(n,[(i,(i+1)%n) for i in range(n)])=='0'*(n-1)+'1'
assert excursion_groups(8,[(0,1),(2,3),(4,5),(6,7)])=='01010101'
assert coin_cover(100,{(i,j) for i,j in product(range(100),repeat=2)})[0]==100
assert coin_cover(100,set())==(0,[])
n=m=500
big=['A'*m]*n
recolor=[('BC' if i%2==0 else 'CB')*(m//2) for i in range(n)]
assert grid_valid(big,recolor)

n=200_000
assert hire_split(100_000,100_000,[(10**9,10**9)]*n)==n*10**9
assert hire_split(0,0,[(1,2)]*n)==0
assert hire_split(0,2,[(100,1),(1,10),(2,20)])==30

dp=digit_dp(30_000)
greedy=[0]*len(dp)
for i in range(1,len(dp)):
    greedy[i]=1+greedy[i-int(max(str(i)))]
    assert greedy[i]==dp[i]
    if i<1000 or i%47==0:
        assert digit_batched(i)==dp[i]
    count+=1
big=10**18
huge=digit_batched(big)
assert huge==1+digit_batched(big-1)
assert (big+8)//9<=huge<=big and huge>2**32
assert digit_batched(999_000_001_010_101_031)<=huge

print(f'PASS: six exact source samples, legal grid/move/assignment witnesses, no figures, {count:,} differential checks and exact size/64-bit boundaries.')
