import { useCallback, useRef, useState } from 'react';

export function useToasts(duration = 3500) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const showToast = useCallback(
    (title, message) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev, { id, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    [duration]
  );

  return { toasts, showToast };
}
