from hashlib import sha256
from itertools import combinations,permutations
from pathlib import Path
from zipfile import ZipFile
import json,re,sys,tempfile,subprocess
from itertools import combinations
R=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/workspace/shared/ioi-future')
P=Path(__file__).resolve().parents[1]/'audit/ioi-statements/2019-VISION-2023-LONGESTTRIP.json'
Z=ZipFile(R/'longesttrip-grader.zip')
doc,p=map(json.loads(P.read_text())['task-934'].get,('statement','statementProvenance'))
h=lambda b:sha256(b).hexdigest()
assert h((R/'longesttrip-en.pdf').read_bytes())==h((R/'longesttrip-judge.pdf').read_bytes())==p['sourceSha256']
assert h((R/'longesttrip-mn.pdf').read_bytes())==p['sourceMnSha256']
assert h((R/'longesttrip-grader.zip').read_bytes())==p['testingToolSha256']
for member,d in (p['fixtureMembers']|p['toolMembers']).items():
    assert h(Z.read(member))==d,(member,d)
def check_fixture(i):
    ip=f'examples/{i:02}.in'; op=f'examples/{i:02}.out'
    tokens=iter(map(int,Z.read(ip).split()))
    outs=Z.read(op).splitlines()
    c=next(tokens); assert len(outs)==3*c+1
    trip_lengths=[]; query_counts=[]; sumN=0; scenarios=[]
    for s in range(c):
        n=next(tokens);d=next(tokens)
        u=[[]]+[[next(tokens) for _ in range(j)] for j in range(1,n)]
        e=lambda a,b: u[max(a,b)][min(a,b)]==1
        assert all(sum([e(a,b),e(a,d_),e(b,d_)])>=d for a,b,d_ in combinations(range(n),3))
        t=list(map(int,outs[3*s+1].split()));l=int(outs[s*3]);q=int(outs[3*s+2])
        assert len(set(t))==len(t)==l and all(0<=x<n for x in t)
        assert all(e(a,b) for a,b in zip(t,t[1:]));assert 0<=q<=32640
        if l<n:
            assert n<10
            assert not any(all(e(a,b) for a,b in zip(t,t[1:])) for t in permutations(range(n),l+1))
        sumN+=n;trip_lengths.append(l);query_counts.append(q);scenarios.append((n,d,u,t,q))
    assert sumN<=1024 and sum(query_counts)<=150000 and int(outs[-1])==max(query_counts)
    assert next(tokens,None) is None
    return scenarios
a=check_fixture(1);b=check_fixture(2)
assert [len(x[3]) for x in a+b]==[5,2,256] and [x[-1] for x in a+b]==[4,3,32640]
def parse_call(s):
    l=s.index('(');return s[:l],json.loads('['+s[l+1:-1]+']')
for lang in [doc,doc['translations']['en']]:
    graphs=[x for x in lang['sections'][4]['blocks'] if x['type']=='diagram']
    traces=[x['rows'] for x in lang['sections'][4]['blocks'] if x['type']=='table']
    for j,(n,d,u,t,q) in enumerate(a):
        z=[[str(a),str(b)] for b in range(n) for a in range(b) if u[b][a]]
        b2=[[i[1:] for i in edge] for edge in graphs[j]['edges']]
        assert sorted(z)==sorted(b2)
        rows=traces[j]
        assert parse_call(rows[0][2])==('longest_trip',[n,d])
        for l,r in zip(rows[1:-1:2],rows[2:-1:2]):
            _,(X,Y)=parse_call(l[2]);assert len(set(X+Y))==len(X+Y) and all(0<=x<n for x in X+Y)
            assert any(u[max(x,y)][min(x,y)]==1 for x in X for y in Y)==json.loads(r[2])
        assert json.loads(rows[-1][2])==t
    code=[x for x in lang['sections'][5]['blocks'] if x['type']=='code']
    for k,ext in enumerate(['in','out']): assert code[k]['text'].encode()==Z.read(f'examples/01.{ext}')
