"""Offline benchmark. Run node emit.mjs and python sources.py first."""
import json
from math import ceil
from time import perf_counter_ns
from pathlib import Path
import platform
import sys
import importlib.metadata as meta
from sources import ROOT, REVISIONS

sys.path[:0] = [str(ROOT / repo) for repo in REVISIONS]
clock = perf_counter_ns


def measure(fn):
    start = clock()
    value = fn()
    return value, (clock() - start) / 1e6


start = clock()
from ctor.sequence_model import SequenceModel
from ctor.continuator import Continuator2
from mido import Message
imports = (clock() - start) / 1e6


def stats(times):
    a = sorted(times)
    return dict(n=len(a), p50=a[ceil(len(a)*.5)-1], p95=a[ceil(len(a)*.95)-1], max=a[-1])


def trained(rows):
    model = SequenceModel(kmax=4, seed=12)
    model.learn_sequences(rows)
    return model


def sample(model, q, size=8):
    return model.continue_sequence(q['prefix'], length=size, constraints={size-1:q['target']})


def bench(rows, requests):
    model, learn = measure(lambda: trained(rows))
    _, first = measure(lambda: sample(model, requests[0]))
    def run(queries, engine=model):
        times, outputs, good, copies = [], set(), 0, 0
        for query in queries:
            out, ms = measure(lambda: sample(engine, query))
            times.append(ms)
            if out is not None:
                assert len(out) == 8 and out[-1] == query['target'] and all(60 <= p <= 72 for p in out)
                outputs.add(tuple(out))
                copies += any(list(out) == row[i:i+8] for row in rows for i in range(len(row)-7))
                good += 1
        return dict(**stats(times), hit=good, distinct=len(outputs), copies=copies)
    changing = run(requests)
    repeated = run([requests[0]] * 64)
    def update():
        model.learn_sequence(rows[0])
        return sample(model, requests[1])
    fresh = SequenceModel(kmax=4, seed=12, cache_size=0)
    fresh.learn_sequences(rows)
    sample(fresh, requests[0])
    uncached = run(requests, fresh)
    updates = [measure(update)[1] for _ in range(10)]
    unknown = sample(model, {'prefix':[61,63,66,68], 'target':60})
    impossible = sample(model, {'prefix':rows[0][:4], 'target':99})
    assert impossible is None
    return dict(tokens=16*len(rows), train=learn, first=first, changing=changing, repeated=repeated,
                uncached=uncached, update=stats(updates), unknown=unknown is not None, rejected=impossible is None)


def messages(row):
    # Fresh objects each call. get_phrase_from_mido mutates delta times.
    return [m for p in row for m in (Message('note_on', note=p, velocity=70, time=0),
                                      Message('note_off', note=p, velocity=0, time=.25))]


def midi(rows):
    model = Continuator2(kmax=4, seed=12)
    for row in rows:
        model.learn_phrase_from_mido(messages(row))
    prefix = model.get_phrase_from_mido(messages(rows[0][:4]))
    target = model.get_vp_for_pitch(60)
    def make():
        result = model.continue_sequence(prefix, length=8, constraints={7:target}, raise_on_fail=True)
        return model.realize_vp_sequence(result)
    times = []
    for _ in range(32):
        notes, ms = measure(make)
        assert len(notes)==8 and notes[-1].pitch==60
        assert all(n.duration>0 and 0<=n.pitch<=127 for n in notes)
        assert all(a.start_time <= b.start_time for a,b in zip(notes,notes[1:]))
        times.append(ms)
    return dict(first=times[0], warm=stats(times[1:]))


if __name__ == '__main__':
    data = json.loads(Path('raw/input.json').read_text())
    result = dict(python=platform.python_version(), revisions=REVISIONS, imports=imports,
                  libraries={p:meta.version(p) for p in ('numpy','mido','packaging')})
    result['sets'] = [bench(**case) for case in data]
    result['midi'] = midi(data[0]['rows'])
    print(json.dumps(result, indent=2))
    Path('raw/python.json').write_text(json.dumps(result,indent=2))
