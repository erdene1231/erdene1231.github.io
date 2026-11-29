"""Verify six CSES graph witnesses, optimality where required, and simultaneous monster moves."""
from collections import deque
from hashlib import sha256
from html import unescape
from itertools import combinations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-16.json').read_text())
DIRECTIONS = {'D': (1,0), 'U': (-1,0), 'L': (0,-1), 'R': (0,1)}


def distances(starts, neighbors):
    depths = {node:0 for node in starts}
    queue = deque(depths)
    while queue:
        u = queue.popleft()
        for v in neighbors(u):
            if v not in depths:
                depths[v] = depths[u]+1
                queue.append(v)
    return depths


def wave_distance(start, end, neighbors):
    reached = {start}
    for step in range(1_000_000):
        if end in reached:
            return step
        nxt = reached | {v for u in reached for v in neighbors(u)}
        if nxt == reached:
            return None
        reached = nxt
    raise AssertionError('unexpectedly large oracle input')


def graph_data(sample):
    header,*lines = sample.splitlines()
    n,m = map(int,header.split())
    edges = [tuple(map(int,line.split())) for line in lines]
    assert m == len(edges)
    assert all(1 <= a <= n and 1 <= b <= n and a != b for a,b in edges)
    assert len({frozenset(edge) for edge in edges}) == m
    return n, edges


def adjacencies(n, edges):
    adj = [[] for _ in range(n+1)]
    for a,b in edges:
        adj[a].append(b)
        adj[b].append(a)
    return adj


