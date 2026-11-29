"""Independent official sample checks and number-theory semantics for batch 29."""
from collections import Counter, defaultdict
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import combinations, product
from json import loads
from math import gcd, isqrt, prod
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-29.json').read_text())
IDS = ('cses-1713','cses-1081','cses-1082','cses-2182','cses-2185','cses-2417')
MOD = 10**9+7
PRIMES = (2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71)


@cache
def prime_factors(value):
    result = []
    p = 2
    while p*p<=value:
        if value%p==0:
            power = 0
            while value%p==0:
                value //= p
                power += 1
            result.append((p,power))
        p = 3 if p==2 else p+2
    if value>1:
        result.append((value,1))
    return tuple(result)


def divisor_scan(values):
    return [sum(x%j==0 for j in range(1,x+1)) for x in values]


def divisor_factors(values):
    return [prod(k+1 for _,k in prime_factors(x)) for x in values]


def common_scan(values):
    return max(gcd(a,b) for a,b in combinations(values,2))


def common_frequencies(values):
    divisibility = Counter()
    for x,count in Counter(values).items():
        for d in range(1,isqrt(x)+1):
            if x%d:
                continue
            div = x//d
            divisibility[d] += count
            if div!=d:
                divisibility[div] += count
    return max(d for d,count in divisibility.items() if count>=2)


def sum_scan(n):
    return sum(d for j in range(1,n+1) for d in range(1,j+1) if j%d==0)%MOD


def triangular(n):
    return n*(n+1)//2


def sum_grouped(n):
    total,l = 0,1
    while l<=n:
        quotient = n//l
        r = n//quotient
        total += quotient*(triangular(r)-triangular(l-1))
        l = r+1
    return total%MOD


