import { useEffect, useRef } from 'react';

export default function StudioDialog({ open, onClose, title, children, wide = false }) {
  const ref = useRef(null);
  const returnFocus = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      returnFocus.current?.focus?.({ preventScroll: true });
    }
  }, [open]);
  return <dialog ref={ref} className={`studio-dialog ${wide ? 'wide' : ''}`} aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === ref.current) {
      const box = ref.current.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
    } }}>
    <header className="dialog-header"><div><span className="eyebrow">PLAYBACK LAB</span><h2>{title}</h2></div>
      <button className="icon-button" aria-label={`Cerrar ${title.toLowerCase()}`} onClick={onClose}>✕</button></header>
    <div className="dialog-body">{children}</div>
  </dialog>;
}
