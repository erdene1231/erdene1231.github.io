"""Verify six independent CSES problem witnesses and both figure transcriptions."""
from functools import reduce
from hashlib import sha256
from html import unescape
from itertools import permutations
import json
from operator import and_, xor
import os
from pathlib import Path
import random
import re

ROOT = Path(__file__).resolve().parents[1]
BATCH = json.loads((ROOT/'audit/cses-statements/statement-patches-49.json').read_text())
SOURCE = Path(os.environ['CSES_BATCH49_SOURCE_DIR'])
MOD = 10**9+7


def pyramid(rows):
    cur=rows[:]
    result=[cur]
    while len(cur)>1:
        cur=[a^b for a,b in zip(cur,cur[1:])]
        result.append(cur)
    return result[::-1]


def diagonal_fast(a):
    n=len(a)
    size=1<<(n-1).bit_length()
    result=a+[0]*(size-n)
    step=1
    while step<size:
        for base in range(0,size,2*step):
            for i in range(base+step,base+2*step):
                result[i]^=result[i-step]
        step*=2
    return result[:n]


def row_fast(a,k):
    height=len(a)-k
    offset=1
    while height:
        if height&1:
            a=[x^y for x,y in zip(a,a[offset:])]
        height>>=1
        offset*=2
    return a


def frequency(a,min_bits):
    total=1<<max(min_bits,max(a).bit_length())
    freq=[0]*total
    for x in a:
        freq[x]+=1
    return freq


def superset(a,subtract=False):
    data=a[:]
    step=1
    length=len(data)
    while step<length:
        for base in range(0,length,step*2):
            if subtract:
                for i in range(base,base+step):
                    data[i]=(data[i]-data[i+step])%MOD
            else:
                for i in range(base,base+step):
                    data[i]+=data[i+step]
        step*=2
    return data


def sos_fast(a):
    freq=frequency(a,1)
    # Complement turns a superset count into a subset count.
    below=superset(freq[::-1])[::-1]
    above=superset(freq)
    mask=len(freq)-1
    return [(below[x],above[x],len(a)-below[mask^x]) for x in a]


def sos_direct(a):
    return [(sum(x|y==x for y in a),sum(x&y==x for y in a),sum(x&y!=0 for y in a)) for x in a]


def subset_and_fast(a,n):
    freq=frequency(a,n.bit_length())
    num_containing=[(pow(2,c,MOD)-1)%MOD for c in superset(freq)]
    return superset(num_containing,subtract=True)[:n+1]


def subset_and_direct(a,n):
    result=[0]*(n+1)
    for mask in range(1,1<<n):
        selected=[value for i,value in enumerate(a) if (mask>>i)&1]
        result[reduce(and_,selected)]+=1
    return result


def construct_inversions(n,k):
    answer=[]
    while n>1 and k>=n-1:
        answer.append(n)
        k-=n-1
        n-=1
    return answer+[k+1]+list(range(1,k+1))+list(range(k+2,n+1))


def check_permutation(values,n):
    assert len(values)==n and set(values)==set(range(1,n+1))


def check_inversions(values,n,k):
    check_permutation(values,n)
    bit=[0]*(n+1)
    inversions=0
    for x in reversed(values):
        i=x-1
        while i:
            inversions+=bit[i]
            i&=i-1
        while x<=n:
            bit[x]+=1
            x+=x&-x
    assert inversions==k


def monotone_length(a):
    inc,dec=[],[]
    for i,v in enumerate(a):
        inc.append(1+max((inc[j] for j in range(i) if a[j]<v),default=0))
        dec.append(1+max((dec[j] for j in range(i) if a[j]>v),default=0))
    return max(max(inc),max(dec))


def construct_monotone(n,k):
    if n>k*k:
        return None
    a=[]
    for i in range(1,n+1,k):
        a.extend(range(min(i+k-1,n),i-1,-1))
    return a


def paper_numbers(document):
    return [x['text'] for x in document['sections'][4]['blocks'] if x['type']=='code']


def clean(math):
    return re.sub(r'\s+','',unescape(math)).replace(r'\dots',r'\ldots')


