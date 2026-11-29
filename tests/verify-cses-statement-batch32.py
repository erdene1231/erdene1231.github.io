"""Independent dice, walks, field-system, four-square and triangle checks."""
from hashlib import sha256
from html import unescape
from itertools import product
from json import loads
from math import inf, isqrt
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-32.json').read_text())
MOD=10**9+7


def product_matrix(a,b):
    return [[sum(x*y for x,y in zip(row,column))%MOD for column in zip(*b)] for row in a]


def product_cost(a,b):
    return [[min(x+y for x,y in zip(row,column)) for column in zip(*b)] for row in a]


def power_matrix(a,k,combine,weighted=False):
    n=len(a)
    result=[[int(i==j) if not weighted else (0 if i==j else inf) for j in range(n)] for i in range(n)]
    while k:
        if k&1:
            result=combine(result,a)
        k//=2
        a=combine(a,a)
    return result


def dice_direct(n):
    ways=[1]
    for i in range(1,n+1):
        ways.append(sum(ways[max(0,i-6):i])%MOD)
    return ways[n]


def dice(n):
    companion=[[1]*6]+[[int(j==i-1) for j in range(6)] for i in range(1,6)]
    return power_matrix(companion,n,product_matrix)[0][0]


def dice_polynomial_oracle(n):
    # Reduce x^6 to 1+x+...+x^5 in the recurrence quotient ring.
    def poly_mul(a,b):
        work=[0]*11
        for i,x in enumerate(a):
            for j,y in enumerate(b):
                work[i+j]=(work[i+j]+x*y)%MOD
        for i in range(10,5,-1):
            for j in range(i-6,i):
                work[j]=(work[j]+work[i])%MOD
        return work[:6]
    a=[0,1,0,0,0,0]
    out=[1,0,0,0,0,0]
    while n:
        if n&1:
            out=poly_mul(out,a)
        n//=2
        a=poly_mul(a,a)
    return sum(x*dice_direct(i) for i,x in enumerate(out))%MOD


def count_walks(n,edges,k):
    a=[[0]*n for _ in range(n)]
    for u,v in edges:
        a[u-1][v-1]+=1
    return power_matrix(a,k,product_matrix)[0][n-1]


def minimum_walk(n,weighted,k):
    a=[[inf]*n for _ in range(n)]
    for u,v,c in weighted:
        a[u-1][v-1]=min(a[u-1][v-1],c)
    best=power_matrix(a,k,product_cost,True)[0][n-1]
    return -1 if best==inf else best


def exact_steps_oracle(n,edges,k,weighted=False):
    encoding=[(a,b,c) for a,b,c in edges] if weighted else [(a,b,1) for a,b in edges]
    values=[inf]*(n+1) if weighted else [0]*(n+1)
    values[1]=0 if weighted else 1
    for _ in range(k):
        nxt=[inf]*(n+1) if weighted else [0]*(n+1)
        for a,b,c in encoding:
            nxt[b]=min(nxt[b],values[a]+c) if weighted else (nxt[b]+values[a])%MOD
        values=nxt
    return -1 if values[n]==inf else values[n]


def walks_witness(n,edges,k):
    adj=[[] for _ in range(n+1)]
    for u,v in edges:
        adj[u].append(v)

    def visit(route):
        if len(route)==k+1:
            if route[-1]==n:
                yield route
            return
        for v in adj[route[-1]]:
            yield from visit(route+(v,))

    return set(visit((1,)))


def satisfies(rows,result,mod):
    return all(0<=x<mod for x in result) and all(
        len(eq)==len(result)+1 and sum(c*x for c,x in zip(eq[:-1],result))%mod==eq[-1]
        for eq in rows)


def solve_field(rows,m,mod=MOD):
    work=[list(eq) for eq in rows]
    pivots=[]
    for j in range(m):
        i=len(pivots)
        pivot=next((k for k in range(i,len(work)) if work[k][j]),None)
        if pivot is None:
            continue
        work[i],work[pivot]=work[pivot],work[i]
        inv=pow(work[i][j],-1,mod)
        row=[a*inv%mod for a in work[i]]
        work[i]=row
        for k,other in enumerate(work):
            if k!=i and other[j]:
                scale=other[j]
                work[k]=[(a-scale*b)%mod for a,b in zip(other,row)]
        pivots.append(j)
        if len(pivots)==len(work):
            break
    if any(eq[-1] and not any(eq[:-1]) for eq in work):
        return None
    result=[0]*m
    for i,j in enumerate(pivots):
        result[j]=work[i][-1]
    return result


def field_oracle(rows,m,mod):
    return next((sol for sol in product(range(mod),repeat=m) if satisfies(rows,sol,mod)),None)


def two_squares(x):
    for a in range(isqrt(x)+1):
        b=isqrt(x-a*a)
        if a*a+b*b==x:
            return a,b
    return None


def four_squares(x):
    def can_be_three(n):
        while n and n%4==0:
            n//=4
        return n%8!=7

    for a in range(isqrt(x)+1):
        remain=x-a*a
        if not can_be_three(remain):
            continue
        for b in range(isqrt(remain)+1):
            pair=two_squares(remain-b*b)
            if pair is not None:
                return (a,b,*pair)
    raise AssertionError('a four-square solution must exist')


def valid_squares(x,terms):
    return len(terms)==4 and all(t>=0 for t in terms) and sum(t*t for t in terms)==x


