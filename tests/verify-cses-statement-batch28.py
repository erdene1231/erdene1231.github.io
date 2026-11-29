"""Exact public CSES samples and independent tree, Josephus and modular-power checks."""
from collections import deque
from hashlib import sha256
from html import unescape
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-28.json').read_text())
MOD=10**9+7


def make_tree(n,edges):
    adj=[[] for _ in range(n+1)]
    for a,b in edges:
        adj[a].append(b)
        adj[b].append(a)
    assert len(edges)==n-1
    return adj


def dissect(adj,entry,blocked):
    parent={entry:0}
    order=[entry]
    for a in order:
        for b in adj[a]:
            if b!=parent[a] and b not in blocked:
                parent[b]=a
                order.append(b)
    size={}
    for a in reversed(order):
        size[a]=1+sum(size[b] for b in adj[a] if parent.get(b)==a)
    largest=lambda a:max([len(order)-size[a]]+[size[b] for b in adj[a] if parent.get(b)==a])
    center=min(order,key=largest)
    assert largest(center)<=len(order)//2
    return center


def component_walk(adj,a,removed):
    stack=[a]
    seen=removed|{a}
    size=0
    while stack:
        u=stack.pop()
        size+=1
        for v in adj[u]:
            if v not in seen:
                seen.add(v)
                stack.append(v)
    return size


def centroids_oracle(adj):
    n=len(adj)-1
    return {a for a in range(1,n+1) if all(component_walk(adj,b,{a})<=n//2 for b in adj[a])}


def count_at_most(depths,limit):
    depths=sorted(depths)
    i,j=0,len(depths)-1
    count=0
    while i<j:
        if depths[i]+depths[j]<=limit:
            count+=j-i
            i+=1
        else:
            j-=1
    return count


def path_count(adj,low,high):
    blocked=set()
    todo=[1]
    total=0
    while todo:
        entry=todo.pop()
        centroid=dissect(adj,entry,blocked)
        blocked.add(centroid)
        depths=[0]
        for child in adj[centroid]:
            if child in blocked:
                continue
            todo.append(child)
            branch=[]
            stack=[(child,centroid,1)]
            while stack:
                a,p,d=stack.pop()
                if d<=high:
                    branch.append(d)
                    for b in adj[a]:
                        if b!=p and b not in blocked:
                            stack.append((b,a,d+1))
            total-=count_at_most(branch,high)-count_at_most(branch,low-1)
            depths.extend(branch)
        total+=count_at_most(depths,high)-count_at_most(depths,low-1)
    return total


def distance_histogram_oracle(adj):
    n=len(adj)-1
    hist=[0]*(n+1)
    for source in range(1,n+1):
        reached={source:0}
        q=deque([source])
        while q:
            u=q.popleft()
            if u>source:
                hist[reached[u]]+=1
            for v in adj[u]:
                if v not in reached:
                    reached[v]=reached[u]+1
                    q.append(v)
    return hist


def josephus(n,k):
    half=(n+1)//2
    if k<=half:
        return 2*k if 2*k<=n else 1
    previous=josephus(n//2,k-half)
    return 2*previous+1 if n%2 else 2*previous-1


def josephus_oracle(n):
    children=deque(range(1,n+1))
    removed=[]
    while children:
        children.rotate(-1)
        removed.append(children.popleft())
    return removed


def modpow(a,b,mod=MOD):
    a%=mod
    value=1
    while b:
        if b&1:
            value=value*a%mod
        a=a*a%mod
        b//=2
    return value


def tower(a,b,c):
    if a%MOD==0:
        return int(b==0 and c>0)
    return modpow(a,modpow(b,c,MOD-1))


def official_samples():
    source_env=environ.get('CSES_BATCH28_SOURCE_DIR')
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
        header,*data=[tuple(map(int,r.split())) for r in sample.splitlines()]
        out=list(map(int,answer.split()))
        if ref in ('2079','2080','2081'):
            n,*r=header
            g=make_tree(n,data)
            if ref=='2079':
                assert out==[3] and out[0] in centroids_oracle(g)
                assert dissect(g,1,set())==3
            else:
                low,high=(r[0],r[0]) if len(r)==1 else r
                hist=distance_histogram_oracle(g)
                total=sum(hist[low:high+1])
                assert out==[path_count(g,low,high)]==[total]==([4] if ref=='2080' else [6])
        else:
            count,=header
            assert len(data)==len(out)==count
            if ref=='2164':
                assert [josephus(n,k) for n,k in data]==[josephus_oracle(n)[k-1] for n,k in data]==out==[2,6,1,1107]
            elif ref=='1095':
                assert [modpow(a,b) for a,b in data]==[a**b%MOD for a,b in data]==out==[81,256,921450052]
            else:
                assert ref=='1712'
                assert [tower(a,b,c) for a,b,c in data]==[pow(a,b**c,MOD) for a,b,c in data]==out==[2187,50625,763327764]
        print(ref,out)


def differential():
    rng=Random(20261129)
    for _ in range(150):
        r=rng.randint
        n=r(1,24)
        labels=list(range(1,n+1))
        rng.shuffle(labels)
        edges=[(labels[a],labels[r(0,a-1)]) for a in range(1,n)]
        g=make_tree(n,edges)
        assert dissect(g,1,set()) in centroids_oracle(g)
        low=r(1,n)
        high=r(low,n)
        hist=distance_histogram_oracle(g)
        assert path_count(g,low,low)==hist[low]
        assert path_count(g,low,high)==sum(hist[low:high+1])

        children=r(1,100)
        seq=josephus_oracle(children)
        k=r(1,children)
        assert josephus(children,k)==seq[k-1]
        a,b=r(0,10**9),r(0,10**9)
        assert modpow(a,b)==pow(a,b,MOD)
        a,b,c=r(0,30),r(0,12),r(0,8)
        assert tower(a,b,c)==pow(a,b**c,MOD)


def boundaries():
    singleton=make_tree(1,[])
    assert centroids_oracle(singleton)=={1} and path_count(singleton,1,1)==0
    path=make_tree(4,[(1,2),(2,3),(3,4)])
    assert centroids_oracle(path)=={2,3}
    assert path_count(path,1,4)==6 and path_count(path,4,4)==0
    assert path_count(path,2,3)==3
    n=200_000
    star=make_tree(n,[(1,i) for i in range(2,n+1)])
    assert dissect(star,1,set())==1
    assert path_count(star,2,2)==(n-1)*(n-2)//2
    for n in range(1,41):
        assert [josephus(n,k) for k in range(1,n+1)]==josephus_oracle(n)
    n=10**9
    assert josephus(n,n)==2*(n-(1<<(n.bit_length()-1)))+1
    assert josephus(n,n//2)==n and josephus(n,1)==2
    assert modpow(0,0)==1 and modpow(0,10**9)==0 and modpow(10**9,0)==1
    assert tower(0,0,0)==0  # 0 raised to (0^0) is 0^1
    assert tower(0,0,1)==1 and tower(0,0,10**9)==1
    assert tower(0,1,0)==0 and tower(0,2,10**9)==0
    assert tower(10**9,10**9,0)==10**9
    assert tower(123456789,10**9,10**9)==pow(123456789,pow(10**9,10**9,MOD-1),MOD)


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official samples, 900 deterministic differential checks, 200,000-tree cardinality, exact Josephus order and billion bounds, and both levels of zero exponentiation.')
