"""Primary sample literals, witnesses, differential oracles, and bounds."""
from collections import Counter
from fractions import Fraction
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
from itertools import accumulate
from json import loads
from math import comb, gcd
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH61_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-61.json').read_text())
IDS = ['3294','3213','3214','2425','3301','3302']
assert [doc['ref'] for doc in DOCS] == IDS
RNG = Random(148)
MOD = 10**9+7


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


def valid_array(arr, constraints):
    if arr is None or max(map(abs,arr),default=0)>10**15:
        return False
    pref=list(accumulate(arr,initial=0))
    return all(pref[r]-pref[l-1]==s for l,r,s in constraints)


def array_potentials(n,constraints):
    adj=[[] for _ in range(n+1)]
    for l,r,s in constraints:
        adj[l-1].append((r,s))
        adj[r].append((l-1,-s))
    pref=[None]*(n+1)
    for source in range(n+1):
        if pref[source] is not None:
            continue
        pref[source]=0
        todo=[source]
        for u in todo:
            for v,w in adj[u]:
                if pref[v] is None:
                    pref[v]=pref[u]+w
                    todo.append(v)
                elif pref[v]!=pref[u]+w:
                    return None
    return [b-a for a,b in zip(pref,pref[1:])]


def array_union(n,constraints):
    parent=[-1]*(n+1)
    delta=[0]*(n+1)

    def root(v):
        if parent[v]<0:
            return v
        old=parent[v]
        parent[v]=root(old)
        delta[v]+=delta[old]
        return parent[v]

    for l,r,s in constraints:
        a,b=root(l-1),root(r)
        diff=s+delta[l-1]-delta[r]
        if a==b:
            if diff:
                return None
            continue
        if parent[a]>parent[b]:
            a,b,diff=b,a,-diff
        parent[a]+=parent[b]
        parent[b]=a
        delta[b]=diff
    for v in range(n+1):
        root(v)
    return [b-a for a,b in zip(delta,delta[1:])]


def jug_moves(a,b,state):
    x,y=state
    ab,ba=min(x,b-y),min(y,a-x)
    for cmd,nxt,volume in [('FILL A',(a,y),a-x),('FILL B',(x,b),b-y),
                           ('EMPTY A',(0,y),x),('EMPTY B',(x,0),y),
                           ('MOVE A B',(x-ab,y+ab),ab),('MOVE B A',(x+ba,y-ba),ba)]:
        if volume:
            yield cmd,nxt,volume


def jug_cost(a,b,want):
    if want>a:
        return None
    d={(0,0):0}
    heap=[(0,0,0)]
    while heap:
        c,x,y=heappop(heap)
        if c!=d[x,y]:
            continue
        if x==want:
            return c
        for _,nxt,v in jug_moves(a,b,(x,y)):
            if c+v<d.get(nxt,10**20):
                d[nxt]=c+v
                heappush(heap,(c+v,*nxt))


def jug_relax(a,b,want,volume=True):
    # Independently build a full state table and relax finite walks.
    if want>a:
        return None
    n=(a+1)*(b+1)
    dist={(0,0):0}
    for _ in range(n-1):
        nxt=dict(dist)
        for state,cur in dist.items():
            for _,target,units in jug_moves(a,b,state):
                new=cur+(units if volume else 1)
                if new<nxt.get(target,10**20):
                    nxt[target]=new
        if nxt==dist:
            break
        dist=nxt
    return min((val for (x,_),val in dist.items() if x==want),default=None)


def jug_replay(a,b,commands):
    state=(0,0)
    total=0
    for item in commands:
        legal={name:(target,volume) for name,target,volume in jug_moves(a,b,state)}
        state,units=legal[item]
        assert units>=1
        assert state[0] in (0,a) or state[1] in (0,b)
        total+=units
    return state,total


def jug_gcd(a,b,x):
    return x<=a and x%gcd(a,b)==0


def compare(d):
    return '>' if d>0 else '<' if d<0 else '?'


