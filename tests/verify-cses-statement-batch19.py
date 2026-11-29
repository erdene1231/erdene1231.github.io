"""Independent functional graph, road-network, directed-components and pizza witnesses."""
from collections import deque
from hashlib import sha256
from html import unescape
from itertools import combinations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-19.json').read_text())


def successor_counts(successor):
    incoming=[0]*len(successor)
    for v in successor[1:]:
        incoming[v]+=1
    peeled=[]
    q=deque(i for i in range(1,len(successor)) if incoming[i]==0)
    while q:
        u=q.popleft()
        peeled.append(u)
        v=successor[u]
        incoming[v]-=1
        if incoming[v]==0:
            q.append(v)
    result=[0]*len(successor)
    for u in range(1,len(successor)):
        if incoming[u]==0 or result[u]:
            continue
        cycle=[u]
        v=successor[u]
        while v!=u:
            cycle.append(v)
            v=successor[v]
        for v in cycle:
            result[v]=len(cycle)
    for u in reversed(peeled):
        result[u]=1+result[successor[u]]
    return result[1:]


def successor_oracle(successor, start):
    v=start
    seen=set()
    while v not in seen:
        seen.add(v)
        v=successor[v]
    return len(seen)


class UnionFind:
    def __init__(self,n):
        self.parent=list(range(n+1))
        self.size=[1]*(n+1)
        self.components=n
        self.largest=1

    def root(self,x):
        while self.parent[x]!=x:
            self.parent[x]=self.parent[self.parent[x]]
            x=self.parent[x]
        return x

    def join(self,a,b):
        a,b=self.root(a),self.root(b)
        if a==b:
            return False
        if self.size[a]<self.size[b]:
            a,b=b,a
        self.parent[b]=a
        self.size[a]+=self.size[b]
        self.components-=1
        self.largest=max(self.largest,self.size[a])
        return True


def kruskal(n,roads):
    uf=UnionFind(n)
    cost=sum(c for a,b,c in sorted(roads,key=lambda r:r[2]) if uf.join(a,b))
    return cost if uf.components==1 else None


def adjacency(n,edges,two_way=False):
    adj=[[] for _ in range(n+1)]
    for a,b in edges:
        adj[a].append(b)
        if two_way:
            adj[b].append(a)
    return adj


def reachable(adj, start):
    visited={start}
    q=deque([start])
    while q:
        u=q.popleft()
        for v in adj[u]:
            if v not in visited:
                visited.add(v)
                q.append(v)
    return visited


def mst_oracle(n,roads):
    best=None
    for tree in combinations(roads,n-1):
        undirected=adjacency(n,[(a,b) for a,b,c in tree],True)
        if len(reachable(undirected,1))==n:
            cost=sum(c for _,_,c in tree)
            best=cost if best is None else min(best,cost)
    return best


def construction(n,roads):
    uf=UnionFind(n)
    result=[]
    for a,b in roads:
        uf.join(a,b)
        result.append((uf.components,uf.largest))
    return result


def construction_oracle(n,roads):
    result=[]
    for i in range(1,len(roads)+1):
        graph=adjacency(n,roads[:i],True)
        unseen=set(range(1,n+1))
        sizes=[]
        while unseen:
            component=reachable(graph,min(unseen))
            unseen-=component
            sizes.append(len(component))
        result.append((len(sizes),max(sizes)))
    return result


def missing_route(n,flights):
    forward=reachable(adjacency(n,flights),1)
    if len(forward)!=n:
        return (1,next(v for v in range(1,n+1) if v not in forward))
    reverse=reachable(adjacency(n,[(b,a) for a,b in flights]),1)
    if len(reverse)!=n:
        return (next(v for v in range(1,n+1) if v not in reverse),1)
    return None


def transitive_closure(n, edges):
    reach=[[False]*(n+1) for _ in range(n+1)]
    for v in range(1,n+1):
        reach[v][v]=True
    for a,b in edges:
        reach[a][b]=True
    for v in range(1,n+1):
        for a in range(1,n+1):
            if reach[a][v]:
                for b in range(1,n+1):
                    reach[a][b]|=reach[v][b]
    return reach


def kingdoms(n, edges):
    adj=adjacency(n,edges)
    seen=set()
    post=[]
    for start in range(1,n+1):
        if start in seen:
            continue
        seen.add(start)
        stack=[(start,iter(adj[start]))]
        while stack:
            a,it=stack[-1]
            for b in it:
                if b not in seen:
                    seen.add(b)
                    stack.append((b,iter(adj[b])))
                    break
            else:
                post.append(a)
                stack.pop()
    reverse=adjacency(n,[(b,a) for a,b in edges])
    labels=[0]*(n+1)
    count=0
    for v in reversed(post):
        if labels[v]:
            continue
        count+=1
        labels[v]=count
        q=[v]
        while q:
            for b in reverse[q.pop()]:
                if not labels[b]:
                    labels[b]=count
                    q.append(b)
    return count,labels[1:]


def valid_kingdoms(n, count, labels, reach):
    if len(labels)!=n or set(labels)!=set(range(1,count+1)):
        return False
    return all((labels[a-1]==labels[b-1])==(reach[a][b] and reach[b][a])
               for a in range(1,n+1) for b in range(1,n+1))


def wishes_met(choices, clauses):
    def fulfilled(x):
        return choices[abs(x)-1]==(x>0)
    return all(fulfilled(a) or fulfilled(b) for a,b in clauses)


def pizza(m, clauses):
    def node(literal):
        return 2*abs(literal)-(literal>0)
    edges=[]
    for a,b in clauses:
        edges.extend([(node(-a),node(b)),(node(-b),node(a))])
    _,comp=kingdoms(2*m,edges)
    result=[]
    for x in range(1,m+1):
        yes,no=comp[node(x)-1],comp[node(-x)-1]
        if yes==no:
            return None
        result.append(yes>no)
    return result


