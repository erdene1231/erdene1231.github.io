"""Validate all official CSES batch 07 pairs, I/O and constructive properties."""
from collections import Counter, deque
from functools import lru_cache
from itertools import combinations, product
import json
from pathlib import Path
from random import Random
import subprocess
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-07.json').read_text())
MOVES=[(r,c) for r,c in product(range(-2,3),repeat=2) if sorted([abs(r),abs(c)])==[1,2]]
GRID_MOVES={'D':(1,0),'U':(-1,0),'L':(0,-1),'R':(0,1)}

def grid_mex(n):
    out=[]
    for r in range(n):
        row=[]
        for c in range(n):
            seen=set(row)|{prev[c] for prev in out}
            mex=next(v for v in range(2*n) if v not in seen)
            row.append(mex)
        out.append(row)
    return out

def knight_bfs(n,start):
    q=deque([start])
    dist={start:0}
    while q:
        r,c=q.popleft()
        for dr,dc in MOVES:
            nxt=r+dr,c+dc
            if 0<=nxt[0]<n and 0<=nxt[1]<n and nxt not in dist:
                dist[nxt]=dist[r,c]+1
                q.append(nxt)
    return dist

def valid_coloring(before,after):
    assert len(before)==len(after)
    alphabet='ABCD'
    for r,row in enumerate(after):
        assert len(row)==len(before[r])
        for c,new in enumerate(row):
            assert new in alphabet and new!=before[r][c]
            if r: assert after[r-1][c]!=new
            if c: assert row[c-1]!=new

def color_greedy(before):
    grid=[]
    for r,row in enumerate(before):
        colored=[]
        for c,old in enumerate(row):
            banned={old}
            if r: banned.add(grid[r-1][c])
            if c: banned.add(colored[c-1])
            colored.append(next(a for a in 'ABCD' if a not in banned))
        grid.append(''.join(colored))
    return grid

def reorder_min_brute(inp):
    charset=tuple(sorted(set(inp)))
    freq=Counter(inp)
    @lru_cache(None)
    def search(counts,last):
        if sum(counts)==0: return ''
        for i,c in enumerate(charset):
            if counts[i] and c!=last:
                result=search(counts[:i]+(counts[i]-1,)+counts[i+1:],c)
                if result is not None: return c+result
        return None
    return search(tuple(freq[c] for c in charset),'')

def trace(text):
    r=c=0
    coords=[(r,c)]
    for move in text:
        dr,dc=GRID_MOVES[move]
        r+=dr; c+=dc
        assert 0<=r<7 and 0<=c<7 and (r,c) not in coords
        coords.append((r,c))
    assert len(coords)==49 and (r,c)==(6,0)
    return coords

def distinct_sort(values):
    values=sorted(values)
    return 1+sum(a!=b for a,b in zip(values,values[1:]))

def format_matrix(rows):
    return ''.join(' '.join(map(str,row))+'\n' for row in rows)

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    ref=p['ref']
    if ref=='3419': assert format_matrix(grid_mex(int(text)))==want
    if ref=='3217':
        n=int(text)
        # Compute each individual square-to-goal distance, separately, as an oracle.
        expected=[[knight_bfs(n,(r,c))[0,0] for c in range(n)] for r in range(n)]
        # The official HTML deliberately has a trailing space on each output row.
        assert format_matrix(expected).replace('\n',' \n')==want
    if ref=='3311':
        head,*grid=text.splitlines()
        n,m=map(int,head.split())
        assert len(grid)==n and all(len(row)==m for row in grid)
        valid_coloring(grid,want.splitlines())
        valid_coloring(grid,color_greedy(grid))
    if ref=='1743': assert reorder_min_brute(text.strip())==want.strip()
    if ref=='1625':
        for v in (doc,doc['translations']['en']):
            steps=v['sections'][0]['blocks'][2]['text'].strip()
            grid=v['sections'][0]['blocks'][3]['rows']
            assert all(grid[r][c]==str(i) for i,(r,c) in enumerate(trace(steps)))
        with TemporaryDirectory() as tmp:
            exe=Path(tmp)/'path-oracle'
            subprocess.run(['c++','-std=c++17','-O2',str(ROOT/'tests/cses-grid-path-oracle.cpp'),'-o',str(exe)],check=True)
            cases=[text.strip(),'?'*48,steps,'U'*48]
            out=subprocess.check_output([exe],input='\n'.join(cases)+'\n',text=True).splitlines()
            assert out==[want.strip(),'88418','1','0'],out
    if ref=='1621':
        n,*nums=map(int,text.split())
        assert len(nums)==n and f'{distinct_sort(nums)}\n'==want
    print(ref,'official exact values and any permissible witness verified',flush=True)

assert grid_mex(1)==[[0]]
assert all(v==(r^c) for r,row in enumerate(grid_mex(100)) for c,v in enumerate(row))
assert len(knight_bfs(4,(0,0)))==16
assert len(knight_bfs(50,(0,0)))==2500
rng=Random(3311)
for n,m in product(range(1,10),repeat=2):
    sample=[''.join(rng.choice('ABCD') for _ in range(m)) for _ in range(n)]
    valid_coloring(sample,color_greedy(sample))
assert reorder_min_brute('AAAAAB') is None
assert reorder_min_brute('CCBAA')=='ABCAC'
assert distinct_sort([10**9]*200_000)==1
print('PASS: six official sample pairs and source illustration; exhaustive path, minimum order, grid and endpoint checks.')
