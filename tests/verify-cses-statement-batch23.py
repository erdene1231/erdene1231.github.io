"""Independent witnesses for six range-query statements and exact primary samples."""
from bisect import bisect_left, bisect_right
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
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-23.json').read_text())


class Fenwick:
    def __init__(self,n):
        self.tree=[0]*(n+1)

    def add(self,index,amount):
        while index<len(self.tree):
            self.tree[index]+=amount
            index+=index&-index

    def prefix(self,index):
        total=0
        while index:
            total+=self.tree[index]
            index-=index&-index
        return total

    def kth(self,rank):
        index=0
        step=1<<((len(self.tree)-1).bit_length()-1)
        while step:
            nxt=index+step
            if nxt<len(self.tree) and self.tree[nxt]<rank:
                rank-=self.tree[nxt]
                index=nxt
            step>>=1
        return index+1


def list_removals(values,positions):
    live=Fenwick(len(values))
    for i in range(1,len(values)+1):
        live.tree[i]=i&-i
    result=[]
    for k in positions:
        p=live.kth(k)
        result.append(values[p-1])
        live.add(p,-1)
    return result


def list_oracle(values,positions):
    values=list(values)
    states=[tuple(values)]
    out=[]
    for p in positions:
        out.append(values.pop(p-1))
        states.append(tuple(values))
    return out,states


def salaries(initial,ops):
    coords=sorted(set(initial)|{b for op,a,b in ops if op=='!'})
    value=list(initial)
    rank={x:i+1 for i,x in enumerate(coords)}
    count=Fenwick(len(coords))
    for x in value:
        count.add(rank[x],1)
    out=[]
    for op,a,b in ops:
        if op=='!':
            count.add(rank[value[a-1]],-1)
            value[a-1]=b
            count.add(rank[b],1)
        else:
            assert op=='?'
            out.append(count.prefix(bisect_right(coords,b))-count.prefix(bisect_left(coords,a)))
    return out


def salary_oracle(initial,ops):
    v=list(initial)
    out=[]
    for op,a,b in ops:
        if op=='!':
            v[a-1]=b
        else:
            out.append(sum(a<=p<=b for p in v))
    return out


class Segment:
    def __init__(self,values,combine,identity):
        self.n=1<<(len(values)-1).bit_length()
        self.merge,self.e=combine,identity
        t=[identity]*(2*self.n)
        t[self.n:self.n+len(values)]=values
        for p in range(self.n-1,0,-1):
            t[p]=combine(t[2*p],t[2*p+1])
        self.t=t

    def update(self,i,value):
        p=self.n+i
        self.t[p]=value
        while p>1:
            p//=2
            self.t[p]=self.merge(self.t[2*p],self.t[2*p+1])

    def range(self,left,right):
        # Half-open interval. Maintain order on both sides for noncommutative merges.
        l,r=self.n+left,self.n+right
        before,after=self.e,self.e
        while l<r:
            if l&1:
                before=self.merge(before,self.t[l])
                l+=1
            if r&1:
                r-=1
                after=self.merge(self.t[r],after)
            l//=2
            r//=2
        return self.merge(before,after)


def prefix_max(initial,ops):
    def combine(l,r):
        return (l[0]+r[0],max(l[1],l[0]+r[1]))

    def leaf(x):
        return (x,max(0,x))

    tree=Segment(list(map(leaf,initial)),combine,(0,0))
    out=[]
    for kind,a,b in ops:
        if kind==1:
            tree.update(a-1,leaf(b))
        else:
            out.append(tree.range(a-1,b)[1])
    return out


def prefix_oracle(initial,ops):
    v=list(initial)
    out=[]
    for kind,a,b in ops:
        if kind==1:
            v[a-1]=b
        else:
            out.append(max(accumulate(v[a-1:b],initial=0)))
    return out


def delivery_minimum(initial,ops):
    n=len(initial)
    p_left=Segment([p-i for i,p in enumerate(initial,1)],min,inf)
    p_right=Segment([p+i for i,p in enumerate(initial,1)],min,inf)
    out=[]
    for kind,k,*update in ops:
        if kind==1:
            x,=update
            p_left.update(k-1,x-k)
            p_right.update(k-1,x+k)
        else:
            out.append(min(p_left.range(0,k)+k,p_right.range(k-1,n)-k))
    return out


def pizza_oracle(initial,ops):
    v=list(initial)
    out=[]
    for kind,k,*update in ops:
        if kind==1:
            v[k-1],=update
        else:
            out.append(min(p+abs(i-k) for i,p in enumerate(v,1)))
    return out


def visible_counts(heights,queries):
    n=len(heights)
    stack=[]
    nearest=[n]*(n+1)
    for i in range(n-1,-1,-1):
        while stack and heights[stack[-1]]<=heights[i]:
            stack.pop()
        nearest[i]=stack[-1] if stack else n
        stack.append(i)
    lift=[nearest]
    for _ in range(1,n.bit_length()):
        prev=lift[-1]
        lift.append([prev[v] for v in prev])
    out=[]
    for a,b in queries:
        i=a-1
        count=1
        for p in range(len(lift)-1,-1,-1):
            if lift[p][i]<b:
                i=lift[p][i]
                count+=1<<p
        out.append(count)
    return out


