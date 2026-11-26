import { useCallback, useState } from 'react';
import { AlertCircleIcon, CheckCircleIcon, CloseIcon } from './components/Icons.jsx';
import { ToastContext } from './toast-context.js';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, tone = 'success') => {
    if (!message) return;
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="toast-host" aria-live="polite">
        {toasts.map((item) => {
          const Icon = item.tone === 'error' ? AlertCircleIcon : CheckCircleIcon;
          return (
            <div key={item.id} className={`toast toast--${item.tone}`} role="status">
              <Icon size={18} />
              <span>{item.message}</span>
              <button type="button" className="icon-button"
                onClick={() => setToasts((current) => current.filter((t) => t.id !== item.id))}
                aria-label="Dismiss">
                <CloseIcon size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
