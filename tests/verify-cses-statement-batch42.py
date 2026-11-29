"""Check raw official samples and independent algorithmic witnesses for CSES batch 42."""
from collections import deque
from hashlib import sha256
from html import unescape
import json
import os
from pathlib import Path
import random
import re

ROOT = Path(__file__).resolve().parents[1]
BATCH = json.loads((ROOT / 'audit/cses-statements/statement-patches-42.json').read_text())
SOURCE = Path(os.environ['CSES_BATCH42_SOURCE_DIR'])
MOD = 10**9 + 7


class Node:
    __slots__ = ('value', 'priority', 'left', 'right', 'size', 'total', 'rev')

    def __init__(self, value, priority):
        self.value, self.priority = value, priority
        self.size, self.total = 1, value
        self.left = self.right = None
        self.rev = False


def size(node):
    return node.size if node else 0


def total(node):
    return node.total if node else 0


def flip(node):
    if node:
        node.left, node.right = node.right, node.left
        node.rev = not node.rev


def push(node):
    if node.rev:
        flip(node.left)
        flip(node.right)
        node.rev = False


def update(node):
    node.size = 1 + size(node.left) + size(node.right)
    node.total = node.value + total(node.left) + total(node.right)
    return node


def join(left, right):
    if left is None or right is None:
        return left or right
    if left.priority > right.priority:
        push(left)
        left.right = join(left.right, right)
        return update(left)
    push(right)
    right.left = join(left, right.left)
    return update(right)


def split(node, length):
    if length == 0:
        return None, node
    if length == size(node):
        return node, None
    push(node)
    left_size = size(node.left)
    if length <= left_size:
        first, node.left = split(node.left, length)
        return first, update(node)
    node.right, second = split(node.right, length - left_size - 1)
    return update(node), second


def values(node):
    if node:
        push(node)
        yield from values(node.left)
        yield node.value
        yield from values(node.right)


def sequence_fast(initial, operations):
    own = random.Random(3)
    root = None
    for x in initial:
        root = join(root, Node(x, own.getrandbits(64)))
    answers = []
    for t, a, b in operations:
        prefix, tail = split(root, a - 1)
        part, suffix = split(tail, b - a + 1)
        if t == 1:
            flip(part)
        else:
            answers.append(total(part))
        root = join(join(prefix, part), suffix)
    return list(values(root)), answers


def sequence_direct(initial, operations):
    now, answers = list(initial), []
    for t, a, b in operations:
        part = now[a-1:b]
        if t == 1:
            now[a-1:b] = part[::-1]
        else:
            answers.append(sum(part))
    return now, answers


def necessary_fast(n, edges):
    neighbors = [[] for _ in range(n)]
    for u, v in edges:
        neighbors[u].append(v)
        neighbors[v].append(u)
    tin, low, parent = [-1]*n, [0]*n, [-1]*n
    tin[0] = 0
    time = 1
    root_children = 0
    bridges, cuts = set(), set()
    stack = [(0, iter(neighbors[0]))]
    while stack:
        u, children = stack[-1]
        v = next(children, None)
        if v is None:
            stack.pop()
            p = parent[u]
            if p != -1:
                if low[u] > tin[p]:
                    bridges.add(tuple(sorted((u, p))))
                if p != 0 and low[u] >= tin[p]:
                    cuts.add(p)
                low[p] = min(low[p], low[u])
        elif v == parent[u]:
            continue
        elif tin[v] >= 0:
            low[u] = min(low[u], tin[v])
        else:
            parent[v] = u
            if u == 0:
                root_children += 1
            tin[v] = low[v] = time
            time += 1
            stack.append((v, iter(neighbors[v])))
    assert time == n, 'necessary roads/cities guarantee a connected input'
    if root_children > 1:
        cuts.add(0)
    return bridges, cuts


def disconnected(n, edges, dropped_edge=None, dropped_vertex=None):
    adjacency = {i: set() for i in range(n) if i != dropped_vertex}
    for u, v in edges:
        if (u, v) != dropped_edge and dropped_vertex not in (u, v):
            adjacency[u].add(v)
            adjacency[v].add(u)
    queue = [next(iter(adjacency))]
    reached = set(queue)
    while queue:
        u = queue.pop()
        for v in adjacency[u] - reached:
            reached.add(v)
            queue.append(v)
    return len(reached) < len(adjacency)


def necessary_direct(n, edges):
    return (
        {edge for edge in edges if disconnected(n, edges, dropped_edge=edge)},
        {v for v in range(n) if disconnected(n, edges, dropped_vertex=v)},
    )


