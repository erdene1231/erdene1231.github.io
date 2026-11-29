"""Independent oracles, boundary checks, and source/sample provenance for CSES batch 15."""
from bisect import bisect_left
from collections import deque
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import combinations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
ITEMS = loads((ROOT/'audit/cses-statements/statement-patches-15.json').read_text())
MOD = 10**9+7


def project_dp(items):
    jobs = sorted(items, key=lambda j: j[1])
    ends = [b for _, b, _ in jobs]
    dp = [0]
    for i, (a, _, p) in enumerate(jobs):
        dp.append(max(dp[-1], p + dp[bisect_left(ends, a, 0, i)]))
    return dp[-1]


def project_oracle(items):
    return max(sum(p for _, _, p in group) for n in range(len(items)+1)
               for group in combinations(items, n)
               if all(b < c or d < a for (a, b, _), (c, d, _) in combinations(group, 2)))


def elevator_dp(weights, capacity):
    dp = [(len(weights)+1, 0)] * (1 << len(weights))
    dp[0] = (1, 0)
    for mask in range(1, len(dp)):
        remaining = mask
        best = dp[mask]
        while remaining:
            bit = remaining & -remaining
            rides, load = dp[mask ^ bit]
            w = weights[bit.bit_length()-1]
            best = min(best, (rides, load+w) if load+w <= capacity else (rides+1, w))
            remaining ^= bit
        dp[mask] = best
    return dp[-1][0]


def elevator_oracle(weights, capacity):
    order = sorted(weights, reverse=True)
    loads = []
    best = len(order)

    def visit(i):
        nonlocal best
        if len(loads) >= best:
            return
        if i == len(order):
            best = len(loads)
            return
        seen = set()
        w = order[i]
        for j, load in enumerate(loads):
            if load not in seen and load+w <= capacity:
                seen.add(load)
                loads[j] += w
                visit(i+1)
                loads[j] -= w
        loads.append(w)
        visit(i+1)
        loads.pop()

    visit(0)
    return best


def tiling_dp(height, width):
    @cache
    def transitions(occupied, incoming=0):
        missing = ((1 << height)-1) ^ occupied
        if not missing:
            return (incoming,)
        bit = missing & -missing
        options = transitions(occupied|bit, incoming|bit)
        other = bit << 1
        if missing & other:
            options += transitions(occupied|bit|other, incoming)
        return options

    masks = {0: 1}
    for _ in range(width):
        nxt = {}
        for occupied, count in masks.items():
            for pending in transitions(occupied):
                nxt[pending] = (nxt.get(pending, 0)+count) % MOD
        masks = nxt
    return masks.get(0, 0)


def tiling_oracle(rows, cols):
    full = (1 << (rows*cols))-1

    @cache
    def fill(covered):
        if covered == full:
            return 1
        first = ((full ^ covered) & -(full ^ covered)).bit_length()-1
        i, j = divmod(first, cols)
        total = 0
        for other in ((first+cols if i+1 < rows else -1), (first+1 if j+1 < cols else -1)):
            if other >= 0 and not (covered & (1 << other)):
                total += fill(covered | (1 << first) | (1 << other))
        return total

    return fill(0)


def digit_dp(lo, hi):
    def up_to(n):
        if n < 0:
            return 0
        digits = tuple(map(int, str(n)))

        @cache
        def step(i, previous, tight):
            if i == len(digits):
                return 1
            upper = digits[i] if tight else 9
            return sum(step(i+1, -1 if previous == -1 and d == 0 else d, tight and d == upper)
                       for d in range(upper+1) if d != previous)

        return step(0, -1, True)

    return up_to(hi)-up_to(lo-1)


def digit_oracle(lo, hi):
    def valid(n):
        digits = str(n)
        return all(a != b for a, b in zip(digits, digits[1:]))
    return sum(valid(n) for n in range(lo, hi+1))


def increasing_dp(a):
    positions = {x:i for i, x in enumerate(sorted(set(a)), 1)}
    tree = [0] * (len(positions)+1)
    total = 0
    for x in a:
        i = positions[x]-1
        count = 1
        while i:
            count += tree[i]
            i -= i & -i
        count %= MOD
        total += count
        i = positions[x]
        while i < len(tree):
            tree[i] = (tree[i]+count) % MOD
            i += i & -i
    return total % MOD


def increasing_oracle(a):
    subsequences = [part for k in range(1, len(a)+1) for part in combinations(a, k)
                    if all(x < y for x,y in zip(part,part[1:]))]
    return len(subsequences), subsequences


def rooms_bfs(grid):
    h, w = len(grid), len(grid[0])
    cells = [bytearray(r.encode()) for r in grid]
    rooms = 0
    for i in range(h):
        for j in range(w):
            if cells[i][j] != ord('.'):
                continue
            rooms += 1
            queue = deque([(i, j)])
            cells[i][j] = ord('#')
            while queue:
                r, c = queue.popleft()
                for a, b in ((r-1, c), (r+1, c), (r, c-1), (r, c+1)):
                    if 0 <= a < h and 0 <= b < w and cells[a][b] == ord('.'):
                        cells[a][b] = ord('#')
                        queue.append((a, b))
    return rooms


