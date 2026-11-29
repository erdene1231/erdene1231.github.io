"""Independent checks of CSES batch 20 samples, Euler witnesses, and constructive bounds."""
from collections import Counter, deque
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import combinations, permutations, product
from json import loads
from math import prod
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-20.json').read_text())
MOD=10**9+7
KNIGHT_STEPS=tuple((a,b) for a in range(-2,3) for b in range(-2,3) if abs(a*b)==2)


def coin_walk_oracle(coins, edges):
    adj=[[] for _ in coins]
    for a,b in edges:
        adj[a-1].append(b-1)
    seen={(v,1<<v) for v in range(len(coins))}
    queue=deque(seen)
    best=0
    while queue:
        v,mask=queue.popleft()
        best=max(best,sum(w for i,w in enumerate(coins) if mask>>i&1))
        for b in adj[v]:
            item=(b,mask|1<<b)
            if item not in seen:
                seen.add(item)
                queue.append(item)
    return best


def coin_components(coins, edges):
    n=len(coins)
    reach=[1<<i for i in range(n)]
    for a,b in edges:
        reach[a-1]|=1<<(b-1)
    for v in range(n):
        for a in range(n):
            if reach[a]>>v&1:
                reach[a]|=reach[v]
    group=[]
    for a in range(n):
        group.append(min(b for b in range(n) if reach[a]>>b&1 and reach[b]>>a&1))
    weight={}
    for w,g in zip(coins,group):
        weight[g]=weight.get(g,0)+w
    dag={g:set() for g in weight}
    for a,b in edges:
        x,y=group[a-1],group[b-1]
        if x!=y:
            dag[x].add(y)

    @cache
    def collect(x):
        return weight[x]+max((collect(y) for y in dag[x]),default=0)

    return max(map(collect,dag))


def check_euler(path, edges, start, end, directed):
    def canon(a,b):
        return (a,b) if directed or a<b else (b,a)
    return bool(path) and len(path)==len(edges)+1 and path[0]==start and path[-1]==end and (
        Counter(canon(a,b) for a,b in zip(path,path[1:]))==Counter(canon(a,b) for a,b in edges))


def directed_or_undirected_euler(n, edges, start, end, directed):
    adj=[[] for _ in range(n+1)]
    incoming=[0]*(n+1)
    for i,(a,b) in enumerate(edges):
        adj[a].append((b,i))
        incoming[b]+=1
        if not directed:
            adj[b].append((a,i))
    if directed:
        if any(len(adj[u])-incoming[u]!=(u==start)-(u==end) for u in range(1,n+1)):
            return None
    elif any(len(adj[u])%2!=((u==start)^(u==end)) for u in range(1,n+1)):
        return None
    used=[False]*len(edges)
    stack=[start]
    reversed_route=[]
    while stack:
        v=stack[-1]
        if not adj[v]:
            reversed_route.append(stack.pop())
            continue
        w,i=adj[v].pop()
        if not used[i]:
            used[i]=True
            stack.append(w)
    result=reversed_route[::-1]
    return result if result[-1]==end and len(result)==len(edges)+1 else None


def euler_brute(edges, start, end, directed):
    full=(1<<len(edges))-1

    @cache
    def walk(v,used):
        if used==full:
            return (v,) if v==end else None
        for i,(a,b) in enumerate(edges):
            if used>>i&1:
                continue
            w=b if v==a else a if not directed and v==b else None
            if w is not None:
                rest=walk(w,used|1<<i)
                if rest is not None:
                    return (v,)+rest
        return None

    return walk(start,0)


def debruijn(n):
    bits=n-1
    mask=(1<<bits)-1
    remaining=[2]*(1<<bits)
    route=[(0,None)]
    suffix=[]
    while route:
        v,b=route[-1]
        if remaining[v]:
            remaining[v]-=1
            next_bit=remaining[v]
            route.append((((v<<1)|next_bit)&mask,next_bit))
        else:
            route.pop()
            if b is not None:
                suffix.append(str(b))
    return '0'*bits+''.join(reversed(suffix))


def valid_debruijn(n, sequence):
    if len(sequence)!=(1<<n)+n-1 or set(sequence)!={'0','1'}:
        return False
    return len({sequence[i:i+n] for i in range(len(sequence)-n+1)})==(1<<n)


def minimum_small_debruijn(n):
    universe={''.join(b) for b in product('01',repeat=n)}
    for length in range(n,(1<<n)+n+1):
        for b in product('01',repeat=length):
            text=''.join(b)
            if {text[i:i+n] for i in range(length-n+1)}==universe:
                return length
    raise AssertionError('missing binary string')


def hamiltonian(n, edges):
    adj=[Counter() for _ in range(n+1)]
    for a,b in edges:
        adj[a][b]+=1
    full=(1<<n)-1

    @cache
    def ways(u,visited):
        if u==n:
            return int(visited==full)
        return sum(frequency*ways(v,visited|1<<(v-1)) for v,frequency in adj[u].items()
                   if not visited>>(v-1)&1)%MOD

    return ways(1,1)


def hamiltonian_oracle(n, edges):
    counts=Counter(edges)
    result=0
    for p in permutations(range(2,n)):
        route=(1,*p,n)
        result+=prod(counts[e] for e in zip(route,route[1:]))
    return result%MOD


def knight_neighbors(square):
    col,row=square
    return [(col+a,row+b) for a,b in KNIGHT_STEPS if 1<=col+a<=8 and 1<=row+b<=8]


