export const midiToHz = pitch => 440 * 2 ** ((pitch - 69) / 12);

export function tempoClock(tempos, bpm) {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new Error("Tempo inválido.");
  const scale = bpm / (tempos[0]?.bpm || bpm);
  const points = [{ beat: 0, bpm }, ...tempos.map(point => ({ beat: point.beat, bpm: point.bpm * scale }))];
  const sorted = [...new Map(points.map(point => [point.beat, point])).values()].sort((a,b) => a.beat-b.beat);
  let seconds = 0;
  const segments = sorted.map((point, index) => {
    if (index) seconds += (point.beat - sorted[index-1].beat) * 60 / sorted[index-1].bpm;
    return { ...point, seconds };
  });
  return {
    secondsAt(beat) {
      const segment = [...segments].reverse().find(item => item.beat <= beat) || segments[0];
      return segment.seconds + (beat - segment.beat) * 60 / segment.bpm;
    },
    beatAt(seconds) {
      const segment = [...segments].reverse().find(item => item.seconds <= seconds) || segments[0];
      return segment.beat + (seconds - segment.seconds) * segment.bpm / 60;
    },
  };
}

export function createPlaybackSchedule(notes, bpm, fromBeat = 0, untilBeat = Infinity, tempos = []) {
  const clock = tempoClock(tempos, bpm);
  const origin = clock.secondsAt(fromBeat);
  return notes.flatMap(note => {
    const endBeat = Math.min(untilBeat, note.startBeat + note.durationBeats);
    if (endBeat <= fromBeat || note.startBeat >= untilBeat || note.durationBeats <= 0) return [];
    return [{ pitch: note.pitch, ...(note.gain !== undefined ? { gain: Math.max(0, Math.min(1, note.gain)) } : {}),
      startSeconds: clock.secondsAt(Math.max(fromBeat, note.startBeat)) - origin,
      endSeconds: clock.secondsAt(endBeat) - origin }];
  }).sort((a,b) => a.startSeconds-b.startSeconds);
}

export class WebAudioTransport {
  constructor(onPosition, onEnd) {
    this.onPosition = onPosition;
    this.onEnd = onEnd;
    this.context = null;
    this.oscillators = new Set();
    this.frame = null;
    this.timer = null;
    this.playing = false;
    this.position = 0;
    this.generation = 0;
  }

  cycleAt(elapsed) {
    if (!this.loopDuration || elapsed < this.firstDuration) return 0;
    return 1 + Math.floor((elapsed - this.firstDuration) / this.loopDuration);
  }

  currentPosition() {
    if (!this.playing) return this.position;
    let elapsed = Math.max(0, this.context.currentTime - this.startedAt);
    let from = this.fromBeat;
    const cycle = this.cycleAt(elapsed);
    this.silent = this.echo && (this.initialSilent + cycle) % 2 === 1;
    if (this.echo && !this.repeat && cycle + this.initialSilent >= 2) return this.totalBeats;
    if (cycle) {
      elapsed = (elapsed - this.firstDuration) % this.loopDuration;
      from = this.loopStart;
    }
    return Math.min(this.totalBeats, this.clock.beatAt(this.clock.secondsAt(from) + elapsed));
  }

  cancelScheduledAudio() {
    cancelAnimationFrame(this.frame);
    clearInterval(this.timer);
    this.frame = null;
    this.timer = null;
    for (const node of this.oscillators) {
      try { node.oscillator.stop(); } catch (_) { /* already stopped */ }
      node.oscillator.disconnect();
      node.envelope.disconnect();
    }
    this.oscillators.clear();
  }

