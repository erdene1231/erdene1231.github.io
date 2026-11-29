"""Check independent string oracles, official sample bytes and maximum lengths."""
from hashlib import sha256
from html import unescape
from itertools import combinations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall
from string import ascii_uppercase

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-35.json').read_text())
IDS = ('cses-1732','cses-1733','cses-1110','cses-1111','cses-3138','cses-1112')
MOD = 10**9+7


def borders_scan(s):
    return [k for k in range(1,len(s)) if s[:k]==s[-k:]]


def prefix_table(s):
    pi = [0]*len(s)
    for i in range(1,len(s)):
        j = pi[i-1]
        while j and s[i]!=s[j]:
            j = pi[j-1]
        pi[i] = j+(s[i]==s[j])
    return pi


def prefix_borders(s):
    pi = prefix_table(s)
    answer = []
    j = pi[-1]
    while j:
        answer.append(j)
        j = pi[j-1]
    return answer[::-1]


def periods_scan(s):
    n = len(s)
    valid = []
    for k in range(1,n+1):
        full,partial = divmod(n,k)
        if s[:k]*full+s[:partial]==s:
            valid.append(k)
    return valid


def z_periods(s):
    n = len(s)
    z = [0]*n
    l,r = 0,0
    answer = []
    for i in range(1,n):
        if i<r:
            z[i] = min(z[i-l],r-i)
        while i+z[i]<n and s[z[i]]==s[i+z[i]]:
            z[i] += 1
        if i+z[i]>r:
            l,r = i,i+z[i]
        if i+z[i]==n:
            answer.append(i)
    return answer+[n]


def rotations(s):
    return [s[i:]+s[:i] for i in range(len(s))]


def minimal_rotation(s):
    # Two minimal-position candidates; discard a whole failed equal-prefix
    # run rather than enumerate all rotations of a periodic string.
    n = len(s)
    double = s+s
    a,b,k = 0,1,0
    while a<n and b<n and k<n:
        x,y = double[a+k],double[b+k]
        if x==y:
            k += 1
            continue
        if x>y:
            a += k+1
            if a<=b:
                a = b+1
        else:
            b += k+1
            if b<=a:
                b = a+1
        k = 0
    start = min(a,b)
    return double[start:start+n]


def longest_scan(s):
    found = [s[i:j] for i in range(len(s)) for j in range(i+1,len(s)+1) if s[i:j]==s[i:j][::-1]]
    best = max(map(len,found))
    return {p for p in found if len(p)==best}


def longest_manacher(s):
    n = len(s)
    best = (0,1)
    for parity in (1,0):
        radii = [0]*n
        l,r = 0,-1
        for i in range(n):
            k = parity if i>r else min(r-i+1,radii[l+r-i+(1-parity)])
            while i-k-(1-parity)>=0 and i+k<n and s[i-k-(1-parity)]==s[i+k]:
                k += 1
            radii[i] = k
            left,right = i-k+parity,i+k-1
            if right>r:
                l,r = left,right
            if right-left+1>best[1]-best[0]:
                best = (left,right+1)
    return s[best[0]:best[1]]


def ending_scan(s):
    return [max(len(s[l:r]) for l in range(r) if s[l:r]==s[l:r][::-1]) for r in range(1,len(s)+1)]


def ending_pal_tree(s):
    # Track the largest palindromic suffix after each insertion into an
    # online palindrome tree; a global-prefix longest palindrome is different.
    length = [-1,0]
    link = [0,0]
    arcs = [{},{}]
    suffix = 1
    result = []
    for i,c in enumerate(s):
        def extend(v):
            while i-length[v]-1<0 or s[i-length[v]-1]!=c:
                v = link[v]
            return v
        v = extend(suffix)
        if c not in arcs[v]:
            k = len(length)
            arcs[v][c] = k
            length.append(length[v]+2)
            link.append(1 if length[k]==1 else arcs[extend(link[v])][c])
            arcs.append({})
        suffix = arcs[v][c]
        result.append(length[suffix])
    return result


def required_scan(n,p,alphabet):
    return sum(p in ''.join(s) for s in product(alphabet,repeat=n))%MOD


def required_inclusion(n,p,alphabet=ascii_uppercase):
    """Pin any nonempty set of start positions; impossible overlaps vanish."""
    placements = range(n-len(p)+1)
    total = 0
    for k in range(1,len(placements)+1):
        count = 0
        for starts in combinations(placements,k):
            fixed = {}
            consistent = True
            for l in starts:
                for j,c in enumerate(p,l):
                    if fixed.setdefault(j,c)!=c:
                        consistent = False
                        break
                if not consistent:
                    break
            if consistent:
                count += pow(len(alphabet),n-len(fixed),MOD)
        total += count if k%2 else -count
    return total%MOD


def required_automaton(n,p,alphabet=ascii_uppercase):
    m = len(p)
    pi = prefix_table(p)
    routes = []
    for i,c in enumerate(p):
        fallback = pi[i-1] if i else 0
        routes.append([i+1 if x==c else (routes[fallback][j] if i else 0) for j,x in enumerate(alphabet)])
    dp = [1]+[0]*(m-1)
    for _ in range(n):
        nex = [0]*m
        for i,value in enumerate(dp):
            if value:
                for j in routes[i]:
                    if j<m:
                        nex[j] += value
        dp = [x%MOD for x in nex]
    return (pow(len(alphabet),n,MOD)-sum(dp))%MOD


