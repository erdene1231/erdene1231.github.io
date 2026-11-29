"""Verify four original CSES sample pairs, bounds, and the constructive witness."""
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from heapq import heapify, heappop, heappush
from html import unescape
from math import comb
from pathlib import Path
import json
import os
import random
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.environ['CSES_BATCH68_SOURCE_DIR'])
BATCH = json.loads((ROOT/'audit/cses-statements/statement-patches-68.json').read_text())
MOD = 10**9+7


def merge_cost(lengths):
    heap = list(lengths)
    heapify(heap)
    cost = 0
    while len(heap) > 1:
        parent = heappop(heap) + heappop(heap)
        cost += parent
        heappush(heap, parent)
    return cost


def split_cost(lengths):
    length_sum = [0] * (1 << len(lengths))
    for mask in range(1, len(length_sum)):
        bit = mask & -mask
        length_sum[mask] = length_sum[mask ^ bit] + lengths[bit.bit_length()-1]

    @lru_cache(None)
    def dp(mask):
        if mask.bit_count() <= 1:
            return 0
        best, first, lhs = float('inf'), mask & -mask, (mask-1) & mask
        while lhs:
            if lhs & first:
                best = min(best, dp(lhs) + dp(mask ^ lhs))
            lhs = (lhs-1) & mask
        return best + length_sum[mask]
    return dp(len(length_sum)-1)


