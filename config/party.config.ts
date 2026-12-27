/**
 * ─────────────────────────────────────────────────────────────────────────
 *  PARTY SETTINGS: this is the one file to edit.
 *
 *  Anything set to `null` is simply not known yet. The invitation says
 *  "To be announced" (or leaves the item out); nothing is ever made up.
 *
 *  This file is public: it is compiled into the website. Never put
 *  passwords or keys here (see docs/DEPLOYMENT.md for where those go).
 * ─────────────────────────────────────────────────────────────────────────
 */
import type { PartyConfig } from './schema';

export const party: PartyConfig = {
  event: {
    /** "YYYY-MM-DD", e.g. '2027-01-01' */
    date: '2027-01-01',
    /** 24-hour "HH:MM", e.g. '17:00' */
    startTime: '17:00',
    /** 24-hour "HH:MM". Optional. If earlier than startTime, it means after midnight. */
    endTime: null,
    /** Where the party is, e.g. 'America/Chicago' or 'Europe/Athens'. Needed once a time or deadline is set. */
    timeZone: 'America/Chicago',

    location: {
      /** e.g. 'The Loxas home' */
      name: null,
      /**
       * Street address. Anyone with the link can read it, and it is stored in the
       * repository. Set to null to share the address privately instead.
       */
      address: '1835 Lambert Ln, Munster, IN 46321',
      /** Optional. Left null, a Google Maps link is made from the address. */
      directionsUrl: null,
    },

    /** e.g. 'Festive and elegant'. null hides it. */
    dressCode: null,
  },

  rsvp: {
    /** Last day to reply, "YYYY-MM-DD" (inclusive, in the time zone above). null = always open. */
    deadline: null,
    /** Largest party one reply may bring (1 to 50). */
    maxGuests: 20,
    /** Shown when replies are closed or something goes wrong, e.g. 'Call Maria on …'. Public. */
    contactNote: null,
  },

  wording: {
    hosts: 'The Loxas Family',
    heroGreeting: 'Καλή Χρονιά!',
    heroTitle: ['Loxas Family New Year’s', 'Celebration 2027'],
    heroSubtitle: 'A Special Toast to Yiayia Kiki',

    letterTitle: 'Come welcome 2027 with us',
    letter: [
      'Dear family and friends,',
      'There is no better way to begin a new year than surrounded by the people we love. We would be so happy to have you with us on New Year’s Day, to welcome 2027 together.',
      'We will also be celebrating the name day of someone very dear to all of us: our Yiayia Kiki. We will be raising a glass to her, to her health and to the many years ahead, and we would love yours to be among them.',
      'Bring your laughter, your stories and your best wishes. We will be waiting for you at the door.',
    ],
    letterSignoff: 'With all our love,',

    detailsTitle: 'The celebration',
    rsvpTitle: 'Will you be joining us?',
    rsvpIntro: 'One reply per household is perfect.',

    closingTitle: 'Καλή Χρονιά και Ευτυχισμένο το 2027!',
    closingToast: 'Χρόνια Πολλά, Γιαγιά Κική!',
    closingMessage:
      'May the new year bring health to your home, joy to your table and every reason to gather again.',
  },

  /** What people see when the link is shared in Messenger, Viber or WhatsApp. */
  sharing: {
    title: 'New Year’s Celebration 2027 · Loxas Family',
    /** The date and time are added in front automatically. The address never is. */
    description: 'Καλή Χρονιά! Join us to welcome 2027, with a special toast to Yiayia Kiki. Open to RSVP.',
    imageAlt: 'A gold line drawing of the family house at night with its three arches lit',
  },

  /** Files in /public, relative to it. Replace the file or change the name. */
  images: {
    share: 'share.png',
    icon: 'icon.svg',
    /** Optional photograph shown beside the letter, e.g. 'family.jpg'. null shows the botanical drawing. */
    letterPhoto: null,
    letterPhotoAlt: '',
  },

  effects: {
    /** Falling gold flecks. Always off for guests whose device asks for reduced motion. */
    goldParticles: true,
    fireworks: true,
  },
};
