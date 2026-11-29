"""Independent alignment, connectivity, flow and witness checks for batch 44."""
from collections import Counter, deque
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import combinations, permutations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-44.json').read_text())
IDS = ('cses-2113','cses-2101','cses-2133','cses-2121','cses-2129','cses-2130')
INF = 10**18


def signal_scan(a,b):
    return [sum(a[x]*v for j,v in enumerate(b) if 0<=(x:=l+j)<len(a)) for l in range(1-len(b),len(a))]


def signal_packed(a,b):
    width = ((min(len(a),len(b))*max(a)*max(b)).bit_length()+7)//8
    src = int.from_bytes(b''.join(v.to_bytes(width,'little') for v in a),'little')
    mask = int.from_bytes(b''.join(v.to_bytes(width,'little') for v in reversed(b)),'little')
    raw = (src*mask).to_bytes(width*(len(a)+len(b)-1),'little')
    return [int.from_bytes(raw[i:i+width],'little') for i in range(0,len(raw),width)]


def adjacency(n,edges):
    adj = [[] for _ in range(n+1)]
    for a,b in edges:
        adj[a].append(b)
        adj[b].append(a)
    return adj


def connected(adj,a,b):
    found = {a}
    queue = [a]
    for v in queue:
        if v==b:
            return True
        for w in adj[v]:
            if w not in found:
                found.add(w)
                queue.append(w)
    return False


def roads_scan(n,edges,asks):
    return [next((i for i in range(len(edges)+1) if connected(adjacency(n,edges[:i]),a,b)),-1) for a,b in asks]


def roads_forest(n,edges,asks):
    parent = list(range(n+1))
    size = [1]*(n+1)
    forest = [[] for _ in parent]

    def root(v):
        while parent[v]!=v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    for day,(a,b) in enumerate(edges,1):
        p,q = root(a),root(b)
        if p==q:
            continue
        if size[p]<size[q]:
            p,q = q,p
        parent[q] = p
        size[p] += size[q]
        forest[a].append((b,day))
        forest[b].append((a,day))

    roots = [root(v) for v in range(n+1)]
    ancestors = [[0]*(n+1)]
    delays = [[0]*(n+1)]
    depths = [0]*(n+1)
    for v in range(1,n+1):
        if roots[v]!=v:
            continue
        ancestors[0][v] = v
        walk = [v]
        for u in walk:
            for w,d in forest[u]:
                if w==ancestors[0][u]:
                    continue
                ancestors[0][w] = u
                delays[0][w] = d
                depths[w] = depths[u]+1
                walk.append(w)
    height = max(depths).bit_length()
    for _ in range(1,height):
        p,d = ancestors[-1],delays[-1]
        ancestors.append([p[p[v]] for v in range(n+1)])
        delays.append([max(d[v],d[p[v]]) for v in range(n+1)])
    out = []
    for a,b in asks:
        if roots[a]!=roots[b]:
            out.append(-1)
            continue
        if depths[a]<depths[b]:
            a,b = b,a
        maximum = 0
        diff = depths[a]-depths[b]
        for i in range(diff.bit_length()):
            if (diff>>i)&1:
                maximum = max(maximum,delays[i][a])
                a = ancestors[i][a]
        if a!=b:
            for i in range(height-1,-1,-1):
                if ancestors[i][a]!=ancestors[i][b]:
                    maximum = max(maximum,delays[i][a],delays[i][b])
                    a,b = ancestors[i][a],ancestors[i][b]
            maximum = max(maximum,delays[0][a],delays[0][b])
        out.append(maximum)
    return out


def dynamic_scan(n,edges,events):
    graph = {tuple(sorted(edge)) for edge in edges}
    out = []
    for i in range(len(events)+1):
        if i:
            t,a,b = events[i-1]
            pair = tuple(sorted((a,b)))
            if t==1:
                assert pair not in graph
                graph.add(pair)
            else:
                graph.remove(pair)
        rows = adjacency(n,graph)
        seen = set()
        count = 0
        for v in range(1,n+1):
            if v in seen:
                continue
            count += 1
            seen.add(v)
            work = [v]
            for u in work:
                for w in rows[u]:
                    if w not in seen:
                        work.append(w)
                        seen.add(w)
        out.append(count)
    return out