def pizza_oracle(m, clauses):
    return next((a for a in product((False,True),repeat=m) if wishes_met(a,clauses)),None)


def official_samples():
    source_env=environ.get('CSES_BATCH19_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
    for item in PATCHES:
        ref=item['ref']
        samples=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=samples(item['statement'])
        assert [sample,answer]==samples(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            memory=128 if ref=='1675' else 512
            assert f'<b>Memory limit:</b> {memory} MB'.encode() in raw
            assert b'<b>Time limit:</b> 1.00 s' in raw
        header,*lines=sample.splitlines()
        if ref=='1751':
            n=int(header)
            successor=[0]+list(map(int,lines[0].split()))
            assert n+1==len(successor)
            assert all(1<=v<=n for v in successor[1:])
            out=list(map(int,answer.split()))
            assert successor_counts(successor)==[successor_oracle(successor,v) for v in range(1,n+1)]==out==[3,3,1,3,4]
        elif ref=='1684':
            n,m=map(int,header.split())
            assert len(lines)==n
            clauses=[]
            for line in lines:
                sign,a,other,b=line.split()
                assert {sign,other}<={'+','-'}
                a,b=int(sign+a),int(other+b)
                assert 1<=abs(a)<=m and 1<=abs(b)<=m
                clauses.append((a,b))
            signs=answer.split()
            assert len(signs)==m and set(signs)<={'+','-'}
            given=[s=='+' for s in signs]
            assert wishes_met(given,clauses)
            assert wishes_met(pizza(m,clauses),clauses) and pizza_oracle(m,clauses) is not None
        else:
            n,m=map(int,header.split())
            graph=[tuple(map(int,line.split())) for line in lines]
            assert len(graph)==m
            if ref=='1675':
                assert kruskal(n,graph)==mst_oracle(n,graph)==int(answer)==14
            elif ref=='1676':
                out=[tuple(map(int,line.split())) for line in answer.splitlines()]
                assert construction(n,graph)==construction_oracle(n,graph)==out==[(4,2),(3,3),(2,3)]
            elif ref=='1682':
                no,witness=answer.splitlines()
                a,b=map(int,witness.split())
                matrix=transitive_closure(n,graph)
                assert no=='NO' and not matrix[a][b] and matrix[b][a]
                assert b not in reachable(adjacency(n,graph),a)
                a1,b1=missing_route(n,graph)
                assert not matrix[a1][b1]
            elif ref=='1683':
                k,*labels=map(int,answer.split())
                assert k==2
                matrix=transitive_closure(n,graph)
                assert valid_kingdoms(n,k,labels,matrix)
                assert valid_kingdoms(n,*kingdoms(n,graph),matrix)
        print(ref,answer.strip().replace('\n',' / '))


def differential():
    rng=Random(20261129)
    for _ in range(150):
        n=rng.randint(1,15)
        successor=[0]+[rng.randint(1,n) for _ in range(n)]
        assert successor_counts(successor)==[successor_oracle(successor,x) for x in range(1,n+1)]

        n=rng.randint(2,6)
        pairs=[p for p in combinations(range(1,n+1),2) if rng.randrange(2)==0]
        roads=[(a,b,rng.randint(1,20)) for a,b in pairs]
        assert kruskal(n,roads)==mst_oracle(n,roads)
        rng.shuffle(pairs)
        if pairs and rng.randrange(2):
            pairs.append(pairs[0])
        assert construction(n,pairs)==construction_oracle(n,pairs)

        directed=[(a,b) for a in range(1,n+1) for b in range(1,n+1) if rng.randrange(4)==0]
        matrix=transitive_closure(n,directed)
        witness=missing_route(n,directed)
        assert (witness is None)==all(matrix[a][b] for a in range(1,n+1) for b in range(1,n+1))
        if witness is not None:
            assert not matrix[witness[0]][witness[1]]
        assert valid_kingdoms(n,*kingdoms(n,directed),matrix)

        m=rng.randint(1,7)
        literals=[x for x in range(-m,m+1) if x]
        clauses=[(rng.choice(literals),rng.choice(literals)) for _ in range(rng.randint(1,13))]
        choices=pizza(m,clauses)
        assert (choices is None)==(pizza_oracle(m,clauses) is None)
        if choices is not None:
            assert wishes_met(choices,clauses)


def boundaries():
    assert successor_counts([0,1])==[1]
    assert successor_counts([0,2,3,4,2])==[4,3,3,3]
    n=200_000
    successor=[0]+list(range(2,n+1))+[n]
    assert successor_counts(successor)==list(range(n,0,-1))
    assert kruskal(4,[(1,2,2),(3,4,1)]) is None
    n=100_000
    assert kruskal(n,[(a,a+1,10**9) for a in range(1,n)])==(n-1)*10**9
    assert construction(4,[(1,2),(1,2),(2,3),(1,3),(3,4)])==[(3,2),(3,2),(2,3),(2,3),(1,4)]
    graph=[(i,i+1) for i in range(1,n)]
    assert missing_route(n,graph)==(2,1)
    assert missing_route(n,graph+[(n,1)]) is None
    assert kingdoms(4,[(1,2),(2,1),(2,3),(3,4),(4,3)])[0]==2
    assert pizza(1,[(1,1),(-1,-1)]) is None
    assert pizza(1,[(-1,-1)])==[False]
    assert wishes_met([True,True],[(1,2)])
    assert pizza_oracle(2,[(1,2),(-1,2),(1,-2)])==(True,True)


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six exact official samples, 900 deterministic differential checks, functional graph and road scales, directed witness orientation, partition equivalence, and 2-SAT choices.')
