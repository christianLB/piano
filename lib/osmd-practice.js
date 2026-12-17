import { chordId, measureId, noteId } from './score-practice.mjs'
import { noteLocation, writtenNoteName } from './note-display.mjs'

export function scoreTargets(osmd) {
  const targets = new Map()
  const pending = []
  const last = new Map()
  const queue = (target, chord = null) => {
    pending.push({ target, chord })
    last.set(target.id, target)
  }
  osmd.GraphicSheet.MeasureList.forEach((measures, measureIndex) => {
    const id = measureId(measureIndex)
    const first = measures.find(Boolean)
    if (!first) return
    const time = first.parentSourceMeasure.AbsoluteTimestamp.RealValue * 4
    const measure = { id, kind: 'compás', measureIndex, time,
      endTime: time + first.parentSourceMeasure.Duration.RealValue * 4, elements: [] }
    targets.set(id, measure)
    measures.forEach((staffMeasure, staffIndex) => {
      if (!staffMeasure) return
      const staffElement = staffMeasure.stave?.getSVGElement?.()
      if (staffElement) measure.elements.push(staffElement)
      else {
        const box = staffMeasure.PositionAndShape
        measure.elements.push({ getBoundingClientRect() {
          const origin = document.querySelector('#score-display svg').getBoundingClientRect()
          const scale = 10 * osmd.Zoom
          return { left: origin.left + box.AbsolutePosition.x * scale,
            right: origin.left + (box.AbsolutePosition.x + box.Size.width) * scale,
            top: origin.top + box.AbsolutePosition.y * scale - 10,
            bottom: origin.top + (box.AbsolutePosition.y + 4) * scale + 10 }
        } })
      }
      staffMeasure.staffEntries.forEach(entry => {
        entry.graphicalVoiceEntries.forEach((voice, entryIndex) => {
          const notes = voice.notes.filter(note => note.sourceNote.Pitch && !note.sourceNote.isRest())
          if (!notes.length) return
          const onset = notes[0].sourceNote.getAbsoluteTimestamp()
          const voiceId = notes[0].sourceNote.ParentVoiceEntry.ParentVoice.VoiceId
          const id = chordId(measureIndex, staffIndex,
            `${onset.Numerator}_${onset.Denominator}`, voiceId, entryIndex)
          const chord = { id, kind: 'acorde', measureIndex, time: onset.RealValue * 4,
            endTime: onset.RealValue * 4 + Math.max(...notes.map(note => note.sourceNote.Length.RealValue * 4)), elements: [] }
          if (notes.length > 1) queue(chord)
          notes.forEach((note, index) => {
            const written = note.sourceNote.Pitch
            const pitch = written.getHalfTone()
            const element = note.getSVGGElement?.()?.querySelectorAll('.vf-notehead')[note.vfnoteIndex] || note.getSVGGElement?.()
            if (!element) return
            const idForNote = noteId(id, pitch, index)
            queue({ id: idForNote,
              kind: 'nota', editorial: note.sourceNote.Fingering?.value, measureIndex, staffIndex, pitch, time: onset.RealValue * 4,
              endTime: (onset.RealValue + note.sourceNote.Length.RealValue) * 4, elements: [element] }, notes.length > 1 ? chord : null)
            chord.elements.push(element)
            element.dataset.staffIndex = staffIndex
            element.dataset.noteName = writtenNoteName(written.FundamentalNote, written.AccidentalHalfTones,
              written.Octave + written.constructor.OctaveXmlDifference)
            element.dataset.diatonic = (written.Octave + written.constructor.OctaveXmlDifference) * 7 +
              [0,2,4,5,7,9,11].indexOf(written.FundamentalNote)
            const clef = note.Clef()
            // VexFlow coordinates use the top staff line as line zero.
            const clefDiatonic = [32, 24, 28][clef.ClefType]
            element.staffGeometry = {
              top: staffMeasure.stave.getYForLine(0),
              bottom: staffMeasure.stave.getYForLine(4),
              topDiatonic: clefDiatonic + (5 - clef.Line) * 2 + clef.OctaveOffset * 7,
            }
            if (!note.sourceNote.IsGraceNote) {
              element.dataset.noteLocation = noteLocation(measureIndex, staffIndex, onset.RealValue * 4 - time, pitch + 12)
            }
          })
        })
      })
    })
  })
  // OSMD fractions separate whole notes from the numerator. In long bars
  // two attacks four beats apart can have the same legacy ID. Keep the
  // previously addressable (last) target under that ID for saved notebooks.
  for (const {target, chord} of pending) {
    if (last.get(target.id) !== target) target.id += '@' + target.time.toFixed(8)
    if (target.kind === 'nota') {
      target.chord = chord?.id || null
      target.elements[0].dataset.noteId = target.id
    }
    targets.set(target.id, target)
  }
  return targets
}
