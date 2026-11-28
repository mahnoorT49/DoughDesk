// One form row: label on the left, input on the right.
// "suffix" is small text shown inside the right end of the box (e.g. a unit).
export default function Field({ id, label, suffix, children }) {
  return (
    <div className="form-row">
      <label htmlFor={id}>{label} <span className="required">*</span></label>
      <div className={'input-wrap' + (suffix ? ' has-suffix' : '')}>
        {children}
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
    </div>
  );
}