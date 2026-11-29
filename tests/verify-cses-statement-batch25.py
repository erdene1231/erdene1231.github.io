"""Verify sample bytes and operation semantics independently of both adaptations."""
from hashlib import sha256
from html import unescape
from itertools import accumulate
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-25.json').read_text())
IDS = ('cses-1739','cses-1735','cses-1736','cses-1737','cses-2184','cses-1674')
LIMIT = 200_000


def forest_scan(grid, ops):
    forest = [list(row) for row in grid]
    out = []
    for kind,y,x,*last in ops:
        if kind == 1:
            forest[y-1][x-1] = '*' if forest[y-1][x-1]=='.' else '.'
        else:
            y2,x2 = last
            out.append(sum(row[x-1:x2].count('*') for row in forest[y-1:y2]))
    return out


def forest_fenwick(grid, ops):
    n = len(grid)
    # Build linear-time using the block sum represented by each Fenwick entry.
    prefix = [[0]*(n+1)]
    for row in grid:
        prefix.append([a+b for a,b in zip(prefix[-1],accumulate((c=='*' for c in row),initial=0))])
    fen = [[0]*(n+1)]
    for i in range(1,n+1):
        row,prev = prefix[i],prefix[i-(i&-i)]
        fen.append([0]+[row[j]-prev[j]-row[j-(j&-j)]+prev[j-(j&-j)] for j in range(1,n+1)])
    forest = [[c=='*' for c in row] for row in grid]
    out = []

    def search(y,x):
        total = 0
        while y:
            j = x
            while j:
                total += fen[y][j]
                j -= j & -j
            y -= y & -y
        return total

    for kind,y,x,*last in ops:
        if kind == 1:
            delta = -1 if forest[y-1][x-1] else 1
            forest[y-1][x-1] = not forest[y-1][x-1]
            while y<=n:
                j = x
                while j<=n:
                    fen[y][j] += delta
                    j += j & -j
                y += y & -y
        else:
            y2,x2 = last
            out.append(search(y2,x2)-search(y-1,x2)-search(y2,x-1)+search(y-1,x-1))
    return out


def updates_scan(initial, ops):
    a = initial.copy()
    out = []
    for kind,l,r,*amount in ops:
        if kind == 3:
            out.append(sum(a[l-1:r]))
        else:
            x,=amount
            for i in range(l-1,r):
                a[i] = x if kind==2 else a[i]+x
    return out


def polynomial_scan(initial, ops):
    a = initial.copy()
    out = []
    for kind,l,r in ops:
        if kind == 2:
            out.append(sum(a[l-1:r]))
        else:
            for i,k in enumerate(range(l-1,r),1):
                a[k] += i
    return out


