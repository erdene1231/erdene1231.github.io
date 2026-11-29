"""Independent sliding-window witnesses and the source's literal judge dialogue."""
from collections import Counter
from hashlib import sha256
from heapq import heappop, heappush
from html import unescape
from itertools import combinations
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-46.json').read_text())
IDS = ('cses-3219','cses-1076','cses-1077','cses-3223','cses-3227','cses-3112')
MAX_X = 10**9
MAX_N = 200_000


def windows(a,k):
    for i in range(len(a)-k+1):
        yield a[i:i+k]


def mex_scan(a,k):
    out = []
    for w in windows(a,k):
        has = set(w)
        out.append(next(i for i in range(k+1) if i not in has))
    return out


def mex_heap(a,k):
    missing = list(range(k+1))
    out,counts = [],Counter()
    for i,x in enumerate(a):
        counts[x] += 1
        if i>=k:
            old = a[i-k]
            counts[old] -= 1
            if old<=k and not counts[old]:
                heappush(missing,old)
        if i>=k-1:
            while counts[missing[0]]:
                heappop(missing)
            out.append(missing[0])
    return out


def median_scan(a,k):
    return [sorted(w)[(k-1)//2] for w in windows(a,k)]


def costs_scan(a,k):
    return [min(sum(abs(x-target) for x in w) for target in set(w)) for w in windows(a,k)]


class Fenwick:
    def __init__(self,n):
        self.tree = [0]*(n+1)

    def change(self,pos,d):
        p = pos+1
        while p<len(self.tree):
            self.tree[p] += d
            p += p&-p

    def prefix(self,n):
        result = 0
        while n:
            result += self.tree[n]
            n -= n&-n
        return result

    def rank(self,order):
        pos = 0
        step = 1<<(len(self.tree)-1).bit_length()
        while step:
            nxt = pos+step
            if nxt<len(self.tree) and self.tree[nxt]<order:
                order -= self.tree[nxt]
                pos = nxt
            step //= 2
        return pos


def window_statistics(a,k):
    values = sorted(set(a))
    positions = {x:i for i,x in enumerate(values)}
    counts,sums = Fenwick(len(values)),Fenwick(len(values))
    centers,costs = [],[]
    total = 0
    for i,x in enumerate(a):
        pos = positions[x]
        counts.change(pos,1)
        sums.change(pos,x)
        total += x
        if i>=k:
            old = a[i-k]
            pos = positions[old]
            counts.change(pos,-1)
            sums.change(pos,-old)
            total -= old
        if i>=k-1:
            rank = counts.rank((k+1)//2)
            middle = values[rank]
            left_n,left_sum = counts.prefix(rank),sums.prefix(rank)
            centers.append(middle)
            costs.append(left_n*middle-left_sum + total-left_sum-(k-left_n)*middle)
    return centers,costs


def inversions_scan(a,k):
    return [sum(x>y for x,y in combinations(w,2)) for w in windows(a,k)]


def inversions_fenwick(a,k):
    values = sorted(set(a))
    positions = {x:i for i,x in enumerate(values)}
    tree = Fenwick(len(values))
    out = []
    count = 0
    for i,x in enumerate(a):
        if i>=k:
            q = positions[a[i-k]]
            count -= tree.prefix(q)
            tree.change(q,-1)
        q = positions[x]
        count += min(i,k-1)-tree.prefix(q+1)
        tree.change(q,1)
        if i>=k-1:
            out.append(count)
    return out


def advertisements_scan(a,k):
    out = []
    for w in windows(a,k):
        out.append(max((r-l)*min(w[l:r]) for r in range(1,k+1) for l in range(r)))
    return out


def histogram(w):
    stack = []
    best = 0
    for r,level in enumerate((*w,0)):
        l = r
        while stack and stack[-1][1]>level:
            l,h = stack.pop()
            best = max(best,(r-l)*h)
        if not stack or stack[-1][1]!=level:
            stack.append((l,level))
    return best


def advertisements_stack(a,k):
    return [histogram(w) for w in windows(a,k)]


def recorded_dialogue(text):
    fields = []
    for row in text.splitlines(keepends=True):
        tag,sep,payload = row.partition(' ')
        assert sep==' ' and tag in ('[program]','[grader]') and payload.endswith('\n')
        fields.append((tag[1:-1],payload))
    return fields


def judge_replay(fields,x,upper=MAX_X):
    lo,hi,questions,i = 1,upper,0,0
    assert 1<=x<=upper
    while i<len(fields):
        who,msg = fields[i]
        assert who=='program' and msg.endswith('\n')
        symbol,val = msg.split()
        y = int(val)
        if symbol=='?':
            questions += 1
            assert 1<=y<=upper and questions<=30
            i += 1
            if y<x:
                assert fields[i]==('grader','YES\n')
                lo = max(lo,y+1)
            else:
                assert fields[i]==('grader','NO\n')
                hi = min(hi,y)
        else:
            assert symbol=='!' and i==len(fields)-1 and x==y
            assert lo==hi==x
            return questions
        assert lo<=x<=hi
        i += 1
    raise AssertionError('missing final answer')


def simulated_search(x,upper=MAX_X):
    lo,hi = 1,upper
    transcript = []
    while lo<hi:
        mid = (lo+hi)//2
        transcript.append(('program',f'? {mid}\n'))
        if mid<x:
            transcript.append(('grader','YES\n'))
            lo = mid+1
        else:
            transcript.append(('grader','NO\n'))
            hi = mid
    transcript.append(('program',f'! {lo}\n'))
    return transcript


def samples(doc):
    return [b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH46_SOURCE_DIR')
    for p in PATCHES:
        pid,doc,prov = p['id'],p['statement'],p['statementProvenance']
        code = samples(doc)
        assert code==samples(doc['translations']['en'])
        official = code
        if pid==IDS[-1]:
            assert doc['exampleMode']=='protocol-v1'
            transcript, = code
            fields = recorded_dialogue(transcript)
            official = [''.join(payload for _,payload in fields)]
            assert judge_replay(fields,7)==3
        else:
            assert 'exampleMode' not in doc
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert official==list(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        if pid==IDS[-1]:
            print(pid,'literal seven lines, final ! 7')
            continue
        head,rest = code[0].splitlines()
        n,k = map(int,head.split())
        a = list(map(int,rest.split()))
        expected = list(map(int,code[1].split()))
        assert len(a)==n and len(expected)==n-k+1
        alternatives = {
            IDS[0]: (mex_scan,mex_heap),
            IDS[1]: (median_scan,lambda a,k:window_statistics(a,k)[0]),
            IDS[2]: (costs_scan,lambda a,k:window_statistics(a,k)[1]),
            IDS[3]: (inversions_scan,inversions_fenwick),
            IDS[4]: (advertisements_scan,advertisements_stack),
        }
        scan,alt = alternatives[pid]
        assert scan(a,k)==alt(a,k)==expected,(pid,expected)
        print(pid,expected)


def differential():
    rng = Random(3227)
    for _ in range(150):
        n = rng.randint(1,25)
        k = rng.randint(1,n)
        mex_data = rng.choices((*range(14),MAX_X),k=n)
        a = rng.choices((1,2,3,4,5,9,MAX_X),k=n)
        assert mex_scan(mex_data,k)==mex_heap(mex_data,k)
        median,cost = window_statistics(a,k)
        assert median_scan(a,k)==median and costs_scan(a,k)==cost
        assert inversions_scan(a,k)==inversions_fenwick(a,k)
        assert advertisements_scan(a,k)==advertisements_stack(a,k)
        x = rng.randint(1,MAX_X)
        assert judge_replay(simulated_search(x),x)<=30
    for x in range(1,1025):
        assert judge_replay(simulated_search(x,1024),x,1024)<=10
    print('PASS: 750 window differentials plus 1,174 independent judge simulations.')


def boundaries():
    m = MAX_N
    assert mex_heap([0,0,MAX_X,1],2)==[1,1,0]
    assert mex_heap(list(range(m)),m)==[m]
    assert mex_heap([MAX_X]*m,1)==[0]*m

    assert window_statistics([1,100,2,99],2)==([1,2,2],[99,98,97])
    assert window_statistics([7]*m,1)==([7]*m,[0]*m)
    assert window_statistics([1,MAX_X]*(m//2),m)==([1],[99_999_999_900_000])
    assert inversions_fenwick([4,3,3,2],3)==[2,2]
    assert inversions_fenwick(list(range(m,0,-1)),m)==[19_999_900_000]
    assert inversions_fenwick([MAX_X]*m,m)==[0]

    assert advertisements_stack([10,1,10],3)==[10]
    assert advertisements_stack([3,3,1,3],3)==[6,3]
    assert advertisements_stack([MAX_X]*m,m)==[200_000_000_000_000]
    assert advertisements_stack([1,MAX_X]*(m//2),2)==[MAX_X]*(m-1)

    for x in (1,2,500_000_000,500_000_001,MAX_X-1,MAX_X):
        assert judge_replay(simulated_search(x),x)<=30
    # Equality answers NO; the final answer has no subsequent grader reply.
    assert judge_replay([('program','? 1\n'),('grader','NO\n'),('program','! 1\n')],1)==1


if __name__=='__main__':
    verify_samples()
    differential()
    boundaries()
    print('PASS: five literal batch examples, one exact dialogue, full-size and strict comparison cases.')