def euler_fast(n, edges):
    root = list(range(n))
    rank = [0]*n

    def find(v):
        while root[v] != v:
            root[v] = root[root[v]]
            v = root[v]
        return v

    free = 0
    for u, v in edges:
        u, v = find(u), find(v)
        if u == v:
            free += 1
        else:
            if rank[u] < rank[v]:
                u, v = v, u
            root[v] = u
            if rank[u] == rank[v]:
                rank[u] += 1
    return pow(2, free, MOD)


def euler_direct(edges):
    incident = [(1 << u) | (1 << v) for u, v in edges]
    answer = 0
    for mask in range(1 << len(edges)):
        odd = 0
        for i, bits in enumerate(incident):
            if (mask >> i) & 1:
                odd ^= bits
        answer += not odd
    return answer % MOD


def monster_fast(x, strengths, replacements):
    lines = deque([(x, 0)])

    def eval_at(line, s):
        return line[0]*s + line[1]

    for s, f in zip(strengths, replacements, strict=True):
        while len(lines) > 1 and eval_at(lines[0], s) >= eval_at(lines[1], s):
            lines.popleft()
        best = eval_at(lines[0], s)
        if lines[-1][0] == f:
            if lines[-1][1] <= best:
                continue
            lines.pop()
        while len(lines) > 1:
            (m1, b1), (m2, b2) = lines[-2], lines[-1]
            if (b2-b1)*(m2-f) < (best-b2)*(m1-m2):
                break
            lines.pop()
        lines.append((f, best))
    return best


def monster_direct(x, strengths, replacements):
    n = len(strengths)
    minimum, witnesses = float('inf'), []
    for mask in range(1 << (n-1)):
        chosen = [i for i in range(n-1) if mask >> i & 1] + [n-1]
        cost, f = 0, x
        for i in chosen:
            cost += f*strengths[i]
            f = replacements[i]
        if cost < minimum:
            minimum, witnesses = cost, []
        if cost == minimum:
            witnesses.append(chosen)
    return minimum, witnesses


def body_samples(document):
    return [block['text'] for block in document['sections'][4]['blocks'] if block['type']=='code']


def graph_input(raw):
    n, m, *rest = map(int, raw.split())
    edges = [tuple(sorted((a-1,b-1))) for a,b in zip(rest[::2],rest[1::2],strict=True)]
    assert len(edges) == m and len(set(edges)) == m and all(0 <= a < b < n for a,b in edges)
    return n, edges


