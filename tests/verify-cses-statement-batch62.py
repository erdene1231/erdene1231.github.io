"""Verify exact original examples and independent constructive/counting models."""
from bisect import bisect_left
from collections import Counter, deque
from fractions import Fraction
from functools import lru_cache
from hashlib import sha256
from html import unescape
from itertools import accumulate, groupby, product
import json
import os
from pathlib import Path
import random
import re

ROOT=Path(__file__).resolve().parents[1]
BATCH=json.loads((ROOT/'audit/cses-statements/statement-patches-62.json').read_text())
SOURCE=Path(os.environ['CSES_BATCH62_SOURCE_DIR'])


def max_average_brute(a,b):
    return max(Fraction(x+y,i+j) for i,x in enumerate(accumulate(a),1)
               for j,y in enumerate(accumulate(b),1))


def average_threshold(pa,pb,numer,scale):
    x,i=max((x*scale-i*numer,i) for i,x in enumerate(pa,1))
    y,j=max((y*scale-j*numer,j) for j,y in enumerate(pb,1))
    return x+y,i,j


def average_parametric(a,b):
    pa,pb=list(accumulate(a)),list(accumulate(b))
    scale=10**9
    lo,hi=0,(max(max(a),max(b))+1)*scale
    while hi-lo>1:
        mid=(lo+hi)//2
        value,_,_=average_threshold(pa,pb,mid,scale)
        if value>=0:
            lo=mid
        else:
            hi=mid
    _,i,j=average_threshold(pa,pb,lo,scale)
    return i,j


def pyramid_fenwick(a):
    n=len(a)
    bits=[i&-i for i in range(n+1)]
    order=sorted(range(n),key=lambda i:a[i])
    remaining=n
    swaps=0
    for p in order:
        i=p
        smaller_index=0
        while i:
            smaller_index+=bits[i]
            i&=i-1
        swaps+=min(smaller_index,remaining-smaller_index-1)
        i=p+1
        while i<=n:
            bits[i]-=1
            i+=i&-i
        remaining-=1
    return swaps


def pyramid_direct(a):
    ordered=sorted(a)
    index={value:i for i,value in enumerate(a)}
    best=len(a)**2
    for choice in product((False,True),repeat=len(a)-1):
        yes=[value for value,right in zip(ordered[:-1],choice,strict=True) if right]
        no=[value for value,right in zip(ordered[:-1],choice,strict=True) if not right]
        positions=[index[u] for u in no+[ordered[-1]]+yes[::-1]]
        best=min(best,sum(u>v for j,v in enumerate(positions) for u in positions[:j]))
    return best


def subsequence(candidate,source):
    pending=iter(source)
    return all(any(a==x for a in pending) for x in candidate)


def common_lis(a,b):
    by_label={x:i for i,x in enumerate(b)}
    indices=[]
    prev=[]
    labels=[]
    tails=[]
    for x in a:
        if x not in by_label:
            continue
        value=by_label[x]
        k=bisect_left(tails,value)
        prev.append(indices[k-1] if k else -1)
        idx=len(labels)
        labels.append(x)
        if k==len(tails):
            tails.append(value)
            indices.append(idx)
        else:
            tails[k]=value
            indices[k]=idx
    cur=indices[-1] if indices else -1
    candidate=[]
    while cur!=-1:
        candidate.append(labels[cur])
        cur=prev[cur]
    return candidate[::-1]


def common_dp(a,b):
    prev=[0]*(len(b)+1)
    for x in a:
        row=[0]
        for j,y in enumerate(b):
            row.append(1+prev[j] if x==y else max(row[-1],prev[j+1]))
        prev=row
    return prev[-1]


def merge_runs(left,right):
    if left is None or right is None:
        return left or right
    ln,lp,ls,lb,lf,ll=left
    rn,rp,rs,rb,rf,rl=right
    if ll!=rf:
        return ln+rn,lp,rs,max(lb,rb),lf,rl
    return (ln+rn,ln+rp if lp==ln else lp,rn+ls if rs==rn else rs,
            max(lb,rb,ls+rp),lf,rl)


