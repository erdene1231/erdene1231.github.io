"""Independently replay five primary protocol transcripts and test Counting Bits."""
from collections import Counter
from hashlib import sha256
from html import unescape
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-47.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH47_SOURCE_DIR'])


def brute_inversions(values):
    return sum(x>y for j,y in enumerate(values) for x in values[:j])


def merge_inversions(values):
    if len(values)<=1:
        return values,0
    mid=len(values)//2
    left,x=merge_inversions(values[:mid])
    right,y=merge_inversions(values[mid:])
    i=j=0
    out=[]
    count=x+y
    while i<len(left) and j<len(right):
        if left[i]<right[j]:
            out.append(left[i])
            i+=1
        else:
            out.append(right[j])
            j+=1
            count+=len(left)-i
    return out+left[i:]+right[j:],count


def bits_periodic(n):
    return sum((n+1)//(2*b)*b+max(0,(n+1)%(2*b)-b)
               for b in (1<<i for i in range(n.bit_length())))


def bits_recursive(n):
    if n==0:
        return 0
    power=1<<(n.bit_length()-1)
    return (power//2)*(n.bit_length()-1)+n-power+1+bits_recursive(n-power)


def compare_solver(n,ask):
    positions=[]
    for p in range(n):
        lo,hi=0,len(positions)
        while lo<hi:
            middle=(lo+hi)//2
            if ask(p,positions[middle]):
                hi=middle
            else:
                lo=middle+1
        positions.insert(lo,p)
    result=[0]*n
    for rank,i in enumerate(positions,1):
        result[i]=rank
    return result


def score_solver(n,k,ask):
    def get(c,index):
        if index==0:
            return float('inf')
        if index==n+1:
            return float('-inf')
        return ask(c,index)
    lo,hi=max(0,k-n),min(n,k)
    while lo<=hi:
        i=(lo+hi)//2
        j=k-i
        fl,fr=get('F',i),get('F',i+1)
        sl,sr=get('S',j),get('S',j+1)
        if fl<sr:
            hi=i-1
        elif sl<fr:
            lo=i+1
        else:
            return min(fl,sl)
    raise AssertionError('no valid partition')


def binary_solver(n,ask):
    values=[0]*n
    for bit in range((n-1).bit_length()):
        reply=ask(''.join(str((i>>bit)&1) for i in range(n)))
        for pos,x in enumerate(reply):
            values[pos]|=int(x)<<bit
    return [x+1 for x in values]


def chairs_solver(n,ask):
    # Flipping every second color recasts a same-color pair as a sign change.
    lo,hi=0,n
    left=int(ask(0)=='R')
    while hi-lo>1:
        mid=(lo+hi)//2
        color=int(ask(mid)=='R')^(mid%2)
        if color==left:
            lo=mid
        else:
            hi=mid
    return lo


def inversion_solver(n,ask):
    class Sorted(Exception):
        pass

    def turn(i,j):
        answer=ask(i,j)
        if answer==0:
            raise Sorted
        return answer

    try:
        last=turn(0,n-1)
        values=[]
        # Rotate left via two reversals. The inversion delta uniquely gives
        # the element moved from first to last, without observing the array.
        for _ in range(n):
            turn(0,n-1)
            nxt=turn(0,n-2)
            delta=nxt-last
            assert (n-1-delta)%2==0
            value=1+(n-1-delta)//2
            assert 1<=value<=n
            values.append(value)
            last=nxt
        assert len(set(values))==n
        for i in range(n):
            j=values.index(i+1,i)
            if i<j:
                turn(i,j)
                values[i:j+1]=reversed(values[i:j+1])
    except Sorted:
        return
    raise AssertionError('the last response must be zero')


def verify_sample(ref,raw):
    lines=raw.splitlines()
    n,*args=map(int,lines[0].split())
    if ref=='3139':
        hidden=[3,1,2]
        assert n==len(hidden)
        for cmd,response in zip(lines[1:-1:2],lines[2:-1:2],strict=True):
            mark,i,j=cmd.split()
            assert mark=='?' and 1<=int(i)<=n and 1<=int(j)<=n
            assert response==('YES' if hidden[int(i)-1]<hidden[int(j)-1] else 'NO')
        assert lines[-1]=='! '+' '.join(map(str,hidden))
    elif ref=='3305':
        f=[9,4,3]; s=[8,6,1]; k,=args
        assert len(f)==len(s)==n and len(set(f+s))==2*n
        for cmd,response in zip(lines[1:-1:2],lines[2:-1:2],strict=True):
            c,i=cmd.split()
            assert c in ('F','S') and 1<=int(i)<=n
            assert int(response)==(f if c=='F' else s)[int(i)-1]
        assert lines[-1]=='! '+str(sorted(f+s,reverse=True)[k-1])
    elif ref=='3228':
        hidden=[1,3,2]
        assert n==len(hidden)
        for cmd,response in zip(lines[1:-1:2],lines[2:-1:2],strict=True):
            mark,s=cmd.split()
            assert mark=='?' and len(s)==n and set(s)<=set('01')
            assert response==''.join(s[a-1] for a in hidden)
        assert lines[-1]=='! '+' '.join(map(str,hidden))
    elif ref=='3273':
        assert n==5
        reported={}
        for cmd,response in zip(lines[1:-1:2],lines[2:-1:2],strict=True):
            mark,i=cmd.split()
            assert mark=='?' and 1<=int(i)<=n and response in ('R','B')
            reported[int(i)]=response
        mark,i=lines[-1].split()
        assert mark=='!' and 1<=int(i)<=n
        assert reported[int(i)]==reported[int(i)%n+1]
    elif ref=='3140':
        hidden=[3,1,2]
        assert n==len(hidden) and (len(lines)-1)//2<=4*n
        for cmd,response in zip(lines[1::2],lines[2::2],strict=True):
            a,b=map(int,cmd.split())
            assert 1<=a<=b<=n
            hidden[a-1:b]=reversed(hidden[a-1:b])
            assert int(response)==brute_inversions(hidden)==merge_inversions(hidden)[1]
        assert lines[-1]=='0' and hidden==list(range(1,n+1))
    else:
        raise AssertionError(ref)


def normalize(math):
    return re.sub(r'\s+','',unescape(math)).replace(r'\leq',r'\le').replace(r'\mathtt{?}','?')


def verify_primary():
    license_raw=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in license_raw
    assert b'input from standard input and write output to standard output' in license_raw
    for item in BATCH:
        ref=item['ref']; raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(license_raw).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        constraint_html=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        primary_constraints=set(map(normalize,re.findall(r'<span class="math math-inline">(.*?)</span>',constraint_html)))
        source_samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        protocol=ref!='1146'
        assert item['statement'].get('exampleMode')==('protocol-v1' if protocol else None)
        for document in (item['statement'],item['statement']['translations']['en']):
            native_constraints=set(map(normalize,re.findall(r'\$([^$]+)\$',document['sections'][3]['blocks'][0]['text'])))
            assert primary_constraints<=native_constraints,ref
            examples=[x for x in document['sections'][4]['blocks'] if x['type']=='code']
            if protocol:
                assert len(examples)==len(source_samples)==1 and examples[0]['language']=='Text'
                raw_lines=[]
                for i,line in enumerate(examples[0]['text'].splitlines(keepends=True)):
                    prefix='[program] ' if i%2 else '[grader] '
                    assert line.startswith(prefix)
                    raw_lines.append(line[len(prefix):])
                assert ''.join(raw_lines)==source_samples[0]
            else:
                assert [b['text'] for b in examples]==source_samples
        if protocol:
            verify_sample(ref,source_samples[0])
        else:
            n=int(source_samples[0])
            expected=sum(i.bit_count() for i in range(1,n+1))
            assert int(source_samples[1])==bits_periodic(n)==bits_recursive(n)==expected
        print('PASS official source, constraints, exact sample lines and independent witness:',ref)


def prove_permutation(values):
    def compare(i,j):
        counts['comp']+=1
        return values[i]<values[j]

    def ask(bits):
        counts['mask']+=1
        assert len(bits)==len(values) and set(bits)<=set('01')
        return ''.join(bits[v-1] for v in values)
    counts=Counter()
    assert compare_solver(len(values),compare)==values and counts['comp']<=10**4
    assert binary_solver(len(values),ask)==values and counts['mask']<=10


def prove_score(f,s,k):
    n=len(f)
    queries=0

    def ask(c,i):
        nonlocal queries
        queries+=1
        assert 1<=i<=n and c in ('F','S')
        return (f if c=='F' else s)[i-1]
    assert score_solver(n,k,ask)==sorted(f+s,reverse=True)[k-1]
    assert queries<=100


def prove_chairs(colors):
    n=len(colors)
    queries=0

    def ask(i):
        nonlocal queries
        queries+=1
        assert 0<=i<n
        return colors[i]
    i=chairs_solver(n,ask)
    assert 0<=i<n and colors[i]==colors[(i+1)%n]
    assert queries<=20
    return i


def prove_inversion(values,crosscheck=True):
    values=values[:]
    count=brute_inversions(values)
    queries=0
    done=False

    def ask(i,j):
        nonlocal count,queries,done
        assert not done and 0<=i<=j<len(values)
        queries+=1
        inversion_count=merge_inversions(values[i:j+1])[1]
        length=j-i+1
        count+=length*(length-1)//2-2*inversion_count
        values[i:j+1]=reversed(values[i:j+1])
        if crosscheck:
            assert count==brute_inversions(values)
        done=count==0
        return count
    inversion_solver(len(values),ask)
    assert done and queries<=4*len(values) and values==list(range(1,len(values)+1))


def verify_generated():
    rng=random.Random(313933053228327331401146)
    for _ in range(150):
        n=rng.randint(1,55)
        p=rng.sample(range(1,n+1),n)
        prove_permutation(p)
        vals=rng.sample(range(1,10**9+1),2*n)
        prove_score(sorted(vals[:n],reverse=True),sorted(vals[n:],reverse=True),rng.randint(1,2*n))
        prove_chairs(rng.choices('RB',k=2*n+1))
        n=rng.randint(1,26)
        prove_inversion(rng.sample(range(1,n+1),n))
        n=rng.randint(1,3400)
        assert bits_periodic(n)==bits_recursive(n)==sum(i.bit_count() for i in range(1,n+1))
    prove_permutation(rng.sample(range(1,1001),1000))
    for k in (1,100001,200000):
        prove_score(list(range(200000,0,-2)),list(range(199999,0,-2)),k)
    assert prove_chairs(('RB'*100000)[:199999])==199998
    prove_inversion(rng.sample(range(1,1001),1000),crosscheck=False)
    n=10**15
    result=bits_periodic(n)
    assert result==bits_recursive(n) and result>2**32
    assert bits_periodic(2**49-1)==49*2**48
    assert bits_periodic(n)-bits_periodic(n-1)==n.bit_count()


if __name__=='__main__':
    verify_primary()
    verify_generated()
    print('PASS five exact dialogues, one literal I/O pair, 900 deterministic protocol/count checks, and max query, array and integer limits.')
