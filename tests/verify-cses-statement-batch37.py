"""Independent sample witnesses for suffix arrays, transforms and substring ranks."""
from collections import Counter
from hashlib import sha256
from html import unescape
from itertools import islice, permutations, product
from json import loads
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall
from string import ascii_lowercase

ROOT = Path(__file__).resolve().parents[1]
PATCHES = loads((ROOT/'audit/cses-statements/statement-patches-37.json').read_text())
IDS = ('cses-2106','cses-2107','cses-3225','cses-1113','cses-2108','cses-2109')


def substrings(s):
    return [s[i:j] for i in range(len(s)) for j in range(i+1,len(s)+1)]


def repeating_scan(s):
    repeats = {p for p,occ in Counter(substrings(s)).items() if occ>1}
    n = max(map(len,repeats),default=0)
    return {p for p in repeats if len(p)==n} or {'-1'}


def suffixes_scan(s):
    return sorted(range(len(s)),key=lambda i:s[i:])


def suffixes_rank(s):
    n = len(s)
    order = list(range(n))
    rank = [ord(c) for c in s]
    length = 1
    while length<n:
        def key(i):
            return rank[i],rank[i+length] if i+length<n else -1
        order.sort(key=key)
        next_ranks = [0]*n
        for a,b in zip(order,order[1:]):
            next_ranks[b] = next_ranks[a]+(key(a)!=key(b))
        rank = next_ranks
        if rank[order[-1]]==n-1:
            break
        length *= 2
    return order


def repeating_suffix(s):
    order = suffixes_rank(s)
    rank = [0]*len(s)
    for i,v in enumerate(order):
        rank[v] = i
    k,start,best = 0,0,0
    for i in range(len(s)):
        j = rank[i]
        if j==0:
            k = 0
            continue
        other = order[j-1]
        while i+k<len(s) and other+k<len(s) and s[i+k]==s[other+k]:
            k += 1
        if k>best:
            start,best = i,k
        k = max(0,k-1)
    return s[start:start+best] if best else '-1'


def z_scan(s):
    return [0]+[next((k for k in range(len(s)-i) if s[k]!=s[i+k]),len(s)-i) for i in range(1,len(s))]


def pi_scan(s):
    return [max(k for k in range(i) if s[:k]==s[i-k:i]) for i in range(1,len(s)+1)]


def z_table(s):
    out = [0]*len(s)
    l,r = 0,0
    for i in range(1,len(s)):
        if i<r:
            out[i] = min(out[i-l],r-i)
        while i+out[i]<len(s) and s[out[i]]==s[i+out[i]]:
            out[i] += 1
        if i+out[i]>r:
            l,r = i,i+out[i]
    return out


def pi_table(s):
    out = [0]*len(s)
    for i in range(1,len(s)):
        j = out[i-1]
        while j>0 and s[i]!=s[j]:
            j = out[j-1]
        out[i] = j+(s[i]==s[j])
    return out


def inverse_suffixes(order,alphabet=ascii_lowercase):
    # If neighboring suffixes' tail ranks decrease, their leading
    # characters must strictly increase. A tail after the last position
    # is empty and compares below every nonempty suffix.
    n = len(order)
    rank = [0]*(n+1)
    for j,i in enumerate(order,1):
        rank[i] = j
    letters = ['']*n
    c = 0
    for j,i in enumerate(order):
        if j and rank[order[j-1]+1]>rank[i+1]:
            c += 1
        if c==len(alphabet):
            return None
        letters[i] = alphabet[c]
    return ''.join(letters)


def transform_scan(s):
    aug = s+'#'
    return ''.join(rot[-1] for rot in sorted(aug[i:]+aug[:i] for i in range(len(aug))))


def inverse_transform_table(column):
    rows = ['']*len(column)
    for _ in column:
        rows = sorted(c+r for c,r in zip(column,rows))
    return next(r[:-1] for r in rows if r.endswith('#'))


def inverse_transform_lf(column):
    totals = Counter(column)
    offsets = {}
    total = 0
    for c in sorted(totals):
        offsets[c] = total
        total += totals[c]
    used = Counter()
    jumps = []
    for c in column:
        jumps.append(offsets[c]+used[c])
        used[c] += 1
    i = column.index('#')
    out = []
    for _ in range(len(column)-1):
        i = jumps[i]
        out.append(column[i])
    return ''.join(reversed(out))


