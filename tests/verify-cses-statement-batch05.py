"""Independent original sample verification and alternate algorithms for batch 05."""
from bisect import bisect_left, insort
from itertools import product
import json
from pathlib import Path
from random import Random

ROOT=Path(__file__).resolve().parents[1]
ITEMS=json.loads((ROOT/'audit/cses-statements/statement-patches-05.json').read_text())
MOD=10**9+7

def nearest_naive(values):
    return [next((j+1 for j in range(i-1,-1,-1) if values[j]<x),0) for i,x in enumerate(values)]

def nearest_stack(values):
    stack=[]
    out=[]
    for i,x in enumerate(values,1):
        while stack and stack[-1][1]>=x: stack.pop()
        out.append(stack[-1][0] if stack else 0)
        stack.append((i,x))
    return out

def divisible_naive(values):
    n=len(values)
    return sum(sum(values[l:r])%n==0 for l in range(n) for r in range(l+1,n+1))

def divisible_linear(values):
    freq=[0]*len(values); freq[0]=1
    result=residue=0
    for x in values:
       residue=(residue+x)%len(values)
       result+=freq[residue]
       freq[residue]+=1
    return result

def missing_coin_naive(coins):
    possible={0}
    for c in coins: possible|={x+c for x in possible}
    return next(x for x in range(1,sum(coins)+2) if x not in possible)

def missing_coin_range(coins):
    hole=1
    for c in sorted(coins):
        if c>hole: break
        hole+=c
    return hole

def lis_naive(values):
    lengths=[]
    for i,x in enumerate(values):
        lengths.append(1+max((lengths[j] for j in range(i) if values[j]<x),default=0))
    return max(lengths)

def lis_binary(values):
    tails=[]
    for x in values:
        p=bisect_left(tails,x)
        if p==len(tails): tails.append(x)
        else: tails[p]=x
    return len(tails)

def lights_naive(x,positions):
    points=[0,x]
    out=[]
    for p in positions:
        insort(points,p)
        out.append(max(y-z for z,y in zip(points,points[1:])))
    return out

def lights_reverse(x,positions):
    points=sorted([0,x]+positions)
    left=dict(zip(points[1:],points))
    right=dict(zip(points,points[1:]))
    largest=max(y-z for z,y in zip(points,points[1:]))
    out=[]
    for p in reversed(positions):
        out.append(largest)
        a,b=left.pop(p),right.pop(p)
        right[a],left[b]=b,a
        largest=max(largest,b-a)
    return list(reversed(out))

def examples_array(values,m):
    for candidate in product(range(1,m+1),repeat=len(values)):
        if all(a==b or a==0 for a,b in zip(values,candidate)) and all(abs(a-b)<=1 for a,b in zip(candidate,candidate[1:])):
            yield candidate

def arrays_dp(values,m):
    row=[0]+[int(values[0] in (0,j)) for j in range(1,m+1)]+[0]
    for x in values[1:]:
        row=[0]+[(row[j-1]+row[j]+row[j+1])%MOD if x in (0,j) else 0 for j in range(1,m+1)]+[0]
    return sum(row)%MOD

def format_list(values):
    return ' '.join(map(str,values))+'\n'

for p in ITEMS:
    doc=p['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    text,want=mn
    data=list(map(int,text.split()))
    ref=p['ref']
    if ref=='1645': actual=format_list(nearest_naive(data[1:]))
    if ref=='1662': actual=f'{divisible_naive(data[1:])}\n'
    if ref=='2183': actual=f'{missing_coin_naive(data[1:])}\n'
    if ref=='1145': actual=f'{lis_naive(data[1:])}\n'
    if ref=='1163': actual=format_list(lights_naive(data[0],data[2:]))
    if ref=='1746':
        options=list(examples_array(data[2:],data[1]))
        assert options==[(2,1,2),(2,2,2),(2,3,2)]
        actual=f'{len(options)}\n'
    assert actual==want,(ref,text,want,actual)
    print(ref,'original exact sample verified')

rng=Random(1746)
for n in range(1,13):
    for _ in range(30):
        xs=[rng.randrange(1,10) for _ in range(n)]
        signed=[rng.randrange(-15,15) for _ in range(n)]
        assert nearest_stack(xs)==nearest_naive(xs)
        assert divisible_linear(signed)==divisible_naive(signed)
        assert missing_coin_range(xs)==missing_coin_naive(xs)
        assert lis_binary(xs)==lis_naive(xs)
        street=rng.randrange(n+1,10*n)
        lights=rng.sample(range(1,street),n)
        assert lights_reverse(street,lights)==lights_naive(street,lights)
for n in range(1,7):
    for m in range(1,5):
        for _ in range(15):
            arr=[rng.randrange(m+1) for _ in range(n)]
            assert arrays_dp(arr,m)==sum(1 for _ in examples_array(arr,m))
assert nearest_stack([5,5,5])==[0,0,0]
assert divisible_linear([0]*200_000)==20_000_100_000
assert missing_coin_range([10**9])==1
assert lis_binary([2,2,2])==1
assert lights_reverse(10**9,[1,10**9-1])==[999_999_999,999_999_998]
assert arrays_dp([0]*100_000,2)==pow(2,100_000,MOD)
assert arrays_dp([1,3],3)==0
print('PASS: six official pairs and randomized/boundary cross-checks at exact task semantics.')
