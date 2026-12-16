import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// The layer belongs to the scrolling paper, outside the SVG rebuilt by OSMD.
export default function Fingerings({ container, records, targets }) {
  const [labels, setLabels] = useState([]);
  const paper = container.closest('.score-paper');
  useEffect(() => {
    const fingers = records.filter(record => record.kind === 'finger' || record.symbol);
    if (!paper || !fingers.length) { setLabels([]); return; }
    let frame;
    const place = () => {
      const origin = paper.getBoundingClientRect();
      const labels = [];
      for (const finger of fingers) {
        const note = targets.current.get(finger.start);
        const head = note?.elements[0];
        if (!head?.isConnected) continue;
        const box = head.getBoundingClientRect();
        const chord = targets.current.get(note.chord);
        const top = chord ? Math.min(...chord.elements.map(element => element.getBoundingClientRect().top)) : box.top;
        if (finger.symbol) {
          labels.push({ id: finger.id, symbol: finger.symbol, color: finger.color, text: finger.label,
            x: box.left - origin.left - paper.clientLeft + box.width / 2,
            y: box.top - origin.top - paper.clientTop + box.height / 2, size: Math.max(box.width, box.height) + 10 });
          continue;
        }
        labels.push({ id: finger.id, digit: finger.label, name: head.dataset.noteName, headY: box.top,
          x: box.left - origin.left - paper.clientLeft + box.width / 2,
          y: top - origin.top - paper.clientTop - 4 });
      }
      // Stack nearby numbers upwards for separately annotated chord tones.
      labels.sort((a, b) => b.y - a.y || b.headY - a.headY);
      labels.forEach((label, i) => {
        for (let j = 0; j < i; j++) {
          const other = labels[j];
          if (!label.symbol && !other.symbol && Math.abs(label.x - other.x) < 14 && Math.abs(label.y - other.y) < 15)
            label.y = other.y - 15;
        }
      });
      setLabels(labels);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
    schedule();
    const resize = new ResizeObserver(schedule);
    resize.observe(paper);
    const mutations = new MutationObserver(schedule);
    mutations.observe(container, { childList: true, subtree: true });
    return () => { resize.disconnect(); mutations.disconnect(); cancelAnimationFrame(frame); };
  }, [paper, records, targets, container]);
  return paper && createPortal(labels.map(label => label.symbol ?
    <span key={label.id} role="img" aria-label={'Anotación ' + label.text} className={`score-mark ${label.symbol} ${label.color}`}
      style={{ left: label.x, top: label.y, '--mark-width': label.size + 'px' }}>
      {label.symbol === 'arrow' ? '↘' : label.symbol === 'reminder' ? label.text : ''}
    </span> :
    <span key={label.id} className="personal-finger" role="img" aria-label={`Dedo ${label.digit} en ${label.name}`}
      style={{ left: label.x, top: label.y }}>{label.digit}</span>), paper);
}
