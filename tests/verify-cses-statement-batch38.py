"""Independent exact geometry, string distribution and source-sample checks."""
from fractions import Fraction
from hashlib import sha256
from html import unescape
from json import loads
from math import gcd
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-38.json').read_text())


def counts_by_length(text):
    link=[-1]
    longest=[0]
    transitions=[{}]
    last=0
    for ch in text:
        state=len(link)
        link.append(0)
        longest.append(longest[last]+1)
        transitions.append({})
        p=last
        while p>=0 and ch not in transitions[p]:
            transitions[p][ch]=state
            p=link[p]
        if p>=0:
            q=transitions[p][ch]
            if longest[p]+1==longest[q]:
                link[state]=q
            else:
                clone=len(link)
                link.append(link[q])
                longest.append(longest[p]+1)
                transitions.append(transitions[q].copy())
                while p>=0 and transitions[p].get(ch)==q:
                    transitions[p][ch]=clone
                    p=link[p]
                link[state]=link[q]=clone
        last=state
    delta=[0]*(len(text)+2)
    for state in range(1,len(link)):
        delta[longest[link[state]]+1]+=1
        delta[longest[state]+1]-=1
    n=0
    out=[]
    for x in delta[1:len(text)+1]:
        n+=x
        out.append(n)
    return out


def length_oracle(text):
    return [len({text[i:i+k] for i in range(len(text)-k+1)}) for k in range(1,len(text)+1)]


def sign(x):
    return (x>0)-(x<0)


def det(u,v):
    return u[0]*v[1]-u[1]*v[0]


def subtract(a,b):
    return a[0]-b[0],a[1]-b[1]


def orientation(a,b,c):
    return sign(det(subtract(b,a),subtract(c,a)))


def orientation_oracle(a,b,c):
    if b[0]==a[0]:
        return sign(a[0]-c[0])*sign(b[1]-a[1])
    y=Fraction(b[1]-a[1],b[0]-a[0])*(c[0]-a[0])+a[1]
    return sign(c[1]-y)*sign(b[0]-a[0])


def on_segment(a,b,p):
    return orientation(a,b,p)==0 and all(min(x,y)<=z<=max(x,y) for x,y,z in zip(a,b,p))


def intersects(a,b,c,d):
    u,v=orientation(a,b,c),orientation(a,b,d)
    w,z=orientation(c,d,a),orientation(c,d,b)
    if u*v<0 and w*z<0:
        return True
    return any(on_segment(*t) for t in ((a,b,c),(a,b,d),(c,d,a),(c,d,b)))


def intersection_oracle(a,b,c,d):
    ab,cd=subtract(b,a),subtract(d,c)
    offset=subtract(c,a)
    divisor=det(ab,cd)
    if divisor:
        ta=Fraction(det(offset,cd),divisor)
        tb=Fraction(det(offset,ab),divisor)
        return 0<=ta<=1 and 0<=tb<=1
    if det(offset,ab):
        return False
    axis=0 if ab[0] else 1
    p=Fraction(c[axis]-a[axis],ab[axis])
    q=Fraction(d[axis]-a[axis],ab[axis])
    return max(0,min(p,q))<=min(1,max(p,q))


def edges(poly):
    return zip(poly,poly[1:]+poly[:1])


def doubled_area(poly):
    return abs(sum(det(a,b) for a,b in edges(poly)))


def area_oracle(poly):
    # Signed integral of y dx along the boundary, with exact rational
    # trapezoid contributions. Take the unsigned, doubled value.
    area=sum(Fraction((a[1]+b[1])*(b[0]-a[0]),2) for a,b in edges(poly))
    return abs(2*area)


def classify(poly,p):
    winding=0
    for a,b in edges(poly):
        if on_segment(a,b,p):
            return 'BOUNDARY'
        side=orientation(a,b,p)
        if a[1]<=p[1]<b[1] and side>0:
            winding+=1
        elif b[1]<=p[1]<a[1] and side<0:
            winding-=1
    return 'INSIDE' if winding else 'OUTSIDE'


def classify_fractional(poly,p):
    hits=0
    x,y=p
    for a,b in edges(poly):
        if a[1]==b[1]:
            if y==a[1] and min(a[0],b[0])<=x<=max(a[0],b[0]):
                return 'BOUNDARY'
            continue
        if min(a[1],b[1])<=y<=max(a[1],b[1]):
            cross=Fraction((y-a[1])*(b[0]-a[0]),b[1]-a[1])+a[0]
            if cross==x:
                return 'BOUNDARY'
            if y<max(a[1],b[1]) and cross>x:
                hits+=1
    return 'INSIDE' if hits%2 else 'OUTSIDE'


