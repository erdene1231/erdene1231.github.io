"""Exact rational, game-tree and high-precision witnesses for the six CSES statements."""
from collections import Counter
from decimal import Decimal, ROUND_HALF_EVEN, localcontext
from fractions import Fraction
from functools import cache, reduce
from hashlib import sha256
from html import unescape
from itertools import combinations, product
from json import loads
from math import comb, prod
from operator import xor
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-33.json').read_text())
IDS = ('cses-1725','cses-1726','cses-1727','cses-1728','cses-1729','cses-1730')
BOARD = tuple((r,c) for r in range(8) for c in range(8))
NEIGHBORS = tuple(tuple(Y*8+X for Y,X in ((r-1,c),(r+1,c),(r,c-1),(r,c+1)) if 0<=Y<8 and 0<=X<8) for r,c in BOARD)


def print_probability(x):
    """Round an exact ratio after scaling, including both parities of tie."""
    q,r = divmod(x.numerator*10**6,x.denominator)
    if 2*r>x.denominator or (2*r==x.denominator and q%2):
        q += 1
    return f'{q//10**6}.{q%10**6:06d}'


@cache
def dice_histogram(n):
    return Counter(map(sum,product(range(1,7),repeat=n)))


def dice_scan(n,a,b):
    return Fraction(sum(dice_histogram(n)[v] for v in range(a,b+1)),6**n)


