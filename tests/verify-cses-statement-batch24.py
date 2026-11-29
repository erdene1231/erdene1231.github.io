"""Independent exact samples and variants for six CSES range-query tasks."""
from bisect import bisect_left, insort
from collections import defaultdict
from functools import cache
from hashlib import sha256
from html import unescape
from itertools import accumulate
from json import loads
from math import inf
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-24.json').read_text())


class Segment:
    def __init__(self,values,combine,identity):
        self.n=1<<(len(values)-1).bit_length()
        self.combine,self.e=combine,identity
        self.t=[identity]*(2*self.n)
        self.t[self.n:self.n+len(values)]=values
        for p in range(self.n-1,0,-1):
            self.t[p]=combine(self.t[2*p],self.t[2*p+1])

    def update(self,i,value):
        p=self.n+i
        self.t[p]=value
        while p>1:
            p//=2
            self.t[p]=self.combine(self.t[2*p],self.t[2*p+1])

    def range(self,left,right):
        l,r=left+self.n,right+self.n
        prefix,suffix=self.e,self.e
        while l<r:
            if l&1:
                prefix=self.combine(prefix,self.t[l])
                l+=1
            if r&1:
                r-=1
                suffix=self.combine(self.t[r],suffix)
            l//=2
            r//=2
        return self.combine(prefix,suffix)


def step(x):
    return x,max(0,x),max(0,x),max(0,x)


def merge_subarray(l,r):
    return (l[0]+r[0],max(l[1],l[0]+r[1]),max(r[2],r[0]+l[2]),max(l[3],r[3],l[2]+r[1]))


def subarray_after_updates(values,updates):
    seg=Segment(list(map(step,values)),merge_subarray,(0,0,0,0))
    out=[]
    for k,x in updates:
        seg.update(k-1,step(x))
        out.append(seg.t[1][3])
    return out


def subarray_intervals(values,queries):
    seg=Segment(list(map(step,values)),merge_subarray,(0,0,0,0))
    return [seg.range(a-1,b)[3] for a,b in queries]


def subarray_exhaustive(values):
    best=0
    for a in range(len(values)):
        total=0
        for b in range(a,len(values)):
            total+=values[b]
            best=max(best,total)
    return best


def dynamic_subarray_oracle(values,updates):
    work=list(values)
    out=[]
    for k,x in updates:
        work[k-1]=x
        out.append(subarray_exhaustive(work))
    return out


def number_distinct(values,queries):
    bit=[0]*(len(values)+1)

    def add(i,value):
        while i<len(bit):
            bit[i]+=value
            i+=i&-i

    def count(i):
        out=0
        while i:
            out+=bit[i]
            i-=i&-i
        return out

    recent={}
    i=0
    results=[0]*len(queries)
    for b,a,q in sorted((b,a,q) for q,(a,b) in enumerate(queries)):
        while i<b:
            value=values[i]
            i+=1
            if value in recent:
                add(recent[value],-1)
            add(i,1)
            recent[value]=i
        results[q]=count(b)-count(a-1)
    return results


def pairwise_distinct(initial,ops):
    values=list(initial)
    positions=defaultdict(list)
    prev=[]
    for p,x in enumerate(values,1):
        before=positions[x]
        prev.append(before[-1] if before else 0)
        before.append(p)
    seg=Segment(prev,max,0)
    out=[]
    for kind,a,b in ops:
        if kind==1:
            old=values[a-1]
            if old==b:
                continue
            old_places=positions[old]
            i=bisect_left(old_places,a)
            assert old_places[i]==a
            if i+1<len(old_places):
                seg.update(old_places[i+1]-1,old_places[i-1] if i else 0)
            old_places.pop(i)
            after=positions[b]
            j=bisect_left(after,a)
            if j<len(after):
                seg.update(after[j]-1,a)
            seg.update(a-1,after[j-1] if j else 0)
            insort(after,a)
            values[a-1]=b
        else:
            out.append('YES' if seg.range(a-1,b)<a else 'NO')
    return out


def distinct_update_oracle(initial,ops):
    values=list(initial)
    out=[]
    for kind,a,b in ops:
        if kind==1:
            values[a-1]=b
        else:
            out.append('YES' if len(set(values[a-1:b]))==b-a+1 else 'NO')
    return out


def increase_cost(values,queries):
    n=len(values)
    prefix=list(accumulate(values,initial=0))
    next_greater=[n]*n
    stack=[]
    for i in range(n-1,-1,-1):
        while stack and values[stack[-1]]<=values[i]:
            stack.pop()
        if stack:
            next_greater[i]=stack[-1]
        stack.append(i)
    result=[]
    for a,b in queries:
        i=a-1
        cost=0
        while i<b:
            j=min(next_greater[i],b)
            cost+=(j-i)*values[i]-(prefix[j]-prefix[i])
            i=j
        result.append(cost)
    return result