  scheduleNote(note, origin) {
    const time = origin + note.startSeconds;
    const end = origin + note.endSeconds;
    if (end <= this.context.currentTime) return;
    const start = Math.max(time, this.context.currentTime);
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    const amplitude = 0.085 * (note.gain ?? 1);
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(midiToHz(note.pitch), start);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(amplitude, Math.min(start + 0.012, end));
    envelope.gain.setValueAtTime(amplitude, Math.max(Math.min(start + 0.012, end), end - 0.045));
    envelope.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(envelope).connect(this.context.destination);
    const node = { oscillator, envelope };
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      this.oscillators.delete(node);
    };
    this.oscillators.add(node);
    oscillator.start(start);
    oscillator.stop(end);
  }

  async play(notes, totalBeats, bpm, fromBeat = this.position, options = {}) {
    if (this.playing) return false;
    const generation = ++this.generation;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error("Este navegador no admite Web Audio.");
    this.context ||= new AudioContextClass();
    await this.context.resume();
    if (generation !== this.generation) return false;
    this.totalBeats = Math.min(totalBeats, options.endBeat ?? totalBeats);
    this.fromBeat = Math.max(0, Math.min(fromBeat, this.totalBeats));
    this.clock = tempoClock(options.tempos || [], bpm);
    this.echo = Boolean(options.echo);
    this.initialSilent = this.echo && options.silent ? 1 : 0;
    this.silent = Boolean(this.initialSilent);
    this.repeat = Number.isFinite(options.loopStart);
    this.loopStart = this.echo ? options.echoStart : options.loopStart;
    this.loopDuration = Number.isFinite(this.loopStart) && this.loopStart < this.totalBeats
      ? this.clock.secondsAt(this.totalBeats) - this.clock.secondsAt(this.loopStart) : 0;
    this.firstDuration = this.clock.secondsAt(this.totalBeats) - this.clock.secondsAt(this.fromBeat);
    if (this.firstDuration <= 0) return false;
    this.startedAt = this.context.currentTime + 0.06;
    this.playing = true;
    const initial = createPlaybackSchedule(notes, bpm, this.fromBeat, this.totalBeats, options.tempos);
    const repeated = this.loopDuration
      ? createPlaybackSchedule(notes, bpm, this.loopStart, this.totalBeats, options.tempos) : [];
    let cycle = this.initialSilent;
    let events = this.silent ? [] : initial, eventIndex = 0, origin = this.startedAt, duration = this.firstDuration;

    // Schedule against the audio clock ahead of playback. Loop boundaries are exact
    // even when requestAnimationFrame is late or the browser redraws the score.
    const schedule = () => {
      const horizon = this.context.currentTime + 0.2;
      while (origin <= horizon) {
        while (eventIndex < events.length && origin + events[eventIndex].startSeconds <= horizon) {
          this.scheduleNote(events[eventIndex++], origin);
        }
        if (!this.loopDuration || origin + duration > horizon) break;
        origin += duration;
        duration = this.loopDuration;
        cycle++;
        events = this.echo && cycle % 2 ? [] : repeated;
        if (this.echo && !this.repeat && cycle >= 2) {
          origin = Infinity;
          break;
        }
        eventIndex = 0;
      }
    };
    const tick = () => {
      if (!this.playing) return;
      this.position = this.currentPosition();
      this.onPosition(this.position);
      if ((!this.loopDuration || !this.repeat) && this.position >= this.totalBeats - 1e-8) {
        this.playing = false;
        this.cancelScheduledAudio();
        this.onEnd();
        return;
      }
      this.frame = requestAnimationFrame(tick);
    };
    schedule();
    this.timer = setInterval(schedule, 25);
    this.frame = requestAnimationFrame(tick);
    return true;
  }

  pause() {
    this.generation += 1;
    if (!this.playing) return this.position;
    this.position = this.currentPosition();
    this.playing = false;
    this.cancelScheduledAudio();
    this.onPosition(this.position);
    return this.position;
  }

  stop() {
    this.pause();
    this.position = 0;
    this.onPosition(0);
  }

  dispose() {
    this.stop();
    this.context?.close();
    this.context = null;
  }
}
