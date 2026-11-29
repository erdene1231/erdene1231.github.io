"""Primary sample literals and independent combinatorial/sequence oracles."""
from collections import Counter
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import combinations, permutations, product
from json import loads
from math import comb, factorial
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall, search

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(environ['CSES_BATCH58_SOURCE_DIR'])
DOCS = loads((ROOT/'audit/cses-statements/statement-patches-58.json').read_text())
IDS = ['2421','3232','3157','2415','1087','3150']
assert [doc['ref'] for doc in DOCS] == IDS
RNG = Random(142)
MOD = 10**9+7


def sample(ref, doc):
    raw = (SRC/f'{ref}.html').read_bytes()
    prov = doc['statementProvenance']
    assert sha256(raw).hexdigest() == doc['source_html_sha256'] == prov['sourceSha256']
    assert sha256((SRC/'license.html').read_bytes()).hexdigest() == prov['rightsReferenceSha256']
    body = search(r'<div class="md">(.*?)</div>',raw.decode(),flags=DOTALL)[1]
    figures = findall(r'<img[^>]*src="(/file/[^"]+)"',body)
    if ref=='2415':
        assert ['https://cses.fi'+a for a in figures]==[prov['sourceFigureUrl']]
        assert sha256((SRC/'2415.png').read_bytes()).hexdigest()==prov['sourceFigureSha256']
    else:
        assert not figures
    pair = [unescape(text) for text in findall(r'<pre>(.*?)</pre>',body,flags=DOTALL)]
    assert len(pair)==2
    for lang in [doc['statement'],doc['statement']['translations']['en']]:
        assert pair==[b['text'] for section in lang['sections'] for b in section['blocks'] if b['type']=='code']
    return pair


@cache
def reorder_brute(histogram, prev=-1):
    if sum(histogram)==0:
        return 1
    return sum(reorder_brute(histogram[:i]+(count-1,)+histogram[i+1:],i)
               for i,count in enumerate(histogram) if count and prev!=i)


def factorials(n):
    fac = [1]*(n+1)
    for i in range(1,n+1):
        fac[i]=fac[i-1]*i%MOD
    return fac


def inv_factorials(fac):
    n = len(fac)-1
    inv=[1]*(n+1)
    inv[n]=pow(fac[n],MOD-2,MOD)
    for i in range(n,0,-1):
        inv[i-1]=inv[i]*i%MOD
    return inv


def reorder_compressed(histogram):
    n = sum(histogram)
    fac = factorials(n)
    inv = inv_factorials(fac)
    poly = [1]
    for c in histogram:
        # Choose bonds between consecutive canonical copies of this letter.
        # Contracting j bonds leaves c-j same-letter blocks to interleave.
        local = [fac[c-1]*inv[j]*inv[c-1-j]*inv[c-j]%MOD for j in range(c)]
        mixed = [0]*(len(poly)+len(local)-1)
        for a,p in enumerate(poly):
            for b,q in enumerate(local,a):
                mixed[b] += p*q
        poly = [x%MOD for x in mixed]
    return sum((-1 if j%2 else 1)*fac[n-j]*val for j,val in enumerate(poly))%MOD


def tour_brute(n):
    pairs=list(combinations(range(n),2))
    counts=[0]*(n+1)
    for directions in range(1<<len(pairs)):
        reached=[1<<u for u in range(n)]
        for i,(a,b) in enumerate(pairs):
            if directions>>i&1:
                a,b=b,a
            reached[a]|=1<<b
        for r in range(n):
            for u in range(n):
                if reached[u]>>r&1:
                    reached[u]|=reached[r]
        sccs=sum(all(not ((reached[i]>>j&1) and (reached[j]>>i&1)) for j in range(i))
                 for i in range(n))
        counts[sccs]+=1
    return counts[1:]


