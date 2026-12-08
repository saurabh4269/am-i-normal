import './index.css';

import {
  StrictMode,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { CardPlay, Crowd, InitResponse } from '../shared/api';
import { api } from './lib';
import { Play, type LocalRun, type Mode } from './Play';
import {
  Result,
  modelFromLocal,
  modelFromState,
  type ResultModel,
} from './Result';
import { Lab, Yesterday } from './Extras';
import { editionLabel } from '../shared/game';
import { Arrow, Loading, Masthead, useDayPalette } from './ui';

type View =
  | { name: 'play'; mode: Mode; start: number; run: number }
  | { name: 'result'; local?: ResultModel; fresh?: boolean }
  | { name: 'yesterday'; back: View }
  | { name: 'lab'; back: View };

/** The feed card can ask for a practice run ("Try a practice card"); the flag is read once. */
const wantsPractice = () => {
  try {
    const v = localStorage.getItem('aminormal:intent');
    localStorage.removeItem('aminormal:intent');
    return v === 'practice';
  } catch {
    return false;
  }
};

const firstView = (s: InitResponse): View => {
  if (s.mine?.complete && wantsPractice())
    return { name: 'play', mode: 'practice', start: 0, run: 1 };
  if (s.mine?.complete) return { name: 'result', fresh: false };
  return {
    name: 'play',
    mode: s.username ? 'scored' : 'guest',
    start: s.mine?.plays.length ?? 0,
    run: 0,
  };
};

export const App = () => {
  const [state, setState] = useState<InitResponse | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pips, setPips] = useState<{ done: number; current: number }>({
    done: 0,
    current: 0,
  });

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

  useDayPalette(state?.day);

  const onPips = useCallback(
    (done: number, current: number) => setPips({ done, current }),
    []
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view?.name]);

  if (error) {
    return (
      <Shell>
        <Masthead meta="" />
        <div className="flex flex-col gap-4 py-16" role="alert">
          <h2 className="display text-[28px] leading-tight m-0">
            The line didn’t load.
          </h2>
          <p className="text-[16px] m-0 muted">{error}</p>
          <button type="button" className="btn btn-primary" onClick={load}>
            <span>Try again</span>
            <Arrow />
          </button>
        </div>
      </Shell>
    );
  }
  if (!state || !view) {
    return (
      <Shell>
        <Masthead meta="" />
        <Loading />
      </Shell>
    );
  }

  const date = state.isToday
    ? editionLabel(state.day)
    : `${editionLabel(state.day).replace(/^Drawer /, '')} · archive`;
  const header = (onBack?: () => void, meta: string = date) => (
    <Masthead meta={meta} onBack={onBack} />
  );

  if (view.name === 'play') {
    return (
      <Shell>
        {header(
          undefined,
          `No. ${state.number} · Card ${Math.min(pips.current + 1, 5)}/5`
        )}
        <Play
          key={`${view.mode}-${view.run}`}
          state={state}
          mode={view.mode}
          startIndex={view.start}
          onPips={onPips}
          onState={(s) => {
            setState(s);
            setView({ name: 'result', fresh: true });
          }}
          onLocalDone={(run: LocalRun) => {
            const plays = run.plays.filter(Boolean) as CardPlay[];
            const crowds = run.crowds.filter(Boolean) as Crowd[];
            setView({
              name: 'result',
              fresh: true,
              local: modelFromLocal(
                state,
                plays,
                crowds,
                view.mode === 'practice' ? 'practice' : 'guest'
              ),
            });
          }}
        />
      </Shell>
    );
  }

  if (view.name === 'yesterday' || view.name === 'lab') {
    return (
      <Shell>
        {header(() => setView(view.back))}
        {view.name === 'yesterday' ? (
          <Yesterday />
        ) : (
          <Lab username={state.username} />
        )}
      </Shell>
    );
  }

  const model = view.local ?? modelFromState(state);
  if (!model) {
    // should not happen: fall back to playing
    return (
      <Shell>
        {header()}
        <Loading />
      </Shell>
    );
  }
  return (
    <Shell>
      {header(undefined, date)}
      <Result
        key={view.local ? 'local' : 'scored'}
        m={model}
        fresh={view.fresh ?? false}
        onPractice={() =>
          setView({
            name: 'play',
            mode: state.mine?.complete
              ? 'practice'
              : state.username
                ? 'scored'
                : 'guest',
            start: 0,
            run: Date.now() % 1e9,
          })
        }
        onYesterday={() => setView({ name: 'yesterday', back: view })}
        onLab={() => setView({ name: 'lab', back: view })}
        onCommented={(kind, url) => {
          if (!state.mine) return;
          setState({
            ...state,
            mine: {
              ...state.mine,
              sharedResult: state.mine.sharedResult || kind === 'result',
              defended: state.mine.defended || kind === 'defend',
              defendedUrl:
                kind === 'defend' && url ? url : state.mine.defendedUrl,
            },
          });
        }}
      />
    </Shell>
  );
};

const Shell = ({ children }: { children: ReactNode }) => (
  <main className="mx-auto w-full max-w-[480px] min-h-[100dvh] flex flex-col px-5 pb-[max(16px,env(safe-area-inset-bottom,0px))]">
    {children}
  </main>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