def dynamic_rollback(n,edges,events):
    length = len(events)+1
    leaves = 1<<(length-1).bit_length()
    tree = [[] for _ in range(2*leaves)]

    def register(l,r,edge):
        l,r = l+leaves,r+leaves
        while l<r:
            if l%2:
                tree[l].append(edge)
                l += 1
            if r%2:
                r -= 1
                tree[r].append(edge)
            l,r = l//2,r//2

    start = {tuple(sorted(edge)):0 for edge in edges}
    for tick,(t,a,b) in enumerate(events,1):
        edge = tuple(sorted((a,b)))
        if t==1:
            assert edge not in start
            start[edge] = tick
        else:
            register(start.pop(edge),tick,edge)
    for edge,t in start.items():
        register(t,length,edge)

    parent = list(range(n+1))
    size = [1]*(n+1)
    history = []
    out = []

    def root(v):
        while parent[v]!=v:
            v = parent[v]
        return v

    def walk(v):
        snapshot = len(history)
        for a,b in tree[v]:
            p,q = root(a),root(b)
            if p!=q:
                if size[p]<size[q]:
                    p,q = q,p
                history.append((p,q))
                parent[q] = p
                size[p] += size[q]
        if v<leaves:
            walk(2*v)
            walk(2*v+1)
        elif v-leaves<length:
            out.append(n-len(history))
        while len(history)>snapshot:
            p,q = history.pop()
            size[p] -= size[q]
            parent[q] = q

    walk(1)
    return out


def paths_with_ids(n,arcs):
    adj = [[] for _ in range(n+1)]
    for i,(a,b,_,_) in enumerate(arcs):
        adj[a].append((b,i))
    paths = []

    def visit(u,used,source):
        if u==n:
            paths.append(source)
            return
        for v,i in adj[u]:
            if v not in used:
                visit(v,used|{v},source+(i,))

    visit(1,{1},())
    return paths


def costs_scan(n,arcs,k):
    paths = paths_with_ids(n,arcs)
    costs = [sum(arcs[e][3] for e in path) for path in paths]

    @cache
    def visit(rem,limits,low):
        if rem==0:
            return 0
        best = INF
        for i in range(low,len(paths)):
            es = paths[i]
            if all(limits[e] for e in es):
                nex = list(limits)
                for e in es:
                    nex[e] -= 1
                best = min(best,costs[i]+visit(rem-1,tuple(nex),i))
        return best

    ans = visit(k,tuple(r for _,_,r,_ in arcs),0)
    return -1 if ans>=INF else ans


def min_cost_flow(n,arcs,k):
    adj = [[] for _ in range(n+1)]
    for a,b,r,c in arcs:
        if a!=b:
            forward,reverse = [b,r,c,len(adj[b])],[a,0,-c,len(adj[a])]
            adj[a].append(forward)
            adj[b].append(reverse)
    total = 0
    while k:
        distance = [INF]*(n+1)
        predecessor = [None]*(n+1)
        active = {1}
        queue = deque((1,))
        distance[1] = 0
        while queue:
            a = queue.popleft()
            active.remove(a)
            for i,(b,r,c,_) in enumerate(adj[a]):
                if r and distance[b]>distance[a]+c:
                    distance[b] = distance[a]+c
                    predecessor[b] = (a,i)
                    if b not in active:
                        active.add(b)
                        queue.append(b)
        if distance[n]==INF:
            return -1
        v = n
        steps = []
        delta = k
        while v!=1:
            a,i = predecessor[v]
            f = adj[a][i]
            delta = min(delta,f[1])
            steps.append((a,i))
            v = a
        for a,i in steps:
            f = adj[a][i]
            adj[f[0]][f[3]][1] += delta
            f[1] -= delta
        total += delta*distance[n]
        k -= delta
    return total


def assignment_scan(matrix):
    return min(sum(row[c] for row,c in zip(matrix,p)) for p in permutations(range(len(matrix))))


