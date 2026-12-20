import { useEffect, useState } from 'react';
import { withTimeout } from '@site/src/utils/withTimeout';
import { isModel, type Model } from './model';

const models = new Map<string, Promise<Model>>();

function loadModel(url: string) {
  const cached = models.get(url);
  if (cached) return cached;
  const request = withTimeout(
    async (signal) => {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Model request failed');
      const model: unknown = await response.json();
      if (!isModel(model)) throw new Error('Invalid neural network model');
      return model;
    },
    undefined,
    15000
  ).catch((error) => {
    models.delete(url);
    throw error;
  });
  models.set(url, request);
  return request;
}

export function useModel(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [model, setModel] = useState<Model | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadModel(url).then(
      (data) => {
        if (active) setModel(data);
      },
      () => {
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [url, attempt]);
  return {
    model,
    failed,
    retry: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}
