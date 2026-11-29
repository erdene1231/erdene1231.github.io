"""Exact source samples and independent normal-play/string oracles."""
from functools import cache, reduce
from hashlib import sha256
from html import unescape
from itertools import combinations
from json import loads
from operator import xor
from os import environ
from pathlib import Path
from random import Random
from re import DOTALL, findall

ROOT=Path(__file__).resolve().parents[1]
PATCHES=loads((ROOT/'audit/cses-statements/statement-patches-34.json').read_text())
MOD=10**9+7


def nim_moves(state):
    for i,n in enumerate(state):
        for take in range(1,min(n,3)+1):
            yield tuple(sorted(state[:i]+(n-take,)+state[i+1:]))


def stair_moves(state):
    for i,n in enumerate(state):
        if i:
            for take in range(1,n+1):
                yield state[:i-1]+(state[i-1]+take,n-take)+state[i+1:]


def split_moves(state):
    for i,n in enumerate(state):
        for a in range(1,(n+1)//2):
            yield tuple(sorted(state[:i]+(a,n-a)+state[i+1:]))


def simultaneous_moves(state):
    living=[i for i,x in enumerate(state) if x]
    for count in range(1,len(living)+1):
        for selected in combinations(living,count):
            yield tuple(sorted(x-(i in selected) for i,x in enumerate(state)))


@cache
def minimax(moves,state,misere=False):
    children=tuple(moves(state))
    return any(not minimax(moves,x,misere) for x in children) if children else misere


def nim(state):
    return bool(reduce(xor,(x%4 for x in state),0))


def stairs(state):
    return bool(reduce(xor,state[1::2],0))


def grundy_table(n):
    sg=[0]*(n+1)
    for i in range(3,n+1):
        child={sg[a]^sg[i-a] for a in range(1,(i+1)//2)}
        x=0
        while x in child:
            x+=1
        sg[i]=x
    return sg


def another(state):
    return any(x%2 for x in state)


def ways_trie(target,words):
    trie={}
    for word in words:
        node=trie
        for c in word:
            node=node.setdefault(c,{})
        node[None]=True
    dp=[0]*(len(target)+1)
    dp[0]=1
    for i in range(len(target)):
        count=dp[i]
        if not count:
            continue
        node=trie
        for j in range(i,len(target)):
            node=node.get(target[j])
            if node is None:
                break
            if None in node:
                dp[j+1]=(dp[j+1]+count)%MOD
    return dp[-1]


def segmentations_oracle(target,words):
    if not target:
        yield ()
    for word in words:
        if target.startswith(word):
            for rest in segmentations_oracle(target[len(word):],words):
                yield (word,*rest)


def prefix_function(pattern):
    prefix=[0]*len(pattern)
    for i in range(1,len(pattern)):
        j=prefix[i-1]
        while j and pattern[i]!=pattern[j]:
            j=prefix[j-1]
        prefix[i]=j+(pattern[i]==pattern[j])
    return prefix


def occurrences(text,pattern):
    prefix=prefix_function(pattern)
    p=0
    matches=0
    for c in text:
        while p and pattern[p]!=c:
            p=prefix[p-1]
        if pattern[p]==c:
            p+=1
        if p==len(pattern):
            matches+=1
            p=prefix[-1]
    return matches


def occurrence_oracle(text,pattern):
    return sum(text[i:i+len(pattern)]==pattern for i in range(len(text)-len(pattern)+1))


def official_samples():
    source_env=environ.get('CSES_BATCH34_SOURCE_DIR')
    source=Path(source_env) if source_env else None
    notice=(source/'2433.html').read_bytes() if source else None
    if source:
        assert b'Creative Commons BY-NC-SA 4.0' in notice
        assert b'read input from standard input and write output to standard output' in notice
    games={'1098':(nim_moves,nim),'1099':(stair_moves,stairs),'2208':(simultaneous_moves,another)}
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
        if ref=='1731':
            text,k,*dictionary=sample.splitlines()
            assert int(k)==len(dictionary)==len(set(dictionary))
            assert set(segmentations_oracle(text,dictionary))=={('ab','ab','c'),('abab','c')}
            assert out==[str(ways_trie(text,dictionary))]==['2']
        elif ref=='1753':
            text,pattern=sample.splitlines()
            assert out==[str(occurrences(text,pattern))]==[str(occurrence_oracle(text,pattern))]==['2']
        elif ref=='2207':
            tests,*nums=map(int,sample.split())
            assert tests==len(nums)==len(out)
            sg=grundy_table(max(nums))
            assert [('first' if sg[n] else 'second') for n in nums]==out==['first','second','first']
            assert [minimax(split_moves,(n,)) for n in nums]==[True,False,True]
        else:
            moves,fast=games[ref]
            tests,*lines=sample.splitlines()
            assert int(tests)*2==len(lines) and int(tests)==len(out)
            for length,row,answer in zip(lines[::2],lines[1::2],out):
                state=tuple(map(int,row.split()))
                assert int(length)==len(state)
                assert fast(state)==minimax(moves,state)==(answer=='first')
        print(ref,' / '.join(out))


def differential():
    rng=Random(20261129)
    sg=grundy_table(100)
    for _ in range(150):
        r=rng.randint
        sticks=tuple(r(1,7) for _ in range(r(1,5)))
        assert nim(sticks)==minimax(nim_moves,sticks)
        balls=tuple(r(0,4) for _ in range(r(1,5)))
        assert stairs(balls)==minimax(stair_moves,balls)
        coins=r(1,24)
        assert bool(sg[coins])==minimax(split_moves,(coins,))
        states=tuple(r(1,5) for _ in range(r(1,5)))
        assert another(states)==minimax(simultaneous_moves,states)
        text=''.join(rng.choices('ab',k=r(1,12)))
        words=set(''.join(rng.choices('ab',k=r(1,5))) for _ in range(r(1,12)))
        assert ways_trie(text,words)==sum(1 for _ in segmentations_oracle(text,words))%MOD
        text=''.join(rng.choices('abc',k=r(1,100)))
        pattern=''.join(rng.choices('abc',k=r(1,16)))
        assert occurrences(text,pattern)==occurrence_oracle(text,pattern)


def boundaries():
    for rule in (nim_moves,stair_moves,split_moves,simultaneous_moves):
        state={nim_moves:(1,),stair_moves:(0,1),split_moves:(3,),simultaneous_moves:(1,)}[rule]
        # The source specifies normal play: the final player wins.
        assert minimax(rule,state) and not minimax(rule,state,True)
    assert not nim((4,)) and not nim((10**9,)*200_000)
    assert not stairs((5,)) and not stairs((100,0,0))
    assert stairs((100,0,7,1))
    assert not tuple(split_moves((1,2)))
    assert not minimax(split_moves,(1,)) and not minimax(split_moves,(2,))
    assert another((1,1)) and not another((2,2))  # multi-pile move distinguishes this from Nim
    assert not another((10**9,)*200_000)
    assert ways_trie('a',('a','aab'))==1 and ways_trie('b',('a','aab'))==0
    a,b=1,1
    for _ in range(5000):
        a,b=b,(a+b)%MOD
    assert ways_trie('a'*5000,('a','aa'))==a
    assert occurrences('aaaaa','aaa')==3
    assert occurrences('abc','abcd')==0
    assert occurrences('a'*10**6,'a')==10**6
    assert occurrences('a'*10**6,'a'*10**6)==1


if __name__=='__main__':
    official_samples()
    differential()
    boundaries()
    print('PASS: six official pairs, 900 deterministic differential checks, normal/misère separation, positive staircase moves, unequal splits, repeated words, and exact overlapping matches.')
