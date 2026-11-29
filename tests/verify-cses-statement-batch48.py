"""Independent xor output, multiplicity and original-figure witnesses."""
from collections import Counter
from functools import reduce
from hashlib import sha256
from html import unescape
from itertools import accumulate
from json import loads
from operator import xor
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-48.json').read_text())
IDS = ('cses-1655','cses-3191','cses-3211','cses-3192','cses-3233','cses-2419')
EXACT_ROWS = [
    [9], [15,6], [4,11,13], [11,15,4,9], [1,10,5,1,8],
    [7,6,12,9,8,0], [8,15,9,5,12,4,4], [2,10,5,12,9,5,1,5],
]
CAP = 200_000


def subarrays_scan(a):
    return {p for i in range(len(a)) for p in accumulate(a[i:],xor)}


def maximum_trie(a):
    paths = [[-1,-1]]

    def insert(x):
        u = 0
        for i in range(29,-1,-1):
            ch = (x>>i)&1
            if paths[u][ch]<0:
                paths[u][ch] = len(paths)
                paths.append([-1,-1])
            u = paths[u][ch]

    result = current = 0
    insert(0)
    for x in a:
        current ^= x
        u,value = 0,0
        for i in range(29,-1,-1):
            ch = (current>>i)&1
            if paths[u][ch^1]>=0:
                ch ^= 1
                value |= 1<<i
            u = paths[u][ch]
        result = max(result,value)
        insert(current)
    return result


def subset_scan(a):
    out = [0]
    for x in a:
        out += [v^x for v in out]
    return out


def basis(a):
    pivots = [0]*30
    for x in a:
        while x:
            b = x.bit_length()-1
            if not pivots[b]:
                pivots[b] = x
                break
            x ^= pivots[b]
    return [x for x in pivots if x]


def maximum_basis(a):
    candidate = 0
    for x in reversed(basis(a)):
        candidate = max(candidate,candidate^x)
    return candidate


