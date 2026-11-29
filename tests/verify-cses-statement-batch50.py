"""Check exact official samples, original figure geometry and constructive bounds."""
from bisect import bisect_left
from collections import Counter
from functools import cache
from hashlib import sha256
from heapq import heapify, heappop, heappush
from html import unescape
from itertools import combinations, permutations, product
from json import loads
from math import isqrt
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-50.json').read_text())
IDS = ('cses-3422','cses-3423','cses-1697','cses-3424','cses-2423','cses-2418')
LETTERS = ['AADDBB','ACCDEB','BCAEEC','BBAACC']
COLORS = dict(A='#0000ff',B='#ff0000',C='#00ff00',D='#ffff00',E='#ff00ff')
WALK = 'RRRRDDDLLLLLLUUURDDRURDRURD'
MOVES = {'U':(-1,0),'D':(1,0),'L':(0,-1),'R':(0,1)}


def third_ok(a,b,c):
    n = len(a)
    return c is not None and sorted(c)==list(range(1,n+1)) and all(z!=x and z!=y for x,y,z in zip(a,b,c))


def third_scan(a,b):
    return next((p for p in permutations(range(1,len(a)+1)) if all(z!=x and z!=y for x,y,z in zip(a,b,p))),None)


def third_greedy(a,b):
    n = len(a)
    if n<7:
        return third_scan(a,b)
    pool = list(range(1,n+1))
    ans = []
    for i,(x,y) in enumerate(zip(a,b)):
        deny = {x,y}
        held = []
        while pool and pool[0] in deny:
            held.append(heappop(pool))
        if pool:
            ans.append(heappop(pool))
        else:
            v = held.pop()
            # No more than four previously matched rows are excluded:
            # two by this position and two by the unused value.
            j = next(j for j,w in enumerate(ans) if w not in deny and v not in (a[j],b[j]))
            ans.append(ans[j])
            ans[j] = v
        for v in held:
            heappush(pool,v)
    return ans


def prime_scan(v):
    return v>=2 and all(v%p for p in range(2,isqrt(v)+1))


