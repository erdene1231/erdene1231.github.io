"""Exact samples and independent combinatorial models for six licensed CSES statements."""
from collections import Counter
from hashlib import sha256
from html import unescape
from itertools import permutations
from json import loads
from math import comb, factorial, isqrt
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-30.json').read_text())
MOD=10**9+7


def is_prime_trial(n):
    if n<2:
        return False
    if n%2==0:
        return n==2
    return all(n%d for d in range(3,isqrt(n)+1,2))


def is_prime(n):
    if n<2:
        return False
    for p in (2,3,5,7,11,13,17,19,23,29,31,37):
        if n%p==0:
            return n==p
    exp=n-1
    rounds=0
    while exp%2==0:
        rounds+=1
        exp//=2
    for a in (2,325,9375,28178,450775,9780504,1795265022):
        a%=n
        if a==0:
            continue
        acc=pow(a,exp,n)
        if acc in (1,n-1):
            continue
        for _ in range(rounds-1):
            acc=acc*acc%n
            if acc==n-1:
                break
        else:
            return False
    return True


def next_prime(n, primality=is_prime):
    candidate=n+1
    while not primality(candidate):
        candidate+=1
    return candidate


def binomial_mod(n,k):
    k=min(k,n-k)
    top,bottom=1,1
    for a in range(1,k+1):
        top=top*(n+1-a)%MOD
        bottom=bottom*a%MOD
    return top*pow(bottom,MOD-2,MOD)%MOD


def pascal(n,k):
    row=[1]
    for _ in range(n):
        row=[1]+[(a+b)%MOD for a,b in zip(row,row[1:])]+[1]
    return row[k]


def anagrams(text):
    used=0
    result=1
    for count in Counter(text).values():
        result=result*binomial_mod(used+count,count)%MOD
        used+=count
    return result


def allocations(n,m):
    if n==1:
        yield (m,)
        return
    for amount in range(m+1):
        yield from ((amount,*rest) for rest in allocations(n-1,m-amount))


def distribute(n,m):
    return binomial_mod(n+m-1,n-1)


def derangements(n):
    prev,current=1,0
    for i in range(2,n+1):
        prev,current=current,(i-1)*(prev+current)%MOD
    return current


def derange_inclusion_exclusion(n):
    return sum((-1)**k*comb(n,k)*factorial(n-k) for k in range(n+1))%MOD


def unrank(n,k):
    remaining=list(range(1,n+1))
    result=[]
    index=k-1
    while remaining:
        block=factorial(len(remaining)-1)
        i,index=divmod(index,block)
        result.append(remaining.pop(i))
    return tuple(result)


def rank(order):
    remaining=list(range(1,len(order)+1))
    result=1
    for value in order:
        index=remaining.index(value)
        result+=index*factorial(len(remaining)-1)
        remaining.pop(index)
    return result


def official_samples():
    source_env=environ.get('CSES_BATCH30_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    for item in PATCHES:
        ref=item['ref']
        samples=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=samples(item['statement'])
        assert [sample,answer]==samples(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw
        if ref=='1715':
            text=sample.strip()
            assert text.isascii() and text.islower()
            assert int(answer)==anagrams(text)==len(set(permutations(text)))==20
        else:
            head,*data=[tuple(map(int,row.split())) for row in sample.splitlines()]
            out=[tuple(map(int,row.split())) for row in answer.splitlines()]
            if ref=='3396':
                assert head==(len(data),) and len(data)==len(out)
                n=[x[0] for x in data]
                assert [next_prime(x) for x in n]==[next_prime(x,is_prime_trial) for x in n]==[r[0] for r in out]==[2,3,5,43,1361]
            elif ref=='1079':
                assert head==(len(data),) and len(data)==len(out)
                assert [binomial_mod(n,k) for n,k in data]==[pascal(n,k) for n,k in data]==[r[0] for r in out]==[10,8,126]
            elif ref=='1716':
                n,m=head
                assert list(allocations(n,m))==[(0,0,2),(0,1,1),(0,2,0),(1,0,1),(1,1,0),(2,0,0)]
                assert not data and out==[(distribute(n,m),)]==[(6,)]
            elif ref=='1717':
                n,=head
                brute=sum(all(a!=b for a,b in enumerate(p)) for p in permutations(range(n)))
                assert not data and out==[(derangements(n),)]==[(derange_inclusion_exclusion(n),)]==[(brute,)]==[(9,)]
            else:
                assert ref=='3397' and head==(len(data),) and len(data)==len(out)
                for (kind,n,*rest),correct in zip(data,out):
                    orders=list(permutations(range(1,n+1)))
                    if kind==1:
                        k,=rest
                        assert unrank(n,k)==orders[k-1]==correct
                    else:
                        values=tuple(rest)
                        assert kind==2 and correct==(rank(values),)==(orders.index(values)+1,)
        print(ref,answer.strip().replace('\n',' / '))


def differential():
    rng=Random(20261129)
    for _ in range(150):
        r=rng.randint
        x=r(1,1_000_000)
        assert next_prime(x)==next_prime(x,is_prime_trial)
        n=r(0,35)
        k=r(0,n)
        assert binomial_mod(n,k)==pascal(n,k)==comb(n,k)%MOD
        letters=''.join(rng.choices('abcd',k=r(1,7)))
        assert anagrams(letters)==len(set(permutations(letters)))
        n,m=r(1,7),r(1,8)
        assert distribute(n,m)==sum(1 for _ in allocations(n,m))
        n=r(1,50)
        assert derangements(n)==derange_inclusion_exclusion(n)
        n=r(1,7)
        k=r(1,factorial(n))
        p=list(permutations(range(1,n+1)))[k-1]
        assert unrank(n,k)==p and rank(p)==k


def boundaries():
    assert next_prime(1)==2 and next_prime(2)==3
    assert not is_prime(3215031751) and not is_prime_trial(3215031751)
    assert next_prime(10**12)==next_prime(10**12,is_prime_trial)==1_000_000_000_039
    assert binomial_mod(0,0)==1 and binomial_mod(10**6,0)==binomial_mod(10**6,10**6)==1
    assert binomial_mod(10**6,10**6-2)==comb(10**6,2)%MOD
    assert anagrams('a'*10**6)==1 and anagrams('a'*999_999+'b')==10**6
    assert anagrams('aaba')==4 and anagrams('abcd')==24
    assert distribute(1,10**6)==1 and distribute(10**6,1)==10**6
    assert distribute(3,2)==6 and distribute(2,2)==3
    assert derangements(1)==0 and derangements(2)==1 and derangements(5)==44
    assert (derangements(10**6)-10**6*derangements(999_999))%MOD==1
    ceiling=factorial(20)
    assert ceiling==2_432_902_008_176_640_000
    assert unrank(1,1)==(1,) and rank((1,))==1
    assert unrank(20,1)==tuple(range(1,21)) and unrank(20,ceiling)==tuple(range(20,0,-1))
    assert rank(unrank(20,ceiling//2+17))==ceiling//2+17


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official pairs, 900 deterministic differential checks, strict next prime, identical objects, zero apples, distinct gifts, and rank n! at n=20.')
