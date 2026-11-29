"""Independent exact examples for update, pattern, substring and subsequence tasks."""
from collections import deque
from hashlib import sha256
from html import unescape
from json import loads
from math import inf
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-36.json').read_text())
MOD=10**9+7


class Fenwick:
    def __init__(self,values,mod):
        self.tree=[0]+values
        self.mod=mod
        for i in range(1,len(self.tree)):
            nxt=i+(i&-i)
            if nxt<len(self.tree):
                self.tree[nxt]=(self.tree[nxt]+self.tree[i])%mod

    def add(self,i,x):
        while i<len(self.tree):
            self.tree[i]=(self.tree[i]+x)%self.mod
            i+=i&-i

    def prefix(self,i):
        value=0
        while i:
            value+=self.tree[i]
            i-=i&-i
        return value%self.mod

    def interval(self,a,b):
        return self.prefix(b)-self.prefix(a-1)


def palindrome_queries(text,ops):
    values=[ord(c) for c in text]
    n=len(text)
    graphs=[]
    for mod in (10**9+7,10**9+9):
        power=[1]
        for _ in range(n):
            power.append(power[-1]*911382323%mod)
        forward=Fenwick([x*power[i]%mod for i,x in enumerate(values)],mod)
        reverse=Fenwick([x*power[n-1-i]%mod for i,x in enumerate(values)],mod)
        graphs.append((power,forward,reverse,mod))
    out=[]
    for kind,a,b in ops:
        if kind==1:
            delta=ord(b)-values[a-1]
            values[a-1]=ord(b)
            for power,forward,reverse,mod in graphs:
                forward.add(a,delta*power[a-1])
                reverse.add(a,delta*power[n-a])
        else:
            same=all((forward.interval(a,b)*p[n-b]-reverse.interval(a,b)*p[a-1])%mod==0
                     for p,forward,reverse,mod in graphs)
            out.append('YES' if same else 'NO')
    return out


def palindrome_oracle(text,ops):
    data=list(text)
    out=[]
    for kind,a,b in ops:
        if kind==1:
            data[a-1]=b
        else:
            piece=data[a-1:b]
            out.append('YES' if piece==piece[::-1] else 'NO')
    return out


def pattern_statistics(text,patterns):
    graph=[{}]
    terminal=[]
    links=[0]
    for word in patterns:
        a=0
        for c in word:
            if c not in graph[a]:
                graph[a][c]=len(graph)
                graph.append({})
                links.append(0)
            a=graph[a][c]
        terminal.append(a)
    q=deque(graph[0].values())
    order=[]
    while q:
        a=q.popleft()
        order.append(a)
        for c,v in graph[a].items():
            fallback=links[a]
            while fallback and c not in graph[fallback]:
                fallback=links[fallback]
            links[v]=graph[fallback].get(c,0)
            q.append(v)

    a=0
    count=[0]*len(graph)
    first=[inf]*len(graph)
    for end,c in enumerate(text,1):
        while a and c not in graph[a]:
            a=links[a]
        a=graph[a].get(c,0)
        count[a]+=1
        first[a]=min(first[a],end)
    for a in reversed(order):
        parent=links[a]
        count[parent]+=count[a]
        first[parent]=min(first[parent],first[a])
    return [(count[a],first[a]-len(word)+1 if count[a] else -1) for a,word in zip(terminal,patterns)]


def pattern_oracle(text,patterns):
    result=[]
    for p in patterns:
        starts=[i+1 for i in range(len(text)-len(p)+1) if text[i:i+len(p)]==p]
        result.append((len(starts),starts[0] if starts else -1))
    return result


def substrings(text):
    # Each suffix-automaton state represents the lengths between its
    # suffix-link parent's maximum length and its own maximum length.
    links=[-1]
    maxlen=[0]
    transitions=[{}]
    last=0
    for c in text:
        state=len(maxlen)
        maxlen.append(maxlen[last]+1)
        links.append(0)
        transitions.append({})
        p=last
        while p>=0 and c not in transitions[p]:
            transitions[p][c]=state
            p=links[p]
        if p>=0:
            q=transitions[p][c]
            if maxlen[p]+1==maxlen[q]:
                links[state]=q
            else:
                clone=len(maxlen)
                maxlen.append(maxlen[p]+1)
                links.append(links[q])
                transitions.append(transitions[q].copy())
                while p>=0 and transitions[p].get(c)==q:
                    transitions[p][c]=clone
                    p=links[p]
                links[state]=links[q]=clone
        last=state
    return sum(maxlen[v]-maxlen[links[v]] for v in range(1,len(maxlen)))


def substring_oracle(text):
    return {text[a:b] for a in range(len(text)) for b in range(a+1,len(text)+1)}


def subsequences(text):
    ending={}
    count=0
    for c in text:
        new=count+1
        count=(count-ending.get(c,0)+new)%MOD
        ending[c]=new%MOD
    return count


