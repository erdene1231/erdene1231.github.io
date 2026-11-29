"""Independent ordered-partition and exact-integer coefficient checks."""
from array import array
from bisect import bisect_left
from collections import Counter
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import accumulate, combinations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-43.json').read_text())
IDS = ('cses-2085','cses-2086','cses-2087','cses-2088','cses-2111','cses-2112')
INF = 1<<62


def monster_scan(x,s,f):
    def visit(i,skill):
        cost = skill*s[i]
        if i==len(s)-1:
            return cost
        return min(cost+visit(i+1,f[i]),visit(i+1,skill))
    return visit(0,x)


def monster_lines(x,s,f):
    coords = sorted(set(s))
    tree = [None]*(4*len(coords))

    def value(line,k):
        return line[0]*coords[k]+line[1]

    def put(line,u,l,r):
        old = tree[u]
        if old is None or (line[0]==old[0] and line[1]<old[1]):
            tree[u] = line
            return
        if line[0]==old[0]:
            return
        mid = (l+r)//2
        lower_left = value(line,l)<value(old,l)
        lower_mid = value(line,mid)<value(old,mid)
        if lower_mid:
            line,tree[u] = old,line
        if l!=r and lower_left!=lower_mid:
            put(line,2*u,l,mid)
        elif l!=r:
            put(line,2*u+1,mid+1,r)

    def lookup(i):
        best,u,l,r = INF,1,0,len(coords)-1
        while tree[u] is not None:
            best = min(best,value(tree[u],i))
            if l==r:
                break
            mid = (l+r)//2
            if i<=mid:
                u,r = 2*u,mid
            else:
                u,l = 2*u+1,mid+1
        return best

    put((x,0),1,0,len(coords)-1)
    positions = {v:i for i,v in enumerate(coords)}
    for strength,factor in zip(s,f):
        best = lookup(positions[strength])
        put((factor,best),1,0,len(coords)-1)
    return best


def all_partitions(n,k):
    for cuts in combinations(range(1,n),k-1):
        ends = (0,*cuts,n)
        yield tuple(zip(ends,ends[1:]))


def squares_scan(a,k):
    return min(sum(sum(a[l:r])**2 for l,r in ranges) for ranges in all_partitions(len(a),k))


def groups_dc(n,groups,cost):
    if groups==1:
        return cost(0,n)
    if groups==n:
        return sum(cost(i,i+1) for i in range(n))
    before = [0]+[INF]*n
    for g in range(1,groups+1):
        after = [INF]*(n+1)

        def visit(a,b,lower,upper):
            if a>b:
                return
            j = (a+b)//2
            opt,best = lower,INF
            for i in range(lower,min(upper,j-1)+1):
                candidate = before[i]+cost(i,j)
                if candidate<best:
                    best,opt = candidate,i
            after[j] = best
            visit(a,j-1,lower,opt)
            visit(j+1,b,opt,upper)

        visit(g,n,g-1,n-1)
        before = after
    return before[n]


def squares_dp(a,k):
    prefix = list(accumulate(a,initial=0))
    return groups_dc(len(a),k,lambda l,r:(prefix[r]-prefix[l])**2)


def walk(children, schools):
    return sum(c*min(abs(i-s) for s in schools) for i,c in enumerate(children))


def schools_scan(a,k):
    return min(walk(a,sites) for sites in combinations(range(len(a)),k))