def required_one_run(n,m):
    # Count strings avoiding a repeated-letter run by a separate last-run recurrence.
    avoid = [1]
    for i in range(1,n+1):
        overflow = 0 if i<m else 1 if i==m else 25*avoid[i-m-1]
        avoid.append((26*avoid[-1]-overflow)%MOD)
    return (pow(26,n,MOD)-avoid[n])%MOD


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH35_SOURCE_DIR')
    for p in PATCHES:
        doc,prov = p['statement'],p['statementProvenance']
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
        arg = input_text.strip()
        expected = output_text.strip()
        pid = p['id']
        for version in (doc,doc['translations']['en']):
            task = version['sections'][0]['blocks'][0]['text']
            if pid==IDS[0]:
                assert borders_scan(arg)==prefix_borders(arg)==list(map(int,expected.split()))
                assert all(r'\mathtt{'+arg[:k]+'}' in task for k in prefix_borders(arg))
            elif pid==IDS[1]:
                assert periods_scan(arg)==z_periods(arg)==list(map(int,expected.split()))
                assert all(r'\mathtt{'+arg[:k]+'}' in task for k in z_periods(arg))
            elif pid==IDS[2]:
                assert min(rotations(arg))==minimal_rotation(arg)==expected
                # The listed order shows moves from the front to the back.
                first = task.index(r'\mathtt{'+arg+'}')
                idx = first+len(arg)+9
                for r in rotations(arg)[1:]:
                    idx = task.index(r'\mathtt{'+r+'}',idx)+len(r)+9
            elif pid==IDS[3]:
                assert expected in longest_scan(arg) and longest_manacher(arg)==expected
            elif pid==IDS[4]:
                assert ending_scan(arg)==ending_pal_tree(arg)==list(map(int,expected.split()))
            else:
                n,pat = arg.splitlines()
                assert required_inclusion(int(n),pat)==required_automaton(int(n),pat)==int(expected)
                note = version['sections'][4]['blocks'][-1]['text']
                assert r'\mathtt{ABCDB}x' in note and r'x\mathtt{ABCDB}' in note
        print(pid,expected)


def compare(s):
    assert borders_scan(s)==prefix_borders(s)
    assert periods_scan(s)==z_periods(s)
    assert min(rotations(s))==minimal_rotation(s)
    assert longest_manacher(s) in longest_scan(s)
    assert ending_scan(s)==ending_pal_tree(s)


def differential():
    for n in range(1,9):
        for values in product('ab',repeat=n):
            compare(''.join(values))
    rng = Random(3138)
    for _ in range(140):
        compare(''.join(rng.choices('abcz',k=rng.randint(1,26))))
        n = rng.randint(1,8)
        p = ''.join(rng.choices('ABC',k=rng.randint(1,6)))
        assert required_scan(n,p,'ABC')==required_inclusion(n,p,'ABC')==required_automaton(n,p,'ABC')
    for n in range(1,4):
        for p in ('A','AA','ABA','Z','BC','XYZ','XYZW'):
            assert required_scan(n,p,ascii_uppercase)==required_inclusion(n,p)==required_automaton(n,p)
    print('PASS: 510 exhaustive binary strings, 140 mixed-alphabet strings, and 161 pattern comparisons.')


def bounds():
    # Border endpoints can overlap (aaa), but the whole string isn't a
    # border. A period need not divide n or be a multiple of the first period.
    assert prefix_borders('aaa')==[1,2]
    assert prefix_borders('a')==prefix_borders('xyz')==[]
    assert z_periods('aabaa')==[3,4,5]
    assert z_periods('abcabca')==[3,6,7]
    assert minimal_rotation('baba')=='abab'
    assert minimal_rotation('abab')=='abab'
    assert minimal_rotation('z')=='z'

    assert longest_scan('abacdc')=={'aba','cdc'}
    assert longest_manacher('abacdc') in ('aba','cdc')
    assert longest_manacher('cabbad')=='abba'
    assert ending_pal_tree('abac')==[1,1,3,1]       # Drops after the global record.
    assert ending_pal_tree('cabbad')==[1,1,1,2,4,1] # Includes even lengths.

    s = 'a'*10**6
    b = prefix_borders(s)
    assert len(b)==len(s)-1 and all(k==i for i,k in enumerate(b,1))
    del b
    periods = z_periods(s)
    assert len(periods)==len(s) and all(k==i for i,k in enumerate(periods,1))
    del periods
    assert minimal_rotation(s)==longest_manacher(s)==s
    assert minimal_rotation('z'*999_999+'a')=='a'+'z'*999_999
    assert prefix_borders('a'*999_999+'b')==[] and z_periods('a'*999_999+'b')==[10**6]
    assert all(k==i for i,k in enumerate(ending_pal_tree('a'*200_000),1))
    endings = ending_pal_tree('ab'*100_000)
    assert len(endings)==200_000 and all(k==(i if i%2 else i-1) for i,k in enumerate(endings,1))

    assert required_automaton(3,'ABCD')==0
    assert required_automaton(100,'A'*100)==1
    assert required_automaton(4,'AA','AB')==required_inclusion(4,'AA','AB')==8
    assert required_automaton(1000,'A')==(pow(26,1000,MOD)-pow(25,1000,MOD))%MOD
    assert required_automaton(1000,'A'*100)==required_one_run(1000,100)


if __name__=='__main__':
    verify_samples()
    differential()
    bounds()
    print('PASS: byte-exact samples, source notes, overlap/tie cases, and million-character bounds.')
