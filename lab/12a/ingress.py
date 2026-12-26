"""Check assumptions at the MIDI boundary. Generated events only."""
import json
from pathlib import Path
from bench import Continuator2, Message, trained, sample


def stream():
    # Held bass, two upper notes released first. Seconds relative to previous event.
    return [Message(kind, note=p, time=seconds, velocity=v)
            for kind,p,seconds,v in [
                ('note_on',48,0,80), ('note_on',64,.1,76), ('note_on',67,0,72),
                ('note_off',67,.1,0), ('note_on',64,.1,0), ('note_off',48,.2,0)]]


def ordered(messages):
    # The upstream helper accepts deltas and mutates its argument.
    notes = Continuator2().get_phrase_from_mido([m.copy() for m in messages])
    notes.sort(key=lambda n:(n.start_time,n.pitch))
    Continuator2.set_delta_notes(notes)
    return notes


if __name__ == '__main__':
    data = json.loads(Path('raw/input.json').read_text())[1]
    model = trained(data['rows'])
    probes = [[60,62,64,65],[60,62,64,66],[66,62,64,65],[61,63,66,68]]
    observed = [sample(model,dict(prefix=q,target=60)) is not None for q in probes]
    events = stream()
    before = [m.time for m in events]
    raw = Continuator2().get_phrase_from_mido(events)
    fixed = stream()
    notes = ordered(fixed)
    assert [m.time for m in fixed] == before
    assert [n.pitch for n in notes] == [48,64,67]
    assert [round(n.duration,3) for n in notes] == [1,.4,.2]
    result = dict(accepted=observed, modifies_input=[m.time for m in events]!=before,
                  raw_order=[n.pitch for n in raw], adapted_order=[n.pitch for n in notes])
    print(result)
    Path('raw/ingress.json').write_text(json.dumps(result))