class SubstringRanks:
    """Suffix-automaton counts both distinct texts and interval occurrences."""
    def __init__(self,s):
        arcs = [{}]
        link = [-1]
        length = [0]
        occurrences = [0]
        last = 0
        for c in s:
            u = len(arcs)
            arcs.append({})
            length.append(length[last]+1)
            link.append(0)
            occurrences.append(1)
            p = last
            while p>=0 and c not in arcs[p]:
                arcs[p][c] = u
                p = link[p]
            if p>=0:
                q = arcs[p][c]
                if length[p]+1==length[q]:
                    link[u] = q
                else:
                    clone = len(arcs)
                    arcs.append(arcs[q].copy())
                    length.append(length[p]+1)
                    link.append(link[q])
                    occurrences.append(0)
                    link[q] = link[u] = clone
                    while p>=0 and arcs[p].get(c)==q:
                        arcs[p][c] = clone
                        p = link[p]
            last = u
        self.arcs = arcs
        self.occ = occurrences
        self.distinct = [0]*len(arcs)
        self.weighted = [0]*len(arcs)
        for u in sorted(range(len(arcs)),key=length.__getitem__,reverse=True):
            self.distinct[u] = sum(self.distinct[v]+1 for v in arcs[u].values())
            self.weighted[u] = sum(self.weighted[v]+occurrences[v] for v in arcs[u].values())
            if link[u]>=0:
                occurrences[link[u]] += occurrences[u]

    def kth(self,k,duplicates=False):
        ready = self.weighted if duplicates else self.distinct
        assert 1<=k<=ready[0]
        answer = []
        u = 0
        while True:
            for c,v in sorted(self.arcs[u].items()):
                weight = self.occ[v] if duplicates else 1
                branch = ready[v]+weight
                if k>branch:
                    k -= branch
                    continue
                answer.append(c)
                if k<=weight:
                    return ''.join(answer)
                k -= weight
                u = v
                break
            else:
                raise AssertionError('invalid lexicographic rank search')


def debruijn(alphabet,k):
    """Generate a cycle containing each k-letter window once."""
    a = [0]*(len(alphabet)*k)

    def visit(t,p):
        if t>k:
            if k%p==0:
                yield from (alphabet[i] for i in a[1:p+1])
            return
        a[t] = a[t-p]
        yield from visit(t+1,p)
        for j in range(a[t-p]+1,len(alphabet)):
            a[t] = j
            yield from visit(t+1,t)

    return visit(1,1)


def samples(doc):
    return tuple(b['text'] for b in doc['sections'][4]['blocks'] if b['type']=='code')


def verify_samples():
    assert tuple(p['id'] for p in PATCHES)==IDS
    source_dir = environ.get('CSES_BATCH37_SOURCE_DIR')
    for patch in PATCHES:
        pid,doc,prov = patch['id'],patch['statement'],patch['statementProvenance']
        input_text,output_text = samples(doc)
        assert (input_text,output_text)==samples(doc['translations']['en'])
        if source_dir:
            base = Path(source_dir)
            notice = (base/'license.html').read_bytes()
            assert sha256(notice).hexdigest()==prov['rightsReferenceSha256']
            assert b'Creative Commons BY-NC-SA 4.0' in notice
            source = (base/(patch['ref']+'.html')).read_bytes()
            assert sha256(source).hexdigest()==prov['sourceSha256']==patch['source_html_sha256']
            assert (input_text,output_text)==tuple(map(unescape,findall(r'<pre>(.*?)</pre>',source.decode(),DOTALL)))
        args = input_text.splitlines()
        expected = output_text.strip()
        if pid==IDS[0]:
            s,=args
            assert expected in repeating_scan(s) and repeating_suffix(s)==expected
        elif pid==IDS[1]:
            s,=args
            z,pi = [list(map(int,line.split())) for line in output_text.splitlines()]
            assert z_scan(s)==z_table(s)==z and pi_scan(s)==pi_table(s)==pi
        elif pid==IDS[2]:
            n = int(args[0])
            order = [int(v)-1 for v in args[1].split()]
            assert len(expected)==n==len(order)
            assert suffixes_scan(expected)==suffixes_rank(expected)==order
            recovered = inverse_suffixes(order)
            assert recovered and suffixes_scan(recovered)==order
        elif pid==IDS[3]:
            column,=args
            assert inverse_transform_table(column)==inverse_transform_lf(column)==expected
            assert transform_scan(expected)==column
            aug = expected+'#'
            target = sorted(aug[i:]+aug[:i] for i in range(len(aug)))
            for version in (doc,doc['translations']['en']):
                task = version['sections'][0]['blocks'][0]['text']
                start = 0
                for rot in target:
                    literal = r'\mathtt{'+rot.replace('#',r'\#')+'}'
                    start = task.index(literal,start)+len(literal)
        else:
            s,k = args
            k = int(k)
            with_duplicates = pid==IDS[5]
            items = substrings(s)
            ordered = sorted(items if with_duplicates else set(items))
            assert ordered[k-1]==SubstringRanks(s).kth(k,with_duplicates)==expected
            for version in (doc,doc['translations']['en']):
                note = version['sections'][4]['blocks'][-1]['text']
                assert findall(r'\\mathtt\{([a-z]+)\}',note)==ordered[:k]
        print(pid,expected.replace('\n',' / '))