def subsequence_oracle(text):
    return {''.join(c for i,c in enumerate(text) if (mask>>i)&1) for mask in range(1,1<<len(text))}


def subsequence_recurrence(text):
    last={}
    prefixes=[1]
    for i,c in enumerate(text):
        both=prefixes[last[c]] if c in last else 0
        prefixes.append((2*prefixes[-1]-both)%MOD)
        last[c]=i
    return (prefixes[-1]-1)%MOD


def parse_palindrome(sample):
    header,text,*commands=sample.splitlines()
    n,m=map(int,header.split())
    assert n==len(text) and m==len(commands)
    ops=[]
    for row in commands:
        kind,a,b=row.split()
        ops.append((int(kind),int(a),b if kind=='1' else int(b)))
    return text,ops


def official_samples():
    source_env=environ.get('CSES_BATCH36_SOURCE_DIR')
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
        out=answer.splitlines()
        if ref=='2420':
            text,updates=parse_palindrome(sample)
            assert palindrome_queries(text,updates)==palindrome_oracle(text,updates)==out==['YES','NO','YES']
        elif ref in ('2102','2103','2104'):
            text,k,*patterns=sample.splitlines()
            assert int(k)==len(patterns)==len(out)
            positions=pattern_statistics(text,patterns)
            assert positions==pattern_oracle(text,patterns)
            if ref=='2102':
                assert ['YES' if count else 'NO' for count,_ in positions]==out==['YES','NO','YES']
            elif ref=='2103':
                assert [count for count,_ in positions]==list(map(int,out))==[1,0,2]
            else:
                assert [first for _,first in positions]==list(map(int,out))==[3,-1,1]
        elif ref=='2105':
            (text,)=sample.splitlines()
            distinct=substring_oracle(text)
            assert distinct=={'a','b','aa','ab','ba','aba','baa','abaa'}
            assert [str(substrings(text))]==[str(len(distinct))]==out==['8']
        else:
            assert ref=='1149'
            (text,)=sample.splitlines()
            enumerated=subsequence_oracle(text)
            assert [str(subsequences(text))]==[str(len(enumerated))]==out==['103']
            assert len(enumerated|{''})==104 # official answer excludes the empty result
        print(ref,' / '.join(out))


def differential():
    rng=Random(20261129)
    for _ in range(150):
        r=rng.randint
        n=r(1,50)
        text=''.join(rng.choices('abc',k=n))
        ops=[]
        for _ in range(24):
            a=r(1,n)
            ops.append((1,a,rng.choice('abc')) if r(0,1) else (2,a,r(a,n)))
        assert palindrome_queries(text,ops)==palindrome_oracle(text,ops)
        patterns=[''.join(rng.choices('abc',k=r(1,10))) for _ in range(r(1,20))]
        actual=pattern_statistics(text,patterns)
        expected=pattern_oracle(text,patterns)
        assert [bool(c) for c,_ in actual]==[bool(c) for c,_ in expected]
        assert [c for c,_ in actual]==[c for c,_ in expected]
        assert [p for _,p in actual]==[p for _,p in expected]
        assert substrings(text)==len(substring_oracle(text))
        shorter=text[:r(1,12)]
        assert subsequences(shorter)==len(subsequence_oracle(shorter))==subsequence_recurrence(shorter)


def boundaries():
    assert palindrome_queries('abba',[(2,1,4),(1,1,'x'),(2,1,4),(1,4,'x'),(2,1,4),(2,4,4)])==['YES','NO','YES','YES']
    n=200_000
    assert palindrome_queries('a'*n,[(2,1,n),(1,1,'b'),(2,1,n),(1,n,'b'),(2,1,n)])==['YES','NO','YES']
    assert pattern_statistics('aaaaa',['aa','aaaaa','aaaaaa','aa','b','a'])==[(4,1),(1,1),(0,-1),(4,1),(0,-1),(5,1)]
    assert pattern_statistics('xababa',['aba','baba','ab','a','x','z'])==[(2,2),(1,3),(2,2),(3,2),(1,1),(0,-1)]
    n=100_000
    assert pattern_statistics('a'*n,['a','a'*n,'a'*(n+1)])==[(n,1),(1,1),(0,-1)]
    assert substrings('a'*100_000)==100_000
    t=''.join(Random(23).choices('abcdefghijklmnopqrstuvwxyz',k=100_000))
    assert len({t[i:i+12] for i in range(len(t)-11)})==len(t)-11
    assert substrings(t)>2**32  # length-12 windows are unique, so all longer windows are too
    assert subsequences('a'*500_000)==500_000
    long='abc'*166_666+'ab'
    assert subsequences(long)==subsequence_recurrence(long)<MOD


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official pairs, 900 deterministic differential checks, mutation, repeated/overlapping patterns, first 1-based position, exact 64-bit substring count and nonempty modulo subsequences.')