def assignment_hungarian(matrix):
    n = len(matrix)
    u,v,p,way = [0]*(n+1),[0]*(n+1),[0]*(n+1),[0]*(n+1)
    for i in range(1,n+1):
        p[0] = i
        j0 = 0
        low = [INF]*(n+1)
        used = [False]*(n+1)
        while True:
            used[j0] = True
            i0 = p[j0]
            delta,j1 = INF,0
            for j in range(1,n+1):
                if not used[j]:
                    cur = matrix[i0-1][j-1]-u[i0]-v[j]
                    if cur<low[j]:
                        low[j],way[j] = cur,j0
                    if low[j]<delta:
                        delta,j1 = low[j],j
            for j in range(n+1):
                if used[j]:
                    u[p[j]] += delta
                    v[j] -= delta
                else:
                    low[j] -= delta
            j0 = j1
            if p[j0]==0:
                break
        while j0:
            j1 = way[j0]
            p[j0] = p[j1]
            j0 = j1
    return -v[0],[(p[j],j) for j in range(1,n+1)]


def valid_assignment(matrix,witness):
    n = len(matrix)
    a,b = zip(*witness)
    assert len(witness)==n and sorted(a)==sorted(b)==list(range(1,n+1))
    return sum(matrix[i-1][j-1] for i,j in witness)


def valid_routes(n,edges,k,listed):
    assert len(listed)==k
    available = Counter(edges)
    cost = 0
    for route in listed:
        assert route[0]==1 and route[-1]==n
        for arc in zip(route,route[1:]):
            assert available[arc]>0,arc
            available[arc] -= 1
            cost += 1
    return cost


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH44_SOURCE_DIR')
    for p in PATCHES:
        doc,prov = p['statement'],p['statementProvenance']
        def samples(d):
            return tuple(b['text'] for b in d['sections'][4]['blocks'] if b['type']=='code')
        raw_in,raw_out = samples(doc)
        assert (raw_in,raw_out)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (raw_in,raw_out)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        parsed = [tuple(map(int,s.split())) for s in raw_in.splitlines()]
        header,*rows = parsed
        values = list(map(int,raw_out.split()))
        pid = p['id']
        if pid==IDS[0]:
            n,m = header
            a,b = rows
            assert len(a)==n and len(b)==m
            assert signal_scan(a,b)==signal_packed(a,b)==values and values[1]==2*1+3*3
        elif pid==IDS[1]:
            n,m,q = header
            assert len(rows)==m+q
            assert roads_scan(n,rows[:m],rows[m:])==roads_forest(n,rows[:m],rows[m:])==values
        elif pid==IDS[2]:
            n,m,k = header
            assert len(rows)==m+k
            assert dynamic_scan(n,rows[:m],rows[m:])==dynamic_rollback(n,rows[:m],rows[m:])==values
        elif pid==IDS[3]:
            n,m,k = header
            assert len(rows)==m
            assert costs_scan(n,rows,k)==min_cost_flow(n,rows,k)==values[0]==450+2*150
        elif pid==IDS[4]:
            n, = header
            assert len(rows)==n and len(values)==1+2*n
            assignments = list(zip(values[1::2],values[2::2]))
            optimum,witness = assignment_hungarian(rows)
            assert values[0]==optimum==assignment_scan(rows)==valid_assignment(rows,witness)==valid_assignment(rows,assignments)
        else:
            n,m,k = header
            assert len(rows)==m
            lines = raw_out.splitlines()
            chosen = [list(map(int,line.split())) for line in lines[2::2]]
            assert len(lines)==1+2*k and [len(route) for route in chosen]==list(map(int,lines[1::2]))
            assert sum(raw.endswith(' ') for raw in raw_in.splitlines())==2
            assert sum(raw.endswith(' ') for raw in lines)==2
            arcs = [(a,b,1,1) for a,b in rows]
            assert valid_routes(n,rows,k,chosen)==min_cost_flow(n,arcs,k)==costs_scan(n,arcs,k)==values[0]
        print(pid,values[0] if pid in IDS[3:] else values)