def flips_tree(initial,changes):
    width=1<<(len(initial)-1).bit_length()
    tree=[None]*(2*width)
    for i,b in enumerate(initial,width):
        tree[i]=(1,1,1,1,b,b)
    for i in range(width-1,0,-1):
        tree[i]=merge_runs(tree[2*i],tree[2*i+1])
    for spot in changes:
        idx=width+spot-1
        other='1' if tree[idx][-1]=='0' else '0'
        tree[idx]=(1,1,1,1,other,other)
        idx//=2
        while idx:
            tree[idx]=merge_runs(tree[2*idx],tree[2*idx+1])
            idx//=2
        yield tree[1][3]


def flips_direct(initial,changes):
    current=list(initial)
    output=[]
    states=[]
    for u in changes:
        i=u-1
        current[i]='1' if current[i]=='0' else '0'
        states.append(''.join(current))
        output.append(max(sum(1 for _ in run) for _,run in groupby(current)))
    return output,states


def digits_positions(end):
    total=[0]*10
    base=1
    while base<=end:
        high,tail=divmod(end,10*base)
        current,low=divmod(tail,base)
        for d in range(1,10):
            total[d]+=high*base
            if current>d:
                total[d]+=base
            elif current==d:
                total[d]+=low+1
        if high:
            total[0]+=(high-1)*base+(base if current else low+1)
        base*=10
    return total


def digits_dp(end):
    target=list(map(int,str(end)))
    @lru_cache(maxsize=None)
    def count(i,tight,started):
        if i==len(target):
            return int(started),(0,)*10
        top=target[i] if tight else 9
        numbers=0
        totals=[0]*10
        for d in range(top+1):
            wrote=started or d!=0
            ways,uses=count(i+1,tight and d==top,wrote)
            numbers+=ways
            for j,v in enumerate(uses):
                totals[j]+=v
            if wrote:
                totals[d]+=ways
        return numbers,tuple(totals)
    numbers,totals=count(0,True,False)
    assert numbers==end
    return list(totals)


def writing_fast(budget):
    lo,hi=0,10*budget+1 # all written numbers use at least one key each
    while hi-lo>1:
        mid=(lo+hi)//2
        if max(digits_positions(mid))<=budget:
            lo=mid
        else:
            hi=mid
    return lo


def writing_direct(budget):
    count=Counter()
    produced=0
    while True:
        count.update(str(produced+1))
        if max(count.values())>budget:
            return produced
        produced+=1


def solved(s):
    text=s.replace('.','')
    return text==''.join(sorted(text))


def transitions(s):
    first=s.index('..')
    for i in range(len(s)-1):
        if s[i]!='.' and s[i+1]!='.':
            moved=list(s)
            moved[first:first+2]=s[i:i+2]
            moved[i:i+2]='..'
            yield ''.join(moved)


@lru_cache(maxsize=9)
def pair_multi_bfs(n):
    chars='A'*(n-1)+'B'*(n-1)
    dist={chars[:i]+'..'+chars[i:]:0 for i in range(len(chars)+1)}
    queue=list(dist)
    for s in queue:
        for nxt in transitions(s):
            if nxt not in dist:
                dist[nxt]=dist[s]+1
                queue.append(nxt)
    return dist


def pair_direct(start):
    if solved(start):
        return 0
    pending=deque([(start,0)])
    seen={start}
    while pending:
        s,k=pending.popleft()
        first=s.index('..')
        for i in range(len(s)-1):
            if abs(i-first)<2:
                continue
            a,b=sorted((first,i))
            nxt=s[:a]+s[b:b+2]+s[a+2:b]+s[a:a+2]+s[b+2:]
            if nxt in seen:
                continue
            if solved(nxt):
                return k+1
            seen.add(nxt)
            pending.append((nxt,k+1))
    return None


