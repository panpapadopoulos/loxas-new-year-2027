import { party } from '../../config/party.config';
import houseSvg from '../art/house.svg?raw';
import '../art/botanical.css';
import '../art/house.css';

/** The drawing is our own generated file, so placing it as markup is safe. */
export const House = () => (
  <div className="house" role="img" aria-label={party.sharing.imageAlt} dangerouslySetInnerHTML={{ __html: houseSvg }} />
);

const polar = (r: number, a: number) => [Math.cos(a) * r, Math.sin(a) * r] as const;
const f = (n: number) => n.toFixed(1);

/** One firework: fine rays of uneven length, each ending in a spark. */
export function Firework({ className = '', rays = 22 }: { className?: string; rays?: number }) {
  if (!party.effects.fireworks) return null;
  return (
    <svg className={`firework ${className}`} viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: rays }, (_, i) => {
        const a = (i / rays) * Math.PI * 2;
        const long = [92, 66, 80, 54][i % 4];
        const [x1, y1] = polar(long * 0.34, a);
        const [x2, y2] = polar(long * 0.86, a);
        const [x3, y3] = polar(long, a);
        return (
          <g key={i}>
            <path d={`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`} />
            <circle cx={f(x3)} cy={f(y3)} r={i % 2 ? 1.3 : 2} />
          </g>
        );
      })}
    </svg>
  );
}

/** An eight-pointed star, as cut into New Year's paper lanterns. */
export const Star = ({ className = '' }: { className?: string }) => (
  <svg className={`star ${className}`} viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M0-12 1.7-3.6 5.6-5.6 3.6-1.7 12 0 3.6 1.7 5.6 5.6 1.7 3.6 0 12-1.7 3.6-5.6 5.6-3.6 1.7-12 0-3.6-1.7-5.6-5.6-1.7-3.6Z" />
  </svg>
);

/** A pine spray along a gentle curve. */
function Pine({ x, y, angle, length, flip = 1 }: { x: number; y: number; angle: number; length: number; flip?: number }) {
  const at = (t: number) => [t * length, flip * -34 * Math.sin(t * 2.4) * (length / 260)] as const;
  let needles = '';
  for (let i = 2; i <= 58; i++) {
    const t = i / 58;
    const [px, py] = at(t);
    const size = 64 * (1 - t * 0.6) * (0.88 + 0.12 * Math.sin(i * 2.3));
    for (const side of [-1, 1]) {
      const a = side * (0.62 - t * 0.18) - flip * 0.42 * Math.cos(t * 2.4);
      needles += `M${f(px)} ${f(py)}l${f(Math.cos(a) * size)} ${f(Math.sin(a) * size)}`;
    }
  }
  const stem = Array.from({ length: 13 }, (_, i) => at(i / 12)).map(([a, b], i) => `${i ? 'L' : 'M'}${f(a)} ${f(b)}`).join('');
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} className="pine">
      <path className="needles" d={needles} />
      <path className="stem" d={stem} />
    </g>
  );
}

