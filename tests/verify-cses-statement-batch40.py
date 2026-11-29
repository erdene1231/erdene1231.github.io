"""Exact samples, line envelopes, geometry, and subset counting."""
from bisect import bisect_left
from collections import Counter, defaultdict
from fractions import Fraction
from hashlib import sha256
from html import unescape
from itertools import combinations, groupby
from json import loads
from math import comb
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-40.json').read_text())
DIRECTION={'U':(0,1),'D':(0,-1),'L':(-1,0),'R':(1,0)}
OPPOSITE=dict(zip('UDLR','DURL'))


def at(line,x):
    return line[0]*x+line[1]


class Envelope:
    def __init__(self,limit):
        self.limit=limit
        self.nodes={}

    def _line(self,p,l,r,new):
        old=self.nodes.get(p)
        if old is None:
            self.nodes[p]=new
            return
        mid=(l+r)//2
        left=at(new,l)>at(old,l)
        better_mid=at(new,mid)>at(old,mid)
        if better_mid:
            self.nodes[p],new=new,old
        if l==r:
            return
        if left!=better_mid:
            self._line(p*2,l,mid,new)
        else:
            self._line(p*2+1,mid+1,r,new)

    def add(self,line,first,last):
        def visit(p,l,r):
            if r<first or last<l:
                return
            if first<=l and r<=last:
                self._line(p,l,r,line)
                return
            mid=(l+r)//2
            visit(p*2,l,mid)
            visit(p*2+1,mid+1,r)
        visit(1,0,self.limit)

    def value(self,x):
        p,l,r=1,0,self.limit
        best=None
        while True:
            line=self.nodes.get(p)
            if line is not None:
                value=at(line,x)
                best=value if best is None else max(best,value)
            if l==r:
                return best
            mid=(l+r)//2
            if x<=mid:
                p,r=2*p,mid
            else:
                p,l=2*p+1,mid+1


def trace(segments,m):
    envelope=Envelope(m)
    for l,y,r,z in segments:
        slope,remainder=divmod(z-y,r-l)
        assert not remainder
        envelope.add((slope,y-slope*l),l,r)
    return [v if v is not None else -1 for v in (envelope.value(x) for x in range(m+1))]


def trace_oracle(segments,m):
    results=[]
    for x in range(m+1):
        values=[Fraction(y*(r-x)+z*(x-l),r-l) for l,y,r,z in segments if l<=x<=r]
        y=max(values,default=-1)
        assert int(y)==y
        results.append(int(y))
    return results


def lines(ops,limit,restricted):
    envelope=Envelope(limit)
    out=[]
    for kind,*args in ops:
        if kind==1:
            a,b,*scope=args
            l,r=scope if restricted else (0,limit)
            envelope.add((a,b),l,r)
        else:
            answer=envelope.value(args[0])
            assert restricted or answer is not None
            out.append('NO' if answer is None else answer)
    return out


def lines_oracle(ops,limit,restricted):
    active=[]
    out=[]
    for row in ops:
        if row[0]==1:
            a,b=row[1:3]
            l,r=row[3:] if restricted else (0,limit)
            active.append((lambda x,a=a,b=b:a*x+b,l,r))
        else:
            x=row[1]
            out.append(max((eval_at(x) for eval_at,l,r in active if l<=x<=r),default='NO'))
    return out


def rectangle_union(rectangles):
    events=sorted(e for x,y,u,v in rectangles for e in ((x,y,v,1),(u,y,v,-1)))
    coordinates=sorted({y for _,lo,hi,_ in events for y in (lo,hi)})
    limit=len(coordinates)-1
    balances=[0]*(4*limit)
    covered=[0]*(4*limit)

    def update(p,l,r,first,last,delta):
        if r<=first or last<=l:
            return
        if first<=l and r<=last:
            balances[p]+=delta
        else:
            middle=(l+r)//2
            update(p*2,l,middle,first,last,delta)
            update(p*2+1,middle,r,first,last,delta)
        if balances[p]>0:
            covered[p]=coordinates[r]-coordinates[l]
        elif l+1==r:
            covered[p]=0
        else:
            covered[p]=covered[p*2]+covered[p*2+1]

    total=0
    previous=events[0][0]
    for x,group in groupby(events,key=lambda event:event[0]):
        total+=(x-previous)*covered[1]
        previous=x
        for _,lo,hi,d in group:
            update(1,0,limit,bisect_left(coordinates,lo),bisect_left(coordinates,hi),d)
    return total