def prove_moves(start,lines,n):
    k=int(lines[0])
    assert len(lines[1:])==k and k<=1000
    for current in lines[1:]:
        assert Counter(current)==Counter(start) and len(current)==2*n and '..' in current
        assert current in transitions(start)
        start=current
    assert solved(start)


def clean(math):
    return re.sub(r'\s+','',unescape(math))


def verify_primary():
    notice=(SOURCE/'2433.html').read_bytes()
    assert b'Creative Commons BY-NC-SA 4.0' in notice
    assert b'input from standard input and write output to standard output' in notice
    for item in BATCH:
        ref=item['ref']
        raw=(SOURCE/(ref+'.html')).read_bytes()
        html=raw.decode()
        prov=item['statementProvenance']
        assert sha256(raw).hexdigest()==prov['sourceSha256']==item['source_html_sha256']
        assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
        assert '<h1>'+item['title']+'</h1>' in html
        assert '<b>Time limit:</b> 1.00 s' in html and '<b>Memory limit:</b> 512 MB' in html
        main=html.split('<div class="md">',1)[1].split('<div class="nav sidebar">',1)[0]
        assert not re.search(r'<(?:img|svg|figure)\b',main,re.I)
        bounds_html=re.search(r'<h1 id="constraints">Constraints</h1>(.*?)</ul>',html,re.S).group(1)
        formal=list(map(clean,re.findall(r'<span class="math math-inline">(.*?)</span>',bounds_html)))
        samples=[unescape(x) for x in re.findall(r'<pre>(.*?)</pre>',html,re.S)]
        assert len(samples)==(4 if ref=='2427' else 2)
        for doc in (item['statement'],item['statement']['translations']['en']):
            blocks=doc['sections'][4]['blocks']
            assert [x['text'] for x in blocks if x['type']=='code']==samples
            local=list(map(clean,re.findall(r'\$([^$]+)\$',doc['sections'][3]['blocks'][0]['text'])))
            assert formal==local,ref
            if ref in ('3361','1747','1188','1086'):
                note=blocks[-1]['text']
                if ref=='3361':
                    assert r'$\frac{1+5+5+3}{4}=3.5$' in note
                if ref=='1747':
                    assert '$[1,2,5,3]$' in note
                if ref=='1188':
                    raw_trace=re.findall(r'<code>([01]+)</code>',main)
                    assert raw_trace==re.findall(r'\$\\mathtt\{([01]+)\}\$',note)
                if ref=='1086':
                    assert '$12$' in note and '$13$' in note and '$1$' in note
        for case_in,case_out in zip(samples[::2],samples[1::2],strict=True):
            if ref=='3361':
                n,a,b=case_in.splitlines()
                a,b=list(map(int,a.split())),list(map(int,b.split()))
                i,j=map(int,case_out.split())
                assert len(a)==len(b)==int(n) and 1<=i<=len(a) and 1<=j<=len(b)
                local_i,local_j=average_parametric(a,b)
                assert Fraction(sum(a[:i])+sum(b[:j]),i+j)==max_average_brute(a,b)==Fraction(7,2)
                assert Fraction(sum(a[:local_i])+sum(b[:local_j]),local_i+local_j)==Fraction(7,2)
            elif ref=='1747':
                n,*a=map(int,case_in.split())
                assert n==len(a) and pyramid_fenwick(a)==pyramid_direct(a)==int(case_out)
                assert [a[1],a[0],*a[2:]]==[1,2,5,3]
            elif ref=='3404':
                sizes,a,b=[list(map(int,line.split())) for line in case_in.splitlines()]
                k,*official=map(int,case_out.split())
                assert sizes==[len(a),len(b)]
                assert k==len(official)==common_dp(a,b)==len(common_lis(a,b))
                assert subsequence(official,a) and subsequence(official,b)
            elif ref=='1188':
                bits,m,indices=case_in.splitlines()
                changes=list(map(int,indices.split()))
                assert int(m)==len(changes)
                lens,trace=flips_direct(bits,changes)
                assert trace==['000011','010011','010001']
                assert lens==list(flips_tree(bits,changes))==list(map(int,case_out.split()))
            elif ref=='1086':
                budget,last=int(case_in),int(case_out)
                assert last==writing_fast(budget)==writing_direct(budget)
                assert digits_positions(last)[1]==budget==digits_dp(last)[1]
                assert digits_positions(last+1)[1]==budget+1
            elif ref=='2427':
                n,start=case_in.splitlines(); n=int(n)
                assert Counter(start)=={'.':2,'A':n-1,'B':n-1}
                assert '..' in start
                if case_out=='-1\n':
                    assert pair_multi_bfs(n).get(start) is None and pair_direct(start) is None
                else:
                    prove_moves(start,case_out.splitlines(),n)
                    assert pair_multi_bfs(n).get(start)==pair_direct(start)==2
        print('PASS official source, bounds, literal examples and independent witness:',ref)