def cut_ranges(lengths, cuts):
    states = {tuple(sorted(lengths))}
    ans = []
    for _ in range(cuts):
        nxt = set()
        for state in states:
            for i, value in enumerate(state):
                for piece in range(1, value//2+1):
                    nxt.add(tuple(sorted(state[:i]+state[i+1:]+(piece, value-piece))))
        states = nxt
        ans.append(min(state[-1]-state[0] for state in states))
    return ans


def possible_interval(lengths, cuts, lo, hi):
    minimum, maximum = 0, 0
    for length, multiplicity in Counter(lengths).items():
        smallest, largest = (length+hi-1)//hi, length//lo
        if smallest > largest:
            return False
        minimum += smallest*multiplicity
        maximum += largest*multiplicity
    return minimum <= len(lengths)+cuts <= maximum


def interval_cut_ranges(lengths, cuts):
    return [
        min(hi-lo for lo in range(1, min(lengths)+1) for hi in range(lo, max(lengths)+1)
            if possible_interval(lengths, k, lo, hi))
        for k in range(1, cuts+1)
    ]


def enumerate_teams(levels, limit):
    groups = []
    def put(i):
        if i == len(levels):
            return int(sum(max(team)-min(team) for team in groups) <= limit)
        total = 0
        for team in groups[:]:
            team.append(levels[i])
            total += put(i+1)
            team.pop()
        groups.append([levels[i]])
        total += put(i+1)
        groups.pop()
        return total
    return put(0)


def open_teams(levels, limit):
    last = 0
    count = {(0,0):1}
    for skill in sorted(levels):
        nxt = {}
        def add(opened, penalty, ways):
            key = (opened,penalty)
            nxt[key] = (nxt.get(key,0)+ways) % MOD
        for (opened, penalty), ways in count.items():
            penalty += opened*(skill-last)
            if penalty > limit:
                continue
            add(opened, penalty, ways*(opened+1))  # Single member or inside an open team.
            add(opened+1, penalty, ways)           # Open a new team.
            if opened:
                add(opened-1, penalty, ways*opened)  # Complete an open team.
        count, last = nxt, skill
    return sum(ways for (opened,_), ways in count.items() if opened == 0) % MOD


def bell_mod(n):
    counts = [1]
    while len(counts) <= n:
        size = len(counts)-1
        counts.append(sum(comb(size,i)*counts[i] for i in range(size+1)) % MOD)
    return counts[-1]


def follow_stack_assignments(permutation, assignments):
    assert len(permutation) == len(assignments)
    stacks = [[],[]]
    expected = 1
    for value, target in zip(permutation, assignments, strict=True):
        assert target in (1,2)
        stacks[target-1].append(value)
        while True:
            if stacks[0] and stacks[0][-1] == expected:
                stacks[0].pop()
            elif stacks[1] and stacks[1][-1] == expected:
                stacks[1].pop()
            else:
                break
            expected += 1
    return expected == len(permutation)+1


def exhaustive_stack_moves(permutation):
    @lru_cache(None)
    def play(i, wanted, a, b):
        if wanted == len(permutation)+1:
            return True
        can_output = ((a and a[-1] == wanted and play(i,wanted+1,a[:-1],b)) or
                      (b and b[-1] == wanted and play(i,wanted+1,a,b[:-1])))
        return bool(can_output or (i < len(permutation) and (
            play(i+1,wanted,a+(permutation[i],),b) or play(i+1,wanted,a,b+(permutation[i],)))))
    return play(0,1,(),())


def conflict_assignment(permutation):
    n = len(permutation)
    mins = [n+1]*(n+1)
    edges = [[] for _ in permutation]
    for i in range(n-1,-1,-1):
        mins[i] = min(mins[i+1],permutation[i])
    for i, value in enumerate(permutation):
        for j in range(i+1,n):
            if mins[j+1] < value < permutation[j]:
                edges[i].append(j)
                edges[j].append(i)
    colors = [0]*n
    for i, color in enumerate(colors):
        if color:
            continue
        colors[i] = 1
        todo = [i]
        while todo:
            now = todo.pop()
            for neighbor in edges[now]:
                if colors[neighbor] == colors[now]:
                    return None
                if not colors[neighbor]:
                    colors[neighbor] = 3-colors[now]
                    todo.append(neighbor)
    return colors


expected_limits = {
 '1161':[r'1 \le x \le 10^9',r'1 \le n \le 2 \cdot 10^5',r'\sum d_i = x'],
 '3401':[r'1 \le n \le 10^5',r'1 \le m \le 2 \cdot 10^5',r'1 \le a_i \le 10^9'],
 '1665':[r'1 \le n \le 100',r'0 \le x \le 5000',r'0 \le t_i \le 100'],
 '2402':[r'1 \le n \le 2 \cdot 10^5'],
}
assert len(BATCH) == len(expected_limits)
rights = (SOURCE/'2433.html').read_bytes()
assert sha256(rights).hexdigest() == 'd227d1ee08cff3050b6fc340fe1cad7a6c90f14d98787014916188cfc21aabd8'
assert b'Creative Commons BY-NC-SA 4.0' in rights and b'Antti Laaksonen' in rights
for item in BATCH:
    ref = item['ref']
    raw = (SOURCE/(ref+'.html')).read_bytes()
    assert sha256(raw).hexdigest() == item['source_html_sha256'] == item['statementProvenance']['sourceSha256']
    assert sha256(rights).hexdigest() == item['statementProvenance']['rightsReferenceSha256']
    html = raw.decode()
    body = html.split('<div class="md">')[1].split('</div>',1)[0]
    assert not re.search(r'<(?:img|svg|figure)|math-display',body)
    assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
    assert re.findall(r'<span class="math math-inline">(.*?)</span>',body.split('id="constraints"',1)[1].split('id="example"',1)[0])==expected_limits[ref]
    samples = [unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',body,re.S)]
    for doc in [item['statement'], item['statement']['translations']['en']]:
        assert [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code'] == samples
    inp, out = [list(map(int,x.split())) for x in samples]
    if ref == '1161':
        x,n,*pieces = inp
        assert x == sum(pieces) and n == len(pieces)
        assert out == [split_cost(pieces)] == [merge_cost(pieces)] == [8+5]
    elif ref == '3401':
        n,m,*lengths = inp
        assert n == len(lengths) and len(out) == m
        assert out == cut_ranges(lengths,m) == interval_cut_ranges(lengths,m)
        assert sum(lengths) == sum([3,4,3,2]) and max(3,4,3,2)-min(3,4,3,2) == out[0]
    elif ref == '1665':
        n,x,*levels = inp
        assert n == len(levels)
        assert out == [enumerate_teams(levels,x)] == [open_teams(levels,x)]
    else:
        n,*permutation = inp
        assert n == len(permutation)
        assert follow_stack_assignments(permutation,out)
        assert exhaustive_stack_moves(permutation)
        assert follow_stack_assignments(permutation,conflict_assignment(permutation))

rng = random.Random(2026112968)
for _ in range(150):
    pieces = [rng.randint(1,40) for _ in range(rng.randint(1,8))]
    assert split_cost(pieces) == merge_cost(pieces)
    lengths = [rng.randint(1,8) for _ in range(rng.randint(1,4))]
    if sum(lengths) == len(lengths):
        lengths[-1] += 1
    cuts = rng.randint(1,min(6,sum(lengths)-len(lengths)))
    assert interval_cut_ranges(lengths,cuts) == cut_ranges(lengths,cuts)
    levels = [rng.randrange(0,9) for _ in range(rng.randint(1,8))]
    limit = rng.randint(0,14)
    assert open_teams(levels,limit) == enumerate_teams(levels,limit)
    permutation = list(range(1,rng.randint(1,8)+1))
    rng.shuffle(permutation)
    assignment = conflict_assignment(permutation)
    assert (assignment is not None) == exhaustive_stack_moves(permutation)
    assert assignment is None or follow_stack_assignments(permutation,assignment)
assert conflict_assignment([2,3,4,1]) is None and not exhaustive_stack_moves([2,3,4,1])
# Full-size witnesses and independent boundary invariants.
n = 200_000
assert n*5000 == 10**9 and merge_cost([5000]*n) > 2**31
lengths = [999_999_996]*100_000
assert all(possible_interval(lengths,k,length,length) for k,length in
           [(100_000,499_999_998),(200_000,333_333_332)])
one = 10**9
pieces = 200_001
lo,r = divmod(one,pieces)
assert r > 0 and not possible_interval([one],pieces-1,lo,lo)
assert not possible_interval([one],pieces-1,lo+1,lo+1)
assert possible_interval([one],pieces-1,lo,lo+1)
assert open_teams([0,100]*50,5000) == bell_mod(100)
assert open_teams([0,100]*50,0) == bell_mod(50)**2 % MOD
descending_twin = [n]+list(range(n-2,-1,-2))[:-1]
double_stacks = [value for even in descending_twin for value in (even,even-1)]
assert len(double_stacks) == n and follow_stack_assignments(double_stacks,[1,2]*(n//2))
high_low = [value for pair in zip(range(2,n+1,2),range(1,n,2),strict=True) for value in pair]
assert not follow_stack_assignments([2,3,4,1],[1,2,1,2])
assert follow_stack_assignments(high_low,[1,2]*(n//2))
print('PASS: all four exact CSES sample pairs, original explanations and source/license fingerprints; no figures.')
print('PASS: 600 seeded independent comparisons: split trees, cut ranges, labeled-person partitions, and exhaustive stack moves plus a genuine impossible case.')
print('PASS: 200,000 pieces and positions, 10^9 initial length, 200,000 cuts, n=100 skill endpoints under x=0 and x=5000.')
