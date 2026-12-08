import './index.css';

import { StrictMode, useCallback, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { CardPlay, Crowd, InitResponse } from '../shared/api';
import { api } from './lib';
import { Play, type LocalRun, type Mode } from './Play';
import { Result, modelFromLocal, modelFromState, type ResultModel } from './Result';
import { Lab, Yesterday } from './Extras';
import { Header, Pips, Spinner } from './ui';

type View =
  | { name: 'play'; mode: Mode; start: number; run: number }
  | { name: 'result'; local?: ResultModel }
  | { name: 'yesterday'; back: View }
  | { name: 'lab'; back: View };

const firstView = (s: InitResponse): View => {
  if (s.mine?.complete) return { name: 'result' };
  return { name: 'play', mode: s.username ? 'scored' : 'guest', start: s.mine?.plays.length ?? 0, run: 0 };
};

export const App = () => {
  const [state, setState] = useState<InitResponse | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pips, setPips] = useState<{ done: number; current: number }>({ done: 0, current: 0 });

  const fetchState = useCallback(() => {
    api<InitResponse>('/api/init')
      .then((s) => {
        setState(s);
        setView(firstView(s));
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  const load = () => {
    setError(null);
    fetchState();
  };

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const onPips = useCallback((done: number, current: number) => setPips({ done, current }), []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view?.name]);

  if (error) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <p className="text-[var(--wax-dim)]">{error}</p>
          <button type="button" className="btn btn-honey" onClick={load}>
            Try again
          </button>
        </div>
      </Shell>
    );
  }
  if (!state || !view) {
    return (
      <Shell>
        <Spinner />
      </Shell>
    );
  }

  const header = (onBack?: () => void, showPips = false) => (
    <Header
      number={state.number}
      day={state.day}
      isToday={state.isToday}
      onBack={onBack}
      right={showPips ? <Pips done={pips.done} current={pips.current} /> : undefined}
    />
  );

  if (view.name === 'play') {
    return (
      <Shell>
        {header(undefined, true)}
        <Play
          key={`${view.mode}-${view.run}`}
          state={state}
          mode={view.mode}
          startIndex={view.start}
          onPips={onPips}
          onState={(s) => {
            setState(s);
            setView({ name: 'result' });
          }}
          onLocalDone={(run: LocalRun) => {
            const plays = run.plays.filter(Boolean) as CardPlay[];
            const crowds = run.crowds.filter(Boolean) as Crowd[];
            setView({ name: 'result', local: modelFromLocal(state, plays, crowds, view.mode === 'practice' ? 'practice' : 'guest') });
          }}
        />
      </Shell>
    );
  }

  if (view.name === 'yesterday' || view.name === 'lab') {
    return (
      <Shell>
        {header(() => setView(view.back))}
        {view.name === 'yesterday' ? <Yesterday /> : <Lab username={state.username} />}
      </Shell>
    );
  }

  const model = view.local ?? modelFromState(state);
  if (!model) {
    // should not happen: fall back to playing
    return (
      <Shell>
        {header()}
        <Spinner />
      </Shell>
    );
  }
  return (
    <Shell>
      {header()}
      <Result
        m={model}
        onPractice={() => setView({ name: 'play', mode: state.mine?.complete ? 'practice' : state.username ? 'scored' : 'guest', start: 0, run: Date.now() % 1e9 })}
        onYesterday={() => setView({ name: 'yesterday', back: view })}
        onLab={() => setView({ name: 'lab', back: view })}
        onCommented={(kind) => {
          if (!state.mine) return;
          setState({ ...state, mine: { ...state.mine, sharedResult: state.mine.sharedResult || kind === 'result', defended: state.mine.defended || kind === 'defend' } });
        }}
      />
    </Shell>
  );
};

const Shell = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto w-full max-w-[520px] min-h-[100dvh] flex flex-col px-4 pb-[max(16px,env(safe-area-inset-bottom))]">{children}</main>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