/** The New Year's pomegranate; `open` shows the seeds. */
function Pomegranate({ x, y, size, turn = 0, open = false }: { x: number; y: number; size: number; turn?: number; open?: boolean }) {
  const seeds = [[-16, -14], [0, -20], [16, -13], [-24, 3], [-8, -2], [8, -3], [24, 4], [-17, 18], [0, 14], [16, 19], [-1, 30]];
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size / 100})`} className="pomegranate">
      <path className="skin" d="M-13-47C-42-50-58-26-56 2-54 34-28 52 0 52 28 52 54 34 56 2 58-26 42-50 13-47Z" />
      <path className="skin" d="M-13-46C-12-55-15-64-24-74-15-72-10-70-7-66-5-71-3-76 0-81 3-76 5-71 7-66 10-70 15-72 24-74 15-64 12-55 13-46 5-43-5-43-13-46Z" />
      {open ? (
        <>
          <path className="flesh" d="M-2-34C-26-32-41-14-39 6-36 30-16 41 1 41 21 41 38 28 40 5 41-15 25-34-2-34Z" />
          {seeds.map(([sx, sy], i) => (
            <path key={i} className="seed" transform={`translate(${sx} ${sy}) rotate(${sx * 1.6})`} d="M0-7C5-3 6 5 0 7-6 5-5-3 0-7Z" />
          ))}
        </>
      ) : (
        <path className="shine" d="M-40-6C-39-22-31-33-20-37M-41 6C-40 12-38 17-36 20" />
      )}
    </g>
  );
}

export const PomegranateArt = () => (
  <svg className="pomegranate-art" viewBox="-62 -84 124 140" aria-hidden="true"><Pomegranate x={0} y={0} size={100} open /></svg>
);

export const Botanical = () => (
  <svg className="botanical" viewBox="0 0 520 620" aria-hidden="true">
    <Pine x={250} y={330} angle={-104} length={300} />
    <Pine x={262} y={330} angle={-48} length={270} flip={-1} />
    <Pine x={240} y={340} angle={-158} length={230} flip={-1} />
    <Pine x={270} y={360} angle={62} length={250} />
    <Pine x={240} y={360} angle={128} length={230} flip={-1} />
    <Pine x={280} y={345} angle={-14} length={250} />
    <Pine x={275} y={350} angle={30} length={240} flip={-1} />
    <Pine x={240} y={340} angle={-190} length={225} />
    <Pine x={245} y={330} angle={-132} length={250} />
    <Pine x={250} y={360} angle={96} length={255} />
    <Pomegranate x={196} y={296} size={118} turn={-24} />
    <Pomegranate x={344} y={392} size={104} turn={30} />
    <Pomegranate x={228} y={428} size={156} turn={-8} open />
  </svg>
);

export const Garland = () => (
  <svg className="garland" viewBox="0 0 900 190" aria-hidden="true">
    <Pine x={430} y={90} angle={172} length={330} />
    <Pine x={470} y={90} angle={8} length={330} flip={-1} />
    <Pine x={430} y={96} angle={150} length={190} flip={-1} />
    <Pine x={470} y={96} angle={30} length={190} />
    <Pomegranate x={392} y={104} size={72} turn={-28} />
    <Pomegranate x={510} y={104} size={72} turn={26} />
    <Pomegranate x={450} y={100} size={102} open />
  </svg>
);

/** The entry gate from the house. Its leaves swing open when a guest says yes. */
export const Gate = ({ open }: { open: boolean }) => {
  const bars = (from: number, to: number) => Array.from({ length: 6 }, (_, i) => from + ((to - from) * (i + 0.5)) / 6);
  return (
    <svg className={`gate ${open ? 'is-open' : ''}`} viewBox="0 0 400 640" aria-hidden="true">
      <defs><clipPath id="gate-arch"><path d="M20 640V200A180 180 0 0 1 380 200V640Z" /></clipPath></defs>
      <g clipPath="url(#gate-arch)">
        <rect className="gate-night" width="400" height="640" />
        <rect className="gate-light" width="400" height="640" />
        <g className="gate-inside">
          <g transform="translate(200 268)"><path className="string" d="M0-268V-86" /></g>
          <Pomegranate x={200} y={268} size={150} open />
        </g>
        {([['left', 20, 200], ['right', 200, 380]] as const).map(([side, a, b]) => (
          <g key={side} className={`leaf-${side}`}>
            <path d={`M${a} 0V640M${b} 0V640M${a} 250H${b}M${a} 268H${b}M${a} 560H${b}`} />
            <path className="bar" d={bars(a, b).map((x) => `M${x} 0V640`).join('')} />
          </g>
        ))}
      </g>
      <path className="gate-frame" d="M20 640V200A180 180 0 0 1 380 200V640" />
      <path className="gate-frame thin" d="M6 640V200A194 194 0 0 1 394 200V640" />
    </svg>
  );
};
