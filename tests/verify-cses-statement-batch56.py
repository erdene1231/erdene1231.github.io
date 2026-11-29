"""Verify official literals, independent small oracles, and numerical boundaries."""
from collections import Counter
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import permutations
from json import loads
from math import comb, factorial, prod
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search
from string import ascii_uppercase

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH56_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-56.json').read_text())
IDS = ['3415','3416','3417','3418','3400','1080']
assert [doc['ref'] for doc in DOCS] == IDS
RNG = Random(140)
MOD = 10**9+7


def source_sample(ref, doc):
    raw = (SRC/f'{ref}.html').read_bytes()
    assert sha256(raw).hexdigest() == doc['source_html_sha256'] == doc['statementProvenance']['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest() == doc['statementProvenance']['rightsReferenceSha256']
    statement = search(r'<div class="md">(.*?)</div>',raw.decode(),flags=DOTALL)[1]
    assert not search(r'<(?:img|svg)\b|/file/',statement)
    pair = [unescape(s) for s in findall(r'<pre>(.*?)</pre>',statement,flags=DOTALL)]
    assert len(pair)==2
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert pair == [b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    return pair


def subgrids(n, square):
    for top in range(n):
        for left in range(n):
            for height in range(1,n-top+1):
                if square and height>n-left:
                    break
                widths = (height,) if square else range(1,n-left+1)
                for width in widths:
                    yield top, left, top+height, left+width


def literal_counts(grid, alphabet, square):
    full, border = 0, Counter()
    for top,left,bottom,right in subgrids(len(grid),square):
        cells, sides = set(), set()
        for r in range(top,bottom):
            for c in range(left,right):
                cells.add(grid[r][c])
                if r in (top,bottom-1) or c in (left,right-1):
                    sides.add(grid[r][c])
        full += int(set(alphabet)<=cells)
        if len(sides)==1:
            border.update(sides)
    return full,[border[c] for c in alphabet]


def integral_grid(grid, alphabet):
    n = len(grid)
    pref = {c:[[0]*(n+1) for _ in range(n+1)] for c in alphabet}
    for c,p in pref.items():
        for a,row in enumerate(grid,1):
            for b,x in enumerate(row,1):
                p[a][b] = p[a-1][b]+p[a][b-1]-p[a-1][b-1]+int(x==c)
    return pref


def integral_counts(grid, alphabet, square):
    full, border = 0, Counter()
    p = integral_grid(grid,alphabet)

    def area(c,a,b,y,x):
        return p[c][y][x]-p[c][a][x]-p[c][y][b]+p[c][a][b]

    for a,b,y,x in subgrids(len(grid),square):
        inner = max(0,y-a-2)*max(0,x-b-2)
        outer = (y-a)*(x-b)
        counts = {c:area(c,a,b,y,x) for c in alphabet}
        full += int(all(counts.values()))
        for c,val in counts.items():
            if val-(area(c,a+1,b+1,y-1,x-1) if inner else 0)==outer-inner:
                border[c] += 1
    return full,[border[c] for c in alphabet]


def outcomes_direct(n):
    hands = list(permutations(range(n)))
    return Counter((sum(a>b for a,b in zip(first,second)),
                    sum(a<b for a,b in zip(first,second)))
                   for first in hands for second in hands)


@cache
def eulerian(n,a):
    if a<0 or a>=n:
        return int(n==a==0)
    return sum((-1)**j*comb(n+1,j)*pow(a+1-j,n,MOD) for j in range(a+2)) % MOD


@cache
def game_inclusion_exclusion(n,a,b):
    m = a+b
    if m>n:
        return 0
    d, choose = 0, 1
    for j in range(m+1):
        d += (-1)**j*choose*eulerian(m-j,a)
        choose = choose*(m-j)//(j+1)
    return factorial(n)*comb(n,m)*d % MOD


def derangement_rows(n):
    rows = [[1],[0,0]]
    for i in range(2,n+1):
        prev2,prev = rows[-2:]
        row = [0]*(i+1)
        for a in range(1,i):
            row[a] = (a*prev[a]+(i-a)*prev[a-1]+(i-1)*prev2[a-1]) % MOD
        rows.append(row)
    return rows


D = derangement_rows(20)


def game_recurrence(n,a,b):
    m = a+b
    return (factorial(n)*comb(n,m)*D[m][a] % MOD) if m<=n else 0


@cache
def delete_brute(s):
    if not s:
        return 1
    return sum(delete_brute(s[:i]+s[i+2:]) for i in range(len(s)-1) if s[i]==s[i+1])


def delete_interval(s):
    n = len(s)
    if n%2:
        return 0
    dp = [[0]*(n+1) for _ in range(n+1)]
    for i in range(n+1):
        dp[i][i] = 1
    bins = [[comb(i,j)%MOD for j in range(i+1)] for i in range(n//2+1)]
    for length in range(2,n+1,2):
        row = bins[length//2]
        for start in range(n+1-length):
            end = start+length
            total = 0
            for pair in range(start+1,end,2):
                if s[start]==s[pair]:
                    # Match the leftmost position; its interior first vanishes.
                    # The suffix can be interleaved with all of those moves.
                    total += dp[start+1][pair]*dp[pair+1][end]*row[(pair-start+1)//2]
            dp[start][end] = total%MOD
    return dp[0][n]


for ref,doc in zip(IDS,DOCS):
    text,out = source_sample(ref,doc)
    want = list(map(int,out.split()))
    if ref in ('3415','3416','3417','3418'):
        head,*grid = text.splitlines()
        n,k = map(int,head.split())
        assert len(grid)==n and all(len(row)==n for row in grid)
        square = ref in ('3415','3417')
        alphabet = ascii_uppercase[:k]
        actual = literal_counts(grid,alphabet,square)
        assert actual == integral_counts(grid,alphabet,square)
        assert ([actual[0]] if ref in ('3415','3416') else actual[1]) == want
    elif ref=='3400':
        head,*cases = text.splitlines()
        assert int(head)==len(cases)
        values = [tuple(map(int,line.split())) for line in cases]
        assert [game_inclusion_exclusion(*row) for row in values] == want
        assert [game_recurrence(*row) for row in values] == want
    else:
        s = text.strip()
        assert [delete_brute(s)] == [delete_interval(s)] == want

for _ in range(150):
    n, k = RNG.randint(1,6),RNG.randint(1,6)
    alphabet = ascii_uppercase[:k]
    grid = [''.join(RNG.choices(alphabet,k=n)) for _ in range(n)]
    for square in (False,True):
        # Compare both independent outputs (all letters and border vector).
        assert literal_counts(grid,alphabet,square)==integral_counts(grid,alphabet,square)
assert literal_counts(['AAA','ABA','AAA'],'AB',True)==(5,[9,1])
assert literal_counts(['ABA','ABA','ABA'],'ABC',False)[0]==0
assert literal_counts(['ABA','ABA','ABA'],'ABC',False)[1][2]==0
assert literal_counts(['A'],'ABCDEFGHIJKLMNOPQRSTUVWXYZ',True)==(0,[1]+[0]*25)
assert literal_counts(['ABA','AAA','AAA'],'AB',False)[1] != literal_counts(['ABA','AAA','AAA'],'AB',True)[1]

# Uniform grids: each admissible box contributes to A alone, but no box
# contains all 26 letters. Compare independent combinatorial formulas
# at each exact n bound and verify counts exceed 32-bit.
n = 3000
squares = sum((n-size+1)**2 for size in range(1,n+1))
assert squares == n*(n+1)*(2*n+1)//6 == 9_004_500_500
n = 500
rectangles = sum((n+1-h)*(n+1-w) for h in range(1,n+1) for w in range(1,n+1))
assert rectangles == comb(n+1,2)**2 == 15_687_562_500
assert squares>2**32 and rectangles>2**32

for n in range(1,15):
    direct = outcomes_direct(n) if n<=5 else None
    total = 0
    for a in range(n+1):
        for b in range(n+1):
            value = game_inclusion_exclusion(n,a,b)
            total += value
            assert value==game_recurrence(n,a,b)==game_recurrence(n,b,a)
            if direct is not None:
                assert value==direct[a,b]
    assert total%MOD==factorial(n)**2%MOD
assert game_recurrence(20,0,20)==0 and game_recurrence(20,15,6)==0
# At n=5000 there is exactly one relative derangement with one excedance;
# every possible ordering of the first player's hand is still counted.
n = 5000
last = factorial(n)%MOD
assert game_inclusion_exclusion(n,0,0)==last
assert game_inclusion_exclusion(n,1,n-1)==last
assert game_inclusion_exclusion(n,1,1)==last*comb(n,2)%MOD
boundary_cases = [(n,1,1),(n,1,n-1),(n,0,0),(n,n,1)]*250
assert len(boundary_cases)==1000
assert all(0<=a<=N and 0<=b<=N for N,a,b in boundary_cases)
assert [game_inclusion_exclusion(*case) for case in boundary_cases] == [last*comb(n,2)%MOD,last,last,0]*250

for _ in range(200):
    s = ''.join(RNG.choices('abc',k=RNG.randint(1,14)))
    assert delete_brute(s)%MOD==delete_interval(s)
assert delete_interval('aaaa')==3  # identical intermediate strings still count
assert delete_interval('aabb')==2 and delete_interval('abba')==1
assert delete_interval('ab')==0 and delete_interval('aaa')==0
n = 500
assert delete_interval('a'*n)==prod(range(n-1,0,-2))%MOD
assert delete_interval('ab'*(n//2))==0

print('PASS: six exact official samples, no source figures, 2,039 seeded/exhaustive comparisons and exact large cases.')
