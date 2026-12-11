import { useEffect, useState } from 'react';

const AUTO_DISMISS_MS = 60_000;

function getMessageKey(type, children) {
  if (!children) return null;
  if (typeof children === 'string' || typeof children === 'number') {
    return `${type}:${children}`;
  }
  if (Array.isArray(children)) {
    return `${type}:${children.map((c) => (typeof c === 'string' ? c : '')).join('|')}`;
  }
  return `${type}:node`;
}

// type is "success", "error", or "warning". Shows nothing if there is no message.
// Includes a close button (×) and automatically hides after 1 minute.
export default function Alert({ type = 'error', onClose, children }) {
  const [dismissedKey, setDismissedKey] = useState(null);
  const currentKey = getMessageKey(type, children);
  const visible = Boolean(currentKey) && dismissedKey !== currentKey;

  useEffect(() => {
    if (!visible || !currentKey) return undefined;
    const timer = setTimeout(() => {
      setDismissedKey(currentKey);
      if (onClose) onClose();
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [visible, currentKey, onClose]);

  if (!visible) return null;

  function handleClose() {
    setDismissedKey(currentKey);
    if (onClose) onClose();
  }

  return (
    <div className={'alert alert-' + type} role="alert">
      <span className="alert-body">{children}</span>
      <button
        type="button"
        className="popup-close"
        aria-label="Close"
        onClick={handleClose}
      >
        ×
      </button>
    </div>
  );
}
