"""Independent cycle/bracket/orbit/Fibonacci witnesses for the native CSES statements."""
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import permutations, product
from json import loads
from math import gcd, lcm, prod
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-31.json').read_text())
IDS = ('cses-3398','cses-2064','cses-2187','cses-2209','cses-2210','cses-1722')
MOD = 10**9+7
PRIMES = (2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53)


def move_round(values,permutation):
    result = [0]*len(values)
    for value,destination in zip(values,permutation):
        result[destination-1] = value
    return result


def rounds_move(permutation):
    start = list(range(1,len(permutation)+1))
    a = move_round(start,permutation)
    total = 1
    while a!=start:
        a = move_round(a,permutation)
        total += 1
    return total%MOD


def cycle_lengths(p):
    visited = bytearray(len(p))
    for v in range(len(p)):
        if visited[v]:
            continue
        size,j = 0,v
        while not visited[j]:
            size += 1
            visited[j] = 1
            j = p[j]-1
        yield size


def factors(n):
    d = 2
    while d*d<=n:
        count = 0
        while n%d==0:
            n //= d
            count += 1
        if count:
            yield d,count
        d += 1
    if n>1:
        yield n,1


def rounds_factors(permutation):
    largest = {}
    for length in cycle_lengths(permutation):
        for p,exponent in factors(length):
            largest[p] = max(largest.get(p,0),exponent)
    return prod(pow(p,e,MOD) for p,e in largest.items())%MOD


def valid_brackets(s):
    bal = 0
    for c in s:
        bal += 1 if c=='(' else -1
        if bal<0:
            return False
    return bal==0


def completions(n,prefix=''):
    return [prefix+''.join(tail) for tail in product('()',repeat=n-len(prefix)) if valid_brackets(prefix+''.join(tail))]


def brackets_scan(n,prefix=''):
    return len(completions(n,prefix))


def choose(n,k):
    if not 0<=k<=n:
        return 0
    k = min(k,n-k)
    total,div = 1,1
    for x in range(1,k+1):
        total = total*(n-k+x)%MOD
        div = div*x%MOD
    return total*pow(div,-1,MOD)%MOD


def brackets_reflect(n,prefix=''):
    height = 0
    for c in prefix:
        height += 1 if c=='(' else -1
        if height<0:
            return 0
    remain = n-len(prefix)
    if remain<height or (remain-height)%2:
        return 0
    opens = (remain-height)//2
    return (choose(remain,opens)-choose(remain,opens-1))%MOD


def rotations(s):
    for k in range(len(s)):
        yield s[k:]+s[:k]


@cache
def necklace_scan(n,m):
    return len({min(rotations(s)) for s in product(range(m),repeat=n)})


def necklace_fixed(n,m):
    return sum(pow(m,gcd(i,n),MOD) for i in range(n))*pow(n,-1,MOD)%MOD