def stack_witness_weights(n,moves):
    # A sufficiently big positive jump at a chosen coin index realizes
    # the sign of that jump's contribution, if nonzero.
    big=n*n+1
    weights=[[i+(big if i>=p else 0) for i in range(1,n+1)] for p in range(1,n+1)]
    delta=[0]*n
    for c,s in moves:
        for i,row in enumerate(weights):
            delta[i]+=row[c-1]*(1 if s==1 else -1)
        signs={compare(d) for d in delta}
        yield signs.pop() if len(signs)==1 else '?'


def stack_tree(n,moves):
    size=4*n
    lo,hi,lazy=[0]*size,[0]*size,[0]*size

    def add(node,start,end,stop,val):
        if end<=stop:
            lo[node]+=val
            hi[node]+=val
            lazy[node]+=val
        else:
            mid=(start+end)//2
            add(node*2,start,mid,stop,val)
            if stop>mid:
                add(node*2+1,mid,end,stop,val)
            lo[node]=lazy[node]+min(lo[node*2],lo[node*2+1])
            hi[node]=lazy[node]+max(hi[node*2],hi[node*2+1])

    for c,s in moves:
        add(1,1,n,c,1 if s==1 else -1)
        yield '>' if lo[1]>=0 and hi[1]>0 else '<' if hi[1]<=0 and lo[1]<0 else '?'


def avg_direct(arr):
    p=list(accumulate(arr,initial=0))
    for i in range(1,len(p)):
        yield max((Fraction(p[i]-p[j],i-j),i-j) for j in range(i))[1]


def avg_hull(arr):
    hull=[(0,0)]
    s=0
    for i,x in enumerate(arr,1):
        s+=x
        l,r=0,len(hull)-1
        while l<r:
            m=(l+r)//2
            a,b=hull[m]
            c,d=hull[m+1]
            if (s-d)*(i-a)>(s-b)*(i-c):
                l=m+1
            else:
                r=m
        yield i-hull[l][0]
        while len(hull)>=2:
            (a,b),(c,d)=hull[-2:]
            if (c-a)*(s-b)>(d-b)*(i-a):
                break
            hull.pop()
        hull.append((i,s))


def subset_brute(arr,a):
    count=0
    for mask in range(1,1<<len(arr)):
        if sum(v for i,v in enumerate(arr) if mask>>i&1)==a*mask.bit_count():
            count+=1
    return count


def subset_delta(arr,a):
    counts=Counter({0:1})
    for v in arr:
        moved={s+v-a:num for s,num in counts.items()}
        for s,num in moved.items():
            counts[s]=(counts[s]+num)%MOD
    return (counts[0]-1)%MOD


for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref=='3294':
        n,m,*values=map(int,text.split())
        constraints=list(zip(values[::3],values[1::3],values[2::3]))
        yes,*actual=out.split()
        assert yes=='YES' and len(actual)==n and len(constraints)==m
        assert valid_array(list(map(int,actual)),constraints)
        assert valid_array(array_potentials(n,constraints),constraints)
        assert valid_array(array_union(n,constraints),constraints)
    elif ref=='3213':
        a,b,x=map(int,text.split())
        headline,*commands=out.splitlines()
        n,m=map(int,headline.split())
        final,cost=jug_replay(a,b,commands)
        assert len(commands)==n and final[0]==x and cost==m==19
        assert m==jug_cost(a,b,x)==jug_relax(a,b,x)
    elif ref=='3214':
        q,*values=map(int,text.split())
        cases=list(zip(values[::3],values[1::3],values[2::3]))
        assert q==len(cases)
        answer=['YES' if jug_gcd(*case) else 'NO' for case in cases]
        by_search=['YES' if jug_cost(*case) is not None else 'NO' for case in cases]
        assert answer==by_search==out.split()
    elif ref=='2425':
        n,*values=map(int,text.split())
        moves=list(zip(values[::2],values[1::2]))
        assert n==len(moves)
        assert list(stack_tree(n,moves))==list(stack_witness_weights(n,moves))==out.split()
        assert 2+3>4 and 1+2<5
    elif ref=='3301':
        n,*arr=map(int,text.split())
        assert len(arr)==n
        assert list(avg_direct(arr))==list(avg_hull(arr))==list(map(int,out.split()))
        exact=[Fraction(sum(arr[j:5]),5-j) for j in range(5)]
        assert exact==list(map(Fraction,['3.8','4.5','4','4','2']))
        assert exact.index(max(exact))==1
    else:
        n,a,*arr=map(int,text.split())
        assert len(arr)==n and subset_brute(arr,a)==subset_delta(arr,a)==int(out)

