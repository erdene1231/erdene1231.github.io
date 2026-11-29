"""Verify this batch's unchanged official sample pairs with independent solvers."""
from itertools import accumulate, groupby
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ITEMS = json.loads((ROOT / 'audit/cses-statements/statement-patches-01.json').read_text())

def weird(text):
    n = int(text)
    sequence = [n]
    while sequence[-1] > 1:
        value = sequence[-1]
        sequence.append(3 * value + 1 if value % 2 else value // 2)
    return ' '.join(map(str,sequence)) + '\n'

def missing(text):
    n,*given = map(int,text.split())
    assert len(given) == n-1
    result, = set(range(1,n+1)).difference(given)
    return f'{result}\n'

def repetitions(text):
    return f'{max(sum(1 for _ in group) for _,group in groupby(text.rstrip("\n")))}\n'

def increasing(text):
    n,*array = map(int,text.split())
    assert len(array) == n
    # Every valid final element dominates every original element in its prefix.
    # Raising exactly to those prefix maxima simultaneously attains the bound.
    cost = sum(maximum-current for current,maximum in zip(array,accumulate(array,max)))
    return f'{cost}\n'

solvers = {'1068':weird,'1083':missing,'1069':repetitions,'1094':increasing}
for item in ITEMS:
    doc = item['statement']
    mn,en = (tuple(b['text'] for b in language['sections'][4]['blocks'] if b['type']=='code')
             for language in (doc,doc['translations']['en']))
    assert mn == en
    given,wanted = mn
    actual = solvers[item['ref']](given)
    assert actual == wanted,(item['ref'],actual,wanted)
    print(item['ref'], 'official sample passed exact comparison')

assert weird('1\n') == '1\n'
assert missing('2\n2\n') == '1\n'
assert repetitions('A\n') == '1\n'
assert repetitions('CACTT\n') == '2\n'
assert increasing('3\n2 2 2\n') == '0\n'
assert increasing('4\n1000000000 1 1 1\n') == '2999999997\n'
print('All four examples and six independent boundary/semantics cases passed.')
