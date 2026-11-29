"""Independent deterministic and constructive checks of all six official CSES samples."""
from bisect import bisect_left, bisect_right, insort
from heapq import heappop, heappush
from itertools import combinations, permutations
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-10.json').read_text())

def josephus_naive(n,k):
    people=list(range(1,n+1))
    i=0
    out=[]
    while people:
        i=(i+k)%len(people)
        out.append(people.pop(i))
    return out

def josephus_fenwick(n,k):
    tree=[i&-i for i in range(n+1)]
    lead=1<<(n.bit_length()-1)
    rank=0
    answer=[]
    for left in range(n,0,-1):
        rank=(rank+k)%left
        place=0
        remainder=rank
        bit=lead
        while bit:
            j=place+bit
            if j<=n and tree[j]<=remainder:
                place=j
                remainder-=tree[j]
            bit>>=1
        x=place+1
        answer.append(x)
        while x<=n:
            tree[x]-=1
            x+=x&-x
    return answer

def contains(a,b):
    return a[0]<=b[0] and b[1]<=a[1]

def nested_naive(ranges):
    return [[sum(i!=j and contains(outside,inside) for j,b in enumerate(ranges)
                 for outside,inside in [((a,b) if row==0 else (b,a))])
             for i,a in enumerate(ranges)] for row in range(2)]

def nested_sweeps(ranges):
    order=sorted(range(len(ranges)),key=lambda i:(ranges[i][0],-ranges[i][1]))
    outer=[0]*len(ranges)
    inner=[0]*len(ranges)
    ends=[]
    for i in order:
        end=ranges[i][1]
        outer[i]=len(ends)-bisect_left(ends,end)
        insort(ends,end)
    ends=[]
    for i in reversed(order):
        end=ranges[i][1]
        inner[i]=bisect_right(ends,end)
        insort(ends,end)
    return [inner,outer]

def overlap_maximum(ranges):
    return max(sum(a<=start<=b for a,b in ranges) for start,_ in ranges)

def verify_rooms(ranges,k,assigned):
    assert len(ranges)==len(assigned) and set(assigned)==set(range(1,k+1))
    a=sorted(zip(assigned,ranges))
    for (room,(_,old_end)),(next_room,(new_start,_)) in zip(a,a[1:]):
        if room==next_room: assert old_end<new_start
    assert k==overlap_maximum(ranges)

def assign_rooms(ranges):
    rooms=[]
    k=0
    assigned=[0]*len(ranges)
    for i,(a,b) in sorted(enumerate(ranges),key=lambda p:p[1]):
        if rooms and rooms[0][0]<a:
            _,r=heappop(rooms)
        else:
            k+=1
            r=k
        assigned[i]=r
        heappush(rooms,(b,r))
    return k,assigned

def reward(order):
    finish=score=0
    for a,d in order:
        finish+=a
        score+=d-finish
    return score

def format_list(values): return ' '.join(map(str,values))+'\n'

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    lines=[list(map(int,line.split())) for line in text.splitlines()]
    ref=p['ref']
    if ref in ['2162','2163']:
        n,*skip=lines[0]
        expected=josephus_naive(n,skip[0] if skip else 1)
        assert format_list(expected)==want
    else:
        (n,),*pairs=lines
        assert len(pairs)==n
        if ref in ['2168','2169']:
            results=nested_naive(pairs)
            if ref=='2168': results=[[int(x>0) for x in row] for row in results]
            assert ''.join(map(format_list,results))==want
        elif ref=='1164':
            k,*rooms=map(int,want.split())
            verify_rooms(pairs,k,rooms)
        else:
            assert f'{max(reward(order) for order in permutations(pairs))}\n'==want
    print(ref,'official sample independently verified',flush=True)

rng=Random(2169)
for n in range(1,17):
    for _ in range(25):
        skip=rng.randrange(10**9+1)
        assert josephus_fenwick(n,skip)==josephus_naive(n,skip)
        ranges=rng.sample(list(combinations(range(1,16),2)),n)
        assert nested_sweeps(ranges)==nested_naive(ranges)
        for i,(a,b) in enumerate(ranges):
            if i%3==0: ranges[i]=(a,a)
        verify_rooms(ranges,*assign_rooms(ranges))
for n in range(1,8):
    for _ in range(6):
        tasks=[(rng.randint(1,12),rng.randint(1,15)) for _ in range(n)]
        assert reward(sorted(tasks))==max(reward(p) for p in permutations(tasks))
assert josephus_fenwick(7,0)==list(range(1,8))
assert josephus_fenwick(1,10**9)==[1]
assert nested_sweeps([(1,4),(1,3),(2,4)])==[[2,0,0],[0,1,1]]
assert overlap_maximum([(1,2),(2,2)])==2
assert overlap_maximum([(1,2),(3,3)])==1
assert assign_rooms([(10**9,10**9)])[0]==1
assert reward([(10**6,1)]*200_000)==200_000-10**6*200_000*200_001//2
print('PASS: six official pairs plus differential, shared-endpoint, exact witness and large arithmetic checks.')