def increase_oracle(values,queries):
    result=[]
    for a,b in queries:
        patch=list(values[a-1:b])
        cost=0
        for j in range(1,len(patch)):
            delta=max(0,patch[j-1]-patch[j])
            cost+=delta
            patch[j]+=delta
        result.append(cost)
    return result


def festival_greedy(movies,windows):
    offered=sorted(movies,key=lambda item:item[1])
    out=[]
    for begin,depart in windows:
        next_time=begin
        n=0
        for a,b in offered:
            if b>depart:
                break
            if a>=next_time:
                next_time=b
                n+=1
        out.append(n)
    return out


def festival_oracle(movies,windows):
    result=[]
    for start,end in windows:
        @cache
        def search(time):
            return max((1+search(b) for a,b in movies if time<=a<b<=end),default=0)
        result.append(search(start))
    return result


def official_samples():
    source_env=environ.get('CSES_BATCH24_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    for item in PATCHES:
        ref=item['ref']
        codes=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=codes(item['statement'])
        assert [sample,answer]==codes(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw
        header,*rows=[tuple(map(int,line.split())) for line in sample.splitlines()]
        n,q=header
        if ref=='1664':
            assert len(rows)==n+q
            films,windows=rows[:n],rows[n:]
            out=list(map(int,answer.split()))
            assert festival_greedy(films,windows)==festival_oracle(films,windows)==out==[0,2,1]
        else:
            data,*ops=rows
            assert len(data)==n and len(ops)==q
            if ref=='3356':
                out=answer.split()
                assert pairwise_distinct(data,ops)==distinct_update_oracle(data,ops)==out==['YES','NO','YES']
            else:
                out=list(map(int,answer.split()))
                if ref=='1190':
                    assert subarray_after_updates(data,ops)==dynamic_subarray_oracle(data,ops)==out==[9,13,6]
                elif ref=='3226':
                    assert subarray_intervals(data,ops)==[subarray_exhaustive(data[a-1:b]) for a,b in ops]==out==[6,7,0,3]
                elif ref=='1734':
                    assert number_distinct(data,ops)==[len(set(data[a-1:b])) for a,b in ops]==out==[2,3,3]
                else:
                    assert ref=='2416'
                    assert increase_cost(data,ops)==increase_oracle(data,ops)==out==[2,0,14]
        print(ref,out)


def differential():
    rng=Random(20261129)
    for _ in range(150):
        r=rng.randint
        n=r(1,30)
        data=[r(-20,20) for _ in range(n)]
        positive=[r(1,15) for _ in range(n)]
        queries=[]
        updates=[]
        mixed=[]
        for _ in range(20):
            a=r(1,n)
            b=r(a,n)
            queries.append((a,b))
            updates.append((a,r(-10,10)))
            mixed.append((1,a,r(1,20)) if r(0,1) else (2,a,b))
        assert subarray_after_updates(data,updates)==dynamic_subarray_oracle(data,updates)
        assert subarray_intervals(data,queries)==[subarray_exhaustive(data[a-1:b]) for a,b in queries]
        assert number_distinct(positive,queries)==[len(set(positive[a-1:b])) for a,b in queries]
        assert pairwise_distinct(positive,mixed)==distinct_update_oracle(positive,mixed)
        assert increase_cost(positive,queries)==increase_oracle(positive,queries)
        movies=[(a,r(a+1,25)) for a in (r(1,23) for _ in range(n))]
        stays=[(a,r(a+1,25)) for a in (r(1,23) for _ in range(16))]
        assert festival_greedy(movies,stays)==festival_oracle(movies,stays)


def boundaries():
    assert subarray_after_updates([-5],[(1,-7),(1,9),(1,-1)])==[0,9,0]
    assert subarray_intervals([-3,5,-2,5,-1],[(1,5),(3,3),(1,1)])==[8,0,0]
    assert subarray_intervals([10**9]*200_000,[(1,200_000),(200_000,200_000)])==[2*10**14,10**9]
    assert number_distinct([10**9]*200_000,[(1,200_000),(200_000,200_000)])==[1,1]
    ops=[(2,1,3),(1,2,7),(2,1,3),(2,2,4),(1,4,7),(2,2,4),(1,4,7),(2,4,4)]
    assert pairwise_distinct([2,2,3,4],ops)==['NO','YES','YES','NO','YES']
    assert increase_cost([4,4,2,2],[(1,4),(2,4),(3,4),(4,4),(1,4)])==[4,4,0,0,4]
    assert increase_cost([10**9]+[1]*199_999,[(1,200_000),(2,200_000)])==[199_999*(10**9-1),0]
    assert festival_greedy([(1,2),(2,3),(3,4),(4,5)],[(2,4),(2,5),(5,6)])==[2,3,0]
    assert festival_greedy([(1,10),(3,5),(5,9)],[(1,10)])==[2]
    assert festival_greedy([(i,i+1) for i in range(1,200_001)],[(1,200_001)])==[200_000]


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official examples, 900 deterministic differential scenarios, empty subarrays, mutations, repeated values, untouched hypothetical ranges, and exact-time transitions.')