def knight_route(start):
    seen={start}

    def search(path):
        if len(path)==64:
            return True
        next_cells=(s for s in knight_neighbors(path[-1]) if s not in seen)
        ordered=sorted(next_cells,key=lambda s:sum(t not in seen for t in knight_neighbors(s)))
        for s in ordered:
            path.append(s)
            seen.add(s)
            if search(path):
                return True
            seen.remove(path.pop())
        return False

    work=[start]
    assert search(work)
    return work


def valid_knight(path,start):
    if not path or path[0]!=start or len(path)!=64 or len(set(path))!=64:
        return False
    if not all(1<=x<=8 and 1<=y<=8 for x,y in path):
        return False
    return all(sorted((abs(a-x),abs(b-y)))==[1,2] for (a,b),(x,y) in zip(path,path[1:]))


def official_samples():
    source_env=environ.get('CSES_BATCH20_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    for item in PATCHES:
        ref=item['ref']
        codes=lambda doc:[p['text'] for p in doc['sections'][4]['blocks'] if p['type']=='code']
        sample,answer=codes(item['statement'])
        assert [sample,answer]==codes(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw

        if ref=='1692':
            n=int(sample)
            string=answer.rstrip('\n')
            assert string=='00110' and valid_debruijn(n,string)
            assert minimum_small_debruijn(n)==len(string)==5
        elif ref=='1689':
            start=tuple(map(int,sample.split()))
            board=[list(map(int,r.split())) for r in answer.splitlines()]
            assert len(board)==8 and all(len(r)==8 for r in board)
            cells={number:(column,row) for row,r in enumerate(board,1) for column,number in enumerate(r,1)}
            assert set(cells)==set(range(1,65))
            official=[cells[i] for i in range(1,65)]
            assert official[0]==start==(2,1)
            assert valid_knight(official,start) and valid_knight(knight_route(start),start)
            assert [r.endswith(' ') for r in answer.splitlines()]==[True]*7+[False]
        else:
            header,*rows=[tuple(map(int,r.split())) for r in sample.splitlines()]
            n,m=header
            if ref=='1686':
                coins,*edges=rows
                assert len(coins)==n and len(edges)==m
                assert coin_walk_oracle(coins,edges)==coin_components(coins,edges)==int(answer)==16
            elif ref=='1690':
                assert len(rows)==m
                assert hamiltonian(n,rows)==hamiltonian_oracle(n,rows)==int(answer)==2
            else:
                assert len(rows)==m
                directed=ref=='1693'
                end=n if directed else 1
                witness=list(map(int,answer.split()))
                assert check_euler(witness,rows,1,end,directed)
                assert check_euler(euler_brute(rows,1,end,directed),rows,1,end,directed)
                assert check_euler(directed_or_undirected_euler(n,rows,1,end,directed),rows,1,end,directed)
        print(ref,'literal data and independent answer/witness checked')


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(2,7)
        all_directed=[(a,b) for a in range(1,n+1) for b in range(1,n+1) if a!=b]
        all_undirected=list(combinations(range(1,n+1),2))
        edges=rng.sample(all_directed,rng.randint(1,min(8,len(all_directed))))
        coins=[rng.randint(1,20) for _ in range(n)]
        assert coin_walk_oracle(coins,edges)==coin_components(coins,edges)
        assert hamiltonian(n,edges)==hamiltonian_oracle(n,edges)
        for directed,pool in [(False,all_undirected),(True,all_directed)]:
            drawn=rng.sample(pool,rng.randint(1,min(8,len(pool))))
            end=n if directed else 1
            found=directed_or_undirected_euler(n,drawn,1,end,directed)
            other=euler_brute(drawn,1,end,directed)
            assert (found is None)==(other is None)
            if found is not None:
                assert check_euler(found,drawn,1,end,directed)
                assert check_euler(other,drawn,1,end,directed)


def boundaries():
    # Even degrees do not help if some streets are not in the start component.
    disconnected=[(1,2),(2,3),(3,1),(4,5),(5,6),(6,4)]
    assert directed_or_undirected_euler(6,disconnected,1,1,False) is None
    assert euler_brute(disconnected,1,1,False) is None
    assert directed_or_undirected_euler(4,[(2,3),(3,4),(4,2)],1,1,False) is None
    assert check_euler(directed_or_undirected_euler(4,disconnected[:3],1,1,False),disconnected[:3],1,1,False)
    # Correct directed source/sink imbalances are likewise insufficient
    # when a disconnected directed cycle still contains unused teleporters.
    assert directed_or_undirected_euler(5,[(1,5),(2,3),(3,2)],1,5,True) is None
    assert directed_or_undirected_euler(2,[(2,1)],1,2,True) is None
    assert check_euler(directed_or_undirected_euler(2,[(1,1),(1,2)],1,2,True),[(1,1),(1,2)],1,2,True)
    assert coin_components([10**9]*5,[(i,i+1) for i in range(1,5)])==5*10**9
    assert coin_components([1,2,3,4],[(1,2),(2,1),(1,3),(3,1),(1,4)])==10
    assert coin_components([1,7,3],[(1,1)])==7
    for n in range(1,16):
        assert valid_debruijn(n,debruijn(n))
    assert minimum_small_debruijn(1)==2
    assert not valid_debruijn(2,'0011')  # circular, not a valid linear string
    assert hamiltonian(20,[(i,i+1) for i in range(1,20)])==1
    assert hamiltonian(3,[(1,3),(3,2),(2,1)])==0
    assert hamiltonian(3,[(1,2)]*2+[(2,3)]*3)==6
    for start in product(range(1,9),repeat=2):
        assert valid_knight(knight_route(start),start)


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six literal official pairs, 600 differential checks, disconnected-even Euler cases, directed degree/end conditions, all 15 De Bruijn lengths, and all 64 knight starts.')