def visible_oracle(heights,queries):
    return [sum(all(heights[i]>h for h in heights[a-1:i]) for i in range(a-1,b))
            for a,b in queries]


def interval_counts(values,queries):
    count=Fenwick(len(values))
    points=sorted((value,pos) for pos,value in enumerate(values,1))
    events=[]
    for i,(a,b,c,d) in enumerate(queries):
        events.extend([(d,1,i,a,b),(c-1,-1,i,a,b)])
    out=[0]*len(queries)
    p=0
    for cap,sign,i,a,b in sorted(events):
        while p<len(points) and points[p][0]<=cap:
            count.add(points[p][1],1)
            p+=1
        out[i]+=sign*(count.prefix(b)-count.prefix(a-1))
    return out


def interval_oracle(values,queries):
    return [sum(c<=x<=d for x in values[a-1:b]) for a,b,c,d in queries]


def official_samples():
    source_env=environ.get('CSES_BATCH23_SOURCE_DIR')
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
        header,raw_values,*raw_ops=sample.splitlines()
        values=list(map(int,raw_values.split()))
        out=list(map(int,answer.split()))
        if ref=='1749':
            n=int(header)
            assert len(values)==n and len(raw_ops)==1
            positions=list(map(int,raw_ops[0].split()))
            oracle,states=list_oracle(values,positions)
            assert positions and len(positions)==n
            assert list_removals(values,positions)==oracle==out==[1,2,2,6,4]
            assert states==[(2,6,1,4,2),(2,6,4,2),(6,4,2),(6,4),(4,),()]
        else:
            n,q=map(int,header.split())
            assert len(values)==n and len(raw_ops)==q
            if ref=='1144':
                ops=[(op,int(a),int(b)) for op,a,b in (line.split() for line in raw_ops)]
                assert salaries(values,ops)==salary_oracle(values,ops)==out==[3,2]
            else:
                ops=[tuple(map(int,line.split())) for line in raw_ops]
                if ref=='2166':
                    assert prefix_max(values,ops)==prefix_oracle(values,ops)==out==[5,2,0]
                elif ref=='2206':
                    assert delivery_minimum(values,ops)==pizza_oracle(values,ops)==out==[5,4]
                elif ref=='3304':
                    assert visible_counts(values,ops)==visible_oracle(values,ops)==out==[1,3,1]
                else:
                    assert ref=='3163'
                    assert interval_counts(values,ops)==interval_oracle(values,ops)==out==[2,0,8,1]
        print(ref,out)


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(1,45)
        r=lambda l,h:rng.randint(l,h)
        values=[r(1,12) for _ in range(n)]
        positions=[r(1,k) for k in range(n,0,-1)]
        assert list_removals(values,positions)==list_oracle(values,positions)[0]
        salary,prefix,delivery,visible,interval=[],[],[],[],[]
        for i in range(30):
            a=r(1,n)
            b=r(a,n)
            c=r(1,15)
            d=r(c,20)
            decision=r(0,1)
            salary.append(('!',a,r(1,30)) if decision else ('?',c,d))
            prefix.append((1,a,r(-50,50)) if decision else (2,a,b))
            delivery.append((1,a,r(1,30)) if decision else (2,a))
            visible.append((a,b))
            interval.append((a,b,c,d))
        signed=[r(-15,20) for _ in range(n)]
        assert salaries(values,salary)==salary_oracle(values,salary)
        assert prefix_max(signed,prefix)==prefix_oracle(signed,prefix)
        assert delivery_minimum(values,delivery)==pizza_oracle(values,delivery)
        assert visible_counts(values,visible)==visible_oracle(values,visible)
        assert interval_counts(values,interval)==interval_oracle(values,interval)


def boundaries():
    assert list_removals([5],[1])==[5]
    assert list_removals([1,2,3,4],[4,2,2,1])==[4,2,3,1]
    assert salaries([1,10**9,1],[('?',1,1),('!',2,1),('?',1,1),('?',10**9,10**9)])==[2,3,0]
    assert prefix_max([-3,-4,7],[(2,1,2),(2,2,3),(2,1,3)])==[0,3,0]
    assert prefix_max([10**9]*200_000,[(2,1,200_000),(1,200_000,-10**9),(2,1,200_000)])==[2*10**14,199_999*10**9]
    assert delivery_minimum([3],[(2,1),(1,1,10**9),(2,1)])==[3,10**9]
    assert delivery_minimum([1,10,1],[(2,2),(1,1,10),(2,2),(1,3,10),(2,2)])==[2,2,10]
    assert visible_counts([6,2,2,4,4],[(1,5),(2,5),(3,3)])==[1,2,1]
    assert visible_counts(list(range(1,100_001)),[(1,100_000),(98_000,100_000)])==[100_000,2001]
    assert interval_counts([3,3,2,4],[(1,4,3,3),(2,4,2,4),(1,1,1,2)])==[2,3,0]
    assert interval_counts([10**9]*200_000,[(1,200_000,10**9,10**9)])==[200_000]


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six exact official examples, 900 differential scenarios and bounds, strict visibility, closed duplicate intervals and an empty prefix query.')
