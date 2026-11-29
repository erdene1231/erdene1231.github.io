"""Independent examples, generated differential checks and size boundaries."""
from collections import deque
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
from itertools import combinations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH54_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-54.json').read_text())
IDS = ['1699', '1703', '1203', '3308', '3158', '3358']
assert [doc['ref'] for doc in DOCS] == IDS
rng = Random(137)


def source_samples(ref, doc):
    raw = (SRC/f'{ref}.html').read_bytes()
    assert sha256(raw).hexdigest() == doc['source_html_sha256'] == doc['statementProvenance']['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest() == doc['statementProvenance']['rightsReferenceSha256']
    statement = search(r'<div class="md">(.*?)</div>', raw.decode(), flags=DOTALL)[1]
    assert not search(r'<(?:img|svg)\b|/file/', statement)
    blocks = [unescape(s) for s in findall(r'<pre>(.*?)</pre>', statement, flags=DOTALL)]
    assert len(blocks) == (4 if ref=='3358' else 2)
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert blocks == [b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    for input_, output in zip(blocks[::2],blocks[1::2]):
        yield iter(int(t) for t in input_.split()), output.splitlines()


def connectivity_mask(n, edges):
    seen = [1<<u for u in range(n)]
    for a,b in edges:
        seen[a] |= 1<<b
    for b in range(n):
        for a in range(n):
            if seen[a]>>b&1:
                seen[a] |= seen[b]
    return seen


def fulfils(n, requests, flights):
    seen = connectivity_mask(n,flights)
    return all(seen[a]>>b&1 for a,b in requests)


def brute_flights(n, requests):
    possible = [(a,b) for a in range(n) for b in range(n) if a != b]
    for k in range(len(possible)+1):
        for chosen in combinations(possible,k):
            if fulfils(n,requests,chosen):
                return k


def flight_component_formula(n, requests):
    rev, adj = [[] for _ in range(n)], [[] for _ in range(n)]
    degree = [0]*n
    for a,b in requests:
        if a != b:
            adj[a].append(b)
            rev[b].append(a)
            degree[b] += 1
    q = deque(i for i,d in enumerate(degree) if not d)
    while q:
        for b in adj[q.popleft()]:
            degree[b] -= 1
            if not degree[b]:
                q.append(b)
    seen = [False]*n
    answer = 0
    for u in range(n):
        if seen[u]:
            continue
        seen[u] = True
        pending = [u]
        for v in pending:
            for w in adj[v]+rev[v]:
                if not seen[w]:
                    seen[w] = True
                    pending.append(w)
        answer += len(pending)-int(all(not degree[v] for v in pending))
    return answer


def adj_for(n, edges):
    adj = [[] for _ in range(n)]
    for a,b,w in edges:
        adj[a].append((b,w))
    return adj


def enumerate_routes(n, edges, optimum_only):
    adj = adj_for(n,edges)
    paths = []

    def visit(v, price, used):
        if v==n-1:
            paths.append((price,used))
        else:
            for u,w in adj[v]:
                if not used>>u&1:
                    visit(u,price+w,used|1<<u)
    visit(0,0,1)
    low = min(w for w,_ in paths)
    mask = (1<<n)-1
    for price,used in paths:
        if not optimum_only or price==low:
            mask &= used
    return [u for u in range(n) if mask>>u&1]


def critical_by_deletion(n, edges):
    adj = adj_for(n,edges)
    def reachable(forbidden):
        seen, todo = {0, forbidden}, [0]
        for v in todo:
            if v==n-1:
                return True
            for u,_ in adj[v]:
                if u not in seen:
                    seen.add(u)
                    todo.append(u)
        return False
    return [0]+[v for v in range(1,n-1) if not reachable(v)]+[n-1]


INF = 10**20


def dijkstra(adj, root=0):
    distances = [INF]*len(adj)
    distances[root] = 0
    q = [(0,root)]
    while q:
        d,v = heappop(q)
        if d != distances[v]:
            continue
        for u,w in adj[v]:
            if d+w < distances[u]:
                distances[u] = d+w
                heappush(q,(d+w,u))
    return distances


def visiting_by_counts(n, edges):
    adj = adj_for(n,edges)
    dist = dijkstra(adj)
    shortest = [[] for _ in range(n)]
    for a,b,w in edges:
        if dist[a]+w==dist[b]:
            shortest[a].append(b)
    ordered = sorted(range(n),key=dist.__getitem__)
    ways_from_start, ways_to_end = [0]*n,[0]*n
    ways_from_start[0] = 1
    for a in ordered:
        for b in shortest[a]:
            ways_from_start[b] += ways_from_start[a]
    ways_to_end[n-1] = 1
    for a in reversed(ordered):
        ways_to_end[a] += sum(ways_to_end[b] for b in shortest[a])
    total = ways_from_start[n-1]
    assert total>0
    return [v for v in range(n) if ways_from_start[v]*ways_to_end[v]==total]


def valid_colors(n, edges, colors, k):
    return len(colors)==n and all(1<=c<=k for c in colors) and all(colors[a]!=colors[b] for a,b in edges)


def enumerate_colors(n, edges):
    for k in range(1,n+1):
        for candidate in product(range(1,k+1),repeat=n):
            if valid_colors(n,edges,candidate,k):
                return k


def coloring(n, edges):
    adj = [set() for _ in range(n)]
    for a,b in edges:
        adj[a].add(b)
        adj[b].add(a)
    order = sorted(range(n),key=lambda a:-len(adj[a]))
    colors = [0]*n

    def paint(i, used, limit):
        if i==n:
            return True
        a = order[i]
        forbidden = {colors[b] for b in adj[a]}
        for c in range(1,min(used+1,limit)+1):
            if c not in forbidden:
                colors[a] = c
                if paint(i+1,max(c,used),limit):
                    return True
                colors[a] = 0
        return False

    for k in range(1,n+1):
        if paint(0,0,k):
            assert valid_colors(n,edges,colors,k)
            return k


def bus_cliques(n, companies):
    edges = [(a,b,price) for price,cities in companies
             for a in cities for b in cities if a != b]
    return dijkstra(adj_for(n,edges))


def bus_incidence(n, companies):
    adj = [[] for _ in range(n+len(companies))]
    for i,(price,cities) in enumerate(companies,n):
        for city in cities:
            adj[city].append((i,price))
            adj[i].append((city,0))
    return dijkstra(adj)[:n]


def valid_split(n, edges, paths):
    return (len(paths)==2 and sorted(sum(paths,[]))==list(range(n)) and
            all((a,b) in edges for path in paths for a,b in zip(path,path[1:])))


def topo(n, edges):
    adj = adj_for(n,[(a,b,0) for a,b in edges])
    degree = [0]*n
    for a,b in edges:
        degree[b] += 1
    q=deque(i for i,d in enumerate(degree) if not d)
    order=[]
    while q:
        v=q.popleft()
        order.append(v)
        for u,_ in adj[v]:
            degree[u]-=1
            if not degree[u]:
                q.append(u)
    assert len(order)==n
    return order


def brute_split(n, edges):
    order = topo(n,edges)
    for bits in range(1<<n):
        paths = [[],[]]
        for v in order:
            paths[bits>>v&1].append(v)
        if valid_split(n,edges,paths):
            return True
    return False


def matching_paths(n, edges):
    adj = adj_for(n,[(a,b,0) for a,b in edges])
    matching = [-1]*n
    def insert(v, seen):
        for u,_ in adj[v]:
            if u not in seen:
                seen.add(u)
                if matching[u]==-1 or insert(matching[u],seen):
                    matching[u] = v
                    return True
        return False
    size = sum(insert(v,set()) for v in range(n))
    if n-size>2:
        return []
    nxt = {a:b for b,a in enumerate(matching) if a!=-1}
    paths = []
    for v,a in enumerate(matching):
        if a==-1:
            path = [v]
            while path[-1] in nxt:
                path.append(nxt[path[-1]])
            paths.append(path)
    return paths+[[]]*(2-len(paths))


def unweighted(values, m):
    return {(next(values)-1,next(values)-1) for _ in range(m)}


for ref,doc in zip(IDS,DOCS):
    for data, result in source_samples(ref,doc):
        n,m = next(data),next(data)
        expected = ' '.join(result).split()
        if ref=='1699':
            requests = unweighted(data,m)
            witness = [(0,1),(1,2),(1,3),(2,0)]
            assert len(witness)==int(expected[0]) and fulfils(n,requests,witness)
            assert not fulfils(n,requests,witness[:-1])
            assert brute_flights(n,requests)==flight_component_formula(n,requests)==int(expected[0])
        elif ref in ('1703','1203'):
            edges = [(next(data)-1,next(data)-1,next(data) if ref=='1203' else 1) for _ in range(m)]
            answers = [v+1 for v in enumerate_routes(n,edges,ref=='1203')]
            other = visiting_by_counts(n,edges) if ref=='1203' else critical_by_deletion(n,edges)
            assert answers==[v+1 for v in other]
            assert [len(answers),*answers]==list(map(int,expected))
        elif ref=='3308':
            edges = unweighted(data,m)
            k,*colors = map(int,expected)
            assert valid_colors(n,edges,colors,k) and valid_colors(n,edges,[3-c for c in colors],k)
            assert enumerate_colors(n,edges)==coloring(n,edges)==k
        elif ref=='3158':
            tickets = [next(data) for _ in range(m)]
            companies = [(price,[next(data)-1 for _ in range(next(data))]) for price in tickets]
            assert bus_cliques(n,companies)==bus_incidence(n,companies)==list(map(int,expected))
        else:
            edges = unweighted(data,m)
            paths = matching_paths(n,edges)
            assert bool(paths)==brute_split(n,edges)==(result[0]=='YES')
            if paths:
                assert valid_split(n,edges,paths)
                assert len(result)==3
                exact = [list(map(int,line.split())) for line in result[1:]]
                assert all(path[0]==len(path)-1 for path in exact)
                assert valid_split(n,edges,[[v-1 for v in path[1:]] for path in exact])
            else:
                assert result==['NO']
        assert not list(data),ref

for _ in range(96):
    n = rng.randint(2,4)
    requests = {(a,b) for a in range(n) for b in range(n) if a!=b and rng.random()<.45}
    assert brute_flights(n,requests)==flight_component_formula(n,requests)

    n = rng.randint(2,7)
    edges = [(a,a+1,rng.randrange(1,8)) for a in range(n-1)]
    edges += [(a,b,rng.randrange(1,8)) for a in range(n) for b in range(n) if rng.random()<.3]
    assert critical_by_deletion(n,edges)==enumerate_routes(n,edges,False)
    assert visiting_by_counts(n,edges)==enumerate_routes(n,edges,True)

    simple = {edge for edge in combinations(range(n),2) if rng.random()<.55}
    assert enumerate_colors(n,simple)==coloring(n,simple)

    companies = [(rng.randrange(1,15),[a,a+1]) for a in range(n-1)]
    companies += [(rng.randrange(1,15),rng.sample(range(n),rng.randint(2,n))) for _ in range(n)]
    assert bus_cliques(n,companies)==bus_incidence(n,companies)

    labels = rng.sample(range(n),n)
    dag = {(labels[a],labels[b]) for a,b in combinations(range(n),2) if rng.random()<.45}
    paths = matching_paths(n,dag)
    assert bool(paths)==brute_split(n,dag)
    if paths:
        assert valid_split(n,dag,paths)

# There are two equally cheap routes via city 1 (zero-based), but one
# more expensive route skips it. A duplicate edge and a cycle do not make
# a city critical; mandatory cities are returned by numerical label.
ties = [(0,1,1),(0,1,1),(1,2,1),(2,4,2),(1,3,2),(3,4,1),
        (2,1,1),(0,4,5)]
assert visiting_by_counts(5,ties)==[0,1,4]
assert critical_by_deletion(5,ties)==[0,4]
assert visiting_by_counts(1,[(0,0,1)])==[0]

# Exact n/m limits, all endpoints of a near-1e14 shortest route, and
# every vertex required even though backward connections form cycles.
n = 100_000
path = [(a,a+1) for a in range(n-1)]
forward_extras = [(a,a+2) for a in range(n-2)]+[(0,3),(1,4),(2,5)]
assert len(set(path+forward_extras))==200_000
assert flight_component_formula(n,path+forward_extras)==n-1
assert flight_component_formula(n,path+forward_extras[:-1]+[(1,0)])==n
flights = path+[(b,a) for a,b in path]+[(2,0),(3,0)]
assert len(set(flights))==200_000
weights = [(a,b,10**9) for a,b in flights]
assert all(b<=a+1 for a,b in flights)  # no route can jump over any mandatory city
assert dijkstra(adj_for(n,weights))[-1]==99_999_000_000_000
assert visiting_by_counts(n,weights)==list(range(n))

complete = set(combinations(range(16),2))
assert len(complete)==120 and coloring(16,complete)==16
assert coloring(16,set())==1 and coloring(1,set())==1
assert coloring(5,{(0,1),(1,2),(2,3),(3,4),(4,0)})==3

companies = [(10**9,[a,b]) for a,b in path] + [(10**9,[0,1])]
assert len(companies)==100_000 and sum(map(lambda item:len(item[1]),companies))==200_000
assert bus_incidence(n,companies)==[a*10**9 for a in range(n)]
assert bus_incidence(n,[(10**9,list(range(n)))])==[0]+[10**9]*(n-1)

assert valid_split(2,set(),matching_paths(2,set()))
assert not matching_paths(3,set())
assert valid_split(4,{(0,1),(1,2),(2,3)},[[0,1,2,3],[]])
n=200_000
dag = {(a,a+delta) for delta in (1,2) for a in range(n-delta)}
dag.update((a,a+3) for a in range(500_000-len(dag)))
assert len(dag)==500_000 and valid_split(n,dag,[list(range(n)),[]])
without_first_three = {pair for pair in dag if pair[0]>=3}
assert {v for v in range(3)}.isdisjoint({b for _,b in without_first_three})
# These three isolated source vertices require three different starts.

print('PASS: seven official sample pairs, no source task-body figures, 576 differential checks and exact graph, incidence, 64-bit, empty path and tie boundaries.')
