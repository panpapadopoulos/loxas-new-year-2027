import { type ReactNode, useEffect, useRef, useState } from 'react';
import { appetizers, desserts, type Dish, entrees, wishes } from '../../config/menu.config';
import { isTvScene, TV_SCENES, type TvScene } from '../../config/tv';
import { loadTv } from '../api';
import { Botanical, Firework, Garland, House, PomegranateArt, Star } from '../components/Art';
import { GoldDust } from '../components/GoldDust';

/* ── Screens ──────────────────────────────────────────────── */

const Night = ({ name, children }: { name: string; children: ReactNode }) => (
  <section className={`screen night ${name}`}>
    <Firework className="fw-1" rays={24} /><Firework className="fw-2" rays={20} />
    <Star className="st-1" /><Star className="st-2" /><Star className="st-3" /><Star className="st-4" />
    <GoldDust maxRatio={1} />
    {children}
  </section>
);

const Dishes = ({ list }: { list: Dish[] }) => (
  <ul className="dishes">
    {list.map((d) => (
      <li key={d.name}>
        <span className="name">{d.name}</span>
        {d.greek && <span className="greek" lang="el">{d.greek}</span>}
        {d.with && <span className="with">{d.with}</span>}
      </li>
    ))}
  </ul>
);

const Title = ({ of }: { of: { title: string; greek: string } }) => (
  <h1>{of.title} <span lang="el">{of.greek}</span></h1>
);

const screens = {
  house: () => (
    <Night name="with-house">
      <h1 lang="el">{wishes.greeting}</h1>
      <p className="year">{wishes.year}</p>
      <House />
    </Night>
  ),
  year: () => (
    <Night name="big-year">
      {/* The New Year's pomegranate stands in for the zero. */}
      <p className="digits" role="img" aria-label={wishes.year}>
        {[...wishes.year].map((digit, i) => (digit === '0' ? <PomegranateArt key={i} /> : <span key={i}>{digit}</span>))}
      </p>
      <h1 lang="el">{wishes.greeting}</h1>
    </Night>
  ),
  pomegranate: () => (
    <section className="screen ivory botanical-wish">
      <Botanical />
      <div>
        <h1 lang="el">{wishes.greeting}</h1>
        <p className="year">{wishes.year}</p>
        <p className="blessing" lang="el">{wishes.blessing}</p>
      </div>
    </section>
  ),
  yiayia: () => (
    <Night name="name-day">
      <Garland />
      <h1 lang="el">{wishes.nameDay}</h1>
      <p className="line">{wishes.nameDayLine}</p>
    </Night>
  ),
  appetizers: () => (
    <section className="screen ivory appetizers">
      <div>
        <Title of={appetizers} />
        <Dishes list={appetizers.dishes} />
      </div>
      <div className="directions">
        <PomegranateArt />
        {appetizers.directions.map((d) => <p key={d.room}>{d.text} <strong>{d.room}</strong></p>)}
      </div>
    </section>
  ),
  entrees: () => (
    <section className="screen green entrees">
      <div className="heading"><PomegranateArt /><Title of={entrees} /><PomegranateArt /></div>
      <div className="groups">
        {entrees.groups.map((g) => <div key={g.title}><h2>{g.title}</h2><Dishes list={g.dishes} /></div>)}
      </div>
    </section>
  ),
  desserts: () => (
    <section className="screen ivory desserts">
      <div>
        <Title of={desserts} />
        <Dishes list={desserts.dishes} />
      </div>
      <Botanical />
    </section>
  ),
};

/** Each choice is one screen, or several that take turns. */
const PROGRAMS: Record<TvScene, { screens: (keyof typeof screens)[]; seconds: number }> = {
  wishes: { screens: ['house', 'year', 'pomegranate', 'yiayia'], seconds: 15 },
  appetizers: { screens: ['appetizers'], seconds: 0 },
  entrees: { screens: ['entrees'], seconds: 0 },
  desserts: { screens: ['desserts'], seconds: 0 },
  menu: { screens: ['appetizers', 'entrees', 'desserts'], seconds: 25 },
};

/* ── Control ──────────────────────────────────────────────── */

/** Asks the TV not to start its screensaver, where the browser can. */
function useStayAwake() {
  useEffect(() => {
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
    ask();
    document.addEventListener('visibilitychange', ask);
    document.addEventListener('click', ask);
    return () => { document.removeEventListener('visibilitychange', ask); document.removeEventListener('click', ask); };
  }, []);
}

export function Tv() {
  const [scene, setScene] = useState<TvScene>('wishes');
  const [step, setStep] = useState(0);
  const [controls, setControls] = useState(true);
  const lastChange = useRef('');
  const hide = useRef(0);
  useStayAwake();

  const show = (next: TvScene) => { setScene(next); setStep(0); };

  // The phone's choice. Only a new press counts, so the remote here keeps working too.
  useEffect(() => {
    let timer = 0, gone = false;
    const poll = async () => {
      try {
        const tv = await loadTv();
        if (!gone && tv.updatedAt !== lastChange.current) {
          lastChange.current = tv.updatedAt;
          if (isTvScene(tv.scene)) show(tv.scene);
        }
      } catch { /* No internet for a moment: keep showing what is on. */ }
      if (!gone) timer = window.setTimeout(poll, 3000);
    };
    void poll();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  const program = PROGRAMS[scene];
  useEffect(() => {
    if (!program.seconds) return;
    const timer = setInterval(() => setStep((n) => n + 1), program.seconds * 1000);
    return () => clearInterval(timer);
  }, [program]);

  // Buttons appear when the Fire TV remote moves, then get out of the way.
  useEffect(() => {
    const wake = (ms = 6000) => {
      setControls(true);
      clearTimeout(hide.current);
      hide.current = window.setTimeout(() => setControls(false), ms);
    };
    const moved = () => wake();
    const key = (e: KeyboardEvent) => {
      wake();
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      setStep(0);
      setScene((now) => TV_SCENES[(TV_SCENES.findIndex(([id]) => id === now) + by + TV_SCENES.length) % TV_SCENES.length][0]);
    };
    wake(20000);
    window.addEventListener('mousemove', moved);
    window.addEventListener('click', moved);
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(hide.current);
      window.removeEventListener('mousemove', moved);
      window.removeEventListener('click', moved);
      window.removeEventListener('keydown', key);
    };
  }, []);

  const current = program.screens[step % program.screens.length];
  const Screen = screens[current];
  return (
    <main className={controls ? 'stage' : 'stage quiet'}>
      <Screen key={current} />
      <nav className="controls" aria-label="Choose a screen">
        {TV_SCENES.map(([id, label]) => <button key={id} type="button" aria-pressed={scene === id} onClick={() => show(id)}>{label}</button>)}
        {document.fullscreenEnabled && (
          <button type="button" className="full" onClick={() => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }}>Full screen</button>
        )}
      </nav>
    </main>
  );
}
