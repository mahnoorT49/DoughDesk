// One form row: label on the left, input on the right.
// "suffix" is small text shown inside the right end of the box (e.g. a unit).
// required={false} hides the red asterisk.
export default function Field({ id, label, suffix, required = true, children }) {
  return (
    <div className="form-row">
      <label htmlFor={id}>{label} {required && <span className="required">*</span>}</label>
      <div className={'input-wrap' + (suffix ? ' has-suffix' : '')}>
        {children}
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
    </div>
  );
}