def rooms_oracle(grid):
    h, w = len(grid), len(grid[0])
    parent = {(r,c):(r,c) for r in range(h) for c in range(w) if grid[r][c]=='.'}

    def root(cell):
        while parent[cell] != cell:
            cell = parent[cell]
        return cell

    for r,c in parent:
        for other in ((r-1,c), (r,c-1)):
            if other in parent:
                parent[root(other)] = root((r,c))
    return len({root(cell) for cell in parent})


def samples():
    results = []
    if 'CSES_BATCH15_SOURCE_DIR' in environ:
        source = Path(environ['CSES_BATCH15_SOURCE_DIR'])
        license_html = (source/'2433.html').read_bytes()
        assert b'Creative Commons BY-NC-SA 4.0' in license_html
    else:
        source = None
    for i, p in enumerate(ITEMS):
        codes = lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        s, answers = codes(p['statement'])
        assert [s,answers] == codes(p['statement']['translations']['en'])
        if source:
            original = (source/(p['ref']+'.html')).read_bytes()
            assert sha256(original).hexdigest() == p['source_html_sha256'] == p['statementProvenance']['sourceSha256']
            assert sha256(license_html).hexdigest() == p['statementProvenance']['rightsReferenceSha256']
            assert [unescape(b) for b in findall(r'<pre>(.*?)</pre>',original.decode(),flags=DOTALL)] == [s,answers]
        answer = int(answers)
        inputs = s.splitlines()
        if i == 0:
            jobs = [tuple(map(int, line.split())) for line in inputs[1:]]
            assert len(jobs)==int(inputs[0])
            assert answer == project_oracle(jobs) == project_dp(jobs) == 7
        elif i == 1:
            n, x = map(int, inputs[0].split())
            weights = list(map(int,inputs[1].split()))
            assert len(weights)==n
            assert answer == elevator_oracle(weights,x) == elevator_dp(weights,x) == 2
        elif i == 2:
            n,m = map(int,inputs[0].split())
            assert answer == tiling_oracle(n,m) == tiling_dp(n,m) == 781
        elif i == 3:
            a,b = map(int,inputs[0].split())
            assert answer == digit_oracle(a,b) == digit_dp(a,b) == 171
        elif i == 4:
            seq = list(map(int,inputs[1].split()))
            assert len(seq)==int(inputs[0])
            count, choices = increasing_oracle(seq)
            assert answer == count == increasing_dp(seq) == 5
            assert choices == [(2,),(1,),(3,),(2,3),(1,3)]
        else:
            n,m = map(int,inputs[0].split())
            grid = inputs[1:]
            assert len(grid)==n and all(len(row)==m for row in grid)
            assert answer == rooms_oracle(grid) == rooms_bfs(grid) == 3
        results.append((p['ref'], answer))
    return results


def differential():
    rng = Random(20261129)
    for _ in range(100):
        jobs = [(a,rng.randint(a,8),rng.randint(1,30)) for a in (rng.randint(1,8) for _ in range(rng.randint(1,8)))]
        assert project_oracle(jobs) == project_dp(jobs)
        x = rng.randint(1,16)
        weights = [rng.randint(1,x) for _ in range(rng.randint(1,9))]
        assert elevator_oracle(weights,x) == elevator_dp(weights,x)
        a = rng.randint(0,1_000_000)
        b = a+rng.randint(0,150)
        assert digit_oracle(a,b) == digit_dp(a,b)
        seq = [rng.randint(1,7) for _ in range(rng.randint(1,10))]
        assert increasing_oracle(seq)[0] == increasing_dp(seq)
        n,m = rng.randint(1,10),rng.randint(1,10)
        grid = [''.join(rng.choice('.#') for _ in range(m)) for _ in range(n)]
        assert rooms_oracle(grid) == rooms_bfs(grid)
    for n in range(1,6):
        for m in range(1,8):
            assert tiling_oracle(n,m) == tiling_dp(n,m) == tiling_dp(m,n)


def boundaries():
    assert project_dp([(1,2,5),(2,3,8)]) == 8       # a common endpoint is a shared day
    assert project_dp([(i,i,10**9) for i in range(1,200_001)]) == 2*10**14
    assert elevator_dp([4,6],10) == 1               # exact capacity allowed
    assert elevator_oracle([10**9]*20,10**9) == 20
    assert elevator_oracle([1]*20,20) == 1
    a,b = 0,1
    for _ in range(1001):                           # 2×1000 dominoes: Fibonacci(1001)
        a,b = b,(a+b)%MOD
    assert tiling_dp(2,1000) == a
    assert tiling_dp(3,999) == 0
    assert tiling_dp(1,1) == 0 and tiling_dp(1,2) == 1
    assert digit_dp(0,0) == 1 and digit_dp(11,11) == 0 and digit_dp(10,10) == 1
    assert digit_dp(0,10**18) == 1+sum(9**i for i in range(1,19))
    assert increasing_dp([3,3,3]) == 3               # no empty sequence or non-strict repeat
    assert increasing_dp([10**9]*200_000) == 200_000
    assert increasing_dp(list(range(1,2001))) == (pow(2,2000,MOD)-1)%MOD
    assert rooms_bfs(['.#','#.']) == 2 and rooms_bfs(['##','##']) == 0
    assert rooms_bfs(['#'*i+'.'+'#'*(999-i) for i in range(1000)]) == 1000


if __name__ == '__main__':
    print('Official samples and independent answers:', samples())
    differential()
    boundaries()
    print('PASS: 535 small differential cases, interval endpoints, exact elevator capacity, modulo, large bounds, strict duplicates and grid connectivity.')