def union_oracle(rectangles):
    cells={(x,y) for l,d,r,u in rectangles for x in range(l,r) for y in range(d,u)}
    return len(cells)


def robot_segments(commands):
    point=(0,0)
    old=[]
    total=0
    for orient,run in groupby(commands,key=lambda row:row[0]):
        length=sum(x for _,x in run)
        dx,dy=DIRECTION[orient]
        moved=(point[0]+length*dx,point[1]+length*dy)
        axis=0 if dx else 1
        other=1-axis
        direction=(dx,dy)[axis]
        stop=None
        for a,b in old:
            if a[other]==b[other]:
                if a[other]!=point[other]:
                    continue
                lo,hi=sorted(((a[axis]-point[axis])*direction,(b[axis]-point[axis])*direction))
                if hi<=0 or lo>length:
                    continue
                hit=max(0,lo)
            else:
                if not min(a[other],b[other])<=point[other]<=max(a[other],b[other]):
                    continue
                hit=(a[axis]-point[axis])*direction
                if not 0<hit<=length:
                    continue
            stop=hit if stop is None else min(stop,hit)
        if stop is not None:
            return total+stop
        old.append((point,moved))
        point=moved
        total+=length
    return total


def robot_step_oracle(commands):
    point=(0,0)
    seen={point}
    distance=0
    previous=None
    for orient,length in commands:
        # The source's public example does not distinguish exact reversal:
        # step-based versus continuous travel can differ at that boundary.
        # The differential cases avoid consecutive opposite directions.
        assert previous is None or orient!=OPPOSITE[previous]
        previous=orient
        dx,dy=DIRECTION[orient]
        for _ in range(length):
            point=point[0]+dx,point[1]+dy
            distance+=1
            if point in seen:
                return distance
            seen.add(point)
    return distance


def half_sums(values):
    by_sum=Counter({0:1})
    for x in values:
        new=Counter({a+x:c for a,c in by_sum.items()})
        by_sum.update(new)
    return by_sum


def subset(values,target):
    mid=len(values)//2
    lhs,rhs=half_sums(values[:mid]),half_sums(values[mid:])
    return sum(c*rhs[target-x] for x,c in lhs.items())


def subset_oracle(values,target):
    return sum(sum(choice)==target for sz in range(len(values)+1) for choice in combinations(values,sz))