def tour_distribution(n):
    fac=factorials(n)
    inv=inv_factorials(fac)
    all_graphs=[pow(2,k*(k-1)//2,MOD) for k in range(n+1)]
    strong=[0]*(n+1)
    parts=[[0]*(n+1) for _ in range(n+1)]
    parts[0][0]=1
    for k in range(1,n+1):
        fixed_first=[fac[k]*inv[s]*inv[k-s]*strong[s]%MOD for s in range(1,k)]
        strong[k]=(all_graphs[k]-sum(val*all_graphs[k-s] for s,val in enumerate(fixed_first,1)))%MOD
        fixed_first.append(strong[k])
        row=parts[k]
        for size,weight in enumerate(fixed_first,1):
            before=parts[k-size]
            for r in range(k-size+1):
                row[r+1]+=weight*before[r]
        parts[k]=[x%MOD for x in row]
        assert sum(parts[k])%MOD==all_graphs[k]
    return parts[n][1:]


def rounds_direct(array):
    target,rounds=1,0
    while target<=len(array):
        rounds+=1
        for x in array:
            if x==target:
                target+=1
    return rounds


def rounds_eulerian(n):
    line=[1]
    for i in range(2,n+1):
        line=[1]+[(line[j]*(j+1)+line[j-1]*(i-j))%MOD for j in range(1,i-1)]+[1]
    return line


def weak_components(f):
    parent=list(range(len(f)))

    def find(v):
        while parent[v]!=v:
            v=parent[v]
        return v

    for a,b in enumerate(f):
        parent[find(a)]=find(b)
    return len({find(a) for a in range(len(f))})


def func_brute(n):
    return Counter(weak_components(f) for f in product(range(n),repeat=n))


def func_distribution(n):
    # Choose cycle vertices, attach the remaining vertices as a rooted
    # forest, then permute the chosen vertices into k disjoint cycles.
    fac=factorials(n)
    inv=inv_factorials(fac)
    result=[0]*(n+1)
    stirling=[1]
    for size in range(1,n+1):
        before=stirling
        stirling=[0]+[(size-1)*before[j]+before[j-1] for j in range(1,size)]+[1]
        stirling=[x%MOD for x in stirling]
        forest=1 if size==n else size*pow(n,n-size-1,MOD)%MOD
        multiplier=fac[n]*inv[size]*inv[n-size]*forest%MOD
        for j,a in enumerate(stirling):
            result[j]+=multiplier*a
    return [x%MOD for x in result[1:]]


def is_subsequence(needle, haystack):
    pos=-1
    for ch in needle:
        pos=haystack.find(ch,pos+1)
        if pos<0:
            return False
    return True


def missing_enum(s):
    for size in range(1,len(s)+2):
        missing={''.join(word) for word in product('ACGT',repeat=size)
                 if not is_subsequence(word,s)}
        if missing:
            return missing


def missing_arch(s):
    seen=set()
    out=[]
    for ch in s:
        seen.add(ch)
        if len(seen)==4:
            out.append(ch)
            seen.clear()
    out.append(next(c for c in 'ACGT' if c not in seen))
    return ''.join(out)


def all_distinct_counts(array):
    freq=Counter()
    for a in range(len(array)):
        distinct=set()
        for b in range(a,len(array)):
            distinct.add(array[b])
            freq[len(distinct)]+=1
    return freq


def sum_right_endpoints(array):
    previous={}
    with_end,total=0,0
    for i,x in enumerate(array):
        with_end += i-previous.get(x,-1)
        previous[x]=i
        total+=with_end
    return total


def first_contribution(array):
    previous={}
    answer=0
    for i,x in enumerate(array):
        answer+=(i-previous.get(x,-1))*(len(array)-i)
        previous[x]=i
    return answer


for ref,doc in zip(IDS,DOCS):
    text,out=sample(ref,doc)
    if ref=='2421':
        s=text.strip()
        expected={''.join(order) for order in permutations(s)
                  if all(a!=b for a,b in zip(order,order[1:]))}
        assert expected=={'abac','abca','acab','acba','baca','caba'}
        counts=tuple(Counter(s).values())
        assert len(expected)==reorder_brute(counts)==reorder_compressed(counts)==int(out)
    elif ref=='3232':
        n=int(text)
        assert tour_brute(n)==tour_distribution(n)==list(map(int,out.split()))
    elif ref=='3157':
        counts=[0]*int(text)
        for a in permutations(range(1,1+int(text))):
            counts[rounds_direct(a)-1]+=1
        assert counts==rounds_eulerian(int(text))==list(map(int,out.split()))
    elif ref=='2415':
        n=int(text)
        count=func_brute(n)
        assert [count[k] for k in range(1,n+1)]==func_distribution(n)==list(map(int,out.split()))
        for statement in (doc['statement'],doc['statement']['translations']['en']):
            graph=statement['sections'][0]['blocks'][1]
            edges={int(a)-1:int(b)-1 for a,b in graph['edges']}
            assert sorted(edges)==list(range(9)) and weak_components([edges[i] for i in range(9)])==2
            # Original component cycles: 1→3→7→1 and 2→5→2.
            assert tuple(edges[i]+1 for i in [0,2,6,1,4])==(3,7,1,5,2)
    elif ref=='1087':
        s=text.strip()
        valid=missing_enum(s)
        assert out.strip() in valid and missing_arch(s) in valid
        assert len(valid)>1  # The official AAA is just one shortest witness.
    else:
        n,*arr=map(int,text.split())
        assert len(arr)==n
        freq=all_distinct_counts(arr)
        assert freq=={1:6,2:4,3:5}
        assert sum(k*v for k,v in freq.items())==sum_right_endpoints(arr)==first_contribution(arr)==int(out)

for _ in range(150):
    s=''.join(RNG.choices('abcde',k=RNG.randint(1,11)))
    counts=tuple(Counter(s).values())
    assert reorder_brute(counts)==reorder_compressed(counts)
    s=''.join(RNG.choices('ACGT',k=RNG.randint(1,25)))
    assert missing_arch(s) in missing_enum(s)
    a=RNG.choices(range(1,9),k=RNG.randint(1,30))
    freq=all_distinct_counts(a)
    assert sum(k*v for k,v in freq.items())==sum_right_endpoints(a)==first_contribution(a)

for n in range(1,7):
    assert tour_brute(n)==tour_distribution(n)
    by_round=Counter(rounds_direct(a) for a in permutations(range(1,n+1)))
    assert [by_round[k] for k in range(1,n+1)]==rounds_eulerian(n)
    by_component=func_brute(n)
    assert [by_component[k] for k in range(1,n+1)]==func_distribution(n)

assert reorder_compressed((5000,))==0
assert reorder_compressed((2500,2500))==2
assert reorder_brute((6,1,1))==0
assert reorder_compressed((1,))==1

n=500
tours=tour_distribution(n)
assert len(tours)==n and sum(tours)%MOD==pow(2,n*(n-1)//2,MOD)
assert tours[-3:]==[2*comb(n,3)*factorial(n-2)%MOD,0,factorial(n)%MOD]

n=5000
rounds=rounds_eulerian(n)
assert len(rounds)==n and rounds[0]==rounds[-1]==1 and rounds==rounds[::-1]
assert sum(rounds)%MOD==factorial(n)%MOD and rounds[1]==(pow(2,n,MOD)-n-1)%MOD
functions=func_distribution(n)
assert len(functions)==n and sum(functions)%MOD==pow(n,n,MOD)
assert functions[-2:]==[3*comb(n,2)%MOD,1]

s='ACGT'*250_000
missing=missing_arch(s)
assert len(s)==10**6 and len(missing)==250_001 and not is_subsequence(missing,s)
assert is_subsequence('A'*250_000,s) and not is_subsequence('A'*250_001,s)
# Any word of length <=250000 can use exactly one symbol from each block.

n=200_000
assert sum_right_endpoints(range(1,n+1))==n*(n+1)*(n+2)//6>2**48
assert sum_right_endpoints([10**9]*n)==n*(n+1)//2>2**32
assert first_contribution([10**9]*n)==n*(n+1)//2

print('PASS: six exact official samples and primary figure; 468 differential checks plus exact graph, integer, and string bounds.')
