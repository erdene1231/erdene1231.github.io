"""Compare original CSES witnesses and samples with independent local models."""
from collections import Counter, deque
from functools import lru_cache
from hashlib import sha256
from html import unescape
from itertools import combinations
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-66.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH66_SOURCE_DIR'])


def coin_carry(a,b):
    x=y=cost=0
    for l,r in zip(a,b,strict=True):
        x+=l-1
        y+=r-1
        if x*y<0:
            cross=min(abs(x),abs(y))
            direction=1 if x>0 else -1
            x-=direction*cross
            y+=direction*cross
            cost+=cross
        cost+=abs(x)+abs(y)
    assert x==y==0
    return cost


def coin_assignment(a,b):
    n=len(a)
    origins=[(row,col) for row,data in enumerate((a,b)) for col,qty in enumerate(data) for _ in range(qty)]
    assert len(origins)==2*n
    @lru_cache(maxsize=None)
    def assign(mask):
        if mask.bit_count()==2*n:
            return 0
        r,c=origins[mask.bit_count()]
        return min(abs(r-(i//n))+abs(c-(i%n))+assign(mask|1<<i) for i in range(2*n) if not mask>>i&1)
    return assign(0)


def replay_diff(values,moves):
    now=values[:]
    trace=[now[:]]
    assert len(moves)==len(values)-1
    for a,b in moves:
        now.remove(a)
        now.remove(b)
        now.append(abs(a-b))
        trace.append(now[:])
    assert now==[0]
    return trace


def diff_partition(values):
    total=sum(values)
    if total%2:
        return False
    seen=1
    for x in values:
        seen|=seen<<x
    return bool(seen>>(total//2)&1)


@lru_cache(maxsize=100_000)
def diff_exhaustive(items):
    if len(items)==1:
        return items== (0,)
    for i,j in combinations(range(len(items)),2):
        nxt=[x for k,x in enumerate(items) if k not in (i,j)]+[abs(items[i]-items[j])]
        if diff_exhaustive(tuple(sorted(nxt))):
            return True
    return False


def collapse_equal(a,b):
    a,b=list(a),list(b)
    output=[]
    while a and b:
        x,y=a.pop(),b.pop()
        output.append((x,y))
        (a if x>=y else b).append(abs(x-y))
    remaining=a or b
    assert all(x==0 for x in remaining)
    output.extend((0,0) for _ in range(len(remaining)-1))
    return output


def grid_witness(rows,cols,layout,weights=None):
    n=len(rows)
    assert len(layout)==n and all(len(row)==n and set(row)<=set('X.') for row in layout)
    assert [row.count('X') for row in layout]==rows
    assert [sum(row[j]=='X' for row in layout) for j in range(n)]==cols
    return 0 if weights is None else sum(weights[i][j] for i,row in enumerate(layout) for j,c in enumerate(row) if c=='X')


def row_greedy(rows,cols):
    n=len(rows)
    slot=list(enumerate(cols))
    layout=[['.']*n for _ in range(n)]
    for i in sorted(range(n),key=lambda i:-rows[i]):
        slot.sort(key=lambda e:-e[1])
        d=rows[i]
        if any(amount<=0 for j,amount in slot[:d]):
            return None
        for k,(j,amount) in enumerate(slot[:d]):
            layout[i][j]='X'
            slot[k]=(j,amount-1)
    return None if any(value for _,value in slot) else [''.join(row) for row in layout]


def grid_brute(rows,cols,weights):
    n=len(rows)
    levels=[list(combinations(range(n),k)) for k in rows]
    @lru_cache(maxsize=None)
    def best(i,room):
        if i==n:
            return None if any(room) else 0
        winner=None
        for layer in levels[i]:
            if any(room[j]==0 for j in layer):
                continue
            next_room=tuple(v-(j in layer) for j,v in enumerate(room))
            remainder=best(i+1,next_room)
            if remainder is not None:
                result=remainder+sum(weights[i][j] for j in layer)
                winner=result if winner is None else max(winner,result)
        return winner
    return best(0,tuple(cols))


def grid_flow(rows,cols,weights):
    n=len(rows)
    if sum(rows)!=sum(cols):
        return None
    source,target=2*n,2*n+1
    graph=[[] for _ in range(2*n+2)]
    def path(a,b,cap,weight):
        x,y=len(graph[a]),len(graph[b])
        graph[a].append([b,y,cap,weight])
        graph[b].append([a,x,0,-weight])
        return x
    for i in range(n):
        path(source,i,rows[i],0)
        path(i+n,target,cols[i],0)
    indexes=[[path(i,j+n,1,-weights[i][j]) for j in range(n)] for i in range(n)]
    left,total=sum(rows),0
    while left:
        dist=[float('inf')]*len(graph)
        parent=[None]*len(graph)
        queued=[False]*len(graph)
        dist[source]=0
        queue=deque([source])
        while queue:
            u=queue.popleft()
            queued[u]=False
            for k,(v,_,cap,weight) in enumerate(graph[u]):
                if cap and dist[u]+weight<dist[v]:
                    dist[v]=dist[u]+weight
                    parent[v]=(u,k)
                    if not queued[v]:
                        queued[v]=True
                        queue.append(v)
        if parent[target] is None:
            return None
        v=target
        while v!=source:
            u,k=parent[v]
            edge=graph[u][k]
            edge[2]-=1
            graph[v][edge[1]][2]+=1
            v=u
        total-=dist[target]
        left-=1
    layout=[''.join('.' if graph[i][k][2] else 'X' for k in row) for i,row in enumerate(indexes)]
    assert total==grid_witness(rows,cols,layout,weights)
    return total,layout


def bit_direct(bits):
    n=len(bits)
    counts=[0]*(n+1)
    for l in range(n):
        ones=0
        for r in range(l,n):
            ones+=bits[r]=='1'
            counts[ones]+=1
    return counts


def bit_prefix(bits):
    n=len(bits)
    if bits.count('1')==n:
        return [0]+list(range(n,0,-1))
    count=Counter({0:1})
    prefix=0
    for b in bits:
        prefix+=b=='1'
        count[prefix]+=1
    result=[sum(amount*(amount-1)//2 for amount in count.values())]
    for k in range(1,prefix+1):
        result.append(sum(count[j]*count[j+k] for j in range(prefix-k+1)))
    return result+[0]*(n-prefix)


def reverse_greedy(values):
    now=values[:]
    result=[]
    for i in range(len(now)):
        j=now.index(i+1,i)
        if i!=j:
            result.append((i+1,j+1))
            now[i:j+1]=now[i:j+1][::-1]
    return result


def replay_reverse(values,moves):
    a=values[:]
    n=len(a)
    assert len(moves)<=n
    for l,r in moves:
        assert 1<=l<=r<=n
        l-=1
        r-=1
        while l<r:
            a[l],a[r]=a[r],a[l]
            l+=1
            r-=1
    assert a==list(range(1,n+1))


def clean(math):
    return re.sub(r'\s+','',unescape(math))


def verify_primary():
    notice=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in notice and b'input from standard input and write output to standard output' in notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        main=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:img|svg|figure)\b|class="math math-display"',main,re.I)
        bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        published=list(map(clean,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        for doc in (item['statement'],item['statement']['translations']['en']):
            blocks=doc['sections'][4]['blocks']
            assert [b['text'] for b in blocks if b['type']=='code']==samples
            assert list(map(clean,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))==published,ref
            if ref=='3159':
                official=[json.loads(x) for x in re.findall(r'<span class="math math-inline">(\[[\d, ]+\])',main)]
                adapted=[json.loads(re.findall(r'\$(\[[\d, ]+\])\$',line)[0]) for line in blocks[-1]['items']]
                assert official==adapted
            if ref=='2115':
                items=doc['sections'][0]['blocks'][-1]['items']
                rendered=[re.findall(r'\\mathtt\{([01]+)\}',line) for line in items]
                assert rendered==[['0'],['01','1','1','10'],['101'],[]]
                assert Counter(rendered[1])==Counter(s for x,y in combinations(range(4),2) if (s:='101'[x:y]).count('1')==1)
        inp,out=samples
        if ref=='2180':
            n,a,b=inp.splitlines()
            a,b=list(map(int,a.split())),list(map(int,b.split()))
            assert len(a)==len(b)==int(n)
            assert coin_carry(a,b)==coin_assignment(a,b)==int(out)==5
        elif ref=='3159':
            n,*a=map(int,inp.split())
            moves=[tuple(map(int,line.split())) for line in out.splitlines()]
            assert len(a)==n and diff_partition(a) and diff_exhaustive(tuple(sorted(a)))
            assert replay_diff(a,moves)==[[2,7,4,12,1],[7,4,1,10],[4,1,3],[3,3],[0]]
        elif ref in ('2432','2131'):
            header,*raw_rows=inp.splitlines()
            n=int(header)
            rows,cols=[list(map(int,line.split())) for line in raw_rows[:2]]
            layout=out.splitlines()
            weights=[[0]*n for _ in range(n)]
            if ref=='2131':
                total=int(layout.pop(0))
                weights=[list(map(int,line.split())) for line in raw_rows[2:]]
                assert grid_witness(rows,cols,layout,weights)==grid_brute(rows,cols,weights)==total==32
                assert grid_flow(rows,cols,weights)[0]==total
            else:
                assert grid_witness(rows,cols,layout)==0
                assert row_greedy(rows,cols) is not None and grid_flow(rows,cols,weights) is not None
        elif ref=='2115':
            s=inp.strip()
            assert out=='1 4 1 0 \n'
            assert list(map(int,out.split()))==bit_direct(s)==bit_prefix(s)==[1,4,1,0]
        elif ref=='2075':
            n,*a=map(int,inp.split())
            count,*pairs=out.splitlines()
            swaps=[tuple(map(int,line.split())) for line in pairs]
            assert len(a)==n and int(count)==len(swaps)
            replay_reverse(a,swaps)
            replay_reverse(a,reverse_greedy(a))
        else:
            raise AssertionError(ref)
        print('PASS primary identity, exact sample bytes and independent witness:',ref)


def random_cases():
    rng=random.Random(218031592432213121152075)
    for _ in range(150):
        n=rng.randint(1,6)
        cells=[0]*(2*n)
        for i in range(2*n):
            cells[rng.randrange(2*n)]+=1
        assert coin_carry(cells[:n],cells[n:])==coin_assignment(cells[:n],cells[n:])
        a=[rng.randint(1,12) for _ in range(rng.randint(2,8))]
        sol=diff_partition(a)
        assert sol==diff_exhaustive(tuple(sorted(a)))
        if sol:
            middle=sum(a)//2
            picked=next(ids for c in range(len(a)+1) for ids in combinations(range(len(a)),c) if sum(a[i] for i in ids)==middle)
            first=[a[i] for i in picked]
            other=[x for i,x in enumerate(a) if i not in picked]
            replay_diff(a,collapse_equal(first,other))
        n=rng.randint(1,6)
        if rng.random()<0.5:
            grid=[[rng.randint(0,1) for _ in range(n)] for _ in range(n)]
            rows=[sum(row) for row in grid]
            cols=[sum(row[j] for row in grid) for j in range(n)]
        else:
            rows=[rng.randint(0,n) for _ in range(n)]
            cols=[rng.randint(0,n) for _ in range(n)]
        weights=[[rng.randint(0,1000) for _ in range(n)] for _ in range(n)]
        best=grid_brute(rows,cols,weights)
        flow=grid_flow(rows,cols,weights)
        assert (None if flow is None else flow[0])==best
        simple=row_greedy(rows,cols)
        assert (simple is None)==(flow is None)
        if simple is not None:
            assert grid_witness(rows,cols,simple)==0
        bits=''.join(rng.choices('01',k=rng.randint(1,70)))
        assert bit_direct(bits)==bit_prefix(bits)
        n=rng.randint(1,130)
        p=rng.sample(range(1,n+1),n)
        replay_reverse(p,reverse_greedy(p))


def boundaries():
    n=10**5
    assert coin_carry([2*n]+[0]*(n-1),[0]*n)==10**10
    assert coin_carry([0],[2])==1
    a=[1000]*1000
    assert diff_partition(a) and not diff_partition(a[:-1]+[999])
    replay_diff(a,collapse_equal(a[:500],a[500:]))
    n=50
    all_weights=[[1000]*n for _ in range(n)]
    assert grid_witness([n]*n,[n]*n,row_greedy([n]*n,[n]*n))==0
    assert grid_flow([n]*n,[n]*n,all_weights)[0]==2_500_000
    diag=[[1000 if i==j else 0 for j in range(n)] for i in range(n)]
    assert grid_flow([1]*n,[1]*n,diag)[0]==50_000
    assert grid_flow([2,0],[2,0],[[0]*2]*2) is None
    n=2*10**5
    assert bit_prefix('0'*n)==[20_000_100_000]+[0]*n
    assert bit_prefix('1'*n)==[0]+list(range(n,0,-1))
    a=[x for i in range(1,n+1,2) for x in [i+1,i]]
    solution=reverse_greedy(a)
    assert len(solution)==n//2
    replay_reverse(a,solution)
    a=list(range(n,0,-1))
    solution=reverse_greedy(a)
    assert solution==[(1,n)]
    replay_reverse(a,solution)


if __name__=='__main__':
    verify_primary()
    random_cases()
    boundaries()
    print('PASS six byte-identical original pairs, constructive witnesses, 900 seeded comparisons and actual upper-bound cases.')