def triangular(k):
    return k*(k+1)//2


def tri_min(n):
    right=(isqrt(8*n+1)-1)//2
    if triangular(right)==n:
        return 1
    left=1
    while left<=right:
        value=triangular(left)+triangular(right)
        if value==n:
            return 2
        if value<n:
            left+=1
        else:
            right-=1
    return 3


def tri_dynamic(n):
    tris=[]
    i=1
    while triangular(i)<=n:
        tris.append(triangular(i))
        i+=1
    result=[0]
    for x in range(1,n+1):
        result.append(1+min(result[x-s] for s in tris if s<=x))
    return result[n]


def official_samples():
    source_env=environ.get('CSES_BATCH32_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    for item in PATCHES:
        ref=item['ref']
        examples=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=examples(item['statement'])
        assert [sample,answer]==examples(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw
        header,*rows=[tuple(map(int,line.split())) for line in sample.splitlines()]
        output=[tuple(map(int,line.split())) for line in answer.splitlines()]
        if ref=='1096':
            n,=header
            assert not rows and output==[(dice(n),)]==[(dice_direct(n),)]==[(dice_polynomial_oracle(n),)]==[(125,)]
            assert all(sum(sequence)==10 and all(1<=x<=6 for x in sequence) for sequence in ((3,3,4),(1,4,1,4),(1,1,6,1,1)))
        elif ref in ('1723','1724'):
            n,m,k=header
            assert len(rows)==m
            if ref=='1723':
                source_walks={(1,2,3,1,2,3,1,2,3),(1,2,3,2,3,2,3,2,3)}
                assert walks_witness(n,rows,k)==source_walks
                assert output==[(count_walks(n,rows,k),)]==[(exact_steps_oracle(n,rows,k),)]==[(2,)]
            else:
                assert output==[(minimum_walk(n,rows,k),)]==[(exact_steps_oracle(n,rows,k,True),)]==[(27,)]
        elif ref=='3154':
            n,m=header
            assert len(rows)==n and len(output)==1
            assert output[0]==(2,1000000006,3) and len(output[0])==m and satisfies(rows,output[0],MOD)
            assert solve_field(rows,m)==list(output[0])
        elif ref=='3355':
            assert header==(len(rows),) and len(rows)==len(output)
            for (n,),witness in zip(rows,output):
                assert valid_squares(n,witness) and valid_squares(n,four_squares(n))
        else:
            assert ref=='3406' and header==(len(rows),) and len(rows)==len(output)
            values=[r[0] for r in rows]
            assert [tri_min(n) for n in values]==[tri_dynamic(n) for n in values]==[r[0] for r in output]==[1,2,1,2,3]
            assert tri_min(42)==2 and triangular(6)*2==42
            assert sum(triangular(k) for k in (51,4,1))==1337
        print(ref,answer.strip().replace('\n',' / '))


def differential():
    rng=Random(20261129)
    for _ in range(150):
        r=rng.randint
        t=r(1,120)
        assert dice(t)==dice_direct(t)==dice_polynomial_oracle(t)
        n,k=r(2,6),r(1,16)
        edges=[(a,b) for a in range(1,n+1) for b in range(1,n+1) if a!=b and r(0,3)==0]
        weighted=[(a,b,r(1,21)) for a,b in edges]
        assert count_walks(n,edges,k)==exact_steps_oracle(n,edges,k)
        assert minimum_walk(n,weighted,k)==exact_steps_oracle(n,weighted,k,True)
        n,m=r(1,5),r(1,4)
        rows=[[r(0,4) for _ in range(m+1)] for _ in range(n)]
        solution,brute=solve_field(rows,m,5),field_oracle(rows,m,5)
        assert (solution is None)==(brute is None)
        if solution is not None:
            assert satisfies(rows,solution,5)
        n=r(0,100)
        independent=next(x for x in product(range(isqrt(n)+1),repeat=4) if valid_squares(n,x))
        assert valid_squares(n,independent) and valid_squares(n,four_squares(n))
        n=r(1,250)
        assert tri_min(n)==tri_dynamic(n)


def boundaries():
    assert [dice(x) for x in range(1,7)]==[1,2,4,8,16,32]
    assert dice(10**18)==dice_polynomial_oracle(10**18)
    edges=[(a,b) for a in range(1,4) for b in range(1,4) if a!=b]
    k=10**9
    assert count_walks(3,edges,k)==(pow(2,k,MOD)-1)*pow(3,-1,MOD)%MOD
    assert minimum_walk(3,[(1,2,10**9),(2,1,10**9),(2,3,10**9)],k)==10**18
    assert count_walks(2,[(2,1)],1)==0 and minimum_walk(2,[(1,2,1)],2)==-1
    assert solve_field([[0,1]],1) is None and solve_field([[0,0,0]],2)==[0,0]
    equations=[[int(i==j) for j in range(500)]+[i] for i in range(500)]
    assert solve_field(equations,500)==list(range(500))
    assert four_squares(0)==(0,0,0,0)
    assert valid_squares(10**7,four_squares(10**7)) and valid_squares(9_999_999,four_squares(9_999_999))
    assert tri_min(1)==1 and tri_min(2)==2 and tri_min(8)==3
    large=triangular((isqrt(8*10**12+1)-1)//2)
    assert 10**12-2*10**6<large<=10**12 and tri_min(large)==1


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official samples, 900 deterministic differential checks, directed revisits, exact edge lengths, residues and constructive limits.')