# Replay the tiny sample using exact documented first scenario and legal second-scenario calls.
# For the large sample replay query count, validate the packaged Hamiltonian route against a
# complete fresh set of pairwise query answers. This is a fixture check, not a general solver.
n,d,g,t,q=b[0]
src=r'''
#include "longesttrip.h"
#include <algorithm>
#include <cassert>
#include <vector>
std::vector<int> longest_trip(int N,int D) {
    assert(D==1);
    if(N==5) {
        assert(are_connected({0},{1,2,4,3}));
        assert(are_connected({2},{0}));
        assert(are_connected({2},{3}));
        assert(!are_connected({1,0},{4,3}));
        return {1,0,2,3,4};
    }
    if(N==4) {
        assert(are_connected({0},{1}));
        assert(!are_connected({0,1},{2,3}));
        assert(are_connected({2},{3}));
        return {0,1};
    }
    assert(N==256);
    std::vector<std::vector<bool>> roads(N,std::vector<bool>(N));
    for(int a=0;a<N;++a)for(int b=a+1;b<N;++b)roads[a][b]=roads[b][a]=are_connected({a},{b});
    std::vector<int> route=PAYLOAD;
    for(int i=1;i<N;++i)assert(roads[route[i-1]][route[i]]);
    return route;
}
'''
tmpdir=tempfile.TemporaryDirectory(prefix='ioi23-longesttrip-');tmp=Path(tmpdir.name)
(tmp/'fixture-replay.cpp').write_text(src.replace('PAYLOAD','{'+','.join(map(str,t))+'}'))
for name in ('cpp/longesttrip.h','cpp/grader.cpp',*p['fixtureMembers']):
    (tmp/Path(name).name).write_bytes(Z.read(name))
print('PDF and fixture hashes exact, official four-query trace exact, all graph edges exact; optimal lengths 5, 2, 256 validated independently.')

subprocess.run(['g++','-std=c++17','-O2','grader.cpp','fixture-replay.cpp','-o','replay'],cwd=tmp,check=True)
for i in [1,2]:
    ip,op=(tmp/f'{i:02}.{ext}' for ext in ['in','out'])
    got=subprocess.run([str(tmp/'replay')],input=ip.read_bytes(),stdout=subprocess.PIPE,cwd=tmp,check=True).stdout
    assert got==op.read_bytes(),i
print('Longest Trip: actual grader replay returned both exact official outputs.')
tmpdir.cleanup()

# Vision Program: independent Manhattan distances and actual public C++ grader.
doc,p=map(json.loads(P.read_text())['task-843'].get,('statement','statementProvenance'))
assert h((R/'vision-en.pdf').read_bytes())==h((R/'vision-judge.pdf').read_bytes())==p['sourceSha256']
assert h((R/'vision-mn.pdf').read_bytes())==p['sourceMnSha256']
assert h((R/'vision-grader.zip').read_bytes())==p['testingToolSha256']
Z=ZipFile(R/'vision-grader.zip')
for member,d in (p['fixtureMembers']|p['toolMembers']).items(): assert h(Z.read(member))==d
data=Z.read('examples/01.in');want=Z.read('examples/01.out')
lines=data.decode().splitlines();H,W,K=map(int,lines[0].split())
assert lines[-1]=='-1'
pairs=[tuple(map(int,line.split())) for line in lines[1:-1]]
assert len(pairs)==len(list(combinations(range(H*W),2)))==15
assert len({tuple(sorted((a*W+b,c*W+d))) for a,b,c,d in pairs})==15
assert bytes(''.join(f'{int(abs(a-c)+abs(b-d)==K)}\n' for a,b,c,d in pairs),'ascii')==want
for lang in [doc,doc['translations']['en']]:
    code=[x for x in lang['sections'][5]['blocks'] if x['type']=='code']
    assert [x['text'].encode() for x in code]==[data,want]
    rows=[x['rows'] for x in lang['sections'][4]['blocks'] if x['type']=='table'][0]
    assert [r[2] for r in rows]==['construct_network(2, 3, 3)','add_and([0, 5])','6','add_and([2, 3])','7','add_or([6, 7])','8','<void>'], rows
with tempfile.TemporaryDirectory(prefix='ioi19-vision-') as t:
    tmp=Path(t)
    for name in ['cpp/vision.h','cpp/grader.cpp']:
        (tmp/Path(name).name).write_bytes(Z.read(name))
    (tmp/'trace.cpp').write_text("""#include "vision.h"
#include <cassert>
void construct_network(int H,int W,int K){
  assert(H==2&&W==3&&K==3);
  int a=add_and({0,5}), b=add_and({2,3}), c=add_or({a,b});
  assert(a==6&&b==7&&c==8);
}
""")
    subprocess.run(['g++','-std=c++17','-O2','grader.cpp','trace.cpp','-o','replay'],cwd=tmp,check=True)
    def run(inp):return subprocess.run([str(tmp/'replay')],input=inp,stdout=subprocess.PIPE,cwd=tmp,check=True).stdout
    assert run(data)==want
    assert run(b'2 3 3\n0 0 0 0\n0 0 2 0\n0 0 1 2\n0 0 0 1\n-1\n')==b'-1\n-1\n1\n0\n'
    log=(tmp/'log.txt').read_text().splitlines()
    assert log[:2]==['-1','-1'] and [len(line.split()) for line in log[2:]]==[9,9]
print('Vision: 15 independent distances, actual grader exact output, two invalid coordinates and continued valid-image processing, including log.txt.')
