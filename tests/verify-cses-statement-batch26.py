"""Independent trees, exact official witnesses and hierarchy oracles for CSES batch 26."""
from collections import deque
from hashlib import sha256
from html import unescape
from itertools import combinations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-26.json').read_text())


def tree(n, edges):
    graph=[[] for _ in range(n+1)]
    for a,b in edges:
        graph[a].append(b)
        graph[b].append(a)
    assert len(edges)==n-1
    return graph


def tree_layers(graph, root):
    parent=[-1]*len(graph)
    distance=[-1]*len(graph)
    parent[root]=0
    distance[root]=0
    order=[root]
    for a in order:
        for b in graph[a]:
            if b!=parent[a]:
                assert parent[b]==-1
                parent[b]=a
                distance[b]=distance[a]+1
                order.append(b)
    assert len(order)==len(graph)-1
    return parent,distance,order


def tree_matching(graph):
    parent,_,order=tree_layers(graph,1)
    unrestricted=[0]*len(graph)
    no_children_matched=[0]*len(graph)
    for a in reversed(order):
        children=[b for b in graph[a] if b!=parent[a]]
        baseline=sum(unrestricted[b] for b in children)
        no_children_matched[a]=baseline
        unrestricted[a]=baseline+max((1+no_children_matched[b]-unrestricted[b] for b in children),default=0)
    return unrestricted[1]


def valid_matching(chosen, edges):
    edgeids={frozenset(e) for e in edges}
    used=[v for a,b in chosen for v in (a,b)]
    return len(used)==len(set(used)) and all(frozenset(e) in edgeids for e in chosen)


