"""Check exact official examples against independent combinatorial implementations."""
from array import array
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from html import unescape
from itertools import combinations, permutations, product
import json
from math import comb
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-57.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH57_SOURCE_DIR'])
MOD=10**9+7


@lru_cache(maxsize=9)
def facts(n):
    fact=array('I',[1])*(n+1)
    inv=array('I',[1])*(n+1)
    for j in range(1,n+1):
        fact[j]=fact[j-1]*j%MOD
    inv[n]=pow(fact[n],MOD-2,MOD)
    for j in range(n,0,-1):
        inv[j-1]=inv[j]*j%MOD
    return fact,inv


def choose(factorials,n,k):
    if k<0 or k>n:
        return 0
    f,inv=factorials
    return f[n]*inv[k]%MOD*inv[n-k]%MOD


def inversion_count(order):
    return sum(x>y for j,y in enumerate(order) for x in order[:j])


@lru_cache(maxsize=8)
def inversion_direct(n):
    return Counter(inversion_count(p) for p in permutations(range(n)))


def inversion_dp(n,k):
    row=[1]
    for sz in range(2,n+1):
        nxt=[]
        total=0
        old_max=len(row)-1
        for i in range(1+min(sz*(sz-1)//2,k)):
            if i<=old_max:
                total+=row[i]
            if 0<=i-sz<=old_max:
                total-=row[i-sz]
            nxt.append(total%MOD)
        row=nxt
    return row


def bishop_fast(n,k):
    if k>max(1,2*n-2):
        return 0
    groups=[]
    for parity in range(2):
        sizes=sorted(n-abs((n-1)-s) for s in range(parity,2*n-1,2))
        dp=[1]+[0]*k
        for i,l in enumerate(sizes):
            for j in range(min(i+1,k),0,-1):
                dp[j]=(dp[j]+max(l-j+1,0)*dp[j-1])%MOD
        groups.append(dp)
    return sum(a*b for a,b in zip(groups[0],groups[1][::-1],strict=True))%MOD


@lru_cache(maxsize=96)
def bishop_brute(n,k):
    cells=[(r+c,r-c) for r in range(n) for c in range(n)]
    return sum(len({a for a,_ in group})==len({b for _,b in group})==k
               for group in combinations(cells,k))


def onto_inclusion(n,k):
    if k==n:
        return facts(n)[0][-1]
    fac=facts(k)
    return sum((-1)**(k-j)*choose(fac,k,j)*pow(j,n,MOD) for j in range(k+1))%MOD


@lru_cache(maxsize=32)
def onto_dynamic(n,k):
    row=[1]+[0]*k
    for length in range(1,n+1):
        row=[0]+[j*(row[j]+row[j-1])%MOD for j in range(1,k+1)]
    return row[k]


def paths_sparse(n,traps):
    fac=facts(2*n-2)
    cells=sorted(traps)+[(n,n)]
    count=[]
    for i,(r,c) in enumerate(cells):
        got=choose(fac,r+c-2,r-1)
        for j,(y,x) in enumerate(cells[:i]):
            if y<=r and x<=c:
                got-=count[j]*choose(fac,r-y+c-x,r-y)
        count.append(got%MOD)
    return count[-1]


def paths_direct(n,traps):
    row=[0]*n
    row[0]=1
    for i in range(n):
        for j in range(n):
            if (i+1,j+1) in traps:
                row[j]=0
            elif j:
                row[j]+=row[j-1]
    return row[-1]%MOD


@lru_cache(maxsize=9)
def beautiful_direct(n):
    return sum(all(abs(a-b)!=1 for a,b in zip(vals,vals[1:]))
               for vals in permutations(range(1,n+1)))


def beautiful_inclusion(n):
    fac=facts(n)
    f,_=fac
    powers=[pow(2,i,MOD) for i in range(1+n//2)]
    result=f[n]
    for chosen in range(1,n):
        ways=0
        # A run of consecutive forbidden value pairs becomes a reversible block.
        for runs in range(1,min(chosen,n-chosen)+1):
            ways+=choose(fac,chosen-1,runs-1)*choose(fac,n-chosen,runs)*powers[runs]
        result+=(-1)**chosen*(ways%MOD)*f[n-chosen]
    return result%MOD


def fixed_letters(grid):
    data=[{},{}]
    for i,row in enumerate(grid):
        for j,c in enumerate(row):
            if c in 'AB':
                p=data['AB'.index(c)]
                assert i not in p and j not in p.values()
                p[i]=j
    return data


def complete_brute(grid):
    n=len(grid)
    a,b=fixed_letters(grid)
    perms=list(permutations(range(n)))
    covers=lambda p,locked:all(p[i]==j for i,j in locked.items())
    good_a=[p for p in perms if covers(p,a)]
    good_b=[p for p in perms if covers(p,b)]
    return sum(all(x!=y for x,y in zip(p,q,strict=True)) for p in good_a for q in good_b)


def complete_inclusion(grid):
    n=len(grid)
    known_a,known_b=fixed_letters(grid)
    rows=set(range(n))
    ar,br=rows-known_a.keys(),rows-known_b.keys()
    ac,bc=rows-set(known_a.values()),rows-set(known_b.values())
    both_rows,both_cols=len(ar&br),len(ac&bc)
    a_block=sum(r in ar and c in ac for r,c in known_b.items())
    b_block=sum(r in br and c in bc for r,c in known_a.items())
    factors=facts(n)
    f,_=factors

    def avoid(count,blocked):
        return sum((-1)**j*choose(factors,blocked,j)*f[count-j]
                   for j in range(blocked+1))%MOD
    total=0
    for s in range(min(both_rows,both_cols)+1):
        # Force coincidences only among rows and columns missing both letters.
        starts=choose(factors,both_rows,s)*choose(factors,both_cols,s)*f[s]%MOD
        total+=(-1)**s*starts*avoid(len(ar)-s,a_block)*avoid(len(br)-s,b_block)
    return total%MOD


def sample_facts():
    notice=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in notice
    assert b'input from standard input and write output to standard output' in notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        main=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:img|svg|figure)\b',main,re.I)
        bounds_html=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        spelled=lambda s:re.sub(r'\s+','',unescape(s))
        bounds=list(map(spelled,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds_html)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        for doc in (item['statement'],item['statement']['translations']['en']):
            assert [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']==samples
            assert list(map(spelled,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))==bounds,ref
            assert '$10^9+7$' in doc['sections'][2]['blocks'][0]['text']
            if ref in ('2229','2228'):
                examples=re.findall(r'<span class="math math-inline">(\[[0-9,]+\])</span>',html)
                assert re.findall(r'\$(\[[0-9,]+\])\$',doc['sections'][0]['blocks'][1]['text'])==examples
                cases=[tuple(json.loads(x)) for x in examples]
                if ref=='2229':
                    assert set(cases)=={p for p in permutations(range(1,5)) if inversion_count(p)==3}
                else:
                    assert len(cases)==2 and all(len(seq)==6 and set(seq)=={1,2,3,4} for seq in cases)
        first,*rest=samples[0].splitlines()
        n,*extra=map(int,first.split())
        expected=int(samples[1])
        if ref=='2229':
            k,=extra
            assert inversion_dp(n,k)[k]==inversion_direct(n)[k]==expected
        elif ref=='2176':
            k,=extra
            assert bishop_fast(n,k)==bishop_brute(n,k)==expected
        elif ref=='2228':
            k,=extra
            assert onto_inclusion(n,k)==onto_dynamic(n,k)==expected
            assert sum(len(set(vals))==k for vals in product(range(k),repeat=n))==expected
        elif ref=='1078':
            m,=extra
            traps={tuple(map(int,line.split())) for line in rest}
            assert len(traps)==m and paths_sparse(n,traps)==paths_direct(n,traps)==expected
        elif ref=='1075':
            assert beautiful_inclusion(n)==beautiful_direct(n)==expected
        elif ref=='2429':
            assert len(rest)==n and all(len(row)==n for row in rest)
            assert complete_inclusion(rest)==complete_brute(rest)==expected
        else:
            raise AssertionError(ref)
        print('PASS exact official source, limits and independent examples:',ref)


def independent_random():
    rng=random.Random(222921762228107810752429)
    for _ in range(150):
        n=rng.randint(1,8)
        k=rng.randint(0,n*(n-1)//2)
        assert inversion_dp(n,k)[k]==inversion_direct(n)[k]
        n=rng.randint(1,4)
        k=rng.randint(1,n*n)
        assert bishop_fast(n,k)==bishop_brute(n,k)
        n=rng.randint(1,13)
        k=rng.randint(1,n)
        assert onto_inclusion(n,k)==onto_dynamic(n,k)
        n=rng.randint(2,12)
        cells=[(i,j) for i in range(1,n+1) for j in range(1,n+1)
                  if (i,j) not in {(1,1),(n,n)}]
        traps=set(rng.sample(cells,rng.randint(1,len(cells))))
        assert paths_sparse(n,traps)==paths_direct(n,traps)
        n=rng.randint(1,8)
        assert beautiful_inclusion(n)==beautiful_direct(n)
        n=rng.randint(2,5)
        grid=[['.']*n for _ in range(n)]
        for c in 'AB':
            cols=rng.sample(range(n),n)
            for r,j in enumerate(cols):
                if grid[r][j]=='.' and rng.random()<0.48:
                    grid[r][j]=c
        grid=[''.join(row) for row in grid]
        assert complete_inclusion(grid)==complete_brute(grid),grid


def boundaries():
    n=500
    cap=n*(n-1)//2
    spectrum=inversion_dp(n,cap)
    assert len(spectrum)==cap+1 and spectrum[0]==spectrum[-1]==1
    assert spectrum[1]==n-1 and spectrum==spectrum[::-1]
    assert sum(spectrum)%MOD==facts(n)[0][n]
    assert bishop_fast(n,n*n)==0
    assert bishop_fast(n,1)==n*n
    attacks=2*sum(comb(length,2) for length in list(range(1,n))+list(range(n,0,-1)))
    assert bishop_fast(n,2)==(comb(n*n,2)-attacks)%MOD
    assert bishop_fast(1,1)==1
    n=10**6
    assert onto_inclusion(n,3)==(pow(3,n,MOD)-3*pow(2,n,MOD)+3)%MOD
    product_factorial=1
    for i in range(1,n+1):
        product_factorial=product_factorial*i%MOD
    assert onto_inclusion(n,n)==product_factorial
    traps={(1,2),(2,1)}|{(i+2,i+2) for i in range(998)}
    assert len(traps)==1000 and paths_sparse(n,traps)==0
    assert paths_sparse(n,{(1,2)})*2%MOD==choose(facts(2*n-2),2*n-2,n-1)
    assert [beautiful_inclusion(i) for i in range(1,5)]==[1,0,0,2]
    assert 0<=beautiful_inclusion(1000)<MOD
    n=500
    der,previous=0,1
    for i in range(2,n+1):
        der,previous=(i-1)*(der+previous)%MOD,der
    assert complete_inclusion(['.'*n]*n)==der*facts(n)[0][n]%MOD
    grid=['.'*i+'A'+'.'*(n-i-1) for i in range(n)]
    assert complete_inclusion(grid)==der
    assert complete_inclusion(['A.','.B'])==0


if __name__=='__main__':
    sample_facts()
    independent_random()
    boundaries()
    print('PASS six exact original input/output pairs, 900 deterministic comparisons, and published maximum dimensions.')
