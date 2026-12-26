"""Frozen continuations for the offline A/B. No training on recordings."""
from bench import trained, sample
from pathlib import Path
import json

source = json.loads(Path('raw/input.json').read_text())[1]
model = trained(source['rows'])
pairs = []
for i in range(12):
    question = {'prefix':source['requests'][i]['prefix'], 'target':(60,67,69)[i%3]}
    notes = sample(model, question)
    assert notes is not None and len(notes)==8 and notes[-1]==question['target']
    pairs.append(dict(**question, continuation=list(notes)))
Path('raw/listen.json').write_text(json.dumps(pairs))
print(len(pairs),'examples')