def sieve(m):
    prime = bytearray([1])*(m+1)
    prime[:2] = b'\x00\x00'
    for p in range(2,isqrt(m)+1):
        if prime[p]:
            prime[p*p::p] = bytes((m-p*p)//p+1)
    return prime


def prime_blocks(n,primes):
    b = [0]*n
    right = n
    while right:
        p = primes[bisect_left(primes,right+1)]
        left = p-right
        assert 1<=left<=right
        for i in range(left,right+1):
            b[i-1] = p-i
        right = left-1
    return b


def check_games(requests,edges):
    unique = {tuple(sorted(e)) for e in edges}
    assert len(unique)==len(edges)
    n = len(requests)
    degree = [0]*n
    for a,b in edges:
        assert 1<=a<=n and 1<=b<=n and a!=b
        degree[a-1] += 1
        degree[b-1] += 1
    assert degree==requests


def havel_hakimi(degree):
    remaining = [(-d,i) for i,d in enumerate(degree,1) if d]
    heapify(remaining)
    pairs = []
    while remaining:
        d,a = heappop(remaining)
        if -d>len(remaining):
            return None
        touched = []
        for _ in range(-d):
            target,b = heappop(remaining)
            pairs.append((a,b))
            if target<-1:
                touched.append((target+1,b))
        for item in touched:
            heappush(remaining,item)
    return pairs


def erdos_gallai(degree):
    d = sorted(degree,reverse=True)
    if sum(d)%2:
        return False
    return all(sum(d[:k])<=k*(k-1)+sum(min(k,t) for t in d[k:]) for k in range(1,len(d)+1))


def actual_grid_sums(g):
    n = len(g)
    assert all(len(row)==n for row in g)
    assert Counter(x for row in g for x in row)==Counter({v:n for v in range(1,n+1)})
    return set(map(sum,g))|set(map(sum,zip(*g)))


def scan_grids(n):
    left = [n]*n
    tape = []

    def visit():
        if len(tape)==n*n:
            g = [tape[i:i+n] for i in range(0,n*n,n)]
            return len(actual_grid_sums(g))==2*n
        for i,d in enumerate(left):
            if d:
                left[i] -= 1
                tape.append(i+1)
                if visit():
                    return True
                left[i] += 1
                tape.pop()
        return False

    return visit()


def swaps_for_grid(n):
    half = n//2
    if n%2:
        return [(half-1,half) if d==1 else (6,8) if n==9 and d==2 else (0,d) for d in range(1,half+1)]
    deltas = [*range(1,half),half+1]
    move_first_swap = sum(deltas)%(n-1)==0
    return [(n-2,n-1) if d==1 and move_first_swap else (0,d) for d in deltas]


def grid_witness(n):
    if n==4:
        return [[3,3,4,3],[2,1,4,3],[1,1,2,1],[2,2,4,4]]
    g = [[i]*n for i in range(1,n+1)]
    for i,(a,b) in enumerate(swaps_for_grid(n)):
        g[a][2*i],g[b][2*i+1] = g[b][2*i+1],g[a][2*i]
    return g


def grid_sums_fast_witness(n):
    sums_r = [n*i for i in range(1,n+1)]
    sums_c = [n*(n+1)//2]*n
    for i,(a,b) in enumerate(swaps_for_grid(n)):
        d = b-a
        sums_r[a] += d
        sums_r[b] -= d
        sums_c[2*i] += d
        sums_c[2*i+1] -= d
    return set(sums_r+sums_c)


def check_tiles(n,m,grid):
    assert len(grid)==n and all(len(row)==m and row.isascii() and row.isalpha() and row.isupper() for row in grid)
    text = {(r,c):grid[r][c] for r in range(n) for c in range(m)}
    tiles = 0
    while text:
        p,letter = text.popitem()
        component = [p]
        for r,c in component:
            for dr,dc in MOVES.values():
                q = (r+dr,c+dc)
                if text.get(q)==letter:
                    component.append(q)
                    del text[q]
        assert len(component)==3
        y,x = zip(*component)
        assert max(x)-min(x)==max(y)-min(y)==1
        tiles += 1
    assert 3*tiles==n*m
    return tiles


@cache
def tiles_scan(n,m):
    if n*m%3:
        return False
    by_cell = [[] for _ in range(n*m)]
    for i,j in product(range(n-1),range(m-1)):
        square = (i*m+j,i*m+j+1,(i+1)*m+j,(i+1)*m+j+1)
        for tile in combinations(square,3):
            bits = sum(1<<x for x in tile)
            for x in tile:
                by_cell[x].append(bits)

    @cache
    def cover(left):
        if not left:
            return True
        first = (left & -left).bit_length()-1
        return any(cover(left^t) for t in by_cell[first] if left&t==t)
    return cover((1<<(n*m))-1)


def tile_blocks(n,m):
    ans = ['']*n
    for i,j in product(range(n//2),range(m//3)):
        a,b = 'AB' if (i+j)%2==0 else 'CD'
        ans[2*i] += a+a+b
        ans[2*i+1] += a+b+b
    return ans


def check_walk(n,m,a,b,text):
    assert len(text)==n*m-1
    p = a
    used = {p}
    for c in text:
        dr,dc = MOVES[c]
        p = (p[0]+dr,p[1]+dc)
        assert 1<=p[0]<=n and 1<=p[1]<=m and p not in used
        used.add(p)
    assert p==b and len(used)==n*m
    return len(used)


def path_scan(n,m,a,b):
    start,goal = (a[0]-1)*m+a[1]-1,(b[0]-1)*m+b[1]-1
    route = [[] for _ in range(n*m)]
    for r,c in product(range(n),range(m)):
        for dr,dc in MOVES.values():
            if 0<=r+dr<n and 0<=c+dc<m:
                route[r*m+c].append((r+dr)*m+c+dc)

    @cache
    def visit(pos,unused):
        if pos==goal:
            return not unused
        return any(visit(q,unused^(1<<q)) for q in route[pos] if unused>>q&1)
    return visit(start,((1<<(n*m))-1)^(1<<start))


def figure_checks(version,pid):
    g = version['sections'][0]['blocks'][1]
    assert g['type']=='diagram' and g['kind']=='graph' and g['shapesOnly'] is True
    assert (g['artboard']['width'],g['artboard']['height'])==(240,160)
    rects = [s for s in g['shapes'] if s['type']=='rect']
    lines = [s for s in g['shapes'] if s['type']=='line']
    m,margin = (6,24) if pid==IDS[4] else (7,8)
    assert len(rects)==4*m
    for i,rect in enumerate(rects):
        r,c = divmod(i,m)
        expected = COLORS[LETTERS[r][c]] if pid==IDS[4] else '#ffffff'
        assert rect['fill']==expected
        assert abs(rect['x']*2.4-(margin+32*c))<1e-6 and abs(rect['y']*1.6-(16+32*r))<1e-6
        assert abs(rect['w']*2.4-32)<1e-6 and abs(rect['h']*1.6-32)<1e-6
    if pid==IDS[4]:
        assert not lines
        return
    assert len(lines)==len(WALK)==27
    r,c = 0,2
    for direction,line in zip(WALK,lines):
        dr,dc = MOVES[direction]
        assert line['stroke']=='#ff0000'
        for suffix,row,col in [('1',r,c),('2',r+dr,c+dc)]:
            assert abs(line['x'+suffix]*2.4-(24+32*col))<1e-6
            assert abs(line['y'+suffix]*1.6-(32+32*row))<1e-6
        r,c = r+dr,c+dc


def source_figure_png(path,pid):
    from PIL import Image
    im = Image.open(path).convert('RGB')
    if pid==IDS[4]:
        assert im.size==(197,137)
        for r,row in enumerate(LETTERS):
            for c,value in enumerate(row):
                got = '#%02x%02x%02x' % im.getpixel((21+31*c,21+31*r))
                assert got==COLORS[value],(got,value)
    else:
        assert im.size==(184,111)

        def reddened(x,y):
            return any(r>140 and g<r//2 and b<r//2 for r,g,b in
                       (im.getpixel((x+i,y+j)) for i,j in product(range(-2,3),repeat=2)))

        traversed = set()
        i,j = 0,2
        for direction in WALK:
            di,dj = MOVES[direction]
            traversed.add(frozenset(((i,j),(i+di,j+dj))))
            i,j = i+di,j+dj
        for r,c in product(range(4),range(7)):
            x,y = 17+25*c,18+25*r
            for dr,dc in ((0,1),(1,0)):
                if r+dr<4 and c+dc<7:
                    edge = frozenset(((r,c),(r+dr,c+dc)))
                    assert reddened(x+6*dc,y+6*dr)==(edge in traversed),edge


def samples(doc):
    return [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH50_SOURCE_DIR')
    for p in PATCHES:
        pid,doc,prov = p['id'],p['statement'],p['statementProvenance']
        code = samples(doc)
        assert code==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            src = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(src).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert code==list(map(unescape,findall(r'<pre>(.*?)</pre>',src.decode(),DOTALL)))
            if pid in IDS[-2:]:
                figure = base/(p['ref']+'.png')
                assert sha256(figure.read_bytes()).hexdigest()==prov['sourceFigureSha256']
                assert prov['sourceFigureUrl'].removeprefix('https://cses.fi') in src.decode()
                source_figure_png(figure,pid)
        first,*rows = code[0].splitlines()
        outputs = code[1].splitlines()
        n = int(first)
        if pid==IDS[0]:
            a,b = [list(map(int,row.split())) for row in rows]
            assert len(a)==len(b)==n and all(x!=y for x,y in zip(a,b))
            assert third_ok(a,b,list(map(int,outputs[0].split())))
        elif pid==IDS[1]:
            a,b = [list(map(int,row.split())) for row in outputs]
            assert sorted(a)==sorted(b)==list(range(1,n+1)) and all(prime_scan(x+y) for x,y in zip(a,b))
            assert outputs[1].endswith('  ')
        elif pid==IDS[2]:
            counts = list(map(int,rows[0].split()))
            pairs = [tuple(map(int,row.split())) for row in outputs[1:]]
            assert int(outputs[0])==len(pairs) and len(counts)==n
            check_games(counts,pairs)
        elif pid==IDS[3]:
            g = [list(map(int,row.split())) for row in outputs]
            assert len(g)==n and all(row.endswith(' ') for row in outputs[:4])
            assert actual_grid_sums(g)=={8,11,12,14,15,16,17,18,19,20}
        elif pid==IDS[4]:
            assert n==len(rows)==2 and outputs[0]=='YES' and outputs[-1]=='NO'
            assert check_tiles(4,6,outputs[1:-1])==8 and outputs[1:-1]==LETTERS
            assert tiles_scan(4,6) and not tiles_scan(4,7)
        else:
            assert len(rows)==n
            offset = 0
            for index,row in enumerate(rows):
                r,c,x,y,z,t = map(int,row.split())
                a,b = (x,y),(z,t)
                if outputs[offset]=='YES':
                    assert check_walk(r,c,a,b,outputs[offset+1])==r*c
                    if index==4:
                        assert outputs[offset+1]==WALK
                    else:
                        assert path_scan(r,c,a,b)
                    offset += 2
                else:
                    assert outputs[offset]=='NO' and not path_scan(r,c,a,b)
                    offset += 1
            assert offset==len(outputs)
        if pid in IDS[-2:]:
            for version in (doc,doc['translations']['en']):
                figure_checks(version,pid)
        print(pid,'verified exactly')


def boundaries():
    assert third_greedy([1,2],[2,1]) is None
    for n in range(3,7):
        a = tuple(range(1,n+1))
        for b in permutations(a):
            if all(x!=y for x,y in zip(a,b)):
                assert third_ok(a,b,third_greedy(a,b))
    rng = Random(3422)
    for n in range(7,155):
        a = list(range(1,n+1))
        rng.shuffle(a)
        d = rng.randint(1,n-1)
        b = a[d:]+a[:d]
        assert third_ok(a,b,third_greedy(a,b))
    n = 100_000
    a = list(range(1,n+1)); b = a[1:]+a[:1]
    assert third_ok(a,b,third_greedy(a,b))

    flags = sieve(2*n)
    primes = [p for p,x in enumerate(flags) if x]
    assert prime_blocks(1,primes)==[1]
    for m in (*range(1,160),n):
        b = prime_blocks(m,primes)
        assert sorted(b)==list(range(1,m+1)) and all(flags[i+x] for i,x in enumerate(b,1))

    for _ in range(240):
        n = rng.randint(1,20)
        degree = rng.choices(range(n),k=n)
        g = havel_hakimi(degree)
        assert (g is not None)==erdos_gallai(degree)
        if g is not None:
            check_games(degree,g)
    assert havel_hakimi([0])==[] and havel_hakimi([1]) is None
    assert havel_hakimi([3,1,0,0]) is None
    check_games([2]*100_000,havel_hakimi([2]*100_000))

    assert not any(scan_grids(n) for n in (1,2,3))
    assert len(actual_grid_sums(grid_witness(4)))==8
    for n in range(5,1001):
        assert len(grid_sums_fast_witness(n))==2*n
    for n in (5,6,9,12,100,999,1000):
        assert actual_grid_sums(grid_witness(n))==grid_sums_fast_witness(n)

    assert not tiles_scan(1,3) and not tiles_scan(3,3)
    assert tiles_scan(2,3) and tiles_scan(4,6) and not tiles_scan(4,7)
    assert check_tiles(100,99,tile_blocks(100,99))==3300
    assert check_tiles(2,3,['AAB','ABB'])==2
    assert path_scan(1,4,(1,1),(1,4)) and not path_scan(1,4,(1,2),(1,4))
    for n,m in ((2,2),(2,3),(2,4),(3,3),(3,4)):
        for a,b in combinations(product(range(1,n+1),range(1,m+1)),2):
            if path_scan(n,m,a,b):
                assert (sum(a)+sum(b))%2==(n*m-1)%2
    assert check_walk(4,7,(1,3),(3,6),WALK)==28
    long_path = 'D'.join(('R' if i%2==0 else 'L')*49 for i in range(50))
    assert check_walk(50,50,(1,1),(50,1),long_path)==2500


if __name__=='__main__':
    verify_samples()
    boundaries()
    print('PASS: six official samples, both original source figures, constructive certificates and full-size boundaries.')
