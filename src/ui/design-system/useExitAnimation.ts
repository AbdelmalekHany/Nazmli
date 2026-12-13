import { useCallback, useEffect, useRef, useState } from 'react';

export function useExitAnimation(open: boolean, onClose: () => void, duration = 180) {
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) setClosing(false);
  }, [open]);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const close = useCallback(() => {
    if (!open || closing || timeoutRef.current !== null) return;
    setClosing(true);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      setClosing(false);
      onCloseRef.current();
    }, duration);
  }, [closing, duration, open]);

  return { closing, close };
}
