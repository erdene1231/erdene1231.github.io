"""Independent exact-integer geometry and official-sample witnesses for batch 39."""
from bisect import bisect_left, bisect_right
from hashlib import sha256
from heapq import merge
from html import unescape
from itertools import combinations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-39.json').read_text())
IDS = ('cses-2194','cses-2195','cses-3410','cses-3411','cses-1740','cses-3427')
CAP = 10**9


def squared(p,q):
    return (p[0]-q[0])**2+(p[1]-q[1])**2


def closest_scan(points):
    return min(squared(p,q) for p,q in combinations(points,2))


def closest_divide(points):
    def y_key(p):
        return p[1]
    x = sorted(points)

    def find(lo,hi):
        if hi-lo<=3:
            sample = x[lo:hi]
            return sorted(sample,key=y_key),closest_scan(sample)
        mid = (lo+hi)//2
        a,best_l = find(lo,mid)
        b,best_r = find(mid,hi)
        best = min(best_l,best_r)
        ordered = list(merge(a,b,key=y_key))
        column = x[mid][0]
        strip = [p for p in ordered if (p[0]-column)**2<best]
        for i,p in enumerate(strip):
            j = i+1
            while j<len(strip) and (strip[j][1]-p[1])**2<best:
                best = min(best,squared(p,strip[j]))
                j += 1
        return ordered,best

    return find(0,len(points))[1]


def cross(a,b,c):
    return (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])


def hull_support(points):
    result = set()
    for a,b in combinations(points,2):
        signs = [cross(a,b,p) for p in points]
        if all(x>=0 for x in signs) or all(x<=0 for x in signs):
            result.update((a,b))
    return result


def hull_chain(points):
    # Keep collinear boundary points by removing only strict right turns.
    def half(seq):
        stack = []
        for p in seq:
            while len(stack)>=2 and cross(*stack[-2:],p)<0:
                stack.pop()
            stack.append(p)
        return stack
    points = sorted(points)
    return set(half(points)) | set(half(reversed(points)))


def manhattan(a,b):
    return abs(a[0]-b[0])+abs(a[1]-b[1])


def max_prefix_scan(points):
    out = []
    running = 0
    for i,b in enumerate(points):
        running = max(running,max((manhattan(a,b) for a in points[:i]),default=0))
        out.append(running)
    return out


def max_prefix_extrema(points):
    x,y = points[0]
    lo = [x+y,x-y]
    hi = lo.copy()
    out = []
    for x,y in points:
        for i,v in enumerate((x+y,x-y)):
            lo[i] = min(lo[i],v)
            hi[i] = max(hi[i],v)
        out.append(max(b-a for a,b in zip(lo,hi)))
    return out


def total_scan(points):
    return sum(manhattan(a,b) for a,b in combinations(points,2))


def total_prefix(points):
    out = 0
    for coord in (0,1):
        prefix = 0
        for i,v in enumerate(sorted(p[coord] for p in points)):
            out += i*v-prefix
            prefix += v
    return out


def crossings_scan(segments):
    horizontals = [s for s in segments if s[1]==s[3]]
    verticals = [s for s in segments if s[0]==s[2]]
    return sum(x1<v<x2 and y1<y<y2 for (x1,y,x2,_),(v,y1,_,y2) in product(horizontals,verticals))


def crossings_sweep(segments):
    # A closed range Fenwick query is equivalent here because the official
    # input excludes any intersection lying at either segment's endpoint.
    ys = sorted({y1 for x1,y1,x2,y2 in segments if y1==y2})
    fenwick = [0]*(len(ys)+1)

    def add(i,v):
        while i<len(fenwick):
            fenwick[i] += v
            i += i&-i

    def prefix(i):
        ans = 0
        while i:
            ans += fenwick[i]
            i -= i&-i
        return ans

    events = []
    for x1,y1,x2,y2 in segments:
        if y1==y2:
            y = bisect_left(ys,y1)+1
            events.extend(((x1,0,y,0),(x2,2,y,0)))
        else:
            events.append((x1,1,bisect_left(ys,y1),bisect_right(ys,y2)))

    ans = 0
    for _,kind,a,b in sorted(events):
        if kind==1:
            ans += prefix(b)-prefix(a)
        else:
            add(a,1 if kind==0 else -1)
    return ans


