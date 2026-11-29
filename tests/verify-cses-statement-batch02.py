"""Independently verify official CSES batch 02 examples, including valid choices."""
from itertools import combinations, permutations, product
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ITEMS = json.loads((ROOT / 'audit/cses-statements/statement-patches-02.json').read_text())

def permutation_ok(values):
    return all(abs(a-b) != 1 for a,b in zip(values,values[1:]))

def check_permutation(text, want):
    n = int(text)
    values = list(range(1,n+1))
    if want.strip() == 'NO SOLUTION':
        assert not any(map(permutation_ok,permutations(values)))
    else:
        data = list(map(int,want.split()))
        assert sorted(data) == values and permutation_ok(data)
        # Independently enumerate a witness without demanding the official order.
        assert any(map(permutation_ok,permutations(values)))

def check_partition(text,want):
    n = int(text)
    values = list(range(1,n+1))
    lines = want.splitlines()
    total = sum(values)
    exists = any(2*sum(c)==total for k in range(n+1) for c in combinations(values,k))
    if lines[0]=='NO':
        assert lines==['NO'] and not exists
    else:
        assert lines[0]=='YES' and len(lines)==5 and exists
        first,second = map(lambda line:list(map(int,line.split())),(lines[2],lines[4]))
        assert (len(first),len(second))==(int(lines[1]),int(lines[3]))
        assert sum(first)==sum(second) and sorted(first+second)==values

def knights_brute(k):
    def safe(a,b):
        r,c = sorted(abs(x-y) for x,y in zip(a,b))
        return (r,c)!=(1,2)
    return sum(safe(a,b) for a,b in combinations(product(range(k),repeat=2),2))

def knights_closed(k):
    return k*k * (k*k-1) // 2 - 4 * max(k-1,0) * max(k-2,0)

def check_knights(text,want):
    n = int(text)
    assert ''.join(f'{knights_brute(k)}\n' for k in range(1,n+1))==want

def spiral_coords(size):
    # Walk the described order; do not use the mathematical solver.
    yield (1,1)
    for k in range(2,size+1):
        if k%2 == 0:
            yield from ((r,k) for r in range(1,k+1))
            yield from ((k,c) for c in range(k-1,0,-1))
        else:
            yield from ((k,c) for c in range(1,k+1))
            yield from ((r,k) for r in range(k-1,0,-1))

def spiral_value(r,c):
    k=max(r,c)
    # The diagonal of layer k is the midpoint of its run.
    diagonal=k*k-k+1
    return diagonal+(r-c if k%2==0 else c-r)

def check_spiral(text,want):
    nums=list(map(int,text.split()))
    points=list(zip(nums[1::2],nums[2::2]))
    assert len(points)==nums[0]
    reference={point:i for i,point in enumerate(spiral_coords(5),1)}
    assert ''.join(f'{reference[point]}\n' for point in points)==want

checkers = {'1070':check_permutation,'1092':check_partition,'1072':check_knights,'1071':check_spiral}
count=0
for item in ITEMS:
    doc = item['statement']
    mn,en = (tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
             for language in (doc,doc['translations']['en']))
    assert mn == en
    for given,wanted in zip(mn[0::2],mn[1::2]):
        checkers[item['ref']](given,wanted)
        count+=1
    print(item['ref'], 'each official sample pair verified')

assert count==6
for n in range(1,10):
    assert any(permutation_ok(p) for p in permutations(range(1,n+1))) == (n==1 or n>=4)
for n in range(1,16):
    a=list(range(1,n+1));total=sum(a)
    assert any(2*sum(c)==total for k in range(n+1) for c in combinations(a,k)) == (n%4 in (0,3))
assert all(knights_closed(k)==knights_brute(k) for k in range(1,12))
assert knights_closed(10000)>2**31
for expected,point in enumerate(spiral_coords(25),1):
    assert spiral_value(*point)==expected
assert spiral_value(10**9,1)==10**18
print('Passed all six official pairs plus constructive feasibility, knight counts and spiral bounds.')
