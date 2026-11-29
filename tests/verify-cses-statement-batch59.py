"""Verify exact CSES samples, native matrices, and independent answer formulations."""
from collections import deque
from functools import lru_cache
from hashlib import sha256
from heapq import heapify, heappop, heappush
from html import unescape
from itertools import permutations
import json
from math import factorial
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-59.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH59_SOURCE_DIR'])
MOD=10**9+7
GOAL=bytes(range(1,10))
SWAPS=tuple((a,b) for a in range(9) for b in range(a+1,9)
            if abs(a//3-b//3)+abs(a%3-b%3)==1)


def splits_fast(a):
    pref=[0,1]
    left=0
    last={}
    for i,x in enumerate(a):
        left=max(left,last.get(x,-1)+1)
        last[x]=i
        count=(pref[i+1]-pref[left])%MOD
        pref.append((pref[-1]+count)%MOD)
    return count


def splits_direct(a):
    witnesses=set()
    for bits in range(1<<(len(a)-1)):
        starts=[0]+[i+1 for i in range(len(a)-1) if bits>>i&1]+[len(a)]
        parts=tuple(tuple(a[l:r]) for l,r in zip(starts,starts[1:]))
        if all(len(part)==len(set(part)) for part in parts):
            witnesses.add(parts)
    return witnesses


def neighbors(state):
    b=bytearray(state)
    for i,j in SWAPS:
        b[i],b[j]=b[j],b[i]
        yield bytes(b)
        b[i],b[j]=b[j],b[i]


@lru_cache(maxsize=1)
def swap_distances():
    answer={GOAL:0}
    pending=[GOAL]
    for state in pending:
        d=answer[state]+1
        for nxt in neighbors(state):
            if nxt not in answer:
                answer[nxt]=d
                pending.append(nxt)
    return answer


def swap_bidirect(initial):
    if initial==GOAL:
        return 0
    left,right={initial},{GOAL}
    past_l,past_r={initial:0},{GOAL:0}
    while left and right:
        if len(left)>len(right):
            left,right,past_l,past_r=right,left,past_r,past_l
        upcoming=set()
        hits=[]
        for state in left:
            d=past_l[state]+1
            # Build the independent neighbor list by row and column.
            grid=[list(state[i:i+3]) for i in range(0,9,3)]
            for r in range(3):
                for c in range(3):
                    for dr,dc in ((0,1),(1,0)):
                        rr,cc=r+dr,c+dc
                        if rr==3 or cc==3:
                            continue
                        grid[r][c],grid[rr][cc]=grid[rr][cc],grid[r][c]
                        nxt=bytes(v for row in grid for v in row)
                        grid[r][c],grid[rr][cc]=grid[rr][cc],grid[r][c]
                        if nxt in past_r:
                            hits.append(d+past_r[nxt])
                        if nxt not in past_l:
                            upcoming.add(nxt)
                            past_l[nxt]=d
        if hits:
            return min(hits)
        left=upcoming
    raise AssertionError(initial)


def no_adjacent_consecutives(a):
    return all(abs(x-y)!=1 for x,y in zip(a,a[1:]))


@lru_cache(maxsize=12)
def lex_brute(n):
    return next((p for p in permutations(range(1,n+1)) if no_adjacent_consecutives(p)),None)


def lex_fast(n):
    free=deque(range(1,n+1))
    built=[]
    while len(free)>6:
        skipped=[]
        while built and abs(built[-1]-free[0])==1:
            skipped.append(free.popleft())
        built.append(free.popleft())
        free.extendleft(reversed(skipped))
    # For at least six unused values the complement of the unwanted chain
    # has a Hamilton cycle (minimum degree at least half its order).
    for tail in permutations(free):
        if (not built or abs(built[-1]-tail[0])!=1) and no_adjacent_consecutives(tail):
            return built+list(tail)
    return None


def table_count_grouped(n,v):
    full=min(n,v//n)
    down=full+1
    count=full*n
    while down<=n:
        q=v//down
        if not q:
            break
        stop=min(n,v//q)
        count+=q*(stop-down+1)
        down=stop+1
    return count


def table_median(n):
    mid=(n*n+1)//2
    left,right=1,n*n
    while left<right:
        trial=(left+right)//2
        if table_count_grouped(n,trial)>=mid:
            right=trial
        else:
            left=trial+1
    return left


def bubble_one(a):
    a=a[:]
    for i in range(len(a)-1):
        if a[i]>a[i+1]:
            a[i],a[i+1]=a[i+1],a[i]
    return a


def bubble_direct(a,k=None):
    trace=[]
    while k is None or len(trace)<k:
        updated=bubble_one(a)
        if updated==a:
            break
        trace.append(updated)
        a=updated
    return a,trace


def bubble_round_count(a):
    target=sorted(range(len(a)),key=lambda i:a[i])
    return max(old-new for new,old in enumerate(target))


def bubble_after(a,k):
    k=min(k,len(a)-1)
    heap=a[:k+1]
    heapify(heap)
    out=[]
    for value in a[k+1:]:
        out.append(heappop(heap))
        heappush(heap,value)
    return out+[heappop(heap) for _ in range(len(heap))]


def native_math(text):
    return re.findall(r'\$([^$]+)\$',text)


def source_math(html):
    return re.findall(r'<span class="math math-inline">(.*?)</span>',html)


def normalized(text):
    return re.sub(r'\s+','',unescape(text))


def matrix_from_original(html):
    tex=unescape(re.search(r'\\begin\{matrix\}(.*?)\\end\{matrix\}',html,re.S).group(1))
    return [[c.strip() for c in row.strip().split('&')] for row in tex.split(r'\\') if row.strip()]


def verify_original():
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
        detail=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:img|svg|figure)\b',detail,re.I)
        bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S)
        formal=list(map(normalized,source_math(bounds.group(1)))) if bounds else []
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==(4 if ref=='3175' else 2)
        for doc in (item['statement'],item['statement']['translations']['en']):
            blocks=doc['sections'][4]['blocks']
            assert [x['text'] for x in blocks if x['type']=='code']==samples
            native=list(map(normalized,native_math(doc['sections'][3]['blocks'][0]['text'])))
            if ref=='1670':
                assert not formal and native==[r'3\times3',r'1,2,\ldots,9']
            else:
                assert native==formal,ref
            if ref in ('1670','2422'):
                original=matrix_from_original(html)
                diagram=doc['sections'][0]['blocks'][1]
                assert diagram['kind']=='array' and diagram['rows']==original
                numbers=[[int(c) for c in row] for row in original]
                assert numbers==([[1,2,3],[4,5,6],[7,8,9]] if ref=='1670'
                                 else [[i*j for j in range(1,4)] for i in range(1,4)])
                if ref=='2422':
                    native_numbers=native_math(doc['sections'][0]['blocks'][2]['text'])[0]
                    assert json.loads(native_numbers)==sorted(v for row in numbers for v in row)
            if ref=='3190':
                official=[x for x in source_math(html.split('Explanation',1)[1]) if x.startswith('[')]
                assert [x[1:-1] for x in blocks[-1]['items']]==official
                official_splits={tuple(tuple(part) for part in json.loads('['+x+']')) for x in official}
                assert official_splits==splits_direct([1,2,1,3])
            if ref=='3151':
                official=[s for s in source_math(html.split('Explanation',1)[1]) if s.startswith('[')]
                actual=native_math(blocks[-1]['text'])
                assert actual==official and list(map(json.loads,actual))==bubble_direct([3,2,4,1,4])[1]
        for raw_in,raw_out in zip(samples[::2],samples[1::2],strict=True):
            if ref=='3190':
                n,*a=map(int,raw_in.split())
                assert n==len(a) and splits_fast(a)==len(splits_direct(a))==int(raw_out)
            elif ref=='1670':
                start=bytes(map(int,raw_in.split()))
                assert len(start)==9 and set(start)==set(GOAL)
                assert swap_distances()[start]==swap_bidirect(start)==int(raw_out)
            elif ref=='3175':
                n=int(raw_in)
                expected=None if raw_out=='NO SOLUTION\n' else tuple(map(int,raw_out.split()))
                assert lex_brute(n)==expected
                fast=lex_fast(n)
                assert (tuple(fast) if fast is not None else None)==expected
            elif ref=='2422':
                n=int(raw_in)
                values=sorted(i*j for i in range(1,n+1) for j in range(1,n+1))
                assert table_median(n)==values[len(values)//2]==int(raw_out)
            elif ref=='3151':
                n,*a=map(int,raw_in.split())
                assert len(a)==n and bubble_round_count(a)==len(bubble_direct(a)[1])==int(raw_out)
            elif ref=='3152':
                n,k,*a=map(int,raw_in.split())
                assert len(a)==n and bubble_after(a,k)==bubble_direct(a,k)[0]==list(map(int,raw_out.split()))
        print('PASS official source, exact examples and independent answer:',ref)


def randomized():
    rng=random.Random(319016703175242231513152)
    for _ in range(150):
        a=[rng.randrange(1,9) for _ in range(rng.randrange(1,12))]
        assert splits_fast(a)==len(splits_direct(a))
        start=bytes(rng.sample(range(1,10),9))
        assert swap_bidirect(start)==swap_distances()[start]
        n=rng.randrange(1,11)
        got=lex_fast(n)
        assert (tuple(got) if got is not None else None)==lex_brute(n)
        n=rng.randrange(1,100,2)
        assert table_median(n)==sorted(i*j for i in range(1,n+1) for j in range(1,n+1))[n*n//2]
        a=[rng.randrange(1,13) for _ in range(rng.randrange(1,35))]
        assert bubble_round_count(a)==len(bubble_direct(a)[1])
        k=rng.randrange(len(a)+4)
        assert bubble_after(a,k)==bubble_direct(a,k)[0]


def boundaries():
    n=2*10**5
    assert splits_fast(list(range(1,n+1)))==pow(2,n-1,MOD)
    assert splits_fast([10**9]*n)==1
    assert len(swap_distances())==factorial(9) and swap_distances()[GOAL]==0
    assert swap_bidirect(bytes(range(9,0,-1)))==swap_distances()[bytes(range(9,0,-1))]
    chosen=lex_fast(10**6)
    assert len(chosen)==len(set(chosen))==10**6 and min(chosen)==1 and max(chosen)==10**6
    assert no_adjacent_consecutives(chosen) and chosen[:6]==[1,3,5,2,4,6]
    del chosen
    n=999_999
    median=table_median(n)
    direct=lambda v:sum(min(n,v//i) for i in range(1,n+1))
    assert direct(median-1)<(n*n+1)//2<=direct(median)
    assert median>2**32
    n=2*10**5
    rev=list(range(n,0,-1))
    assert bubble_round_count(rev)==n-1
    assert bubble_round_count([1,1,2])==0
    assert bubble_after(rev,0)==rev
    assert bubble_after(rev,1)==list(range(n-1,0,-1))+[n]
    assert bubble_after(rev,10**9)==list(range(1,n+1))


if __name__=='__main__':
    verify_original()
    randomized()
    boundaries()
    print('PASS seven original sample pairs, two native matrices, exact explanations, 900 seeded comparisons and maximum dimensions.')