def dice_inclusion(n,a,b):
    def cumulative(t):
        return sum((-1)**j*comb(n,j)*comb(t-6*j,n) for j in range(min(n,(t-n)//6)+1))
    return Fraction(cumulative(b)-cumulative(a-1),6**n)


@cache
def robots_forward(k):
    # 12 is divisible by all on-board degrees (2, 3, 4), so use one
    # exact common denominator per step and propagate integer masses.
    mass = [[int(v==origin) for v in range(64)] for origin in range(64)]
    for _ in range(k):
        updated = []
        for before in mass:
            after = [0]*64
            for v,prob in enumerate(before):
                share = prob*(12//len(NEIGHBORS[v]))
                for w in NEIGHBORS[v]:
                    after[w] += share
            updated.append(after)
        mass = updated
    d = 12**k
    for v,row in enumerate(mass):
        assert sum(row)==d
        assert all(prob==0 for u,prob in enumerate(row) if (sum(BOARD[u])-sum(BOARD[v])-k)%2)
    empty_total = sum(prod(d-row[v] for row in mass) for v in range(64))
    return Fraction(empty_total,d**64)


@cache
def robots_backward_decimal(k):
    with localcontext() as ctx:
        ctx.prec = 62
        result = Decimal(0)
        for target in range(64):
            values = [Decimal(int(i==target)) for i in range(64)]
            for _ in range(k):
                values = [sum(values[w] for w in neighbors)/len(neighbors) for neighbors in NEIGHBORS]
            result += prod(1-v for v in values)
        return result


def decimal_round(x):
    return str(x.quantize(Decimal('0.000001'),rounding=ROUND_HALF_EVEN))


def robots_one_step():
    return sum(prod(1-Fraction(1,len(NEIGHBORS[w])) for w in neighbors) for neighbors in NEIGHBORS)


def candy_scan(n,k):
    return Fraction(sum(map(max,product(range(1,k+1),repeat=n))),k**n)


def candy_sum(n,k):
    return k-Fraction(sum(v**n for v in range(1,k)),k**n)


def candy_distribution(n,k):
    return Fraction(sum(m*(m**n-(m-1)**n) for m in range(1,k+1)),k**n)


def inversions_scan(r):
    observations = product(*(range(1,end+1) for end in r))
    return Fraction(sum(sum(x>y for x,y in combinations(a,2)) for a in observations),prod(r))


def inversions_pairs(r):
    def expectation(a,b):
        m = min(a-1,b)
        return Fraction(m*(m+1)//2+b*(a-1-m),a*b)
    return sum((expectation(a,b) for a,b in combinations(r,2)),Fraction())


def sticks_minimax(n,allowed):
    @cache
    def win(sticks):
        if sticks==0:
            return False
        return any(not win(sticks-m) for m in allowed if m<=sticks)
    return ''.join('W' if win(sticks) else 'L' for sticks in range(1,n+1))


def sticks_forward(n,allowed):
    # A losing position for the mover is a winning target for anyone
    # who can move to it; mark those larger positions as they are found.
    moves = sorted(allowed)
    states = bytearray(n+1)
    for sticks in range(n+1):
        if not states[sticks]:
            for move in moves:
                if sticks+move>n:
                    break
                states[sticks+move] = 1
    return states[1:].translate(bytes.maketrans(b'\x00\x01',b'LW')).decode()


@cache
def nim_minimax(nonempty):
    for i,x in enumerate(nonempty):
        for remainder in range(x):
            other = list(nonempty[:i]+nonempty[i+1:])
            if remainder:
                other.append(remainder)
            if not nim_minimax(tuple(sorted(other))):
                return True
    return False


def nim_xor(a):
    return 'first' if reduce(xor,a,0) else 'second'


def xor_witness(a):
    s = reduce(xor,a,0)
    if s:
        # In a nonzero XOR state a true legal move preserves every other pile
        # and picks a strictly smaller replacement that yields XOR zero.
        index,x = next((i,pile) for i,pile in enumerate(a) if pile^s < pile)
        remainder = x^s
        assert 0<=remainder<x
        after = a[:index]+[remainder]+a[index+1:]
        assert nim_xor(after)=='second'
    else:
        # Moving to a different heap size changes the XOR of the full state.
        for x in a[:100]:
            assert all(x^v for v in {0,x//2,x-1} if v<x)


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH33_SOURCE_DIR')
    for p in PATCHES:
        doc,prov = p['statement'],p['statementProvenance']
        input_text,output_text = samples(doc)
        assert (input_text,output_text)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (input_text,output_text)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        data = list(map(int,input_text.split()))
        pid = p['id']
        if pid=='cses-1725':
            assert dice_scan(*data)==dice_inclusion(*data)
            observed = print_probability(dice_inclusion(*data))
        elif pid=='cses-1726':
            assert decimal_round(robots_backward_decimal(*data))==print_probability(robots_forward(*data))
            observed = print_probability(robots_forward(*data))
        elif pid=='cses-1727':
            assert candy_scan(*data)==candy_sum(*data)==candy_distribution(*data)
            observed = print_probability(candy_sum(*data))
        elif pid=='cses-1728':
            n,*r = data
            assert len(r)==n and inversions_scan(r)==inversions_pairs(r)
            observed = print_probability(inversions_pairs(r))
        elif pid=='cses-1729':
            n,k,*moves = data
            assert len(moves)==k and len(set(moves))==k and 1 in moves
            observed = sticks_forward(n,moves)
            assert observed==sticks_minimax(n,moves)
        else:
            t,*tail = data
            cases = []
            while tail:
                n,*tail = tail
                cases.append(tail[:n])
                tail = tail[n:]
            assert len(cases)==t
            observed = '\n'.join(map(nim_xor,cases))
            assert ['first' if nim_minimax(tuple(sorted(a))) else 'second' for a in cases]==observed.splitlines()
        assert observed+'\n'==output_text,(pid,observed,output_text)
        print(pid,observed.replace('\n',' '))


def rounding_and_bounds():
    # Real inputs on opposite sides of the tie rule: floor 7812 stays
    # even, but floor 1992187 increments. Never round through binary floats.
    assert inversions_pairs([2,64])==Fraction(1,128)
    assert print_probability(inversions_pairs([2,64]))=='0.007812'
    assert candy_sum(7,2)==Fraction(255,128)
    assert print_probability(candy_sum(7,2))=='1.992188'
    assert print_probability(Fraction(1,2_000_000))=='0.000000'
    assert print_probability(Fraction(3,2_000_000))=='0.000002'
    assert dice_inclusion(100,1,99)==0
    assert dice_inclusion(100,1,600)==1
    assert dice_inclusion(100,600,600)==Fraction(1,6**100)
    assert dice_inclusion(100,100,100)==dice_inclusion(100,600,600)
    assert dice_inclusion(100,300,350)==dice_inclusion(100,350,400)

    assert robots_forward(1)==robots_one_step()
    for k in (1,2,10,25,100):
        x = robots_forward(k)
        y = robots_backward_decimal(k)
        with localcontext() as ctx:
            ctx.prec=60
            assert abs(Decimal(x.numerator)/x.denominator-y)<Decimal('1e-54')
        assert decimal_round(y)==print_probability(x)
    assert print_probability(robots_forward(10))=='23.120740'

    assert candy_sum(100,100)==candy_distribution(100,100)
    assert candy_sum(100,1)==1
    assert candy_sum(1,100)==Fraction(101,2)
    assert inversions_pairs([100]*100)==comb(100,2)*Fraction(99,200)
    assert inversions_pairs([1]*100)==0
    assert inversions_pairs([100,1])==Fraction(99,100)
    assert inversions_pairs([1,100])==0

    n=10**6
    assert sticks_forward(n,[1])=='WL'*(n//2)
    g=sticks_forward(n,[4,1,3])
    assert g==''.join('L' if q%7 in (0,2) else 'W' for q in range(1,n+1))
    assert sticks_forward(10_100,range(1,101))==('W'*100+'L')*100
    assert sticks_forward(1,[1])=='W'
    assert sticks_forward(9,[9,1])=='WLWLWLWLW'

    cap = 10**9
    assert nim_xor([cap])=='first'
    assert nim_xor([cap,cap])=='second'
    assert nim_xor([cap]*200_000)=='second'
    assert nim_xor([cap]*199_999+[cap-1])=='first'
    xor_witness([cap]*199_999+[cap-1])
    assert all(nim_xor([x])=='first' for x in range(1,200_001))


def differential():
    rng = Random(1729)
    for _ in range(140):
        n = rng.randint(1,5)
        a,b = sorted(rng.choices(range(1,6*n+1),k=2))
        assert dice_scan(n,a,b)==dice_inclusion(n,a,b)
        k = rng.randint(1,5)
        assert candy_scan(n,k)==candy_sum(n,k)==candy_distribution(n,k)
        r = rng.choices(range(1,6),k=n)
        assert inversions_scan(r)==inversions_pairs(r)
        n = rng.randint(1,32)
        moves = list({1,*rng.choices(range(1,n+1),k=rng.randint(1,14))})
        assert sticks_minimax(n,moves)==sticks_forward(n,moves)
        a = rng.choices(range(1,7),k=rng.randint(1,5))
        assert nim_xor(a)==('first' if nim_minimax(tuple(sorted(a))) else 'second')
        xor_witness(a)
    print('PASS: 700 randomized comparisons plus five independent robot-time probability checks.')


if __name__=='__main__':
    verify_samples()
    differential()
    rounding_and_bounds()
    print('PASS: six byte-exact samples, true ties in both directions, legal game turns and maximum bounds.')