def sum_split(n):
    # Independent sqrt split: explicitly enumerate the small divisors;
    # enumerate the number of multiples rather than divisors on the rest.
    s = isqrt(n)
    total = sum(i*(n//i) for i in range(1,s+1))
    return (total+sum(q*(triangular(n//q)-triangular(max(n//(q+1),s))) for q in range(1,s+1)))%MOD


def analysis_list(factors):
    enumerations = [[p**e for e in range(k+1)] for p,k in factors]
    values = [prod(parts) for parts in product(*enumerations)]
    return [len(values)%MOD,sum(values)%MOD,prod(values)%MOD]


def geometric_mod(p,terms):
    return (pow(p,terms,MOD)-1)*pow(p-1,-1,MOD)%MOD


def analysis_recurrence(factors):
    divisor_count = divisor_sum = divisor_product = 1
    count_for_exponent = 1
    for p,k in factors:
        divisor_product = pow(divisor_product,k+1,MOD)*pow(p,triangular(k)*count_for_exponent%(MOD-1),MOD)%MOD
        divisor_count = divisor_count*(k+1)%MOD
        divisor_sum = divisor_sum*geometric_mod(p,k+1)%MOD
        count_for_exponent = count_for_exponent*(k+1)%(MOD-1)
    return [divisor_count,divisor_sum,divisor_product]


def analysis_direct(factors):
    # Exact exponents computed per prime, without a modulo-count recurrence or
    # dividing a divisor count residue by 2. A factor with odd exponent can
    # make the count even; for a square the per-prime exponent is still exact.
    count = prod(k+1 for _,k in factors)
    total = prod(geometric_mod(p,k+1) for p,k in factors)%MOD
    mul = prod(pow(p,triangular(k)*(count//(k+1)),MOD) for p,k in factors)%MOD
    return [count%MOD,total,mul]


def multiple_scan(n,primes):
    return sum(any(i%p==0 for p in primes) for i in range(1,n+1))


def multiple_exclusion(n,primes):
    primes = sorted(primes)

    def visit(i,divisor,sign):
        total = 0
        for j in range(i,len(primes)):
            p = primes[j]
            # For distinct primes the intersection steps are LCM products.
            # Check before multiplying; every later candidate is at least p.
            if p>n//divisor:
                break
            m = divisor*p
            total += sign*(n//m)+visit(j+1,m,-sign)
        return total

    return visit(0,1,1)


def coprime_scan(values):
    return sum(gcd(a,b)==1 for a,b in combinations(values,2))


def coprime_mobius(values):
    stats = defaultdict(int)
    signs = {1:1}
    for x,count in Counter(values).items():
        signed = [(1,1)]
        for p,_ in prime_factors(x):
            signed += [(p*d,-parity) for d,parity in signed]
        for d,parity in signed:
            stats[d] += count
            signs[d] = parity
    return sum(signs[d]*(count*(count-1)//2) for d,count in stats.items())


IMPLEMENTATIONS = (
    (divisor_scan,divisor_factors),(common_scan,common_frequencies),(sum_scan,sum_grouped),
    (analysis_list,analysis_recurrence),(multiple_scan,multiple_exclusion),(coprime_scan,coprime_mobius),
)


def parse_sample(pid,data):
    lines = data.splitlines()
    if pid=='cses-1082':
        assert len(lines)==1
        return (int(lines[0]),)
    if pid=='cses-2185':
        n,k = map(int,lines[0].split())
        primes = tuple(map(int,lines[1].split()))
        assert len(primes)==k and len(set(primes))==k and all(2<=x<=n and prime_factors(x)==((x,1),) for x in primes)
        return n,primes
    n = int(lines[0])
    if pid=='cses-2182':
        factors = [tuple(map(int,l.split())) for l in lines[1:]]
        assert len(factors)==n and len({p for p,_ in factors})==n
        assert all(2<=p<=10**6 and 1<=k<=10**9 and prime_factors(p)==((p,1),) for p,k in factors)
        return (factors,)
    values = [int(l) for l in lines[1:]] if pid=='cses-1713' else list(map(int,lines[1].split()))
    assert len(values)==n and all(1<=x<=10**6 for x in values)
    return (values,)


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH29_SOURCE_DIR')
    for patch,(oracle,alt) in zip(PATCHES,IMPLEMENTATIONS):
        doc,prov = patch['statement'],patch['statementProvenance']
        raw_input,raw_output = samples(doc)
        assert (raw_input,raw_output)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(patch['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==patch['source_html_sha256']
            assert (raw_input,raw_output)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        args = parse_sample(patch['id'],raw_input)
        expected = list(map(int,raw_output.split()))
        if patch['id'] not in ('cses-1713','cses-2182'):
            assert len(expected)==1
            expected = expected[0]
        assert oracle(*args)==expected==alt(*args),(patch['id'],expected)
        print(patch['id'],expected)


def boundaries():
    # 1 has one divisor; perfect squares count their square root only once.
    assert divisor_factors([1,16,999983,10**6])==[1,5,2,49]
    assert divisor_factors(([1,999983,10**6]*33_334)[:100_000])==([1,2,49]*33_334)[:100_000]
    assert common_frequencies([10**6,3,10**6])==10**6
    assert common_frequencies([1,1])==1
    assert common_frequencies([999_983]+[1]*199_998+[999_983])==999_983
    assert common_frequencies([7,14,40])==7

    # Verify n=1 and a 10^12 case with an alternate division partition;
    # incrementing n adds sigma(n), including n itself for this exact bound.
    maximum = 10**12
    large_sum = sum_grouped(maximum)
    assert sum_grouped(1)==sum_split(1)==1
    assert large_sum==sum_split(maximum)
    sigma = prod((p**(k+1)-1)//(p-1) for p,k in prime_factors(maximum))
    assert (large_sum-sum_grouped(maximum-1))%MOD==sigma%MOD

    # Includes odd/even total divisor counts, both exponent moduli, a count
    # that is zero mod MOD-1 but not MOD, and factors supplied out of order.
    for eq in (
        [(2,1)],[(2,2),(3,2)],[(3,10**9),(2,10**9),(999983,999_999_999)],
        [(999983,10**9),(3,10**9-1),(2,10**9-3)],[(2,1),(3,500_000_002),(5,2)],
        [(p,10**9-i) for i,p in enumerate(PRIMES)],
    ):
        rhs = analysis_direct(eq)
        assert analysis_recurrence(eq)==analysis_recurrence(list(reversed(eq)))==rhs
    assert analysis_recurrence([(2,2)])==[3,7,8]
    assert analysis_recurrence([(2,1),(3,1)])==[4,12,36]

    # Products at exactly n count, above n do not; separately test a 3-way
    # overlap and k=20. All factors are distinct primes as in the source.
    assert multiple_exclusion(30,(5,2,3))==multiple_scan(30,(2,3,5))==22
    assert multiple_exclusion(77,(7,11))-multiple_exclusion(76,(7,11))==1
    assert multiple_exclusion(190,PRIMES)==multiple_scan(190,PRIMES)
    n = 10**18
    p,q = 1_000_000_007,1_000_000_009
    assert p*q>n and multiple_exclusion(n,(p,q))==n//p+n//q
    assert multiple_exclusion(n,(2,3,5))==n//2+n//3+n//5-n//6-n//10-n//15+n//30
    assert multiple_exclusion(2,(2,))==1

    # Every index is distinct, including equal values and pairs of ones.
    assert coprime_scan([1,1,2,2,3])==coprime_mobius([1,1,2,2,3])==9
    assert coprime_mobius([1]*100_000)==4_999_950_000
    assert coprime_mobius([10**6]*100_000)==0
    assert coprime_mobius([999_983])==0


def differential():
    rng = Random(2182)
    for _ in range(140):
        data = rng.choices((1,2,3,4,6,7,11,12,rng.randint(1,150)),k=rng.randint(2,14))
        n = rng.randint(71,270)
        fac = [(p,rng.randint(1,3)) for p in rng.sample(PRIMES,rng.randint(1,4))]
        cases = [(data,),(data,),(rng.randint(1,100),),(fac,),(n,rng.sample(PRIMES,rng.randint(1,10))),(data,)]
        for (oracle,alt),args in zip(IMPLEMENTATIONS,cases):
            assert oracle(*args)==alt(*args),(oracle.__name__,args)
        assert analysis_direct(fac)==analysis_recurrence(fac)
        assert sum_split(*cases[2])==sum_grouped(*cases[2])


if __name__=='__main__':
    verify_samples()
    differential()
    boundaries()
    print('PASS: six exact samples, 840 differential cases, prime overlap and modular/64-bit bounds.')
