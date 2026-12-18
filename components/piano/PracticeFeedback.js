import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { pitchName } from '../../lib/practice-session.mjs';

export default function PracticeFeedback({ session, container, zoom, follow }) {
  const [ghost, setGhost] = useState(null);
  const [cursor, setCursor] = useState(null);
  const previousGroup = useRef(null);
  // OSMD replaces the staves synchronously. Discard old coordinates before
  // paint, then measure again once the new note locations are attached.
  useLayoutEffect(() => {
    const correct = new Set(session.correct);
    const group = session.groups[session.index];
    const expected = new Set(group?.notes.filter(note => !session.accepted.includes(note.pitch)).flatMap(note => note.locations.slice(0, 1)) || []);
    const paint = () => {
      const elements = [...container.querySelectorAll('[data-note-location]')];
      for (const element of elements) {
        element.toggleAttribute('data-correct', correct.has(element.dataset.noteLocation));
        element.toggleAttribute('data-expected', expected.has(element.dataset.noteLocation));
      }
      const readingArea = container.closest('.score-viewport');
      const viewport = readingArea.getBoundingClientRect();
      const pending = elements.filter(element => expected.has(element.dataset.noteLocation));
      if (pending.length) {
        const bounds = pending.map(element => {
          const head = element.getBoundingClientRect();
          const matrix = element.getScreenCTM(), staff = element.staffGeometry;
          return { x: head.left + head.width / 2, width: head.width,
            top: new DOMPoint(0, staff.top).matrixTransform(matrix).y,
            bottom: new DOMPoint(0, staff.bottom).matrixTransform(matrix).y };
        });
        const top = Math.min(...bounds.map(box => box.top)) - 6;
        const bottom = Math.max(...bounds.map(box => box.bottom)) + 6;
        const x = Math.min(...bounds.map(box => box.x - box.width / 2)) - 4;
        if (previousGroup.current !== group) {
          previousGroup.current = group;
          if (follow && (top < viewport.top + 24 || bottom > viewport.bottom - 24))
            readingArea.scrollTop += top - viewport.top - Math.min(100, viewport.height / 4);
        }
        setCursor({ zoom, x, top, bottom, viewport });
      } else setCursor(null);
      const wrong = session.wrong;
      if (!wrong) { setGhost(null); return; }
      // Without a hand-bearing input, anchor on the nearest pending pitch.
      const candidates = wrong.group.notes.filter(note => !session.accepted.includes(note.pitch));
      const anchor = [...(candidates.length ? candidates : wrong.group.notes)]
        .sort((a, b) => Math.abs(a.pitch - wrong.pitch) - Math.abs(b.pitch - wrong.pitch) || a.staff - b.staff)[0];
      const element = elements.find(note => note.dataset.noteLocation === anchor.locations[0]);
      if (!element) { setGhost(null); return; }
      const bounds = element.getBoundingClientRect();
      const matrix = element.getScreenCTM();
      const staff = element.staffGeometry;
      if (!matrix || !staff || !Number.isFinite(staff.topDiatonic)) { setGhost(null); return; }
      const top = new DOMPoint(0, staff.top).matrixTransform(matrix).y;
      const bottom = new DOMPoint(0, staff.bottom).matrixTransform(matrix).y;
      const step = (bottom - top) / 8;
      const scale = step / 5;
      const steps = [0,0,1,1,2,3,3,4,4,5,5,6];
      const diatonic = (Math.floor(wrong.pitch / 12) - 1) * 7 + steps[wrong.pitch % 12];
      const y = top + (staff.topDiatonic - diatonic) * step;
      const ledgerLines = [];
      for (let line = top - 2 * step; line >= y - .5; line -= 2 * step) ledgerLines.push((line - y) / scale);
      for (let line = bottom + 2 * step; line <= y + .5; line += 2 * step) ledgerLines.push((line - y) / scale);
      setGhost({ zoom, x: bounds.left + bounds.width / 2, y, scale, pitch: wrong.pitch, ledgerLines,
        visible: y > viewport.top + 22 && y < viewport.bottom && bounds.left >= viewport.left && bounds.right <= viewport.right });
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(container, { childList: true, subtree: true, attributeFilter: ['data-note-location'] });
    const resize = new ResizeObserver(paint);
    resize.observe(container.closest('.score-viewport'));
    window.addEventListener('scroll', paint, true);
    window.addEventListener('resize', paint);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', paint, true);
      window.removeEventListener('resize', paint);
      for (const note of container.querySelectorAll('[data-correct], [data-expected]')) {
        note.removeAttribute('data-correct'); note.removeAttribute('data-expected');
      }
    };
  }, [session, container, zoom, follow]);
  return createPortal(<>
    {cursor && cursor.zoom===zoom && <div className="practice-cursor-clip" style={{
      left:cursor.viewport.left, top:cursor.viewport.top, width:cursor.viewport.width, height:cursor.viewport.height }}>
      <div className="practice-cursor" role="img" aria-label="Cursor de práctica" style={{
        left:cursor.x-cursor.viewport.left, top:cursor.top-cursor.viewport.top, height:cursor.bottom-cursor.top }} />
    </div>}
    {ghost?.visible && ghost.zoom===zoom &&
    <div className="practice-ghost" role="img" aria-label={`Nota tocada ${pitchName(ghost.pitch)}`}
      style={{left: ghost.x, top: ghost.y}}>
      <span>{pitchName(ghost.pitch)}</span>
      <svg width={26 * ghost.scale} height={18 * ghost.scale} viewBox="-13 -9 26 18">
        {ghost.ledgerLines.map(line => <line key={line} x1="-9" x2="9" y1={line} y2={line} stroke="#a61923" />)}
        <ellipse rx="6" ry="4" transform="rotate(-20)" fill="#d32d37" fillOpacity=".45" stroke="#a61923" strokeWidth="1.5" />
        {[1,3,6,8,10].includes(ghost.pitch % 12) && <text x="-13" y="4" fill="#a61923" fontSize="12">♯</text>}
      </svg>
    </div>}
  </>, document.body);
}