def inverse_witnesses():
    # Exhaustive realizability check over smaller alphabets; inverse output
    # need not equal the input witness, only its exact suffix order.
    for n in range(1,7):
        for alphabet in ('a','ab','abc'):
            valid = {tuple(suffixes_scan(''.join(t))) for t in product(alphabet,repeat=n)}
            for p in permutations(range(n)):
                witness = inverse_suffixes(p,alphabet)
                assert (witness is not None)==(p in valid)
                if witness:
                    assert tuple(suffixes_scan(witness))==p
    print('PASS: 2,619 exhaustive inverse suffix-array/limited-alphabet cases.')


def differential():
    rng = Random(3225)
    for n in range(1,9):
        for values in product('ab',repeat=n):
            s = ''.join(values)
            assert repeating_suffix(s) in repeating_scan(s)
            assert suffixes_rank(s)==suffixes_scan(s)
            assert z_table(s)==z_scan(s) and pi_table(s)==pi_scan(s)
            column = transform_scan(s)
            assert inverse_transform_table(column)==inverse_transform_lf(column)==s
            prefixes = substrings(s)
            ranks = SubstringRanks(s)
            for duplicates in (False,True):
                values = sorted(prefixes if duplicates else set(prefixes))
                for k,expected in enumerate(values,1):
                    assert ranks.kth(k,duplicates)==expected
    for _ in range(100):
        n = rng.randint(1,35)
        s = ''.join(rng.choices('abxyz',k=n))
        assert repeating_suffix(s) in repeating_scan(s)
        assert z_table(s)==z_scan(s) and pi_table(s)==pi_scan(s)
        assert suffixes_rank(s)==suffixes_scan(s)
        order = suffixes_scan(s)
        assert suffixes_scan(inverse_suffixes(order))==order
        column = transform_scan(s)
        assert inverse_transform_lf(column)==inverse_transform_table(column)==s
        i = SubstringRanks(s)
        p = substrings(s)
        for duplicates in (False,True):
            values = sorted(p if duplicates else set(p))
            k = rng.randint(1,len(values))
            assert i.kth(k,duplicates)==values[k-1]
    print('PASS: 510 exhaustive binary strings and 100 randomized strings.')


def limits():
    assert repeating_suffix('z')==repeating_suffix('abcd')=='-1'
    assert repeating_scan('abxabcdcd')=={'ab','cd'}
    assert repeating_suffix('abxabcdcd') in {'ab','cd'}
    assert repeating_suffix('aaaa')=='aaa'
    assert repeating_suffix('a'*100_000)=='a'*99_999

    assert z_table('z')==pi_table('z')==[0]
    assert z_table('a'*1_000_000)==[0,*range(999_999,0,-1)]
    assert pi_table('a'*1_000_000)==list(range(1_000_000))
    assert pi_table('abc')==z_table('abc')==[0,0,0]

    assert inverse_suffixes(list(range(100_000)))=='a'*99_999+'b'
    assert inverse_suffixes(list(reversed(range(100_000))))=='a'*100_000
    rng = Random(26)
    p = list(range(100))
    rng.shuffle(p)
    rank = {v:k for k,v in enumerate(p,1)}
    rank[100] = 0
    forced = sum(rank[a+1]>rank[b+1] for a,b in zip(p,p[1:]))
    assert forced>=26 and inverse_suffixes(p) is None

    assert transform_scan('a')=='a#'
    assert inverse_transform_lf('a#')=='a'
    assert inverse_transform_lf('z'*1_000_000+'#')=='z'*1_000_000
    assert [SubstringRanks('aa').kth(k,True) for k in range(1,4)]==['a','a','aa']
    assert [SubstringRanks('aa').kth(k) for k in range(1,3)]==['a','aa']

    n = 100_000
    total = n*(n+1)//2
    assert total==5_000_050_000>2**32
    runs = SubstringRanks('a'*n)
    assert runs.distinct[0]==n and runs.weighted[0]==total
    assert runs.kth(n)=='a'*n
    assert runs.kth(n,True)=='a' and runs.kth(n+1,True)=='aa'
    assert runs.kth(total,True)=='a'*n
    unique_windows = ''.join(islice(debruijn(ascii_lowercase[:21],4),n-1))+'z'
    assert len({unique_windows[i:i+4] for i in range(n-3)})==n-3
    count = (n-3)*(n-2)//2+sum(len({unique_windows[i:i+k] for i in range(n-k+1)}) for k in (1,2,3))
    assert count>2**32
    alphabetic = SubstringRanks(unique_windows)
    assert alphabetic.distinct[0]==count
    assert alphabetic.kth(count)=='z'


if __name__=='__main__':
    verify_samples()
    inverse_witnesses()
    differential()
    limits()
    print('PASS: byte-exact samples, sequence explanations, ties, empty prefixes, and 64-bit/length bounds.')