def lattice_counts(poly):
    boundary=sum(gcd(abs(a[0]-b[0]),abs(a[1]-b[1])) for a,b in edges(poly))
    double_i=doubled_area(poly)-boundary+2
    assert double_i>=0 and double_i%2==0
    return (double_i//2,boundary)


def enumerate_lattice(poly):
    x,y=zip(*poly)
    cases=[classify_fractional(poly,(a,b)) for a in range(min(x),max(x)+1) for b in range(min(y),max(y)+1)]
    return (cases.count('INSIDE'),cases.count('BOUNDARY'))


def poly_queries(sample):
    header,*data=[tuple(map(int,row.split())) for row in sample.splitlines()]
    n,m=header
    assert len(data)==n+m and all(len(p)==2 for p in data)
    return data[:n],data[n:]


def official_samples():
    source_env=environ.get('CSES_BATCH38_SOURCE_DIR')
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
            if ref=='2192':
                assert all(bound in raw for bound in (rb'3 \le n,m \le 1000',rb'1 \le m \le 1000'))
        if ref=='2110':
            (text,)=sample.splitlines()
            assert counts_by_length(text)==length_oracle(text)==list(map(int,answer.split()))==[2,2,2,1]
        elif ref=='2192':
            poly,queries=poly_queries(sample)
            assert [classify(poly,p) for p in queries]==[classify_fractional(poly,p) for p in queries]==answer.splitlines()==['INSIDE','OUTSIDE','BOUNDARY']
        else:
            head,*data=[tuple(map(int,row.split())) for row in sample.splitlines()]
            assert head==(len(data),)
            if ref in ('2189','2190'):
                lengths={'2189':6,'2190':8}
                assert all(len(row)==lengths[ref] for row in data)
                cases=[tuple(zip(row[::2],row[1::2])) for row in data]
                if ref=='2189':
                    answer_words=('TOUCH','LEFT','RIGHT')
                    assert [answer_words[orientation(*r)] for r in cases]==[answer_words[orientation_oracle(*r)] for r in cases]==answer.splitlines()==['LEFT','RIGHT','TOUCH']
                else:
                    assert ['YES' if intersects(*r) else 'NO' for r in cases]==['YES' if intersection_oracle(*r) else 'NO' for r in cases]==answer.splitlines()==['NO','YES','YES','YES','YES']
            elif ref=='2191':
                assert int(answer)==doubled_area(data)==area_oracle(data)==16
            else:
                assert ref=='2193' and tuple(map(int,answer.split()))==lattice_counts(data)==enumerate_lattice(data)==(6,8)
        print(ref,answer.strip().replace('\n',' / '))


def differential():
    rng=Random(20261129)
    r=rng.randint
    for _ in range(150):
        s=''.join(rng.choices('abc',k=r(1,45)))
        assert counts_by_length(s)==length_oracle(s)
        points=[(r(-6,6),r(-6,6)) for i in range(4)]
        if points[0]==points[1]:
            points[1]=(points[1][0]+1,points[1][1])
        if points[2]==points[3]:
            points[3]=(points[3][0],points[3][1]+1)
        assert orientation(*points[:3])==orientation_oracle(*points[:3])
        assert intersects(*points)==intersection_oracle(*points)
        xs=sorted(rng.sample(range(-6,7),r(2,7)))
        top=[(x,r(-1,6)) for x in xs]
        poly=[(xs[0],-3),(xs[-1],-3),*top[::-1]]
        if r(0,1):
            poly=poly[::-1]
        assert doubled_area(poly)==area_oracle(poly)
        p=(r(-7,7),r(-4,7))
        assert classify(poly,p)==classify_fractional(poly,p)
        assert lattice_counts(poly)==enumerate_lattice(poly)


def boundaries():
    assert counts_by_length('x')==[1] and counts_by_length('a'*100_000)==[1]*100_000
    b=10**9
    a=(-b,-b)
    p=(b,b-1)
    q=(b-1,b-2)
    assert orientation(a,p,q)==orientation_oracle(a,p,q)==-1
    assert orientation(p,a,q)==1
    assert orientation((0,0),(1,1),(3,3))==0
    assert orientation((-b,-b),(b,-b),(b,b))==1
    assert det((2*b,0),(0,2*b))==4*10**18
    assert intersects((0,0),(4,0),(2,0),(6,0))
    assert intersects((0,0),(4,0),(4,0),(4,1))
    assert intersects((0,0),(4,0),(1,0),(1,3))
    assert not intersects((0,0),(4,0),(5,0),(6,0))
    assert not intersects((0,0),(4,0),(2,1),(5,1))
    assert intersects((-b,-b),(b,b),(-b,b),(b,-b))
    unit=[(0,0),(1,0),(0,1)]
    assert doubled_area(unit)==doubled_area(unit[::-1])==1
    concave=[(0,0),(4,0),(4,4),(2,2),(0,4)]
    assert classify(concave,(2,2))=='BOUNDARY'
    assert classify(concave,(2,1))=='INSIDE'
    assert classify(concave,(2,3))=='OUTSIDE'
    single,point=poly_queries('3 1\n0 0\n1 0\n0 1\n0 1\n')
    assert [classify(single,p) for p in point]==['BOUNDARY']
    giant=[(-b,-b),(b,-b),(b,b),(-b,b)]
    assert doubled_area(giant)==area_oracle(giant)==8*10**18
    assert lattice_counts(giant)==((2*b-1)**2,8*b)
    assert classify(giant,(b,0))=='BOUNDARY' and classify(giant,(0,0))=='INSIDE'


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six exact official pairs, 900 deterministic differential checks, exact orientation, vertex/edge contacts, overlap, reversed/concave polygons and high-width integer output.')
