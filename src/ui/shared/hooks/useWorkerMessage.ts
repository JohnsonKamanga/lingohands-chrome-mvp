import { useEffect, useState } from 'react';

export const useWorkerMessage = <T>(worker: Worker | null) => {
  const [message, setMessage] = useState<T | null>(null);

  useEffect(() => {
    if (!worker) return;

    const handleMessage = (event: MessageEvent<T>) => {
      setMessage(event.data);
    };

    worker.addEventListener('message', handleMessage);
    return () => worker.removeEventListener('message', handleMessage);
  }, [worker]);

  return message;
};