def schools_dp(a,k):
    weights = list(accumulate(a,initial=0))
    weighted_pos = list(accumulate((x*i for i,x in enumerate(a)),initial=0))

    @cache
    def cost(l,r):
        middle = bisect_left(weights,weights[l]+(weights[r]-weights[l]+1)//2,l+1,r+1)-1
        a = middle+1
        return (middle*(weights[a]-weights[l])-(weighted_pos[a]-weighted_pos[l])
                +(weighted_pos[r]-weighted_pos[a])-middle*(weights[r]-weights[a]))

    return groups_dc(len(a),k,cost)


def divide_scan(a):
    @cache
    def cost(l,r):
        if l==r:
            return 0
        return sum(a[l:r+1])+min(cost(l,i)+cost(i+1,r) for i in range(l,r))
    return cost(0,len(a)-1)


def divide_knuth(a):
    n = len(a)
    weight = list(accumulate(a,initial=0))
    previous = list(range(n))
    dp = [array('q',[0])*(n-l) for l in range(n)]
    for gap in range(1,n):
        candidates = []
        for l in range(n-gap):
            r = l+gap
            best,pick = INF,previous[l]
            for i in range(pick,min(previous[l+1],r-1)+1):
                cost = dp[l][i-l]+dp[i+1][r-i-1]
                if cost<best:
                    best,pick = cost,i
            candidates.append(pick)
            dp[l][gap] = best+weight[r+1]-weight[l]
        previous = candidates
    return dp[0][-1]


def coefficients(a,b):
    """Exact convolution via integer packing with a carry-free coefficient base."""
    max_coefficient = min(sum(a)*max(b),sum(b)*max(a))
    width = max(1,(max_coefficient.bit_length()+7)//8)

    def packed(v):
        return int.from_bytes(b''.join(x.to_bytes(width,'little') for x in v),'little')

    length = len(a)+len(b)-1
    out = (packed(a)*packed(b)).to_bytes(width*length,'little')
    return [int.from_bytes(out[i:i+width],'little') for i in range(0,len(out),width)]


def fruit_scan(k,a,b):
    c = Counter(x+y for x in a for y in b)
    return [c[i] for i in range(2,2*k+1)]


def fruit_coefficients(k,a,b):
    left,right = Counter(a),Counter(b)
    return coefficients([left[i] for i in range(1,k+1)],[right[i] for i in range(1,k+1)])


def bits_scan(s):
    return [sum(a==b=='1' for a,b in zip(s,s[k:])) for k in range(1,len(s))]


def bits_coefficients(s):
    a = list(map(int,s))
    return coefficients(a,a[::-1])[len(s):]


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def assert_note(p,*bits):
    d = p['statement']
    for version in (d,d['translations']['en']):
        assert all(bit in version['sections'][4]['blocks'][-1]['text'] for bit in bits)


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH43_SOURCE_DIR')
    for p in PATCHES:
        doc,prov = p['statement'],p['statementProvenance']
        raw_in,raw_out = samples(doc)
        assert (raw_in,raw_out)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (raw_in,raw_out)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        pid = p['id']
        h,*raw = raw_in.splitlines()
        rows = [list(map(int,line.split())) for line in raw]
        expected = list(map(int,raw_out.split()))
        if pid==IDS[0]:
            n,x = map(int,h.split())
            s,f = rows
            assert len(s)==len(f)==n
            want = [monster_scan(x,s,f)]
            assert want==[monster_lines(x,s,f)]==[x*s[1]+f[1]*s[4]]
            assert_note(p,'$2$','$5$')
        elif pid==IDS[1]:
            n,k = map(int,h.split())
            a, = rows
            assert len(a)==n
            want = [squares_scan(a,k)]
            assert want==[squares_dp(a,k)]==[sum(sum(a[l:r])**2 for l,r in ((0,3),(3,6),(6,8)))]
            assert_note(p,'$[2,3,1]$','$[2,2,3]$','$[4,1]$','=110')
        elif pid==IDS[2]:
            n,k = map(int,h.split())
            a, = rows
            assert len(a)==n
            want = [schools_scan(a,k)]
            assert want==[schools_dp(a,k)]==[walk(a,(1,4))]
            assert_note(p,'$2$','$5$')
        elif pid==IDS[3]:
            a, = rows
            assert len(a)==int(h)
            want = [divide_scan(a)]
            assert want==[divide_knuth(a)]
        elif pid==IDS[4]:
            k,n,m = map(int,h.split())
            a,b = rows
            assert len(a)==n and len(b)==m
            want = fruit_scan(k,a,b)
            assert want==fruit_coefficients(k,a,b) and want[8-2]==a.count(5)*b.count(3)==4
            assert raw_out.endswith('0  \n')
            assert_note(p,'$w=8$','$4$','$5$','$3$')
        else:
            want = bits_scan(h)
            assert want==bits_coefficients(h)
        assert want==expected,(pid,want,expected)
        print(pid,expected)


def differential():
    rng = Random(2086)
    for _ in range(140):
        n = rng.randint(1,10)
        m = rng.randint(1,10)
        k = rng.randint(1,n)
        xs = rng.choices(range(1,30),k=n)
        s = rng.choices(range(1,60),k=n)
        f = rng.choices(range(1,60),k=n)
        x = rng.randint(1,60)
        assert monster_scan(x,s,f)==monster_lines(x,s,f)
        assert squares_scan(xs,k)==squares_dp(xs,k)
        assert schools_scan(xs,k)==schools_dp(xs,k)
        assert divide_scan(xs)==divide_knuth(xs)
        left,right = rng.choices(range(1,k+1),k=n),rng.choices(range(1,k+1),k=m)
        assert fruit_scan(k,left,right)==fruit_coefficients(k,left,right)
        raw = ''.join(rng.choices('01',k=n+1))
        assert bits_scan(raw)==bits_coefficients(raw)
    print('PASS: 840 deterministic comparisons against independent oracles.')


def boundaries():
    n = 200_000
    assert monster_lines(10**6,[10**6],[1])==10**12
    assert monster_lines(10**6,[10**6]*n,[10**6]*n)==10**12
    assert monster_lines(10**6,[1]+[10**6]*(n-1),[1]+[10**6]*(n-1))==2*10**6
    assert monster_lines(4,[1,6,9,2],[9,2,1,7])==8

    n = 3000
    values = [10**5]*n
    assert squares_dp(values,1)==90_000_000_000_000_000
    assert squares_dp(values,n)==30_000_000_000_000
    assert squares_dp(values,n//2)==60_000_000_000_000
    assert squares_dp([1,10,1],2)==122
    children = [10**9]*n
    assert schools_dp(children,1)==2_250_000_000_000_000
    assert schools_dp(children,2)==1_125_000_000_000_000
    assert schools_dp(children,n)==0
    assert schools_dp([1,100,1,2,90],2)==schools_scan([1,100,1,2,90],2)==4
    assert schools_dp([9,1,9],2)==1

    assert divide_knuth([10**9])==0
    # Taking the small adjacent ends as though this were Huffman coding is
    # not a legal first merge in the inverse process for this array.
    assert divide_knuth([1,100,1])==203
    n = 5000
    height = n.bit_length()-1
    minimum_external_depth = n*height+2*(n-2**height)
    assert divide_knuth([10**9]*n)==minimum_external_depth*10**9

    n = 200_000
    pairings = fruit_coefficients(n,[1]*n,[n]*n)
    assert len(pairings)==2*n-1 and pairings[n-1]==sum(pairings)==40_000_000_000
    assert fruit_coefficients(1,[1,1],[1,1,1])==[6]
    assert bits_coefficients('01')==[0]
    assert bits_coefficients('11')==[1]
    assert bits_coefficients('0101')==[0,1,0]
    assert bits_coefficients('1'+'0'*(n-2)+'1')==[0]*(n-2)+[1]
    assert bits_coefficients('1'*n)==list(range(n-1,0,-1))


if __name__=='__main__':
    verify_samples()
    differential()
    boundaries()
    print('PASS: all source samples including two trailing blanks, exact cuts/placements, and maximum arithmetic bounds.')
