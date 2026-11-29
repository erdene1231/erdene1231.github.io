"""Check original sample data with independent solvers and constructive verifiers."""
from collections import Counter, deque
from functools import lru_cache
from itertools import permutations, product, combinations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ITEMS = json.loads((ROOT / 'audit/cses-statements/statement-patches-03.json').read_text())

def palindrome_ok(source,output):
    return output==output[::-1] and Counter(source)==Counter(output)

def check_palindrome(text,want):
    src = text.strip()
    assert palindrome_ok(src,want.strip())
    assert sum(n%2 for n in Counter(src).values())<=1

def hanoi_min_bfs(n):
    first,target=(0,)*n,(2,)*n
    steps={first:0}
    q=deque([first])
    while q:
        state=q.popleft()
        if state==target:
            return steps[state]
        # State gives the peg of each disk, smallest disk first.
        top=[n,n,n]
        for disk,peg in enumerate(state):
            top[peg]=min(top[peg],disk)
        for a,b in permutations(range(3),2):
            if top[a]<top[b]:
                next_state=state[:top[a]]+(b,)+state[top[a]+1:]
                if next_state not in steps:
                    steps[next_state]=steps[state]+1
                    q.append(next_state)
    raise RuntimeError('unreachable')

def hanoi_check(n,moves):
    stacks=[list(range(n,0,-1)),[],[]]
    for a,b in moves:
        assert 1<=a<=3 and 1<=b<=3 and a!=b
        src,dest=stacks[a-1],stacks[b-1]
        assert src and (not dest or src[-1]<dest[-1]),(src,dest)
        dest.append(src.pop())
    assert stacks==[[],[],list(range(n,0,-1))]

def check_hanoi(text,want):
    n=int(text)
    count,*lines=want.splitlines()
    moves=[tuple(map(int,line.split())) for line in lines]
    assert len(moves)==int(count)==hanoi_min_bfs(n)
    hanoi_check(n,moves)

def playlist_brute(values):
    return max((right-left for left,right in combinations(range(len(values)+1),2)
                if len(set(values[left:right]))==right-left),default=0)

def playlist_linear(values):
    last={}
    start=best=0
    for i,v in enumerate(values):
        start=max(start,last.get(v,-1)+1)
        last[v]=i
        best=max(best,i-start+1)
    return best

def check_playlist(text,want):
    n,*values=map(int,text.split())
    assert len(values)==n
    assert f'{playlist_brute(values)}\n'==want

@lru_cache(maxsize=None)
def coins_brute(a,b):
    if (a,b)==(0,0):
        return True
    return any(a>=x and b>=y and coins_brute(a-x,b-y) for x,y in [(1,2),(2,1)])

def coins_linear(a,b):
    # Count each of the two permitted move types, then check integral solutions.
    x,y=2*b-a,2*a-b
    return x>=0 and y>=0 and x%3==0 and y%3==0

def check_coins(text,want):
    tests,*data=map(int,text.split())
    assert len(data)==2*tests
    got=''.join('YES\n' if coins_brute(a,b) else 'NO\n' for a,b in zip(data[0::2],data[1::2]))
    assert got==want

checkers={'1755':check_palindrome,'2165':check_hanoi,'1141':check_playlist,'1754':check_coins}
for item in ITEMS:
    doc=item['statement']
    mn,en=(tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
           for language in (doc,doc['translations']['en']))
    assert mn==en and len(mn)==2
    checkers[item['ref']](*mn)
    print(item['ref'],'official sample verified')

for n in range(1,6):
    assert hanoi_min_bfs(n)==2**n-1
for n in range(1,7):
    for p in product('ABC',repeat=n):
        if tuple(sorted(p))==p:
            src=''.join(p)
            assert any(palindrome_ok(src,''.join(q)) for q in permutations(p))==(sum(k%2 for k in Counter(src).values())<=1)
        assert playlist_linear(p)==playlist_brute(p)
pairs=list(product(range(31), repeat=2))
assert all(coins_brute(a,b)==coins_linear(a,b) for a,b in pairs)
assert not coins_linear(1_000_000_000,0)
assert coins_linear(999_999_999,999_999_999)
print('Passed 4 samples plus constructive legality/optimality and brute-force cross-checks.')