def k_basis(a,k):
    vectors = basis(a)
    for i,v in enumerate(vectors):
        b = v.bit_length()-1
        for j in range(i+1,len(vectors)):
            if (vectors[j]>>b)&1:
                vectors[j] ^= v
    repeat = 1<<min(len(a)-len(vectors),k.bit_length())
    answer = []
    for i in range((k+repeat-1)//repeat):
        x = 0
        code = i
        while code:
            low = code & -code
            x ^= vectors[low.bit_length()-1]
            code -= low
        answer.extend([x]*min(repeat,k-len(answer)))
    return answer


def hadamard(values):
    h = 1
    n = len(values)
    while h<n:
        period = 2*h
        for i in range(0,n,period):
            for j in range(i,i+h):
                a,b = values[j],values[j+h]
                values[j],values[j+h] = a+b,a-b
        h = period


def subarray_correlation(a):
    count = Counter(accumulate(a,xor,initial=0))
    repeated = any(n>1 for n in count.values())
    size = 1<<max(count).bit_length()
    spectrum = [0]*size
    for b in count:
        spectrum[b] = 1
    hadamard(spectrum)
    for k,x in enumerate(spectrum):
        spectrum[k] = x*x
    hadamard(spectrum)
    # Every positive difference uses different prefix values. Zero is
    # possible only with two prefix indices carrying the same value.
    return ([0] if repeated else [])+[k for k in range(1,size) if spectrum[k]]


def pyramid_rows(a):
    result = [a]
    while len(result[-1])>1:
        p = result[-1]
        result.append([x^y for x,y in zip(p,p[1:])])
    return result[::-1]


def peak_lucas(a):
    mask = len(a)-1
    return reduce(xor,(x for i,x in enumerate(a) if i&mask==i),0)


def peak_lift(a):
    # Apply each selected stride's adjacent-xor operator. Over GF(2),
    # raising this shift operator to a power of two simply doubles its step.
    order,stride = len(a)-1,1
    while order:
        if order&1:
            a = [x^y for x,y in zip(a,a[stride:])]
        order >>= 1
        stride *= 2
    return a[0]


def matches_diagram(version):
    figure = version['sections'][0]['blocks'][1]
    assert figure['type']=='diagram' and figure['kind']=='graph' and figure['edges']==[]
    assert figure['artboard']['width']==figure['artboard']['height']==330
    cells = figure['nodes']
    assert len(cells)==36
    for row,values in enumerate(EXACT_ROWS):
        for col,val in enumerate(values):
            node = cells[row*(row+1)//2+col]
            assert node['id']==f'r{row+1}c{col+1}' and node['label']==str(val)
            assert node['form']=='square' and node['size']==40
            assert abs(node['x']*3.3-(165+40*col-20*row))<1e-7
            assert abs(node['y']*3.3-(25+40*row))<1e-7
    assert pyramid_rows(EXACT_ROWS[-1])==EXACT_ROWS


def samples(doc):
    return [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH48_SOURCE_DIR')
    for p in PATCHES:
        pid,doc,prov = p['id'],p['statement'],p['statementProvenance']
        code = samples(doc)
        assert code==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert code==list(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
            if pid==IDS[-1]:
                assert prov['sourceFigureUrl'].removeprefix('https://cses.fi') in source.decode()
                assert sha256((base/'2419-pyramid.png').read_bytes()).hexdigest()==prov['sourceFigureSha256']
        head,line = code[0].splitlines()
        n,*args = list(map(int,head.split()))
        a = list(map(int,line.split()))
        out = list(map(int,code[1].split()))
        assert n==len(a)
        if pid==IDS[0]:
            assert [maximum_trie(a)]==[max(subarrays_scan(a))]==out
        elif pid==IDS[1]:
            assert [maximum_basis(a)]==[max(subset_scan(a))]==out
        elif pid==IDS[2]:
            vals = set(subset_scan(a))
            assert [len(vals)]==[1<<len(basis(a))]==out
            assert vals=={0,3,5,6}
            for version in (doc,doc['translations']['en']):
                note = version['sections'][4]['blocks'][-1]['text']
                assert all(v in note for v in ('$0$','$3$','$3\\oplus6=5$','$3\\oplus5=6$'))
        elif pid==IDS[3]:
            k, = args
            assert sorted(subset_scan(a))[:k]==k_basis(a,k)==out
        elif pid==IDS[4]:
            vals = subarray_correlation(a)
            assert vals==sorted(subarrays_scan(a))
            assert [len(vals),*vals]==out
        else:
            assert len(EXACT_ROWS)==8 and a==EXACT_ROWS[-1]
            assert [peak_lucas(a)]==[peak_lift(a)]==pyramid_rows(a)[0]==out
            for version in (doc,doc['translations']['en']):
                matches_diagram(version)
        print(pid,out)


def randomized():
    rng = Random(3192)
    for _ in range(140):
        n = rng.randint(1,12)
        a = rng.choices(range(64),k=n)
        subsets = subset_scan(a)
        k = rng.randint(1,len(subsets))
        assert maximum_trie(a)==max(subarrays_scan(a))
        assert maximum_basis(a)==max(subsets)
        assert 1<<len(basis(a))==len(set(subsets))
        assert k_basis(a,k)==sorted(subsets)[:k]
        assert subarray_correlation(a)==sorted(subarrays_scan(a))
        b = rng.choices(range(1,1_000_001),k=n)
        assert peak_lucas(b)==peak_lift(b)==pyramid_rows(b)[0][0]
    print('PASS: 840 seeded independent bitwise comparisons.')


def boundaries():
    assert maximum_trie([8,8,7])==15
    assert maximum_basis([8,8,7])==15
    # This array separates a subset that skips positions from any contiguous range.
    assert maximum_trie([9,8,6])==14 and maximum_basis([9,8,6])==15
    assert maximum_trie([0]*CAP)==0
    assert maximum_trie([1<<29,(1<<29)-1])==(1<<30)-1
    assert maximum_basis([1<<29,(1<<29)-1])==(1<<30)-1
    all_bits = [1<<i for i in range(30)]
    assert all(x<=10**9 for x in all_bits)
    assert len(basis([*all_bits,*([0]*(CAP-30))]))==30
    assert (1<<len(basis(all_bits)))==1_073_741_824
    assert k_basis(all_bits,CAP)==list(range(CAP))
    assert k_basis([0]*CAP,CAP)==[0]*CAP
    assert k_basis([3,3,0],8)==[0]*4+[3]*4

    assert subarray_correlation([5])==[5]
    assert subarray_correlation([5,5])==[0,5]
    # Low- and high-half subspaces of prefix xors, traversed in Gray order,
    # realize every 20-bit xor without any array entry exceeding 10^6.
    gray = [i^(i>>1) for i in range(1024)]
    prefix = gray+[g<<10 for g in gray[1:]]
    a = [u^v for u,v in zip(prefix,prefix[1:])]
    a += [0]*(CAP-len(a))
    assert max(a)<=10**6
    vals = subarray_correlation(a)
    assert len(vals)==1<<20 and all(i==v for i,v in enumerate(vals))

    assert peak_lucas([10**9])==10**9
    assert peak_lucas([6,6])==0
    a = Random(2419).choices(range(1,10**9+1),k=CAP)
    assert peak_lucas(a)==peak_lift(a)


if __name__=='__main__':
    verify_samples()
    randomized()
    boundaries()
    print('PASS: all literal samples, all 36 source figure cells, rank/multiplicity limits, and full sizes.')