def verify_primary():
    license_raw=(SOURCE/'2433.html').read_bytes()
    figure_raw=(SOURCE/'pyramid.png').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in license_raw
    assert b'input from standard input and write output to standard output' in license_raw
    # Independent hand transcription of the primary publisher's PNG, top to bottom.
    visual=[[9],[15,6],[4,11,13],[11,15,4,9],[1,10,5,1,8],
            [7,6,12,9,8,0],[8,15,9,5,12,4,4],[2,10,5,12,9,5,1,5]]
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(license_raw).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        bounds=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        formal=list(map(clean,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==2
        sample_in,sample_out=samples
        for doc in (item['statement'],item['statement']['translations']['en']):
            assert paper_numbers(doc)==samples
            native_bounds=list(map(clean,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))
            assert native_bounds==formal,ref
            if ref in ('3194','3195'):
                figure_hash=sha256(figure_raw).hexdigest()
                assert figure_hash==prov['sourceFigureSha256']
                assert 'src="'+prov['sourceFigureUrl'].removeprefix('https://cses.fi')+'"' in html
                assert prov['sourceFigureUrl'].endswith('/'+figure_hash)
                drawing=doc['sections'][0]['blocks'][1]
                assert drawing['kind']=='graph' and drawing['type']=='diagram'
                assert drawing['artboard']=={'width':330,'height':330,'font':'sans','fontSize':22}
                assert drawing['edges']==drawing['edgeStyles']==[]
                sequential=[]
                for row,values in enumerate(visual):
                    for col,num in enumerate(values):
                        x,y=165+40*(col-row/2),25+40*row
                        sequential.append((f'r{row+1}c{col+1}',str(num),x,y))
                assert len(drawing['nodes'])==len(sequential)==36
                for node,(identifier,label,x,y) in zip(drawing['nodes'],sequential,strict=True):
                    assert (node['id'],node['label'],node['form'],node['size'])==(identifier,label,'square',40)
                    assert abs(node['x']*3.3-x)<1e-6 and abs(node['y']*3.3-y)<1e-6
        if ref in ('3194','3195'):
            line,base=sample_in.splitlines()
            n,*extra=map(int,line.split())
            a=list(map(int,base.split()))
            expected=list(map(int,sample_out.split()))
            assert n==len(a)
            all_rows=pyramid(a)
            assert all_rows==visual
            if ref=='3194':
                assert [row[0] for row in all_rows[::-1]]==diagonal_fast(a)==expected
            else:
                k,=extra
                assert all_rows[k-1]==row_fast(a,k)==expected
        elif ref=='1654':
            n,*a=map(int,sample_in.split())
            assert n==len(a)
            assert sos_direct(a)==sos_fast(a)==[tuple(map(int,line.split())) for line in sample_out.splitlines()]
        elif ref=='3141':
            n,*a=map(int,sample_in.split())
            result=list(map(int,sample_out.split()))
            assert n==len(a)
            assert subset_and_direct(a,n)==subset_and_fast(a,n)==result and sum(result)==(1<<n)-1
        elif ref=='2214':
            n,k=map(int,sample_in.split())
            p=list(map(int,sample_out.split()))
            check_inversions(p,n,k)
            assert sum(x>y for j,y in enumerate(p) for x in p[:j])==k
        elif ref=='2215':
            lines=sample_in.splitlines()
            count=int(lines[0])
            results=sample_out.splitlines()
            assert len(results)==count
            for case,result in zip(lines[1:],results,strict=True):
                n,k=map(int,case.split())
                if result=='IMPOSSIBLE':
                    assert n<8
                    assert all(monotone_length(p)!=k for p in permutations(range(1,n+1)))
                else:
                    p=list(map(int,result.split()))
                    check_permutation(p,n)
                    assert monotone_length(p)==k
        else:
            raise AssertionError(ref)
        print('PASS raw task, bounds, sample bytes, and independent witnesses:',ref)


def verify_generated():
    rng=random.Random(319431951654314122142215)
    possible={}
    for n in range(1,8):
        possible[n]={monotone_length(p) for p in permutations(range(1,n+1))}
    for _ in range(150):
        n=rng.randint(1,70)
        a=[rng.randint(1,10**9) for _ in range(n)]
        rows=pyramid(a)
        k=rng.randint(1,n)
        assert diagonal_fast(a)==[row[0] for row in rows[::-1]]
        assert row_fast(a,k)==rows[k-1]
        a=[rng.randint(1,255) for _ in range(rng.randint(1,45))]
        assert sos_fast(a)==sos_direct(a)
        n=rng.randint(1,11)
        a=[rng.randint(0,n) for _ in range(n)]
        assert subset_and_fast(a,n)==subset_and_direct(a,n)
        n=rng.randint(1,100)
        k=rng.randrange(n*(n-1)//2+1)
        check_inversions(construct_inversions(n,k),n,k)
        n=rng.randint(1,100)
        k=rng.randint(1,n)
        p=construct_monotone(n,k)
        if n in possible:
            assert (p is not None)==(k in possible[n])
        if p is not None:
            check_permutation(p,n)
            assert monotone_length(p)==k
        else:
            assert n>k*k


def verify_boundaries():
    n=2*10**5
    a=[2]+[1]*(n-1)
    assert diagonal_fast(a)==[2]+[3]*(n-1)
    assert row_fast(a,n)==a
    assert row_fast(a,n-117)==[3]+[0]*(n-118)
    assert row_fast(a,1)==[3]
    largest=[10**6]*n
    assert sos_fast(largest)==[(n,n,n)]*n
    assert sos_fast([1,2,2])==[(1,1,1),(2,2,2),(2,2,2)]
    and_zero=subset_and_fast([0]*n,n)
    assert and_zero[0]==(pow(2,n,MOD)-1)%MOD and not any(and_zero[1:])
    n=10**6
    k=n*(n-1)//2
    assert k==499_999_500_000
    assert construct_inversions(n,k)==list(range(n,0,-1))
    assert construct_inversions(n,0)==list(range(1,n+1))
    p=construct_monotone(100,10)
    assert monotone_length(p)==10 and construct_monotone(100,9) is None


if __name__=='__main__':
    verify_primary()
    verify_generated()
    verify_boundaries()
    print('PASS 6 official pairs, both diagrams, 900 deterministic comparisons, independent witnesses/impossibility, and full upper bounds.')