def verify_primary():
    licensed = (SOURCE / '2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in licensed
    assert b'input from standard input and write output to standard output' in licensed
    for item in BATCH:
        ref = item['ref']
        raw = (SOURCE / (ref+'.html')).read_bytes()
        prov = item['statementProvenance']
        assert sha256(raw).hexdigest() == item['source_html_sha256'] == prov['sourceSha256']
        assert sha256(licensed).hexdigest() == prov['rightsReferenceSha256']
        html = raw.decode()
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        constraints_html = re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        published_constraints = re.findall(r'<span class="math math-inline">(.*?)</span>',constraints_html)
        clean = lambda math: re.sub(r'\s+','',unescape(math)).replace(r'\dots',r'\cdots')
        actual = [unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(actual) == 2
        for document in (item['statement'],item['statement']['translations']['en']):
            assert body_samples(document) == actual
            native_constraints = re.findall(r'\$([^$]+)\$',document['sections'][3]['blocks'][0]['text'])
            assert list(map(clean,published_constraints)) == list(map(clean,native_constraints)),ref
        ins, outs = actual
        if ref == '2073':
            line, string, *commands = ins.splitlines()
            n,m = map(int,line.split())
            assert n == len(string) and m == len(commands)
            operations = [(1,*map(int, command.split())) for command in commands]
            nums = list(map(ord,string))
            assert sequence_fast(nums,operations) == sequence_direct(nums,operations)
            assert ''.join(map(chr,sequence_direct(nums,operations)[0]))+'\n' == outs
        elif ref == '2074':
            line, string, *commands = ins.splitlines()
            n,m = map(int,line.split())
            nums = list(map(int,string.split()))
            assert n == len(nums) and m == len(commands)
            operations = [tuple(map(int, command.split())) for command in commands]
            result = sequence_direct(nums,operations)
            assert sequence_fast(nums,operations) == result
            assert result[1] == list(map(int,outs.split()))
        elif ref in ('2076','2077'):
            n, edges = graph_input(ins)
            bridge, cut = necessary_direct(n,edges)
            assert necessary_fast(n,edges) == (bridge, cut)
            count,*answer = map(int,outs.split())
            if ref == '2076':
                assert count == len(bridge) and len(answer) == 2*count
                assert {tuple(sorted((a-1,b-1))) for a,b in zip(answer[::2],answer[1::2],strict=True)} == bridge
            else:
                assert count == len(cut) == len(answer)
                assert {a-1 for a in answer} == cut
        elif ref == '2078':
            n, edges = graph_input(ins)
            assert euler_fast(n,edges) == euler_direct(edges) == int(outs) == 2
        elif ref == '2084':
            (n,x), s, f = (list(map(int,l.split())) for l in ins.splitlines())
            assert len(s) == len(f) == n
            optimum, witnesses = monster_direct(x,s,f)
            assert optimum == int(outs) == monster_fast(x,s,f)
            assert [2,4] in witnesses
        else:
            raise AssertionError(ref)
        print('PASS official IDs, SHA-256, sample bytes, and output/witness:',ref)


def verify_generated():
    rng = random.Random(207320742084)
    for _ in range(150):
        n = rng.randint(1,25)
        nums = [rng.randrange(26) for _ in range(n)]
        commands = []
        for _ in range(rng.randint(1,30)):
            a = rng.randint(1,n)
            commands.append((1,a,rng.randint(a,n)))
        assert sequence_fast(nums,commands) == sequence_direct(nums,commands)
        nums = [rng.choice([0,10**9,rng.randrange(10**9)]) for _ in range(n)]
        commands = [(rng.randint(1,2),a,rng.randint(a,n)) for _,a,_ in commands]
        assert sequence_fast(nums,commands) == sequence_direct(nums,commands)

        n = rng.randint(2,12)
        roads = {(rng.randrange(v),v) for v in range(1,n)}
        roads |= {(u,v) for v in range(1,n) for u in range(v) if rng.random() < 0.25}
        fast = necessary_fast(n,sorted(roads))
        direct = necessary_direct(n,sorted(roads))
        assert fast[0] == direct[0]
        assert fast[1] == direct[1]

        n = rng.randint(1,8)
        edges = [(u,v) for v in range(n) for u in range(v)]
        edges = rng.sample(edges,rng.randint(0,min(len(edges),12)))
        assert euler_fast(n,edges) == euler_direct(edges)

        n = rng.randint(1,10)
        x = rng.randint(1,40)
        s = sorted(rng.randint(1,30) for _ in range(n))
        f = sorted((rng.randint(1,x) for _ in range(n)),reverse=True)
        assert monster_fast(x,s,f) == monster_direct(x,s,f)[0],(x,s,f)


def verify_boundaries():
    assert sequence_direct([1,2,3],[(1,1,2),(1,2,3)])[0] == [2,3,1]
    assert sequence_direct([1,2,3],[(1,2,3),(1,1,2)])[0] == [3,1,2]
    N = 200_000
    regular = [i%26 for i in range(N)]
    assert sequence_fast(regular,[(1,1,N)]*N) == (regular,[])
    huge = [10**9]*N
    result, answers = sequence_fast(huge,[(1,2,N-1),(2,1,N)]*50_000)
    assert result == huge and answers == [2*10**14]*50_000
    assert necessary_fast(2,[(0,1)]) == ({(0,1)},set())
    G = 100_000
    chain = [(i,i+1) for i in range(G-1)]
    assert necessary_fast(G,chain) == (set(chain),set(range(1,G-1)))
    ring = chain+[(G-1,0)]
    dense = ring+[(i,(i+2)%G) for i in range(G)]
    assert len(dense) == 2*10**5
    assert necessary_fast(G,dense) == (set(),set())
    assert euler_fast(G,dense) == pow(2,100_001,MOD)
    assert euler_fast(G,[]) == 1
    independent_triangles = [(0,1),(1,2),(0,2),(3,4),(4,5),(3,5)]
    assert euler_fast(7,independent_triangles) == euler_direct(independent_triangles) == 4
    assert monster_fast(10**6,[10**6]*N,[10**6]*N) == 10**12
    assert monster_fast(50,[2],[1]) == 100  # replacement arrives only after this fight
    assert monster_fast(50,[2,100],[1,1]) == 200


if __name__ == '__main__':
    verify_primary()
    verify_generated()
    verify_boundaries()
    print('PASS 6 literal primary cases, 900 seeded differential checks, and maximum dimensions, order, modulo and 64-bit boundaries.')
