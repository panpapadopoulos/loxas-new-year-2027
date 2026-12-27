import { useEffect } from 'react';
import { party } from '../config/party.config';
import { directionsUrl, formatDate, formatTime, whenLine } from '../config/schema';
import { Botanical, Firework, Garland, House, Star } from './components/Art';
import { Countdown } from './components/Countdown';
import { GoldDust } from './components/GoldDust';
import { RsvpSection } from './components/RsvpSection';

const { event, wording, images } = party;
const TBA = 'To be announced';

/** Sections rise softly into place once. Without script support for it, they are simply there. */
function useReveal() {
  useEffect(() => {
    const items = document.querySelectorAll('[data-reveal]');
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => { el.classList.add('will-reveal'); seen.observe(el); });
    return () => seen.disconnect();
  }, []);
}

function Hero() {
  return (
    <header className="hero">
      <div className="sky" aria-hidden="true">
        <Firework className="fw-a" rays={28} /><Firework className="fw-b" /><Firework className="fw-c" rays={18} />
        <Star className="s1" /><Star className="s2" /><Star className="s3" /><Star className="s4" /><Star className="s5" /><Star className="s6" />
      </div>
      <GoldDust />
      <div className="hero-words">
        <p className="greeting" lang="el">{wording.heroGreeting}</p>
        <h1>{wording.heroTitle.map((line) => <span key={line}>{line} </span>)}</h1>
        <p className="toast">{wording.heroSubtitle}</p>
        {whenLine(party) && <p className="hero-when">{whenLine(party)}</p>}
        <div className="hero-actions">
          <a className="button" href="#rsvp">RSVP</a>
          <a className="button secondary" href="#details">Info</a>
        </div>
      </div>
      <div className="hero-house"><House /></div>
    </header>
  );
}

function Invitation() {
  return (
    <section className="letter" id="invitation">
      <div className="letter-words">
        <h2 data-reveal>{wording.letterTitle}</h2>
        {wording.letter.map((p, i) => <p key={p} className={i === 0 ? 'salutation' : undefined} data-reveal>{p}</p>)}
        <p className="signoff" data-reveal>{wording.letterSignoff}<strong>{wording.hosts}</strong></p>
      </div>
      <div className="letter-art" data-reveal>
        {images.letterPhoto
          ? <img src={`${import.meta.env.BASE_URL}${images.letterPhoto}`} alt={images.letterPhotoAlt} loading="lazy" />
          : <Botanical />}
      </div>
    </section>
  );
}

function Details() {
  const { name, address } = event.location;
  const directions = directionsUrl(party);
  const [weekday, ...rest] = event.date ? formatDate(event.date).split(', ') : [];
  return (
    <section className="details" id="details">
      <h2 data-reveal>{wording.detailsTitle}</h2>
      <div className="arches">
        <div className="arch" data-reveal>
          <Star />
          <h3>Date</h3>
          {event.date ? <p>{weekday}<br />{rest.join(', ')}</p> : <p className="tba">{TBA}</p>}
        </div>
        <div className="arch" data-reveal>
          <Star />
          <h3>Time</h3>
          {event.startTime ? <p>{formatTime(event.startTime)}{event.endTime && <><br />until {formatTime(event.endTime)}</>}</p> : <p className="tba">{TBA}</p>}
        </div>
        <div className="arch" data-reveal>
          <Star />
          <h3>Location</h3>
          {name || address ? <p>{name}{name && address && <br />}{address && <span className={name ? 'address' : undefined}>{address}</span>}</p> : <p className="tba">{TBA}</p>}
          {directions && <a className="text-button" href={directions} target="_blank" rel="noopener noreferrer">Get directions</a>}
        </div>
      </div>
      {event.dressCode && <p className="dress" data-reveal><strong>Dress code</strong> {event.dressCode}</p>}
      <div data-reveal><Countdown /></div>
    </section>
  );
}

function Closing() {
  return (
    <footer className="closing">
      <div className="sky" aria-hidden="true"><Firework className="fw-d" rays={28} /><Firework className="fw-e" /></div>
      <GoldDust />
      <div data-reveal><Garland /></div>
      <h2 lang="el" data-reveal>{wording.closingTitle}</h2>
      <p className="closing-message" data-reveal>{wording.closingMessage}</p>
      <p className="closing-toast" lang="el" data-reveal>{wording.closingToast}</p>
      <p className="closing-hosts" data-reveal>{wording.hosts}</p>
    </footer>
  );
}

export function App() {
  useReveal();
  return (
    <>
      <a className="skip" href="#rsvp">Skip to RSVP</a>
      <Hero />
      <main>
        <Invitation />
        <Details />
        <RsvpSection />
      </main>
      <Closing />
    </>
  );
}