def matching_oracle(edges):
    for count in range((len(edges)+1)//2,-1,-1):
        if any(valid_matching(items,edges) for items in combinations(edges,count)):
            return count
    raise AssertionError('empty matching should always be valid')


def all_pairs_oracle(graph):
    result=[]
    for source in range(1,len(graph)):
        dist={source:0}
        q=deque([source])
        while q:
            a=q.popleft()
            for b in graph[a]:
                if b not in dist:
                    dist[b]=dist[a]+1
                    q.append(b)
        result.append(dist)
    return result


def endpoint_distances(graph):
    _,starts,_=tree_layers(graph,1)
    a=max(range(1,len(graph)),key=starts.__getitem__)
    _,from_a,_=tree_layers(graph,a)
    b=max(range(1,len(graph)),key=from_a.__getitem__)
    _,from_b,_=tree_layers(graph,b)
    return from_a[b],[max(x,y) for x,y in zip(from_a[1:],from_b[1:])],(a,b)


def reroot_sums(graph):
    parent,from_root,order=tree_layers(graph,1)
    count=len(graph)-1
    sizes=[1]*len(graph)
    for a in reversed(order[1:]):
        sizes[parent[a]]+=sizes[a]
    sums=[0]*len(graph)
    sums[1]=sum(from_root[1:])
    for a in order[1:]:
        sums[a]=sums[parent[a]]+count-2*sizes[a]
    return sums[1:]


def binary_lifts(parents):
    lifts=[parents]
    for _ in range(1,(len(parents)-1).bit_length()):
        prev=lifts[-1]
        lifts.append([prev[i] for i in prev])
    return lifts


def climb(lifts,x,k):
    for bit in range(k.bit_length()):
        if k>>bit&1:
            x=lifts[bit][x]
    return x


def manager_oracle(parents,x,k):
    for _ in range(k):
        x=parents[x]
    return x or -1


def levels(parents):
    out=[0]*len(parents)
    for x in range(2,len(parents)):
        out[x]=out[parents[x]]+1
    return out


def lca(lifts,depth,a,b):
    if depth[a]<depth[b]:
        a,b=b,a
    a=climb(lifts,a,depth[a]-depth[b])
    if a==b:
        return a
    for layer in reversed(lifts):
        if layer[a]!=layer[b]:
            a,b=layer[a],layer[b]
    return lifts[0][a]


def lca_oracle(parents,a,b):
    chain=set()
    while a:
        chain.add(a)
        a=parents[a]
    while b not in chain:
        b=parents[b]
        assert b
    return b


def official_samples():
    source_env=environ.get('CSES_BATCH26_SOURCE_DIR')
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
        if ref in ('1687','1688'):
            n,q=header
            p=[0,0,*data[0]]
            assert len(p)==n+1 and all(1<=p[x]<x for x in range(2,n+1))
            assert q==len(data)-1
            lifts=binary_lifts(p)
            if ref=='1687':
                assert [climb(lifts,x,k) or -1 for x,k in data[1:]]==[manager_oracle(p,x,k) for x,k in data[1:]]==out==[3,1,-1]
            else:
                assert [lca(lifts,levels(p),a,b) for a,b in data[1:]]==[lca_oracle(p,a,b) for a,b in data[1:]]==out==[3,1,1]
        else:
            n,=header
            g=tree(n,data)
            if ref=='1130':
                assert valid_matching([(1,2),(3,4)],data)
                assert tree_matching(g)==matching_oracle(data)==out[0]==2
            else:
                d=all_pairs_oracle(g)
                diam,far,_=endpoint_distances(g)
                if ref=='1131':
                    path=(2,1,3,5)
                    assert all(b in g[a] for a,b in zip(path,path[1:]))
                    assert len(path)-1==diam==max(max(r.values()) for r in d)==out[0]==3
                elif ref=='1132':
                    assert far==[max(r.values()) for r in d]==out==[2,3,2,3,3]
                else:
                    assert ref=='1133'
                    assert reroot_sums(g)==[sum(r.values()) for r in d]==out==[6,9,5,8,8]
        print(ref,out)


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(1,11)
        parents=[0,0]+[rng.randint(1,v-1) for v in range(2,n+1)]
        labels=list(range(1,n+1))
        rng.shuffle(labels)
        edges=[(labels[i-1],labels[parents[i]-1]) for i in range(2,n+1)]
        g=tree(n,edges)
        match=tree_matching(g)
        assert match==matching_oracle(edges) and match<=n//2
        diam,far,(a,b)=endpoint_distances(g)
        d=all_pairs_oracle(g)
        assert diam==max(max(r.values()) for r in d)==d[a-1][b]
        assert far==[max(r.values()) for r in d]
        sums=reroot_sums(g)
        assert sums==[sum(r.values()) for r in d] and sum(sums)%2==0

        lifts=binary_lifts(parents)
        depth=levels(parents)
        hops=[(rng.randint(1,n),rng.randint(1,n)) for _ in range(12)]
        assert [climb(lifts,x,k) or -1 for x,k in hops]==[manager_oracle(parents,x,k) for x,k in hops]
        assert [lca(lifts,depth,a,b) for a,b in hops]==[lca_oracle(parents,a,b) for a,b in hops]


def boundaries():
    g=tree(1,[])
    assert tree_matching(g)==0 and endpoint_distances(g)==(0,[0],(1,1)) and reroot_sums(g)==[0]
    for n in (2,3,4,5,8,9):
        path=tree(n,[(a,a+1) for a in range(1,n)])
        assert tree_matching(path)==n//2
        assert endpoint_distances(path)[0]==n-1
    star=tree(8,[(1,a) for a in range(2,9)])
    assert tree_matching(star)==1 and endpoint_distances(star)[1]==[1]+[2]*7
    single=binary_lifts([0,0])
    assert (climb(single,1,1) or -1)==-1 and lca(single,[0,0],1,1)==1
    n=200_000
    long=tree(n,[(a,a+1) for a in range(1,n)])
    sums=reroot_sums(long)
    assert sums[0]==sums[-1]==n*(n-1)//2 and sums[0]>2**31
    assert endpoint_distances(long)[0]==n-1
    del long
    p=[0,0]+list(range(1,n))
    lifts=binary_lifts(p)
    assert climb(lifts,n,n-1)==1 and (climb(lifts,n,n) or -1)==-1
    depth=levels(p)
    assert lca(lifts,depth,n,n//2)==n//2 and lca(lifts,depth,n,n)==n and lca(lifts,depth,1,n)==1


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official examples, 900 differential scenarios, matching cardinality/parity, distance endpoints and 64-bit sums, ancestor bounds and self-inclusive LCA.')