class AffineTree:
    """Apply old*scale + m*i + b on each covered inclusive coordinate i."""
    def __init__(self, initial):
        self.n = len(initial)
        self.tree = [0]*(4*self.n)
        self.pending = [(1,0,0)]*(4*self.n)

        def init(p,l,r):
            if l==r:
                self.tree[p] = initial[l-1]
            else:
                mid = (l+r)//2
                self.tree[p] = init(2*p,l,mid)+init(2*p+1,mid+1,r)
            return self.tree[p]

        init(1,1,self.n)

    def apply(self,p,l,r,scale,m,b):
        size = r-l+1
        self.tree[p] = self.tree[p]*scale + m*((l+r)*size//2) + b*size
        a,c,d = self.pending[p]
        self.pending[p] = (a*scale,c*scale+m,d*scale+b)

    def fold(self,a,b,tag=None):
        def visit(p,l,r):
            if r<a or b<l:
                return 0
            if a<=l and r<=b:
                if tag is not None:
                    self.apply(p,l,r,*tag)
                return self.tree[p]
            mid = (l+r)//2
            lazy = self.pending[p]
            if lazy!=(1,0,0):
                self.apply(2*p,l,mid,*lazy)
                self.apply(2*p+1,mid+1,r,*lazy)
                self.pending[p] = (1,0,0)
            ans = visit(2*p,l,mid)+visit(2*p+1,mid+1,r)
            if tag is not None:
                self.tree[p] = self.tree[2*p]+self.tree[2*p+1]
            return ans
        return visit(1,1,self.n)


def updates_tree(initial,ops):
    tree = AffineTree(initial)
    result = []
    for kind,l,r,*amount in ops:
        if kind==3:
            result.append(tree.fold(l,r))
        else:
            tree.fold(l,r,(int(kind==1),0,amount[0]))
    return result


def polynomial_tree(initial,ops):
    tree = AffineTree(initial)
    result = []
    for kind,l,r in ops:
        if kind==2:
            result.append(tree.fold(l,r))
        else:
            tree.fold(l,r,(1,1,1-l))
    return result


def copies_scan(initial,ops):
    versions = [initial.copy()]
    out = []
    for kind,k,*rest in ops:
        a = versions[k-1]
        if kind==1:
            pos,x = rest
            a[pos-1] = x
        elif kind==2:
            l,r = rest
            out.append(sum(a[l-1:r]))
        else:
            versions.append(a.copy())
    return out


def copies_persistent(initial,ops):
    n = len(initial)

    def branch(a,b):
        return (a[0]+b[0],a,b)

    def create(l,r):
        if l==r:
            return (initial[l-1],)
        mid = (l+r)//2
        return branch(create(l,mid),create(mid+1,r))

    def replace(node,l,r,pos,x):
        if l==r:
            return (x,)
        _,a,b = node
        mid = (l+r)//2
        if pos<=mid:
            return branch(replace(a,l,mid,pos,x),b)
        return branch(a,replace(b,mid+1,r,pos,x))

    def sum_range(node,l,r,a,b):
        if r<a or b<l:
            return 0
        if a<=l and r<=b:
            return node[0]
        mid = (l+r)//2
        return sum_range(node[1],l,mid,a,b) + sum_range(node[2],mid+1,r,a,b)

    roots = [create(1,n)]
    out = []
    for kind,k,*rest in ops:
        head = roots[k-1]
        if kind==1:
            roots[k-1] = replace(head,1,n,*rest)
        elif kind==2:
            out.append(sum_range(head,1,n,*rest))
        else:
            roots.append(head)
    return out


def coins_subsets(coins,ops):
    result = []
    for l,r in ops:
        sums = {0}
        for c in coins[l-1:r]:
            sums |= {x+c for x in sums}
        target = 1
        while target in sums:
            target += 1
        result.append(target)
    return result


def coins_greedy(coins,ops):
    result = []
    for l,r in ops:
        target = 1
        for c in sorted(coins[l-1:r]):
            if c>target:
                break
            target += c
        result.append(target)
    return result


def staff_ancestors(supervisors):
    counts = [0]*(len(supervisors)+1)
    for i in range(1,len(counts)):
        p = supervisors[i-1]-1
        while p>0:
            counts[p] += 1
            p = supervisors[p-1]-1
        counts[0] += 1
    return counts


def staff_postorder(supervisors):
    children = [[] for _ in range(len(supervisors)+1)]
    for child,parent in enumerate(supervisors,1):
        children[parent-1].append(child)
    order = [0]
    for boss in order:
        order.extend(children[boss])
    counts = [0]*len(children)
    for boss in reversed(order):
        counts[boss] = sum(1+counts[child] for child in children[boss])
    return counts


IMPLEMENTATIONS = (
    (forest_scan,forest_fenwick),(updates_scan,updates_tree),(polynomial_scan,polynomial_tree),
    (copies_scan,copies_persistent),(coins_subsets,coins_greedy),(staff_ancestors,staff_postorder),
)


def parse_sample(pid,sample):
    h,*lines = sample.splitlines()
    if pid=='cses-1674':
        parents = list(map(int,' '.join(lines).split()))
        assert len(parents)==int(h)-1
        return (parents,)
    n,q = map(int,h.split())
    k = n if pid=='cses-1739' else 1
    initial = lines[:k] if pid=='cses-1739' else list(map(int,lines[0].split()))
    ops = [tuple(map(int,line.split())) for line in lines[k:]]
    assert len(initial)==n and len(ops)==q
    lengths = {
        'cses-1739': lambda cmd:{1:3,2:5}.get(cmd[0]),
        'cses-1735': lambda cmd:{1:4,2:4,3:3}.get(cmd[0]),
        'cses-1736': lambda cmd:3 if cmd[0] in (1,2) else None,
        'cses-1737': lambda cmd:{1:4,2:4,3:2}.get(cmd[0]),
        'cses-2184': lambda cmd:2,
    }
    assert all(len(op)==lengths[pid](op) for op in ops)
    return (initial,ops)


def samples(doc):
    return tuple(block['text'] for block in doc['sections'][4]['blocks'] if block['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    evidence = environ.get('CSES_BATCH25_SOURCE_DIR')
    for patch,(first,second) in zip(PATCHES,IMPLEMENTATIONS):
        doc = patch['statement']
        prov = patch['statementProvenance']
        raw_input,raw_output = samples(doc)
        assert (raw_input,raw_output)==samples(doc['translations']['en'])
        if evidence:
            base = Path(evidence)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(patch['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==patch['source_html_sha256']
            assert (raw_input,raw_output)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        parsed = parse_sample(patch['id'],raw_input)
        expected = list(map(int,raw_output.split()))
        assert first(*parsed)==expected==second(*parsed),(patch['id'],expected)
        print(patch['id'],expected)


def boundaries():
    # A non-symmetric rectangle plus the twice-toggled cell distinguishes axes
    # and toggling from merely adding a tree.
    assert forest_scan(['*..','...','...'],[(2,1,1,1,3),(1,1,2),(2,1,1,1,3),(2,1,1,3,1),(1,1,2),(2,1,2,1,2)])==[1,2,1,0]
    assert forest_fenwick(['*'*1000]*1000,[(2,1,1,1000,1000),(1,1000,1000),(2,1000,999,1000,1000),(1,1000,1000),(2,1000,1000,1000,1000)])==[1_000_000,1,1]

    # Alternating overlapping assign/add updates exercises both composition orders.
    operations = [(1,1,3,1),(2,2,3,7),(1,3,4,2),(3,1,4),(2,4,4,3),(3,3,4)]
    assert updates_scan([1,2,3,4],operations)==updates_tree([1,2,3,4],operations)==[24,12]
    assert updates_tree([10**6]*LIMIT,[(1,1,LIMIT,10**6)]*(LIMIT-1)+[(3,1,LIMIT)])==[40_000_000_000_000_000]

    # Reset the affine increment to 1 at each left endpoint, including a=b.
    operations = [(1,2,3),(1,3,4),(1,4,4),(2,1,1),(2,2,2),(2,3,4),(2,1,4)]
    assert polynomial_scan([1]*4,operations)==polynomial_tree([1]*4,operations)==[1,2,8,11]
    assert polynomial_tree([10**6]*LIMIT,[(1,1,LIMIT)]*(LIMIT-1)+[(2,1,LIMIT)])==[4_000_199_999_900_000]

    # Copy 1 into 2; edit 1; copy 2 into 3; edit 2; copy edited 2 into 4.
    # Mutating the source and copy in both directions must not alter the other.
    copy_ops = [(3,1),(1,1,1,7),(3,2),(1,2,2,10),(3,2),(1,4,1,6),
                (2,1,1,2),(2,2,1,2),(2,3,1,2),(2,4,1,2),(2,3,2,2)]
    assert copies_scan([2,3],copy_ops)==copies_persistent([2,3],copy_ops)==[10,12,5,16,3]
    assert copies_persistent([10**9]*LIMIT,[(3,1)]*(LIMIT-2)+[(1,1,LIMIT,1),(2,LIMIT-1,1,LIMIT)])==[200_000_000_000_000]

    # Same values at different indices are separate coins; range gaps and
    # single-use behavior matter more than the sum or the order of values.
    coin_cases = [(2,4),(3,3),(1,5),(1,1),(2,4)]
    assert coins_subsets([9,1,2,2,10],coin_cases)==coins_greedy([9,1,2,2,10],coin_cases)==[6,1,6,1,6]
    rich = [1<<i for i in range(30)]+[10**9]*(LIMIT-30)
    assert coins_greedy(rich,[(1,LIMIT)])==[200_000_000_000_000-30*10**9+2**30]

    # A boss need not have a smaller identifier than their subordinate.
    assert staff_ancestors([3,1,2,3])==staff_postorder([3,1,2,3])==[4,1,3,0,0]
    assert staff_postorder([])==[0]
    assert staff_postorder(list(range(3,LIMIT+1))+[1])==[LIMIT-1]+list(range(LIMIT-1))


def differential():
    rng = Random(1737)
    for _ in range(140):
        n = rng.randint(1,11)
        q = rng.randint(1,28)
        values = rng.choices((1,2,3,7,10,100),k=n)
        grid = [''.join(rng.choices('.*',k=n)) for _ in range(n)]
        forest,updates,poly,copies,coins = [],[],[],[],[]
        versions = 1
        for _ in range(q):
            l,r = sorted(rng.choices(range(1,n+1),k=2))
            y,z = sorted(rng.choices(range(1,n+1),k=2))
            forest.append((1,y,l) if rng.random()<.5 else (2,y,l,z,r))
            kind = rng.randint(1,3)
            updates.append((kind,l,r,rng.randint(1,40)) if kind!=3 else (3,l,r))
            poly.append((rng.randint(1,2),l,r))
            kind = rng.randint(1,3)
            k = rng.randint(1,versions)
            copies.append((1,k,l,rng.randint(1,40)) if kind==1 else (2,k,l,r) if kind==2 else (3,k))
            versions += kind==3
            coins.append((l,r))
        employees = list(range(2,n+1))
        rng.shuffle(employees)
        parents = [0]*(n-1)
        potential = [1]
        for worker in employees:
            parents[worker-2] = rng.choice(potential)
            potential.append(worker)
        items = [(grid,forest),(values,updates),(values,poly),(values,copies),(values,coins),(parents,)]
        for (scan,fast),args in zip(IMPLEMENTATIONS,items):
            assert scan(*args)==fast(*args),(fast.__name__,args)


if __name__=='__main__':
    verify_samples()
    boundaries()
    differential()
    print('PASS: six exact samples, 840 differential streams, copy independence, and maximum bounds.')