def components_dsu(n, edges):
    parent = list(range(n+1))
    rank = [0]*(n+1)
    count, cycle = n, False

    def root(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a,b in edges:
        a,b = root(a),root(b)
        if a == b:
            cycle = True
            continue
        if rank[a] < rank[b]:
            a,b = b,a
        parent[b] = a
        rank[a] += rank[a] == rank[b]
        count -= 1
    return count,cycle


def components_wave(n, neighbors):
    unseen = set(range(1,n+1))
    count = 0
    while unseen:
        reached = {min(unseen)}
        while True:
            nxt = reached | {v for u in reached for v in neighbors(u)}
            if reached == nxt:
                break
            reached = nxt
        unseen -= reached
        count += 1
    return count


def color_bfs(n, neighbors):
    color = {}
    for v in range(1,n+1):
        if v in color:
            continue
        color[v] = 1
        queue = deque([v])
        while queue:
            u = queue.popleft()
            for w in neighbors(u):
                if color.get(w) == color[u]:
                    return None
                if w not in color:
                    color[w] = 3-color[u]
                    queue.append(w)
    return [color[v] for v in range(1,n+1)]


def color_oracle(n, edges):
    return any(all(c[a-1] != c[b-1] for a,b in edges) for c in product((1,2),repeat=n))


def grid_data(sample):
    header,*grid = sample.splitlines()
    n,m = map(int,header.split())
    assert 1 <= n <= 1000 and 1 <= m <= 1000
    assert n == len(grid) and all(len(row)==m for row in grid)
    return grid


def locate(grid, marker):
    return [(i,j) for i,row in enumerate(grid) for j,c in enumerate(row) if c==marker]


def move(square, direction):
    i,j = square
    di,dj = DIRECTIONS[direction]
    return i+di,j+dj


def traversable(grid, square):
    i,j = square
    return 0 <= i < len(grid) and 0 <= j < len(grid[0]) and grid[i][j]!='#'


def adjacent(grid, square):
    return filter(lambda p:traversable(grid,p),(move(square,d) for d in DIRECTIONS))


def boundary(grid, square):
    i,j = square
    return i in (0,len(grid)-1) or j in (0,len(grid[0])-1)


def labyrinth(grid):
    a, = locate(grid,'A')
    b, = locate(grid,'B')
    return distances([a],lambda u:adjacent(grid,u)).get(b)


def walk(grid, start, path):
    yield start
    here = start
    for direction in path:
        here = move(here,direction)
        assert traversable(grid,here),(direction,here)
        yield here


def monsters_distance(grid, start, monsters, *, allow_tie=False):
    neighbors = lambda u:adjacent(grid,u)
    danger = distances(monsters,neighbors)
    queue = deque([(start,0)])
    seen = {start}
    inf = len(grid)*len(grid[0])+1
    while queue:
        u,t = queue.popleft()
        if boundary(grid,u):
            return t
        for v in neighbors(u):
            deadline = danger.get(v,inf)
            safe = t+1 <= deadline if allow_tie else t+1 < deadline
            if safe and v not in seen:
                seen.add(v)
                queue.append((v,t+1))
    return None


def monsters_oracle(grid, start, monsters):
    """Expand all possible synchronized monster positions, including waiting."""
    hazard, safe = set(monsters), {start}
    for t in range(len(grid)*len(grid[0])+1):
        if not safe:
            return None
        if any(boundary(grid,p) for p in safe):
            return t
        hazard |= {q for p in hazard for q in adjacent(grid,p)}
        safe = {q for p in safe for q in adjacent(grid,p)} - hazard
    return None


def monster_witness(grid, path):
    start, = locate(grid,'A')
    hazard = set(locate(grid,'M'))
    previous = None
    for t, here in enumerate(walk(grid,start,path)):
        if previous is not None:
            hazard |= {q for p in hazard for q in adjacent(grid,p)}
        assert here not in hazard,(path,t,here)
        previous = here
    assert len(path) <= len(grid)*len(grid[0]) and boundary(grid,here)
    return here


def exact_samples():
    source_path = environ.get('CSES_BATCH16_SOURCE_DIR')
    source = Path(source_path) if source_path else None
    notice_html = (source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice_html
    notes = []
    for item in PATCHES:
        ref = item['ref']
        payload = lambda doc:[p['text'] for p in doc['sections'][4]['blocks'] if p['type']=='code']
        sample,witness = payload(item['statement'])
        assert [sample,witness] == payload(item['statement']['translations']['en'])
        if source:
            original = (source/(ref+'.html')).read_bytes()
            assert sha256(original).hexdigest() == item['source_html_sha256'] == item['statementProvenance']['sourceSha256']
            assert sha256(notice_html).hexdigest() == item['statementProvenance']['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',original.decode(),DOTALL)] == [sample,witness]

        if ref == '1193':
            grid = grid_data(sample)
            start,=locate(grid,'A')
            goal,=locate(grid,'B')
            yes,k,path = witness.splitlines()
            steps = int(k)
            assert yes=='YES' and steps==len(path)==9
            assert list(walk(grid,start,path))[-1]==goal
            assert labyrinth(grid)==wave_distance(start,goal,lambda p:adjacent(grid,p))==steps
        elif ref == '1194':
            grid = grid_data(sample)
            yes,k,path = witness.splitlines()
            assert yes=='YES' and int(k)==len(path)==5
            end = monster_witness(grid,path)
            start,=locate(grid,'A')
            monsters=locate(grid,'M')
            assert end==(3,7)
            assert monsters_oracle(grid,start,monsters)==monsters_distance(grid,start,monsters)==5
        else:
            n,edges = graph_data(sample)
            adj = adjacencies(n,edges)
            neighbors = adj.__getitem__
            if ref == '1666':
                k,*pairs = witness.splitlines()
                new = [tuple(map(int,p.split())) for p in pairs]
                assert all(1 <= a <= n and 1 <= b <= n and a != b and b not in adj[a] for a,b in new)
                assert len({frozenset(e) for e in new})==len(new)
                assert len(new)==int(k)==components_dsu(n,edges)[0]-1==components_wave(n,neighbors)-1==1
                assert components_dsu(n,edges+new)[0]==1
            elif ref == '1667':
                k,route = witness.splitlines()
                path = list(map(int,route.split()))
                assert path[0]==1 and path[-1]==n and len(set(path))==len(path)
                assert all(b in adj[a] for a,b in zip(path,path[1:]))
                assert len(path)==int(k)==distances([1],neighbors)[n]+1==wave_distance(1,n,neighbors)+1==3
            elif ref == '1668':
                colors = list(map(int,witness.split()))
                assert len(colors)==n and set(colors) <= {1,2}
                assert all(colors[a-1]!=colors[b-1] for a,b in edges)
                assert color_oracle(n,edges) and color_bfs(n,neighbors) is not None
            else:
                assert ref=='1669'
                k,route = witness.splitlines()
                path = list(map(int,route.split()))
                assert len(path)==int(k)==4 and path[0]==path[-1]
                assert len(set(path[:-1]))==len(path)-1>=3
                assert all(b in adj[a] for a,b in zip(path,path[1:]))
                assert components_dsu(n,edges)[1]
        notes.append(ref)
    return notes


def differential():
    rng=Random(20261129)
    for _ in range(160):
        n = rng.randint(2,9)
        edges = [e for e in combinations(range(1,n+1),2) if rng.randrange(4)==0]
        neighbors = adjacencies(n,edges).__getitem__
        count,cycle = components_dsu(n,edges)
        assert count == components_wave(n,neighbors)
        assert cycle == (len(edges)>n-count)
        assert distances([1],neighbors).get(n) == wave_distance(1,n,neighbors)
        colors=color_bfs(n,neighbors)
        assert (colors is not None) == color_oracle(n,edges)
        if colors is not None:
            assert all(colors[a-1]!=colors[b-1] for a,b in edges)

        h,w=rng.randint(2,7),rng.randint(2,7)
        slots=[(i,j) for i in range(h) for j in range(w)]
        first,last = rng.sample(slots,2)
        rows=[['#' if rng.randrange(4)==0 else '.' for _ in range(w)] for _ in range(h)]
        rows[first[0]][first[1]],rows[last[0]][last[1]]='A','B'
        grid=[''.join(row) for row in rows]
        assert labyrinth(grid) == wave_distance(first,last,lambda p:adjacent(grid,p))
        for i,j in slots:
            if (i,j)!=first and rows[i][j]!='#' and rng.randrange(7)==0:
                rows[i][j]='M'
        mg=[''.join(row).replace('B','.') for row in rows]
        ms=locate(mg,'M')
        assert monsters_distance(mg,first,ms) == monsters_oracle(mg,first,ms)


def boundaries():
    # A and M both reach the only escape corridor at time 1. A tie is fatal.
    grid=['##.##','#A.M#','#####']
    start,=locate(grid,'A'); ms=locate(grid,'M')
    assert monsters_distance(grid,start,ms,allow_tie=True)==2
    assert monsters_distance(grid,start,ms) is None and monsters_oracle(grid,start,ms) is None
    try:
        monster_witness(grid,'RU')
    except AssertionError as exc:
        assert exc.args==(('RU',1,(1,2)),)
    else:
        raise AssertionError('an equal-time collision was accepted')
    assert monster_witness(['A'],'')==(0,0)
    assert monsters_distance(['...','.A.','...'],(1,1),[])==1
    assert monsters_distance(['###','#A#','###'],(1,1),[]) is None
    assert labyrinth(['AB'])==1 and labyrinth(['A#B']) is None
    assert labyrinth(['A'+'.'*998+'B']+['#'*1000]*999)==999
    assert color_bfs(3,adjacencies(3,[(1,2),(2,3),(1,3)]).__getitem__) is None
    assert color_bfs(5,adjacencies(5,[(1,2),(4,5)]).__getitem__) is not None
    n=100_000
    chain=[(i,i+1) for i in range(1,n)]
    assert components_dsu(n,chain)==(1,False)
    assert distances([1],adjacencies(n,chain).__getitem__)[n]+1==n
    assert components_dsu(n,chain+[(1,n)])==(1,True)


if __name__=='__main__':
    print('Official literal inputs and legal witnesses:',exact_samples())
    differential()
    boundaries()
    print('PASS: 960 differential checks, witness lengths/endpoints/non-repetition, two strict-time monster oracles, ties, boundary starts and upper sizes.')