def trace_scan(m,segments):
    return [max(((m-x)*a+x*b)//m for a,b in segments) for x in range(m+1)]


def trace_hull(m,segments):
    slope_max = {}
    for y1,y2 in segments:
        slope,remainder = divmod(y2-y1,m)
        assert remainder==0
        slope_max[slope] = max(slope_max.get(slope,y1),y1)
    envelope = []
    for slope,intercept in sorted(slope_max.items()):
        while len(envelope)>=2:
            s0,h0 = envelope[-2]
            s1,h1 = envelope[-1]
            if (h0-h1)*(slope-s1)<(h1-intercept)*(s1-s0):
                break
            envelope.pop()
        envelope.append((slope,intercept))
    result = []
    index = 0
    for x in range(m+1):
        def value(i):
            s,h = envelope[i]
            return s*x+h
        while index+1<len(envelope) and value(index+1)>=value(index):
            index += 1
        result.append(value(index))
    return result


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH39_SOURCE_DIR')
    for p in PATCHES:
        pid,doc,prov = p['id'],p['statement'],p['statementProvenance']
        input_text,output_text = samples(doc)
        assert (input_text,output_text)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(p['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==p['source_html_sha256']
            assert (input_text,output_text)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        h,*rows = input_text.splitlines()
        n,*rest = map(int,h.split())
        points = [tuple(map(int,row.split())) for row in rows]
        assert len(points)==n
        expect = list(map(int,output_text.split()))
        if pid==IDS[0]:
            assert len(set(points))==n
            actual = [closest_scan(points)]
            assert actual==[closest_divide(points)]
        elif pid==IDS[1]:
            assert len(set(points))==n
            k,*outputs = expect
            input_order = list(zip(outputs[::2],outputs[1::2]))
            assert len(input_order)==len(set(input_order))==k and len(outputs)==2*k
            assert set(input_order)==hull_support(points)==hull_chain(points)
            actual = [k,*outputs]   # Any order is valid; preserve the official sample order.
        elif pid==IDS[2]:
            assert len(set(points))==n
            actual = max_prefix_scan(points)
            assert actual==max_prefix_extrema(points)
        elif pid==IDS[3]:
            assert len(set(points))==n
            actual = [total_scan(points)]
            assert actual==[total_prefix(points)]
        elif pid==IDS[4]:
            actual = [crossings_scan(points)]
            assert actual==[crossings_sweep(points)]
        else:
            m,=rest
            assert all((y2-y1)%m==0 for y1,y2 in points)
            actual = trace_scan(m,points)
            assert len(actual)==m+1 and actual==trace_hull(m,points)
        assert actual==expect,(pid,actual,expect)
        print(pid,expect)


def differential():
    rng = Random(3427)
    grid = list(product(range(-6,7),repeat=2))
    for _ in range(140):
        points = rng.sample(grid,rng.randint(3,23))
        if all(cross(points[0],points[1],p)==0 for p in points):
            points.append(next(p for p in grid if cross(points[0],points[1],p)!=0))
        assert closest_scan(points)==closest_divide(points)
        assert hull_support(points)==hull_chain(points)
        assert max_prefix_scan(points)==max_prefix_extrema(points)
        assert total_scan(points)==total_prefix(points)

        # Even interior lines and odd endpoints ensure valid strict crossings.
        lines = []
        for y in rng.sample(range(-8,9,2),rng.randint(0,7)):
            a,b = sorted(rng.sample(range(-11,12,2),2))
            lines.append((a,y,b,y))
        for x in rng.sample(range(-8,9,2),rng.randint(1,7)):
            a,b = sorted(rng.sample(range(-11,12,2),2))
            lines.append((x,a,x,b))
        assert crossings_scan(lines)==crossings_sweep(lines)

        m = rng.randint(1,20)
        starts = [rng.randint(0,190) for _ in range(rng.randint(1,17))]
        lines = [(a,a+m*rng.randint(-min(a//m,5),min((200-a)//m,5))) for a in starts]
        assert trace_scan(m,lines)==trace_hull(m,lines)
    print('PASS: 840 deterministic differential geometry cases.')


def boundaries():
    ends = [(-CAP,-CAP),(CAP,CAP)]
    assert closest_divide(ends)==closest_scan(ends)==8_000_000_000_000_000_000
    assert closest_scan([(0,0),(0,3),(2,2),(3,3)])==2
    assert closest_divide([(i*10,i%2) for i in range(200_000)])==101

    board = list(product(range(4),repeat=2))
    assert hull_chain(board)==hull_support(board)=={p for p in board if 0 in p or 3 in p}
    perimeter = [(i,0) for i in range(50_000)]+[(50_000,i) for i in range(50_000)]
    perimeter += [(50_000-i,50_000) for i in range(50_000)]+[(0,50_000-i) for i in range(50_000)]
    assert len(set(perimeter))==200_000
    assert hull_chain(perimeter)==set(perimeter)
    assert max_prefix_extrema(ends)==[0,4_000_000_000]
    assert max_prefix_extrema([(-CAP,0)])==[0] and total_prefix([(CAP,0)])==0

    count = 100_000
    left = [(-CAP,-CAP+i) for i in range(count)]
    right = [(CAP,CAP-i) for i in range(count)]
    assert max_prefix_extrema([left[0],right[0],*left[1:],*right[1:]])==[0]+[4*CAP]*(2*count-1)
    # Between the two parallel groups, every pair is exactly 4*CAP-i-j.
    # Within one group, the sum of gaps is count*(count^2-1)/6.
    expected = 4*CAP*count**2-(count-1)*count**2+2*(count*(count**2-1)//6)
    assert expected>2**63-1 and total_prefix(left+right)==expected

    equal_x_events = [(-2,0,2,0),(-4,4,0,4),(0,-1,0,1),(-3,2,0,2)]
    assert crossings_sweep(equal_x_events)==crossings_scan(equal_x_events)==1
    assert crossings_sweep([(0,-3,0,7)])==0
    horiz = [(-1,i,50_000,i) for i in range(50_000)]
    vert = [(i,-1,i,50_000) for i in range(50_000)]
    assert crossings_sweep(horiz+vert)==2_500_000_000

    same_line = [(0,6),(6,0),(3,3),(3,3),(2,2)]
    assert trace_scan(6,same_line)==trace_hull(6,same_line)==[6,5,4,3,4,5,6]
    assert trace_hull(1,[(4,4),(0,7)])==[4,7]
    assert trace_hull(9,[(9,0)])==list(range(9,-1,-1))
    m = 100_000
    segments = [(0,CAP),(CAP,0),(CAP-1,CAP-1)]+[(j%101,j%101) for j in range(99_997)]
    assert trace_hull(m,segments)==[CAP]+[CAP-1]*(m-1)+[CAP]


if __name__=='__main__':
    verify_samples()
    differential()
    boundaries()
    print('PASS: byte-exact samples, arbitrary hull order, guaranteed interior intersections, and extreme integer bounds.')
