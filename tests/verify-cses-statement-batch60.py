"""Primary sample literals and independent numerical/constructive oracles."""
from bisect import bisect_left, bisect_right
from collections import Counter
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import product
from json import loads
from math import isqrt, lcm
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH60_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-60.json').read_text())
IDS = ['3306','3307','1142','2186','3169','3193']
assert [doc['ref'] for doc in DOCS] == IDS
RNG = Random(146)
MOD = 10**9+7


def sample(ref, doc):
    raw = (SRC/f'{ref}.html').read_bytes()
    prov = doc['statementProvenance']
    assert sha256(raw).hexdigest() == doc['source_html_sha256'] == prov['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest() == prov['rightsReferenceSha256']
    body = search(r'<div class="md">(.*?)</div>',raw.decode(),flags=DOTALL)[1]
    figures = findall(r'<img[^>]*src="(/file/[^"]+)"',body)
    if ref in ('3306','3307'):
        assert ['https://cses.fi'+a for a in figures]==[prov['sourceFigureUrl']]
        assert sha256((SRC/f'{ref}.png').read_bytes()).hexdigest()==prov['sourceFigureSha256']
    else:
        assert not figures
    pair = [unescape(text) for text in findall(r'<pre>(.*?)</pre>',body,flags=DOTALL)]
    assert len(pair)==2
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert pair==[b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    return pair


def nearest_direct(reserved,free):
    return [min(abs(a-x)+abs(b-y) for a,b in reserved) for x,y in free]


def nearest_sweep(reserved,free):
    # In transformed southwest quadrants, minimize (x+y)-(a+b).
    out = [10**9]*len(free)
    for sx,sy in product((-1,1),repeat=2):
        sources = sorted((sx*x,sy*y) for x,y in reserved)
        ys = sorted({y for _,y in sources})
        queries = sorted((sx*x,sy*y,i) for i,(x,y) in enumerate(free))
        bit = [-10**9]*(len(ys)+1)
        pos = 0
        for x,y,i in queries:
            while pos<len(sources) and sources[pos][0]<=x:
                a,b=sources[pos]
                v=bisect_left(ys,b)+1
                while v<len(bit):
                    bit[v]=max(bit[v],a+b)
                    v+=v&-v
                pos+=1
            v=bisect_right(ys,y)
            best=-10**9
            while v>0:
                best=max(best,bit[v])
                v-=v&-v
            out[i]=min(out[i],x+y-best)
    return out


def ad_brute(h):
    return max(min(h[l:r])*(r-l) for l in range(len(h)) for r in range(l+1,len(h)+1))


def ad_stack(h):
    stack=[]
    best=0
    for i,y in enumerate(h+[0]):
        start=i
        while stack and stack[-1][1]>y:
            start,z=stack.pop()
            best=max(best,(i-start)*z)
        if not stack or stack[-1][1]!=y:
            stack.append((start,y))
    return best


def special_brute(s):
    alphabet=set(s)
    matches=[]
    for i in range(len(s)):
        counts=dict.fromkeys(alphabet,0)
        for j in range(i,len(s)):
            counts[s[j]]+=1
            if len(set(counts.values()))==1:
                matches.append(s[i:j+1])
    return matches


def special_prefix(s):
    letters=sorted(set(s))
    x, other=letters[0],{c:i for i,c in enumerate(letters[1:])}
    delta=[0]*len(other)
    states={(0,)*len(other):1}
    ans=0
    for c in s:
        if c==x:
            for i in range(len(delta)):
                delta[i]-=1
        else:
            delta[other[c]]+=1
        key=tuple(delta)
        prior=states.get(key,0)
        ans+=prior
        states[key]=prior+1
    return ans


@cache
def factors(k):
    values=[]
    p=2
    while p*p<=k:
        if k%p==0:
            e=0
            while k%p==0:
                k//=p
                e+=1
            values.append((p,e))
        p=3 if p==2 else p+2
    if k>1:
        values.append((k,1))
    return tuple(values)


def divisors(k):
    return [i for i in range(1,k+1) if k%i==0]


def lcm_brute(n,k):
    return [arr for arr in product(divisors(k),repeat=n)
            if all(lcm(a,b)==k for a,b in zip(arr,arr[1:]))]


def lcm_divisor_walk(n,k):
    ds=divisors(k)
    adj=[[j for j,b in enumerate(ds) if lcm(a,b)==k] for a in ds]
    ways=[1]*len(ds)
    for _ in range(n-1):
        ways=[sum(ways[j] for j in nxt)%MOD for nxt in adj]
    return sum(ways)%MOD


def times(a,b):
    return tuple(tuple(sum(a[i][k]*b[k][j] for k in range(2))%MOD for j in range(2)) for i in range(2))


def lcm_matrix(n,k):
    result=1
    for _,e in factors(k):
        mat=((0,e),(1,1))
        accum=((1,0),(0,1))
        power=n-1
        while power:
            if power&1:
                accum=times(accum,mat)
            mat=times(mat,mat)
            power>>=1
        result=result*((accum[0][0]+accum[1][0])*e+accum[0][1]+accum[1][1])%MOD
    return result


def lcm_polynomial(n,k):
    # T(n)=T(n-1)+e*T(n-2), T(0)=1, T(1)=e+1.
    # The coefficients of x^n mod (x^2-x-e) recover T(n).
    result=1
    for _,e in factors(k):
        def multiply(a,b):
            a0,a1=a
            b0,b1=b
            z=a1*b1
            return (a0*b0+e*z)%MOD,(a0*b1+a1*b0+z)%MOD
        a,b=(1,0),(0,1)
        power=n
        while power:
            if power&1:
                a=multiply(a,b)
            b=multiply(b,b)
            power>>=1
        result=result*(a[0]+a[1]*(e+1))%MOD
    return result


def square_brute(a):
    vals=[1]
    for x in a:
        vals+=[x*v for v in vals]
    return sum(isqrt(v)**2==v for v in vals)


def square_rank(a):
    masks={}
    basis={}
    for v in a:
        x=0
        for p,e in factors(v):
            if e&1:
                x^=1<<masks.setdefault(p,len(masks))
        while x:
            top=x.bit_length()
            if top not in basis:
                basis[top]=x
                break
            x^=basis[top]
    return pow(2,len(a)-len(basis),MOD)


SHARED={}
for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref in ('3306','3307'):
        n,m,*positions=map(int,text.split())
        points=list(zip(positions[::2],positions[1::2]))
        assert len(points)==n+m
        assert nearest_direct(points[:n],points[n:])==nearest_sweep(points[:n],points[n:])==[2,5]
        assert list(map(int,out.split()))==([5] if ref=='3306' else [2,5])
        for lang in [doc['statement'],doc['statement']['translations']['en']]:
            graph=lang['sections'][4]['blocks'][5]
            assert SHARED.setdefault('map',graph)==graph
            shapes=graph['shapes']
            X=lambda v:round(v*249/100,3)
            Y=lambda v:round(v*248/100,3)
            assert [(X(s['x1']),X(s['x2']),Y(s['y1']),Y(s['y2'])) for s in shapes[:9]]==[(10+29*i,10+29*i,9,241) for i in range(9)]
            assert [(X(s['x1']),X(s['x2']),Y(s['y1']),Y(s['y2'])) for s in shapes[9:18]]==[(10,242,9+29*i,9+29*i) for i in range(9)]
            markers=[shapes[18+7*i] for i in range(n)]
            assert all(s['stroke']=='#e9ab34' for s in markers)
            assert [(round((X(s['x1'])-10+10.3)/29+.5),
                     round((Y(s['y1'])-9-6.5)/29+.5)) for s in markers]==points[:n]
            assert [(round((X(s['x'])-10+9.5)/29+.5),
                     round((Y(s['y'])-9+9.5)/29+.5)) for s in shapes if s['type']=='rect']==points[n:]
    elif ref=='1142':
        n,*h=map(int,text.split())
        assert len(h)==n
        assert ad_brute(h)==ad_stack(h)==int(out)
    elif ref=='2186':
        s=text.strip()
        words=special_brute(s)
        assert sorted(words)==sorted(['abc','cab','abccab','bccaba','ccabab'])
        assert len(words)==special_prefix(s)==int(out)
    elif ref=='3169':
        t,*flat=map(int,text.split())
        cases=list(zip(flat[::2],flat[1::2]))
        assert len(cases)==t
        exact=lcm_brute(*cases[0])
        assert exact==[(1,4,1),(1,4,2),(1,4,4),(2,4,1),(2,4,2),(2,4,4),(4,1,4),(4,2,4),(4,4,1),(4,4,2),(4,4,4)]
        assert [lcm_matrix(*a) for a in cases]==[lcm_divisor_walk(*a) for a in cases]==list(map(int,out.split()))
    else:
        n,*values=map(int,text.split())
        assert len(values)==n
        assert square_brute(values)==square_rank(values)==int(out)

for _ in range(160):
    points=RNG.sample(list(product(range(1,12),repeat=2)),RNG.randint(2,24))
    n=RNG.randrange(1,len(points))
    assert nearest_direct(points[:n],points[n:])==nearest_sweep(points[:n],points[n:])
    h=RNG.choices(range(1,31),k=RNG.randint(1,45))
    assert ad_brute(h)==ad_stack(h)
    s=''.join(RNG.choices('abcde',k=RNG.randint(1,60)))
    assert len(special_brute(s))==special_prefix(s)
    vals=RNG.choices(range(1,61),k=RNG.randint(1,12))
    assert square_brute(vals)==square_rank(vals)
    n,k=RNG.randint(2,4),RNG.randint(1,42)
    assert len(lcm_brute(n,k))==lcm_divisor_walk(n,k)==lcm_matrix(n,k)==lcm_polynomial(n,k)

assert nearest_sweep([(1,1)],[(10**6,10**6),(1,10**6)])==[1_999_998,999_999]
assert nearest_sweep([(1,1),(3,1)],[(2,1)])==[1]
n=100_000
reserved=[(i,i) for i in range(1,n+1)]
free=[(i,i+1) for i in range(n,0,-1)]
assert nearest_sweep(reserved,free)==[1]*n
assert ad_stack([10**9]*200_000)==200_000_000_000_000
assert ad_stack([5,5,1,5,5])==10
assert special_prefix('ab')==1 and special_prefix('aaaa')==10
assert special_prefix('a'*200_000)==20_000_100_000

cases=[(10**9,10**9),(10**9,1),(10**9,999_999_937),(2,2**29)]
cases += [(RNG.randint(2,10**9),RNG.choice([1,2**29,3**18,10**9,42,840])) for _ in range(1000-len(cases))]
assert len(cases)==1000
assert [lcm_matrix(*a) for a in cases]==[lcm_polynomial(*a) for a in cases]
assert lcm_matrix(10**9,1)==1 and lcm_matrix(2,2**29)==2*29+1

assert square_rank([2]*5000)==pow(2,4999,MOD)
assert square_rank([4900]*5000)==pow(2,5000,MOD)
assert square_rank([1])==2 and square_rank([5000])==1
assert square_rank([2,3,5,7]*1250)==pow(2,4996,MOD)

print('PASS: six exact official samples and shared source map; 800 seeded and 1,000 max-range LCM comparisons plus exact bounds.')