def generated():
    rng=random.Random(336117473404118810862427)
    for _ in range(150):
        n=rng.randint(1,16)
        a,b=[rng.choices(range(1,10**9+1),k=n) for _ in range(2)]
        i,j=average_parametric(a,b)
        assert Fraction(sum(a[:i])+sum(b[:j]),i+j)==max_average_brute(a,b)
        a=rng.sample(range(1,10**9),rng.randint(1,10))
        assert pyramid_fenwick(a)==pyramid_direct(a)
        n,m=rng.randint(1,21),rng.randint(1,21)
        a,b=rng.sample(range(n),n),rng.sample(range(m),m)
        chosen=common_lis(a,b)
        assert len(chosen)==common_dp(a,b) and subsequence(chosen,a) and subsequence(chosen,b)
        bits=''.join(rng.choices('01',k=rng.randint(1,70)))
        changes=[rng.randint(1,len(bits)) for _ in range(rng.randint(1,45))]
        assert list(flips_tree(bits,changes))==flips_direct(bits,changes)[0]
        budget=rng.randint(1,480)
        end=writing_fast(budget)
        assert end==writing_direct(budget)
        assert digits_positions(end)==digits_dp(end)
        n=rng.randint(1,6)
        letters=list('A'*(n-1)+'B'*(n-1))
        rng.shuffle(letters)
        i=rng.randint(0,len(letters))
        start=''.join(letters[:i])+ '..'+''.join(letters[i:])
        a,b=pair_multi_bfs(n).get(start),pair_direct(start)
        assert a==b and (a is None or a<=10*n)


def boundaries():
    n=10**5
    # Equal maximum on each full prefix, with exact comparison beyond int64
    # for a scaled numerator. Compare the sign at the true boundary.
    pref=list(accumulate([10**9]*n))
    assert average_threshold(pref,pref,10**9*10**9,10**9)[0]==0
    assert average_threshold(pref,pref,10**9*10**9+1,10**9)[0]<0
    assert len(pref)==n and pref[-1]==10**14
    n=2*10**5
    center=n//2
    wave=[0]*n
    for i in range(center):
        wave[center-1-i]=2*i+1
        wave[center+i]=2*i+2
    assert pyramid_fenwick(wave)==center*(center-1)==9_999_900_000
    assert pyramid_fenwick(list(range(n,0,-1)))==0
    forward=list(range(1,n+1))
    assert common_lis(forward,forward)==forward
    assert len(common_lis(forward,forward[::-1]))==1
    long=[n-1,n]*(n//2)
    assert list(flips_tree('0'*n,[1]*n))==long
    n=10**18
    last=writing_fast(n)
    assert max(digits_dp(last))<=n<max(digits_dp(last+1))
    assert digits_positions(last)==digits_dp(last)
    n=100
    finish='A'*99+'B'*99+'..'
    beginning=next(iter(transitions(finish)))
    assert not solved(beginning)
    prove_moves(beginning,['1',finish],n)
    assert max(pair_multi_bfs(6).values())<=60


if __name__=='__main__':
    verify_primary()
    generated()
    boundaries()
    print('PASS seven exact pairs, 900 seeded comparisons, valid/impossible witnesses and maximum dimensions.')
