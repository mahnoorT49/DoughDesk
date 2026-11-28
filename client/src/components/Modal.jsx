// Tan box over a dimmed page. Clicking the dark area closes it.
// wide = the big form version (Add/Edit forms)
export default function Modal({ title, onClose, wide, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={'modal' + (wide ? ' modal-wide' : '')} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}