def necklace_divisors(n,m):
    def phi(d):
        value = d
        for p,_ in factors(d):
            value -= value//p
        return value

    return sum(phi(d)*pow(m,n//d,MOD) for d in range(1,n+1) if n%d==0)*pow(n,-1,MOD)%MOD


def rotate_grid(mask,n):
    out = 0
    for y in range(n):
        for x in range(n):
            idx = y*n+x
            out |= ((mask>>idx)&1)<<(x*n+(n-1-y))
    return out


def reflect_grid(mask,n):
    out = 0
    for y in range(n):
        for x in range(n):
            idx = y*n+x
            out |= ((mask>>idx)&1)<<(y*n+(n-1-x))
    return out


def grid_orbit(mask,n):
    values = [mask]
    for _ in range(3):
        values.append(rotate_grid(values[-1],n))
    return set(values)


@cache
def grids_scan(n):
    remaining = set(range(1<<(n*n)))
    count = 0
    while remaining:
        remaining.difference_update(grid_orbit(next(iter(remaining)),n))
        count += 1
    return count


def grids_fixed(n):
    # Apart from the central cell of an odd square, half-turn cycles
    # have length two and quarter-turn cycles have length four.
    size = n*n
    center = n%2
    half = (size-center)//2+center
    quarter = (size-center)//4+center
    terms = pow(2,size,MOD)+pow(2,half,MOD)+2*pow(2,quarter,MOD)
    return terms*pow(4,-1,MOD)%MOD


def grids_literal_cycles(n):
    counts = []
    for formula in (lambda x,y:(x,y),lambda x,y:(y,n-1-x),lambda x,y:(n-1-x,n-1-y),lambda x,y:(n-1-y,x)):
        unopened=set(product(range(n),repeat=2))
        count=0
        while unopened:
            p = next(iter(unopened))
            while p in unopened:
                unopened.remove(p)
                p = formula(*p)
            count += 1
        counts.append(count)
    return sum(pow(2,c,MOD) for c in counts)*pow(4,-1,MOD)%MOD


def fibonacci_scan(n):
    a,b = 0,1
    for _ in range(n):
        a,b = b,(a+b)%MOD
    return a


def fibonacci_matrix(n):
    def multiply(a,b):
        return tuple(sum(a[2*i+k]*b[2*k+j] for k in range(2))%MOD for i in range(2) for j in range(2))
    power = (1,1,1,0)
    value = (1,0,0,1)
    while n:
        if n&1:
            value = multiply(value,power)
        power = multiply(power,power)
        n >>= 1
    return value[1]


def fibonacci_doubling(n):
    a,b = 0,1
    for bit in bin(n)[2:]:
        even = a*(2*b-a)%MOD
        odd = (a*a+b*b)%MOD
        a,b = (even,odd) if bit=='0' else (odd,(even+odd)%MOD)
    return a


IMPLEMENTATIONS = (
    (rounds_move,rounds_factors),(brackets_scan,brackets_reflect),(brackets_scan,brackets_reflect),
    (necklace_scan,necklace_fixed),(grids_scan,grids_fixed),(fibonacci_scan,fibonacci_matrix),
)


def parse(pid,raw):
    lines = raw.splitlines()
    if pid=='cses-3398':
        n = int(lines[0])
        p = list(map(int,lines[1].split()))
        assert sorted(p)==list(range(1,n+1))
        return (p,)
    if pid=='cses-2187':
        n,prefix = int(lines[0]),lines[1]
        assert 1<=len(prefix)<=n and set(prefix)<=set('()')
        return n,prefix
    return tuple(map(int,lines[0].split()))


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def example_notes(doc):
    return '\n'.join(b['text'] for b in doc['sections'][4]['blocks'][4:] if b['type']=='p')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH31_SOURCE_DIR')
    for p,(oracle,alt) in zip(PATCHES,IMPLEMENTATIONS):
        doc,prov = p['statement'],p['statementProvenance']
        raw_input,raw_output = samples(doc)
        assert (raw_input,raw_output)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (raw_input,raw_output)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        args = parse(p['id'],raw_input)
        expected = int(raw_output.strip())
        assert oracle(*args)==expected==alt(*args),(p['id'],expected)
        if p['id']=='cses-3398':
            values = list(range(1,len(args[0])+1))
            for _ in range(expected):
                values = move_round(values,args[0])
                for version in (doc,doc['translations']['en']):
                    assert '$['+','.join(map(str,values))+']$' in example_notes(version)
        elif p['id']=='cses-2064':
            seq = completions(*args)
            for version in (doc,doc['translations']['en']):
                assert all(r'\mathtt{'+string+'}' in version['sections'][0]['blocks'][0]['text'] for string in seq)
        elif p['id']=='cses-2187':
            seq = completions(*args)
            for version in (doc,doc['translations']['en']):
                assert all(r'\mathtt{'+string+'}' in example_notes(version) for string in seq)
        print(p['id'],expected)


def upper_bounds():
    n = 200_000
    assert rounds_factors(range(1,n+1))==1
    assert rounds_factors([*range(2,n+1),1])==n
    p = []
    for size in (*PRIMES,8,12,16,25,27):
        offset = len(p)
        p += [*range(offset+2,offset+size+1),offset+1]
    exact = lcm(*cycle_lengths(p))
    assert exact>2**63 and rounds_factors(p)==exact%MOD

    n = 10**6
    c,m = brackets_reflect(n),n//2
    assert c==brackets_reflect(n-2)*2*(2*m-1)*pow(m+1,-1,MOD)%MOD
    assert brackets_reflect(n,'(')==c
    assert brackets_reflect(n,'()')==brackets_reflect(n-2)
    assert brackets_reflect(n,'('*m)==1
    assert brackets_reflect(n,')(')==0
    assert brackets_reflect(n,'('*m+')'*m)==1
    assert brackets_reflect(n-1)==0
    assert brackets_reflect(3,'(')==0
    assert brackets_reflect(8,'(((((')==0

    assert necklace_fixed(1,10**6)==10**6
    assert necklace_divisors(10**6,1)==1
    assert necklace_fixed(10**6,10**6)==necklace_divisors(10**6,10**6)
    # Three distinct colors show that a reversal needn't be a rotation.
    assert (0,2,1) not in set(rotations((0,1,2)))
    assert necklace_scan(3,3)==necklace_fixed(3,3)==11

    assert grids_scan(1)==grids_fixed(1)==2
    assert grids_scan(2)==grids_fixed(2)==6
    assert grids_scan(3)==grids_fixed(3)==140
    assert reflect_grid(3,3) not in grid_orbit(3,3)
    for n in (10**9-1,10**9):
        orbit_exponents = (n*n,(n*n+3)//4,(n*n+1)//2,(n*n+3)//4)
        assert grids_fixed(n)==sum(pow(2,s%(MOD-1),MOD) for s in orbit_exponents)*pow(4,-1,MOD)%MOD

    assert fibonacci_matrix(0)==0
    assert fibonacci_matrix(1)==fibonacci_matrix(2)==1
    n = 10**18
    assert fibonacci_doubling(n)==fibonacci_matrix(n)
    assert fibonacci_doubling(n)==(fibonacci_matrix(n-1)+fibonacci_matrix(n-2))%MOD


def differential():
    rng = Random(3398)
    for n in range(1,7):
        for p in permutations(range(1,n+1)):
            assert rounds_move(p)==rounds_factors(p)
    for _ in range(120):
        n = rng.randint(1,12)
        prefix = ''.join(rng.choices('()',k=rng.randint(1,n)))
        assert brackets_scan(n)==brackets_reflect(n)
        assert brackets_scan(n,prefix)==brackets_reflect(n,prefix)
        n,m = rng.randint(1,6),rng.randint(1,4)
        assert necklace_scan(n,m)==necklace_fixed(n,m)==necklace_divisors(n,m)
        n = rng.randint(0,12000)
        assert fibonacci_scan(n)==fibonacci_matrix(n)==fibonacci_doubling(n)
    for n in range(1,13):
        assert grids_fixed(n)==grids_literal_cycles(n)
    print('PASS: 873 exhaustive permutations, 480 randomized bracket/necklace/Fibonacci checks, and 12 grid rotation-cycle checks.')


if __name__=='__main__':
    verify_samples()
    differential()
    upper_bounds()
    print('PASS: six byte-exact samples with original notes, rotation versus reflection, and exact large bounds.')