def official_samples():
    source_env=environ.get('CSES_BATCH40_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    for item in PATCHES:
        ref=item['ref']
        examples=lambda doc:[b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code']
        sample,answer=examples(item['statement'])
        assert [sample,answer]==examples(item['statement']['translations']['en'])
        if source:
            raw=(source/(ref+'.html')).read_bytes()
            p=item['statementProvenance']
            assert sha256(raw).hexdigest()==item['source_html_sha256']==p['sourceSha256']
            assert sha256(notice).hexdigest()==p['rightsReferenceSha256']
            assert [unescape(b) for b in findall('<pre>(.*?)</pre>',raw.decode(),DOTALL)]==[sample,answer]
            assert b'<b>Memory limit:</b> 512 MB' in raw and b'<b>Time limit:</b> 1.00 s' in raw
        h,*data=sample.splitlines()
        header=list(map(int,h.split()))
        out=[int(s) if s!='NO' else s for s in answer.split()]
        if ref=='1742':
            path=[(a,int(x)) for a,x in (line.split() for line in data)]
            assert header==[len(path)]
            assert out==[robot_segments(path)]==[robot_step_oracle(path)]==[9]
        else:
            rows=[tuple(map(int,r.split())) for r in data]
            if ref=='3428':
                n,m=header
                assert len(rows)==n
                assert out==trace(rows,m)==trace_oracle(rows,m)==[-1,2,8,6,6,7]
            elif ref in ('3429','3430'):
                restricted=ref=='3430'
                assert header==[len(rows)]
                assert out==lines(rows,100_000,restricted)==lines_oracle(rows,100_000,restricted)
                assert out==([5,'NO',5,4] if restricted else [3,5,4,5])
            elif ref=='1741':
                assert header==[len(rows)]
                assert out==[rectangle_union(rows)]==[union_oracle(rows)]==[24]
            else:
                assert ref=='1628'
                n,x=header
                values,=rows
                assert len(values)==n
                assert out==[subset(values,x)]==[subset_oracle(values,x)]==[3]
        print(ref,answer.strip().replace('\n',' / '))


def differential():
    rng=Random(20261129)
    r=rng.randint
    for _ in range(150):
        m=r(1,20)
        segments=[]
        for _ in range(r(1,9)):
            a=r(0,m-1)
            b=r(a+1,m)
            slope=r(-2,4)
            y=r(0,20)+max(0,-slope*(b-a))
            segments.append((a,y,b,y+slope*(b-a)))
        assert trace(segments,m)==trace_oracle(segments,m)

        ops=[(1,r(-6,6),r(-12,12))]
        restricted=[]
        for _ in range(r(3,25)):
            if r(0,1):
                a,b=r(-6,6),r(-12,12)
                l=r(0,m)
                ops.append((1,a,b))
                restricted.append((1,a,b,l,r(l,m)))
            else:
                x=r(0,m)
                ops.append((2,x))
                restricted.append((2,x))
        assert lines(ops,m,False)==lines_oracle(ops,m,False)
        assert lines(restricted,m,True)==lines_oracle(restricted,m,True)

        boxes=[]
        for _ in range(r(1,9)):
            x,y=r(-5,4),r(-5,4)
            boxes.append((x,y,r(x+1,6),r(y+1,6)))
        assert rectangle_union(boxes)==union_oracle(boxes)

        commands=[]
        for _ in range(r(1,24)):
            choices=[d for d in DIRECTION if not commands or d!=OPPOSITE[commands[-1][0]]]
            commands.append((rng.choice(choices),r(1,6)))
        assert robot_segments(commands)==robot_step_oracle(commands)

        values=[r(1,10) for _ in range(r(1,12))]
        target=r(1,40)
        assert subset(values,target)==subset_oracle(values,target)


def boundaries():
    assert trace([(1,7,2,8)],3)==[-1,7,8,-1]
    assert trace([(0,0,100_000,10**9)],100_000)[-1]==10**9
    assert lines([(1,10**9,10**9),(2,100_000)],100_000,False)==[100_001*10**9]
    assert lines([(2,0),(1,0,-1,3,3),(2,2),(2,3),(2,4)],4,True)==['NO','NO',-1,'NO']
    assert lines([(1,1,0),(2,2),(1,-1,10),(2,2)],4,False)==[2,8]
    assert rectangle_union([(0,0,1,1),(1,0,2,1)])==2
    assert rectangle_union([(0,0,7,8),(2,3,6,5),(0,0,7,8)])==56
    assert rectangle_union([(-10**6,-10**6,10**6,10**6)]*2)==4*10**12
    square=[('R',1),('U',1),('L',1),('D',3),('R',1)]
    assert robot_segments(square)==robot_step_oracle(square)==4
    assert robot_segments([('U',2),('R',3),('D',1),('L',5)])==9
    assert robot_segments([('R',10**6)]*10**5)==10**11
    assert subset([2,2,3],5)==2
    assert subset([1]*40,20)==comb(40,20)==137_846_528_820
    assert subset([10**9]*40,10**9)==40


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six exact source examples, 900 differential cases, inclusive line intervals, union/no-cover distinctions, first revisits, exact 64-bit totals and labeled subset positions.')