def differential():
    rng = Random(2130)
    for _ in range(140):
        a = rng.choices(range(1,101),k=rng.randint(1,8))
        b = rng.choices(range(1,101),k=rng.randint(1,8))
        assert signal_scan(a,b)==signal_packed(a,b)
        n = rng.randint(2,7)
        legal = list(combinations(range(1,n+1),2))
        roads = [tuple(rng.choices(range(1,n+1),k=2)) for _ in range(rng.randint(1,11))]
        asks = [(x,y) for x in range(1,n+1) for y in range(1,n+1)]
        assert roads_scan(n,roads,asks)==roads_forest(n,roads,asks)
        old = rng.sample(legal,rng.randint(1,len(legal)))
        es = set(old)
        events = []
        for _ in range(11):
            edge = rng.choice(legal)
            events.append((2 if edge in es else 1,*edge))
            es.symmetric_difference_update((edge,))
        assert dynamic_scan(n,old,events)==dynamic_rollback(n,old,events)
        p = [(x,y) for x in range(1,n+1) for y in range(1,n+1) if x!=y]
        p = rng.sample(p,rng.randint(1,min(len(p),10)))
        k = rng.randint(1,min(n-1,3))
        lines = [(x,y,rng.randint(1,3),rng.randint(1,13)) for x,y in p]
        assert costs_scan(n,lines,k)==min_cost_flow(n,lines,k)
        unit = [(x,y,1,1) for x,y in p]
        assert costs_scan(n,unit,k)==min_cost_flow(n,unit,k)
        matrix = [rng.choices(range(1,30),k=n) for _ in range(n)]
        minimum,witness = assignment_hungarian(matrix)
        assert minimum==assignment_scan(matrix)==valid_assignment(matrix,witness)
    print('PASS: 840 deterministic differential alignment, connectivity, flow and assignment cases.')


def boundaries():
    assert signal_packed([2],[5,7,11])==[22,14,10]
    assert signal_packed([1,5,9],[7])==[7,35,63]
    count = 200_000
    amp = [100]*count
    expected = [10_000*i for i in range(1,count+1)]
    assert signal_packed(amp,amp)==expected+expected[-2::-1]

    assert roads_forest(4,[(1,1),(2,3),(2,3)],[(4,4),(3,2),(1,2)])==[0,2,-1]
    roads = [(u,u+1) for u in range(1,count)]+[(1,count)]
    asks = [(1,v) for v in range(1,count+1)]
    assert roads_forest(count,roads,asks)==list(range(count))

    n = 100_000
    chain = [(i,i+1) for i in range(1,n)]+[(1,3)]
    events = [(2,n-1,n),(1,n,n-1)]*(n//2)
    assert dynamic_rollback(n,chain,events)==[1]+[2,1]*(n//2)
    assert dynamic_rollback(2,[(1,1)],[(2,1,1),(1,1,2)])==[2,2,1]

    # The cheapest first parcel occupies a shared bottleneck. The optimum
    # for two reverses its earlier allocation rather than paying a high price.
    arcs = [(1,2,1,1),(1,3,1,1),(2,4,1,1),(2,5,1,2),(3,4,1,2),(3,5,1,100),(4,6,1,1),(5,6,1,1)]
    assert costs_scan(6,arcs,2)==min_cost_flow(6,arcs,2)==8
    assert min_cost_flow(6,arcs,3)==-1
    assert min_cost_flow(2,[(2,1,2,1)],1)==-1
    assert min_cost_flow(2,[(1,2,1,1),(1,2,2,5)],3)==11
    n = 500
    lines = [(i,i+1,100,1000) for i in range(1,n)]
    lines += [(i,i-1,100,1000) for i in range(2,n+1)]+[(1,1,100,1),(n,n,100,1)]
    assert len(lines)==1000 and min_cost_flow(n,lines,100)==49_900_000

    assert assignment_hungarian([[7]])==(7,[(1,1)])
    for matrix in ([[5]*200]*200,[[1 if i==j else 1000 for j in range(200)] for i in range(200)]):
        cost,witness = assignment_hungarian(matrix)
        assert cost==valid_assignment(matrix,witness)==200*matrix[0][0]

    # Shared rooms are legal, shared directed arcs are not. The edge set
    # below supports exactly two routes, each touching the central room 4.
    shared_room = [(1,2),(1,3),(2,4),(3,4),(4,5),(4,6),(5,7),(6,7)]
    assert valid_routes(7,shared_room,2,[[1,2,4,5,7],[1,3,4,6,7]])==8
    unit = [(a,b,1,1) for a,b in shared_room]
    assert min_cost_flow(7,unit,2)==8 and min_cost_flow(7,unit,3)==-1
    many = [(1,n)]+[(a,b) for v in range(2,n) for a,b in ((1,v),(v,n))]+[(2,3),(3,4),(4,2)]
    assert len(many)==1000 and min_cost_flow(n,[(a,b,1,1) for a,b in many],n-1)==997


if __name__=='__main__':
    verify_samples()
    differential()
    boundaries()
    print('PASS: exact samples, capacities/cuts, optimal witnesses, chronological graph bounds and full sizes.')
