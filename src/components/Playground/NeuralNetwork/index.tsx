// Adapted from the interactive on 3Blue1Brown's neural network series: https://www.3blue1brown.com/lessons/neural-networks

import { useState, useRef } from 'react';
import DataState from '@lailai0916/ui/DataState';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { translate } from '@docusaurus/Translate';
import Button from '@lailai0916/ui/Button';
import Card from '@lailai0916/ui/Card';
import { useAnimationActivity } from '@site/src/hooks/useAnimationActivity';
import { trackEvent } from '@site/src/utils/analytics';
import NetworkDiagram, { CANVAS_SIZE, type SelectedNeuron } from './NetworkDiagram';
import ImageGrid from './ImageGrid';
import type { Model } from './model';
import { useModel } from './useModel';
import { useDrawing } from './useDrawing';
import styles from './styles.module.css';

const RESET_LABEL = translate({
  id: 'components.playground.neuralNetwork.reset',
  message: 'Reset',
});
const CLEAR_LABEL = translate({
  id: 'components.playground.neuralNetwork.clear',
  message: 'Clear',
});
const CHECK_LABEL = translate({
  id: 'components.playground.neuralNetwork.check',
  message: 'Check',
});
const PREPROCESS_LABEL = translate({
  id: 'components.playground.neuralNetwork.preprocess',
  message: 'Pre-process',
});

function trackAction(action: 'reset' | 'clear' | 'preprocess' | 'run') {
  trackEvent('feature_use', { surface: 'playground', feature: 'neural_network', action });
}

export default function NeuralNetwork({ instant = false }: { instant?: boolean }) {
  const url = useBaseUrl('/json/neural-network-data.json');
  return <ModelLoader key={url} url={url} instant={instant} />;
}

function ModelLoader({ url, instant }: { url: string; instant: boolean }) {
  const { model, failed, retry } = useModel(url);
  if (model) return <Playground model={model} instant={instant} />;
  return (
    <div className={styles.container} style={{ minHeight: CANVAS_SIZE }} aria-busy={!failed}>
      {failed && (
        <div role="alert">
          <DataState
            message={translate({
              id: 'components.playground.neuralNetwork.error',
              message: 'Could not load the neural network.',
            })}
            action={
              <Button size="sm" variant="secondary" onClick={retry}>
                {translate({ id: 'components.playground.neuralNetwork.retry', message: 'Retry' })}
              </Button>
            }
          />
        </div>
      )}
    </div>
  );
}

function Playground({ model, instant }: { model: Model; instant: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { reducedMotion } = useAnimationActivity(containerRef);

  const [selectedNeuron, setSelectedNeuron] = useState<SelectedNeuron>(null);
  const { inputValues, isNormalized, phase, edit, reset, run } = useDrawing(
    model.threeImage,
    reducedMotion === true
  );
  const animating = phase === 'revealed';
  const isEmpty = !inputValues.some((v) => v > 0.1);
  const compact = animating || instant;
  const editing = !animating || instant;

  function clearDrawing() {
    setSelectedNeuron(null);
    edit([]);
  }

  return (
    <div ref={containerRef} className={styles.container}>
      <Card padding="0" className={styles.cardSurface}>
        <div className={styles.frame}>
          <svg
            className={styles.svg}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
            style={{ touchAction: 'none' }}
          >
            <NetworkDiagram
              model={model}
              input={compact ? inputValues : null}
              selectedNeuron={selectedNeuron}
              setSelectedNeuron={setSelectedNeuron}
              animating={animating}
              instant={instant || (animating && reducedMotion === true)}
            />
            {!instant && (
              <rect
                x="0"
                y="0"
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                fill="var(--nn-bg-primary)"
                style={{
                  opacity: animating ? 0 : 1,
                  pointerEvents: animating ? 'none' : undefined,
                  transition: 'opacity 300ms ease-in-out',
                }}
              />
            )}

            <ImageGrid
              editing={editing}
              startEditing={clearDrawing}
              x={compact ? 10 : 0}
              y={compact ? 10 : 0}
              width={compact ? 130 : CANVAS_SIZE}
              height={compact ? 130 : CANVAS_SIZE}
              bordered={compact}
              inputValues={inputValues}
              setPoints={edit}
              normalizing={phase === 'normalizing'}
              highlightedTile={selectedNeuron?.layerIndex === 0 ? selectedNeuron.neuronId : null}
            />
          </svg>
        </div>
      </Card>

      <div className={styles.controls}>
        <Button
          variant="secondary"
          fullWidth
          onClick={() => {
            trackAction('reset');
            reset();
            setSelectedNeuron(null);
          }}
        >
          {RESET_LABEL}
        </Button>
        <Button
          variant="secondary"
          fullWidth
          disabled={isEmpty}
          onClick={() => {
            trackAction('clear');
            clearDrawing();
          }}
        >
          {CLEAR_LABEL}
        </Button>
        {instant ? (
          <Button
            variant="primary"
            fullWidth
            disabled={isEmpty || isNormalized}
            onClick={() => {
              trackAction('preprocess');
              run('preprocess');
            }}
          >
            {PREPROCESS_LABEL}
          </Button>
        ) : (
          <Button
            variant="secondary"
            fullWidth
            disabled={isEmpty || phase !== 'drawing'}
            onClick={() => {
              trackAction('run');
              run('check');
            }}
          >
            {CHECK_LABEL}
          </Button>
        )}
      </div>
    </div>
  );
}
