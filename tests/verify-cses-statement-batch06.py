"""Verify original samples, including constructive promises, by independent oracles."""
from collections import Counter
from itertools import permutations, product
from math import factorial
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-06.json').read_text())
MOD=10**9+7

def has_negative_brute(n,edges):
    weight={(a,b):min(c for x,y,c in edges if (x,y)==(a,b)) for a,b,_ in edges}
    for k in range(1,n+1):
        for cycle in permutations(range(1,n+1),k):
            if cycle[0]!=min(cycle): continue
            steps=list(zip(cycle,cycle[1:]+cycle[:1]))
            if all(e in weight for e in steps) and sum(weight[e] for e in steps)<0: return True
    return False

def bellman_ford(n,edges):
    distances=[0]*(n+1)
    for _ in range(n):
        changed=False
        for a,b,c in edges:
            if distances[a]+c<distances[b]:
                distances[b]=distances[a]+c
                changed=True
        if not changed: return False
    return True

def zeros_factorial(n):
    total=0
    while n:
        n//=5
        total+=n
    return total

def zeros_literal(n):
    number=str(factorial(n))
    return len(number)-len(number.rstrip('0'))

def check_gray(n,strings):
    assert len(strings)==len(set(strings))==2**n
    assert all(len(s)==n and set(s)<={'0','1'} for s in strings)
    assert all(sum(a!=b for a,b in zip(x,y))==1 for x,y in zip(strings,strings[1:]))

def gray_construct(n):
    return [format(v^(v>>1),f'0{n}b') for v in range(2**n)]

def string_count(seq):
    denominator=1
    for count in Counter(seq).values():
        denominator*=factorial(count)
    return factorial(len(seq))//denominator

def scores(a,b):
    return sum(x>y for x,y in zip(a,b)),sum(x<y for x,y in zip(a,b))

def raab_outcomes(n):
    first=tuple(range(1,n+1))
    # Both sequences can be reordered together by the first player's ranks.
    # Then every original outcome corresponds to one permutation of the other.
    return {scores(first,second) for second in permutations(first)}

def raab_formula(n,a,b):
    return a+b==0 or (a>0 and b>0 and a+b<=n)

def check_raab(text,want):
    header,*parts=text.splitlines()
    assert len(parts)==int(header)
    out=iter(want.splitlines())
    for row in parts:
        n,a,b=map(int,row.split())
        verdict=next(out)
        possible=(a,b) in raab_outcomes(n)
        assert verdict==('YES' if possible else 'NO')
        if possible:
            first,second=(list(map(int,next(out).split())) for _ in range(2))
            assert sorted(first)==sorted(second)==list(range(1,n+1))
            assert scores(first,second)==(a,b)
    assert next(out,None) is None

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    ref=p['ref']
    if ref=='1197':
        header,*rows=text.splitlines()
        n,m=map(int,header.split())
        edges=[tuple(map(int,r.split())) for r in rows]
        affirmative,counts=want.splitlines()
        witness=list(map(int,counts.split()))
        assert m==len(edges) and affirmative=='YES' and has_negative_brute(n,edges)
        assert witness[0]==witness[-1] and len(set(witness[:-1]))==len(witness)-1
        cost=sum(min(c for a,b,c in edges if (a,b)==(x,y)) for x,y in zip(witness,witness[1:]))
        assert cost<0
    if ref=='1617':
        assert f'{len(list(product((0,1),repeat=int(text))))%MOD}\n'==want
    if ref=='1618': assert f'{zeros_literal(int(text))}\n'==want
    if ref=='2205': check_gray(int(text),want.splitlines())
    if ref=='1622':
        src=text.strip()
        expected=sorted({''.join(s) for s in permutations(src)})
        assert len(expected)==string_count(src)
        assert '\n'.join([str(len(expected)),*expected,''])==want
    if ref=='3399': check_raab(text,want)
    print(ref,'original sample verified and any constructive witness validated')

rng=Random(1197)
for n in range(1,7):
    for _ in range(25):
        edges=[(rng.randint(1,n),rng.randint(1,n),rng.randrange(-6,7)) for _ in range(12)]
        assert has_negative_brute(n,edges)==bellman_ford(n,edges)
assert bellman_ford(4,[(1,2,5),(3,4,-1),(4,3,0)])
assert bellman_ford(1,[(1,1,-1)])
assert not bellman_ford(2,[(1,2,1),(2,1,-1)])
assert all(zeros_literal(n)==zeros_factorial(n) for n in range(1,150))
assert zeros_factorial(10**9)==249_999_998
assert pow(2,10**6,MOD)==235_042_059
for n in range(1,17): check_gray(n,gray_construct(n))
assert string_count('aaaaaaaa')==1 and string_count('abcdefgh')==40320
for n in range(1,8):
    possible=raab_outcomes(n)
    assert all(((a,b) in possible)==raab_formula(n,a,b) for a,b in product(range(n+1),repeat=2))
print('PASS: six exact original pairs, independent constructive checks, randomized graph witnesses and boundary cases.')
