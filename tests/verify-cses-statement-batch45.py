"""Independently check primary CSES samples, published bounds and numerical witnesses."""
from functools import reduce
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
import json
from operator import or_, xor
import os
from pathlib import Path
import random
import re

ROOT = Path(__file__).resolve().parents[1]
BATCH = json.loads((ROOT/'audit/cses-statements/statement-patches-45.json').read_text())
SOURCE = Path(os.environ['CSES_BATCH45_SOURCE_DIR'])
FOLDS = {'3220': sum, '3221': min, '3426': lambda x: reduce(xor,x), '3405': lambda x: reduce(or_,x)}
OPS = {'3220': int.__add__, '3221': min, '3426': xor, '3405': or_}


def generate(n, x, a, b, c):
    for _ in range(n):
        yield x
        x = (a*x+b) % c


def generate_direct(n, x, a, b, c):
    # Independent affine-composition evaluation of the i-th position.
    power, offset, out = 1, 0, [x]
    for _ in range(1,n):
        power = a*power % c
        offset = (a*offset+b) % c
        out.append((power*x+offset) % c)
    return out


def aggregate_direct(values,k,ref):
    return [FOLDS[ref](values[i:i+k]) for i in range(len(values)-k+1)]


def aggregate_queue(values,k,op):
    incoming, leaving = [], []
    for i,v in enumerate(values):
        if i >= k:
            if not leaving:
                while incoming:
                    x,_ = incoming.pop()
                    leaving.append((x,op(x,leaving[-1][1]) if leaving else x))
            leaving.pop()
        incoming.append((v,op(incoming[-1][1],v) if incoming else v))
        if i+1 >= k:
            yield op(leaving[-1][1],incoming[-1][1]) if leaving else incoming[-1][1]


def frequency_direct(values,k):
    pairs=[]
    for i in range(len(values)-k+1):
        window = values[i:i+k]
        members = set(window)
        pairs.append((len(members),min(members,key=lambda x: (-window.count(x),x))))
    return pairs


def frequency_window(values,k,need_mode=True):
    counts,heap={},[]
    def set_count(v,delta):
        n = counts.get(v,0)+delta
        if n:
            counts[v]=n
            if need_mode:
                heappush(heap,(-n,v))
        else:
            del counts[v]
    for i,v in enumerate(values):
        if i >= k:
            set_count(values[i-k],-1)
        set_count(v,1)
        if i+1 >= k:
            if need_mode:
                while counts.get(heap[0][1],0) != -heap[0][0]:
                    heappop(heap)
                yield len(counts),heap[0][1]
            else:
                yield len(counts)


def math_from_html(html):
    return re.findall(r'<span class="math math-inline">(.*?)</span>',html)


def math_from_text(text):
    return re.findall(r'\$([^$]+)\$',text)


def clean(math):
    return re.sub(r'\s+','',unescape(math)).replace(r'\dots',r'\ldots')


def verify_primary():
    license_raw = (SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in license_raw
    assert b'input from standard input and write output to standard output' in license_raw
    for item in BATCH:
        ref = item['ref']
        raw = (SOURCE/(ref+'.html')).read_bytes()
        html = raw.decode()
        prov = item['statementProvenance']
        assert sha256(raw).hexdigest() == prov['sourceSha256'] == item['source_html_sha256']
        assert sha256(license_raw).hexdigest() == prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        bounds = re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        inputs = re.search(r'<h1 id="input">Input</h1>(.*?)<h1 id="output">',html,re.S).group(1)
        samples = [unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        n,k,*data = map(int,samples[0].split())
        actual = list(map(int,samples[1].split()))
        if ref in FOLDS:
            arr = list(generate(n,*data))
            assert arr==generate_direct(n,*data)==[3,0,1,8,2,4,7,6]
            direct = aggregate_direct(arr,k,ref)
            assert direct == list(aggregate_queue(arr,k,OPS[ref]))
            assert [reduce(xor,direct)] == actual
            explanation = re.search(r'<p>Explanation:(.*?)</p>',html,re.S).group(1)
            sample_math = math_from_html(explanation)
            assert list(map(int,sample_math[-5:-1])) == direct
        else:
            assert len(data)==n
            desc = frequency_direct(data,k)
            assert desc == list(frequency_window(data,k))
            metric = 0 if ref=='3222' else 1
            assert [res[metric] for res in desc] == actual
        for doc in (item['statement'],item['statement']['translations']['en']):
            blocks = doc['sections'][4]['blocks']
            assert [b['text'] for b in blocks if b['type']=='code'] == samples
            assert list(map(clean,math_from_html(bounds))) == list(map(clean,math_from_text(doc['sections'][3]['blocks'][0]['text'])))
            source_input = set(map(clean,math_from_html(inputs)))
            native_input = set(map(clean,math_from_text(doc['sections'][1]['blocks'][0]['text'])))
            assert source_input <= native_input
            if ref in FOLDS:
                array_and_structure = math_from_text(blocks[4]['text'])
                results_and_xor = math_from_text(blocks[5]['text'])
                assert clean(array_and_structure[0]) == clean(sample_math[0])
                assert [int(x) for x in results_and_xor[:-1]] == direct
                assert clean(results_and_xor[-1]) == clean(sample_math[-1])
        print('PASS official source identity, bounds, exact sample bytes, and independent output:',ref)


def verify_generated():
    rng = random.Random(322032213426340532223224)
    for _ in range(200):
        n = rng.randint(1,65)
        k = rng.randint(1,n)
        x,a,b = (rng.randrange(10**9+1) for _ in range(3))
        c = rng.choice([1,10**9,rng.randint(2,120)])
        values = list(generate(n,x,a,b,c))
        assert values == generate_direct(n,x,a,b,c)
        for ref,op in OPS.items():
            fast = list(aggregate_queue(values,k,op))
            slow = aggregate_direct(values,k,ref)
            assert fast == slow,ref
            assert reduce(xor,fast) == reduce(xor,slow),ref
        explicit = [1+max(0,v) % 100 for v in values]
        assert list(frequency_window(explicit,k)) == frequency_direct(explicit,k)


def verify_boundaries():
    # The first entry is x, even when x >= c; c=1 zeros only later entries.
    assert list(generate(4,10**9,10**9,10**9,1)) == [10**9,0,0,0]
    assert list(generate(2,10**9,10**9,10**9,10**9-1)) == [10**9,2]
    assert list(aggregate_queue([3,4],2,or_)) == [7]
    assert reduce(xor,aggregate_queue([3,4,6],2,or_)) == 1
    assert list(aggregate_queue([10,1,1,9],2,min)) == [1,1,1]
    assert list(frequency_window([10,2,3,3],2)) == [(2,2),(2,2),(1,3)]
    assert list(frequency_window([9,9,2,2,9,2],3)) == [(2,9),(2,2),(2,2),(2,2)]
    n=10**7
    large=10**9+(n-1)*(10**9-1)
    assert large==9_999_999_990_000_001
    assert sum(generate(n,10**9,0,10**9-1,10**9))==large
    assert reduce(xor,generate(n,1,0,1,2))==0  # maximum number of k=1 windows
    n=2*10**5
    values=list(range(1,n+1))
    assert list(frequency_window(values,n))==[(n,1)]
    assert sum(1 for v in frequency_window(values,1,need_mode=False) if v==1)==n


if __name__=='__main__':
    verify_primary()
    verify_generated()
    verify_boundaries()
    print('PASS 6 primary samples, 1,200 seeded comparisons, numeric tie-breaking, generator edge cases, and actual maximum-size operations.')