for _ in range(160):
    n=RNG.randint(1,25)
    pref=list(accumulate(RNG.choices(range(-20,21),k=n),initial=0))
    constraints=[]
    for i in range(RNG.randint(0,60)):
        l,r=sorted(RNG.choices(range(1,n+1),k=2))
        constraints.append((l,r,pref[r]-pref[l-1]+int(i==0 and RNG.random()<.3)))
    x,y=array_potentials(n,constraints),array_union(n,constraints)
    assert (x is None)==(y is None)
    assert x is None or (valid_array(x,constraints) and valid_array(y,constraints))

    a,b=RNG.randint(1,12),RNG.randint(1,12)
    want=RNG.randint(1,14)
    assert jug_cost(a,b,want)==jug_relax(a,b,want)
    assert jug_gcd(a,b,want)==(jug_cost(a,b,want) is not None)

    n=RNG.randint(1,25)
    moves=[(w,RNG.randint(1,2)) for w in RNG.sample(range(1,n+1),n)]
    assert list(stack_tree(n,moves))==list(stack_witness_weights(n,moves))

    arr=RNG.choices(range(1,23),k=RNG.randint(1,30))
    assert list(avg_direct(arr))==list(avg_hull(arr))
    arr=RNG.choices(range(1,10),k=RNG.randint(1,13))
    a=RNG.randint(1,10)
    assert subset_brute(arr,a)==subset_delta(arr,a)

n=5000
constraints=[(i,i,10**9) for i in range(1,n+1)]
constraints.extend([(1,1,10**9)]*(200_000-len(constraints)))
assert valid_array(array_union(n,constraints),constraints)
assert valid_array(array_potentials(n,constraints),constraints)
constraints[-1]=(1,1,-10**9)
assert array_union(n,constraints) is None and array_potentials(n,constraints) is None
assert valid_array(array_union(1,[]),[]) and not valid_array([10**15+1],[])
assert jug_cost(1000,1000,1000)==1000 and jug_cost(1000,998,123) is None
assert jug_cost(1000,999,123) is not None
assert jug_cost(1,1000,2) is None
# Minimizing move count is not equivalent to minimizing water volume.
shortest=['FILL A','MOVE A B','EMPTY B','MOVE A B']
lowest_volume=['FILL B','MOVE B A']*3
assert jug_replay(5,1,shortest)==((3,1),8)
assert len(shortest)==jug_relax(5,1,3,volume=False)==4
assert jug_replay(5,1,lowest_volume)==((3,0),6)
assert len(lowest_volume)==6 and jug_cost(5,1,3)==6
for a,b,x,want in [(10**9,10**9-1,10**9-2,True),(10**9,10**9-2,10**9-1,False),
                   (10**9-1,10**9,10**9,False),(10**9,10**9,10**9,True)]*250:
    assert jug_gcd(a,b,x)==want

n=200_000
descending=((i,1 if (n-i)%2==0 else 2) for i in range(n,0,-1))
assert list(stack_tree(n,descending))==['>']*n
assert list(avg_hull([10**6]*n))==list(range(1,n+1))
assert list(avg_hull(list(range(1,n+1))))==[1]*n
# Equal and near-equal large integer means use exact fractions, not rounding.
close=[10**6,10**6-1,10**6,10**6,10**6-1,10**6]
assert list(avg_hull(close))==list(avg_direct(close))

assert subset_delta([1]*500,1)==(pow(2,500,MOD)-1)%MOD
assert subset_delta([500]*500,1)==0
assert subset_delta([1]*250+[499]*250,250)==(comb(500,250)-1)%MOD
assert subset_delta([2],2)==1 and subset_delta([3],2)==0

print('PASS: six exact official samples, all witnesses and no source figures; 960 seeded comparisons plus max-size, tie, case and range checks.')
