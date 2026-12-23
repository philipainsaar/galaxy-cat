'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './JingleBellOverlay.module.css';

// ===== SILVER TINSEL + GLITTER ORNAMENTS SETTINGS =========================
// Transparent photo-based tinsel and four transparent PNG ornaments.
// This does NOT modify CorePlanet, SnowfallOverlay, or the website's controls.
const JINGLE_BELLS_ENABLED = true;
const BELL_SIZE_MULTIPLIER = 0.73; // smaller bells; 1.0 restores previous size
const BELL_SWAY_SPEED = 1.0;        // 0.5 = slower, 1.0 = normal
const BELL_GLITTER_ENABLED = true; // Restore the original multi-glint twinkle animation
const TINSEL_GLITTER_ENABLED = true; // Tiny animated star glints along the tinsel
const BELL_LAYER_Z_INDEX = 2;  // Above snow, inside background-only seasonal layer
const BELL_MOBILE_BREAKPOINT = 768;
const UI_CLEARANCE = 24;           // Extra safety margin around logo / Translate
const TINSEL_DESKTOP_HEIGHT = 197.2; // 15% smaller than previous 232px tinsel
const TINSEL_MOBILE_HEIGHT = 170; // 15% smaller than previous 200px tinsel
const TINSEL_OPACITY = 0.82; // 18% transparent: 1=opaque, 0=invisible
// Tap-only winter-sparkle burst. Detection is global and passive: no event is
// prevented, and the seasonal decorations remain pointer-events: none.
const BELL_TAP_SPARKLE_ENABLED = true;
const BELL_TAP_SNOWFLAKE_URL = '/images/amj-bell-tap-snowflake.png';
const BELL_TAP_SNOWFLAKE_COUNT = 13;
const BELL_TAP_WHITE_SPRINKLE_COUNT = 22;
const BELL_TAP_GLITTER_COUNT = 10;
// Mobile: keep the exact musical/burst interaction, with ~half the animated
// sparkle elements, avoiding a sudden 45-layer GPU spike on each tap.
const BELL_TAP_MOBILE_SNOWFLAKE_COUNT = 6;
const BELL_TAP_MOBILE_WHITE_SPRINKLE_COUNT = 11;
const BELL_TAP_MOBILE_GLITTER_COUNT = 5;
const BELL_TAP_MAX_SIMULTANEOUS = 3;
const BELL_TAP_SNOW_DURATION = 1850; // milliseconds (roughly two seconds)
const BELL_TAP_LAYER_Z_INDEX = 22025; // visual-only flare above the snow canvas

// Five independent bells on phones (C D E F G), seven on desktop (C D E F G A B).
// Sound starts only after a user's tap, including the optional one-shot chorus.
const BELL_PIANO_ENABLED = true;
// Tap for a normal note; hold to sustain. Separate fingers play chords.
const BELL_HOLD_NOTES_ENABLED = true;
const BELL_HOLD_THRESHOLD_MS = 260; // Hold starts after 260 ms; quick taps keep the full natural bell ring.
const BELL_MULTITOUCH_CHORDS_ENABLED = true;
// Optional hardware keyboard: 1–7 play the visible bells from left to right.
const BELL_KEYBOARD_CHORDS_ENABLED = true;
const BELL_PIANO_VOLUME = 0.78;
const BELL_NOTE_LABELS = false; // Hide note labels: the next bell shines instead.
const BELL_CHORUS_AUTOPLAY_ENABLED = true;
const BELL_CHORUS_AUTOPLAY_BPM = 156; // Smooth, recognizable Jingle Bells tempo
const BELL_GUIDED_MELODY_ENABLED = true; // Brightly illuminate each chorus note in order
const BELL_NOTE_WAV_BASE = '/sounds/amj-bell-note-'; // Fallback when Web Audio is unavailable
const BELL_NOTE_SCALE = [
  { name: 'C', hz: 523.25 },
  { name: 'D', hz: 587.33 },
  { name: 'E', hz: 659.25 },
  { name: 'F', hz: 698.46 },
  { name: 'G', hz: 783.99 },
  { name: 'A', hz: 880.00 },
  { name: 'B', hz: 987.77 },
];
// Public-domain "Jingle Bells" chorus in C major. Only C D E F G are needed.
// A correct run through this sequence triggers a larger snow-sparkle burst.
const JINGLE_BELLS_CHORUS = [
  'E', 'E', 'E',  'E', 'E', 'E',
  'E', 'G', 'C', 'D', 'E',
  'F', 'F', 'F', 'F', 'F', 'E', 'E', 'E', 'E',
  'D', 'D', 'E', 'D', 'G',
];
// Timing of the FIRST half: 8 bars of 4/4. The long E after
// "all the way" includes a short musical pause, and the final D/G notes
// last two beats each. The 25 guided taps above stay exactly as before.
const JINGLE_BELLS_BEATS = [
  1, 1, 2,          1, 1, 2,
  1, 1, 1.5, 0.5, 4,
  1, 1, 1, 1,       1, 1, 1, 1,
  1, 1, 1, 1,       2, 2,
];

// The full familiar chorus repeats the first 8 bars, but changes the
// FINAL FIVE NOTES to G G F D C. Ending on C resolves the tune.
// This affects ONLY the completion popup's autoplay; it doesn't extend
// the existing 25-tap manual melody challenge.
const JINGLE_BELLS_AUTOPLAY_NOTES = [
  ...JINGLE_BELLS_CHORUS,
  ...JINGLE_BELLS_CHORUS.slice(0, 20),
  'G', 'G', 'F', 'D', 'C',
];
// Only the auto-played FINAL phrase gets a tighter cadence:
// G G F D C = 1, 1, 1, 1, 3 beats instead of 1, 1, 1, 2, 2.
// This brings the resolving C in one beat earlier, then holds it longer.
// The total chorus duration is unchanged; the 25-tap guide is untouched.
const JINGLE_BELLS_AUTOPLAY_BEATS = [
  ...JINGLE_BELLS_BEATS,
  ...JINGLE_BELLS_BEATS.slice(0, 20),
  1, 1, 1, 1, 3,
];

// ===== FOUR MUSICIALLY REVISED CHRISTMAS CAROLS ==========================
// Reference: public-domain carol melodies, compared against piano music
// transcriptions (Piano & Synth / traditional sheet music). These are
// carefully arranged for the EXISTING five fixed C5 D5 E5 F5 G5 bells.
// A complete literal transcription would require notes above G and below C;
// do not silently change a bell's pitch or add ornaments to fake those notes.
// Every guided tap and every autoplay note comes from these SAME event arrays.
// BPM affects ONLY the relevant carol. The original Jingle Bells data and
// the Android-tested oscillator sound engine above/below remain unchanged.

// WE WISH YOU A MERRY CHRISTMAS, lively 3/4.
// Each successive opening wish starts one scale step higher. The initial
// two pitches of the first two phrases keep their distinctive rising fourth.
// The last phrase has its full eight-note contour and ends on the tonic C.
const WISHING_PHRASES = [
  // We wish you a merry Christmas (source contour G-C-C-D-C-B-A).
  [['C', 1], ['F', 1], ['F', 0.5], ['G', 0.5], ['F', 0.5], ['E', 0.5], ['D', 2]],
  // Second line rises a step (A-D-D-E-D-C-B); A above G is compressed.
  [['D', 1], ['G', 1], ['G', 0.5], ['G', 0.5], ['G', 0.5], ['F', 0.5], ['E', 2]],
  // Third line starts another step higher; preserves the repeated phrase.
  [['E', 1], ['G', 1], ['G', 0.5], ['G', 0.5], ['G', 0.5], ['F', 0.5], ['E', 2]],
  // ...and a Happy New Year. Distinct cadence, long final tonic.
  [['C', 1], ['E', 1], ['D', 0.5], ['D', 0.5], ['E', 1],
   ['G', 1], ['F', 1], ['C', 3]],
];
const WISHING_NOTE_EVENTS = WISHING_PHRASES.flat();

// SILENT NIGHT, gentle 3/4, arranged as 22 measures of three beats.
// The repeated G-A-G-E idea becomes F-G-F-D, preserving its gentle
// rise-and-fall and minor-third landing. The third and fourth lines now
// follow the source melody's separate contours rather than repeating an
// unrelated pattern. All the "sleep in heavenly peace" notes are present.
const SILENT_NIGHT_PHRASES = [
  [['F', 1.5], ['G', 0.5], ['F', 1], ['D', 3]], // Silent night
  [['F', 1.5], ['G', 0.5], ['F', 1], ['D', 3]], // Holy night
  [['D', 1], ['D', 1], ['C', 4]],                // All is calm
  [['C', 1], ['C', 1], ['F', 4]],                // All is bright
  [['G', 1], ['G', 1], ['D', 1], ['C', 1], ['G', 2]],
  [['F', 1.5], ['G', 0.5], ['F', 1], ['D', 3]],
  [['G', 1], ['G', 1], ['D', 1], ['C', 1], ['G', 2]],
  [['F', 1.5], ['G', 0.5], ['F', 1], ['D', 3]],
  [['D', 1], ['D', 1], ['F', 1], ['D', 1], ['C', 2]],
  [['C', 1], ['D', 1], ['C', 1], ['F', 1], ['D', 1],
   ['F', 1], ['E', 1], ['D', 1], ['C', 4]],     // Sleep in heavenly peace
];
const SILENT_NIGHT_EVENTS = SILENT_NIGHT_PHRASES.flat();

// O CHRISTMAS TREE / O TANNENBAUM, traditional 3/4.
// One pickup followed by sixteen complete 3-beat measures. Its three
// opening/reprise figures now have the correct "D-C-G" ending instead of
// "D-E-G". The contrasting middle section follows the real phrase order.
// The G pickup must be placed in the bell's fixed octave (G5 vs G4), and
// unavailable B4 and A5 are simplified; all five piano pitches stay fixed.
const CHRISTMAS_TREE_BARS = [
  [['G', 1]], // pickup
  [['C', 1.5], ['C', 0.5], ['C', 0.5], ['D', 0.5]],
  [['E', 1.5], ['E', 0.5], ['E', 0.5], ['E', 0.5]],
  [['D', 0.5], ['E', 0.5], ['F', 1], ['C', 1]], // B4 folded to C5
  [['D', 1], ['C', 1], ['G', 1]],
  [['C', 1.5], ['C', 0.5], ['C', 0.5], ['D', 0.5]],
  [['E', 1.5], ['E', 0.5], ['E', 0.5], ['E', 0.5]],
  [['D', 0.5], ['E', 0.5], ['F', 1], ['C', 1]],
  [['D', 1], ['C', 1], ['G', 0.5], ['G', 0.5]],
  [['E', 1.5], ['G', 0.5], ['G', 1]],          // high A simplified to G
  [['G', 1], ['F', 0.5], ['F', 0.5], ['F', 0.5], ['F', 0.5]],
  [['D', 1], ['G', 1], ['F', 1]],
  [['F', 1.5], ['E', 0.5], ['E', 0.5], ['G', 0.5]],
  [['C', 1.5], ['C', 0.5], ['C', 0.5], ['D', 0.5]],
  [['E', 1.5], ['E', 0.5], ['E', 0.5], ['E', 0.5]],
  [['D', 0.5], ['E', 0.5], ['F', 1], ['C', 1]],
  [['D', 1], ['C', 2]], // strong tonic close
];
const CHRISTMAS_TREE_EVENTS = CHRISTMAS_TREE_BARS.flat();

// DECK THE HALLS, traditional Welsh melody, exact 4/4 bar timing.
// The old version dropped the second-bar quarter notes, rushed the
// "fa-la-la" dotted rhythm, and rewrote the climactic bridge. This version
// follows the original A-A-B-A architecture, 16 bars, 64 quarter beats.
// Five fixed bells cannot reproduce B4, F#5, A5 and higher bridge pitches.
// Their closest playable substitutions preserve the melodic direction,
// with the climactic phrase reaching G5 and descending before the reprise.
const DECK_THE_HALLS_OPENING_BARS = [
  [['G', 1.5], ['F', 0.5], ['E', 1], ['D', 1]], // Deck the halls...
  [['C', 1], ['D', 1], ['E', 1], ['C', 1]],     // ...with boughs of holly
  [['D', 0.5], ['E', 0.5], ['F', 0.5], ['D', 0.5],
   ['E', 1.5], ['D', 0.5]],                    // FA-la-la-la-la, la-la
  [['C', 1], ['D', 1], ['C', 2]],             // ...la-la (B below C -> D)
];
const DECK_THE_HALLS_MIDDLE_BARS = [
  [['D', 1.5], ['E', 0.5], ['F', 1], ['D', 1]],
  [['E', 1.5], ['F', 0.5], ['G', 1], ['D', 1]],
  [['E', 0.5], ['F', 0.5], ['G', 1], ['G', 0.5],
   ['G', 0.5], ['G', 1]],                     // rising bridge, in range
  [['G', 1], ['F', 1], ['E', 2]],             // clear downward resolution
];
const DECK_THE_HALLS_CLOSING_BARS = [
  [['G', 1.5], ['F', 0.5], ['E', 1], ['D', 1]],
  [['C', 1], ['D', 1], ['E', 1], ['C', 1]],
  [['G', 0.5], ['G', 0.5], ['G', 0.5], ['G', 0.5],
   ['G', 1], ['F', 1]],                       // bright final fa-la-las
  [['E', 1], ['D', 1], ['C', 2]],             // traditional descending ending
];
const DECK_THE_HALLS_EVENTS = [
  ...DECK_THE_HALLS_OPENING_BARS.flat(),
  ...DECK_THE_HALLS_OPENING_BARS.flat(),
  ...DECK_THE_HALLS_MIDDLE_BARS.flat(),
  ...DECK_THE_HALLS_CLOSING_BARS.flat(),
];

const CHRISTMAS_CAROLS = {
  jingle: {
    title: 'Jingle Bells',
    shortTitle: 'Jingle Bells',
    icon: '🔔',
    guidedNotes: JINGLE_BELLS_CHORUS,
    autoplayNotes: JINGLE_BELLS_AUTOPLAY_NOTES,
    autoplayBeats: JINGLE_BELLS_AUTOPLAY_BEATS,
    bpm: BELL_CHORUS_AUTOPLAY_BPM,
    scale: BELL_NOTE_SCALE,
  },
  wishing: {
    title: 'We Wish You a Merry Christmas',
    shortTitle: 'Merry Christmas',
    icon: '🎄',
    guidedNotes: WISHING_NOTE_EVENTS.map(([note]) => note),
    autoplayNotes: WISHING_NOTE_EVENTS.map(([note]) => note),
    autoplayBeats: WISHING_NOTE_EVENTS.map(([, beats]) => beats),
    bpm: 132,
    scale: BELL_NOTE_SCALE,
  },
  silent: {
    title: 'Silent Night', shortTitle: 'Silent Night', icon: '🌙',
    guidedNotes: SILENT_NIGHT_EVENTS.map(([note]) => note),
    autoplayNotes: SILENT_NIGHT_EVENTS.map(([note]) => note),
    autoplayBeats: SILENT_NIGHT_EVENTS.map(([, beats]) => beats),
    bpm: 92, scale: BELL_NOTE_SCALE,
  },
  tree: {
    title: 'O Christmas Tree', shortTitle: 'O Christmas Tree', icon: '🌲',
    guidedNotes: CHRISTMAS_TREE_EVENTS.map(([note]) => note),
    autoplayNotes: CHRISTMAS_TREE_EVENTS.map(([note]) => note),
    autoplayBeats: CHRISTMAS_TREE_EVENTS.map(([, beats]) => beats),
    bpm: 126, scale: BELL_NOTE_SCALE,
  },
  deck: {
    title: 'Deck the Halls', shortTitle: 'Deck the Halls', icon: '✨',
    guidedNotes: DECK_THE_HALLS_EVENTS.map(([note]) => note),
    autoplayNotes: DECK_THE_HALLS_EVENTS.map(([note]) => note),
    autoplayBeats: DECK_THE_HALLS_EVENTS.map(([, beats]) => beats),
    bpm: 166, scale: BELL_NOTE_SCALE,
  },
};

// Twelve chromatic pitch choices; always start on the original Jingle Bells
// C5 five-bell piano. Manual changes persist when switching songs.
// Octaves 4, 5 and 6 let visitors try lower or sparkling higher registers.
const BELL_PITCH_KEYS = [
  { id: 'C', semitones: 0, label: 'C' },
  { id: 'C#', semitones: 1, label: 'C♯ / D♭' },
  { id: 'D', semitones: 2, label: 'D' },
  { id: 'D#', semitones: 3, label: 'D♯ / E♭' },
  { id: 'E', semitones: 4, label: 'E' },
  { id: 'F', semitones: 5, label: 'F' },
  { id: 'F#', semitones: 6, label: 'F♯ / G♭' },
  { id: 'G', semitones: 7, label: 'G' },
  { id: 'G#', semitones: 8, label: 'G♯ / A♭' },
  { id: 'A', semitones: 9, label: 'A' },
  { id: 'A#', semitones: 10, label: 'A♯ / B♭' },
  { id: 'B', semitones: 11, label: 'B' },
];
const BELL_PITCH_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const BELL_DIATONIC_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function semitonesForKey(keyName, octave) {
  const key = BELL_PITCH_KEYS.find((entry) => entry.id === keyName) || BELL_PITCH_KEYS[0];
  return key.semitones + (Number(octave) - 5) * 12;
}

function semitonesForCarol(carolId, pitchMode, customOctave) {
  // carolId stays in the signature for compatibility with the rest of the
  // component. Pitch is no longer derived from the song being played.
  return semitonesForKey(pitchMode, customOctave);
}

function pitchLabelForBell(noteName, semitoneOffset) {
  const midi = 72 + BELL_DIATONIC_OFFSETS[noteName] + semitoneOffset;
  const name = BELL_PITCH_NAMES[((midi % 12) + 12) % 12];
  return `${name}${Math.floor(midi / 12) - 1}`;
}

function noteBankForSong(mobile, semitoneOffset) {
  const ratio = Math.pow(2, semitoneOffset / 12);
  return BELL_NOTE_SCALE.slice(0, mobile ? 5 : 7).map((note) => ({
    ...note,
    baseHz: note.hz, // WAV fallback still uses the original samples.
    hz: note.hz * ratio,
  }));
}
// ========================================================================

function isMobileBellDevice() {
  return window.innerWidth <= BELL_MOBILE_BREAKPOINT || (
    window.matchMedia('(pointer: coarse)').matches &&
    Math.min(window.innerWidth, window.innerHeight) < 650
  );
}

const BALL_PNGS = {
  pink: '/images/amj-glitter-ball-pink.png',
  lavender: '/images/amj-glitter-ball-lavender.png',
  white: '/images/amj-glitter-ball-pearl-white.png',
  ice: '/images/amj-glitter-ball-ice-blue.png',
};

// These are positioned between protected UI regions, with room for movement.
// The two groups to the left and right of center leave space around the logo.
const BELLS = [
  // Five on mobile: two on the left, three distributed across the right.
  // Desktop positions, sizes, colors, and animation delays are unchanged.
  { id: 'pink-1',     tone: 'pink',     x: 7,  mobileX: 9,  cord: 36, diameter: 74, mobile: true,  delay: -1.6 },
  { id: 'ice-1',      tone: 'ice',      x: 20, mobileX: 27, cord: 33, diameter: 65, mobile: true,  delay: -4.1 },
  { id: 'white-1',    tone: 'white',    x: 34, mobileX: 63, cord: 46, diameter: 74, mobile: true,  delay: -2.7 },
  { id: 'pink-2',     tone: 'pink',     x: 58, mobileX: 65, cord: 18, diameter: 57, mobile: false, delay: -6.4 },
  { id: 'lavender-1', tone: 'lavender', x: 68, mobileX: 78, cord: 42, diameter: 76, mobile: true,  delay: -3.2 },
  { id: 'white-2',    tone: 'white',    x: 79, mobileX: 81, cord: 22, diameter: 59, mobile: false, delay: -0.9 },
  { id: 'ice-2',      tone: 'ice',      x: 88, mobileX: 93, cord: 24, mobileCord: 105, diameter: 70, mobile: true, delay: -5.3 },
];

// The PNG tinsel waves are designed with these exact same equations.
// Three deep scallops on desktop, one graceful drape on narrow screens.
// At the far right the garland bends down to pass BELOW Translate instead
// of being clipped by a mask. The strand remains continuous to screen edge.
function garlandY(screenX, width, isMobile) {
  const p = Math.max(0, Math.min(1, screenX / Math.max(width, 1)));
  if (isMobile) {
    const wave = 14 + 108 * Math.sin(Math.PI * p) ** 2;
    const u = Math.max(0, Math.min(1, (p - 0.81) / 0.19));
    return (wave + 88 * u * u * (3 - 2 * u)) * (TINSEL_MOBILE_HEIGHT / 245);
  }
  const wave = 18 + 140 * Math.sin(3 * Math.PI * p) ** 2;
  const u = Math.max(0, Math.min(1, (p - 0.90) / 0.10));
  return (wave + 120 * u * u * (3 - 2 * u)) * (TINSEL_DESKTOP_HEIGHT / 290);
}

function measureProtectedUI() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const reserved = [];
  // These selectors come directly from the website's existing globals.css.
  document.querySelectorAll(
    '.logoContainer, .shoppingIntroLogoLink, .shoppingIntroTranslateButton, .mainExperienceTranslateButton',
  ).forEach((el) => {
    if (!el.getClientRects().length) return;
    const css = window.getComputedStyle(el);
    if (css.display === 'none' || css.visibility === 'hidden' || Number(css.opacity) < 0.02) return;
    const r = el.getBoundingClientRect();
    if (r.width < 5 || r.height < 5) return;
    reserved.push({
      left: Math.max(0, r.left - UI_CLEARANCE),
      top: Math.max(0, r.top - UI_CLEARANCE),
      right: Math.min(width, r.right + UI_CLEARANCE),
      bottom: Math.min(height, r.bottom + UI_CLEARANCE),
    });
  });
  return { width, height, reserved };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}


// Buttons, links, forms, menus, popups, headings, the logo and Translate keep
// priority. The sparkle never attaches click handlers to any decorative DOM.
const BLOCKED_TAP_TARGET = [
  'button', 'a', 'input', 'textarea', 'select', 'summary',
  '[role="button"]', '[role="link"]', '[role="dialog"]', '[role="menu"]',
  '[role="menuitem"]', '[contenteditable="true"]', '[data-button-sound]',
  '[aria-modal="true"]',
  '.logoContainer', '.shoppingIntroLogoLink',
  '.shoppingIntroTranslateButton', '.mainExperienceTranslateButton',
  '.popupWindow', '.loadingPopup', '.shoppingIntroTextCard',
].join(', ');

const BLOCKED_RECTANGLES = [
  '.logoContainer', '.shoppingIntroLogoLink',
  '.shoppingIntroTranslateButton', '.mainExperienceTranslateButton',
  '.shoppingIntroTextCard', '.shoppingIntroText',
  '.shoppingIntroEnterButton', '.hint', '.title h1', '.title p',
  '.popupWindow', '.loadingPopup', '.termText',
  '.missionGalleryWindow', '.missionImageGrid',
  '[role="dialog"]', '[aria-modal="true"]',
].join(', ');

function isTapProtected(x, y, target) {
  // Even when a full-screen snow canvas is visible, the actual interactive
  // target below it determines priority. Neither ornament nor flare catches it.
  if (target?.closest?.(BLOCKED_TAP_TARGET)) return true;
  const topElement = document.elementFromPoint(x, y);
  if (topElement?.closest?.(BLOCKED_TAP_TARGET)) return true;
  if (document.querySelector('[aria-modal="true"]')) return true;
  for (const element of document.querySelectorAll(BLOCKED_RECTANGLES)) {
    if (!element.getClientRects().length) continue;
    const cs = window.getComputedStyle(element);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.02) continue;
    const rect = element.getBoundingClientRect();
    const pad = 10;
    if (x >= rect.left - pad && x <= rect.right + pad &&
        y >= rect.top - pad && y <= rect.bottom + pad) return true;
  }
  return false;
}

// The completion controls + (once unlocked) five-song chooser are clickable.
// Find space near the last tapped bell without obscuring existing headings,
// the logo, Translate button, dialog, or the intro's Enter button.
function findSafeChorusPrompt(bellX, bellY) {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  // Leave room for five songs AND key/octave selectors in the same popup.
  // The card scrolls instead of covering existing website UI on small phones.
  const promptWidth = Math.min(286, w - 20);
  const promptHeight = Math.min(450, h - 16);
  const halfWidth = promptWidth * 0.5;
  const clampX = (v) => Math.min(w - halfWidth - 10, Math.max(halfWidth + 10, v));
  const clampY = (v) => Math.max(8, Math.min(h - promptHeight - 8, v));
  const blocked = [];
  for (const element of document.querySelectorAll(BLOCKED_RECTANGLES)) {
    if (!element.getClientRects().length) continue;
    const cs = window.getComputedStyle(element);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.02) continue;
    const rect = element.getBoundingClientRect();
    blocked.push({left: rect.left - 10, right: rect.right + 10,
      top: rect.top - 10, bottom: rect.bottom + 10});
  }
  const candidates = [
    // Prefer a centered completion panel instead of corner UI.
    [w * 0.50, h * 0.62], [w * 0.50, h * 0.76],
    [w * 0.50, h * 0.45], [w * 0.50, h * 0.55],
    [bellX, bellY + 28], [bellX, bellY - 112],
    [w * 0.25, h * 0.68], [w * 0.75, h * 0.68],
  ];
  for (const [cx, cy] of candidates) {
    const x = clampX(cx);
    const y = clampY(cy);
    const area = {left:x-halfWidth, right:x+halfWidth, top:y, bottom:y+promptHeight};
    if (!blocked.some((rect) => overlaps(area, rect))) return {x, y};
  }
  // Extremely narrow layouts: keep the prompt on-screen, clickable and compact.
  return {x: clampX(w / 2), y: clampY(h * 0.72)};
}

function makeSnowBurst(x, y, id) {
  const pieces = [];
  const mobile = isMobileBellDevice();
  const flakeCount = mobile ? BELL_TAP_MOBILE_SNOWFLAKE_COUNT : BELL_TAP_SNOWFLAKE_COUNT;
  const dotCount = mobile ? BELL_TAP_MOBILE_WHITE_SPRINKLE_COUNT : BELL_TAP_WHITE_SPRINKLE_COUNT;
  const glitterCount = mobile ? BELL_TAP_MOBILE_GLITTER_COUNT : BELL_TAP_GLITTER_COUNT;
  const total = flakeCount + dotCount + glitterCount;
  for (let i = 0; i < total; i += 1) {
    const type = i < flakeCount ? 'flake' :
      i < flakeCount + dotCount ? 'dot' : 'glint';
    const radians = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.72;
    const radius = (type === 'flake' ? 36 : 24) + Math.random() * (type === 'flake' ? 105 : 94);
    const dx = Math.cos(radians) * radius;
    const dy = Math.sin(radians) * radius * 0.72 + 28 + Math.random() * 32;
    const size = type === 'flake' ? 11 + Math.random() * 22 :
      type === 'dot' ? 2.4 + Math.random() * 5 : 6 + Math.random() * 9;
    pieces.push({
      id: `${id}-${i}`, type, size,
      endX: dx.toFixed(1), endY: dy.toFixed(1),
      midX: (dx * 0.56).toFixed(1), midY: (dy * 0.5 - 25).toFixed(1),
      spin: `${Math.round((Math.random() - 0.5) * 460)}deg`,
      delay: `${Math.round(Math.random() * 170)}ms`,
      duration: `${Math.round(BELL_TAP_SNOW_DURATION * (0.76 + Math.random() * 0.30))}ms`,
      alpha: type === 'dot' ? 0.68 + Math.random() * 0.3 : 0.7 + Math.random() * 0.3,
    });
  }
  return { id, x, y, pieces };
}

// Reliable Android / iOS bell engine: native Web Audio oscillators only.
// The previous cached PCM buffer path could fail or start late on phones, and
// if it failed the Web Audio context could remain "running" without a voice.
// These lightweight oscillators start DIRECTLY in the audio graph on a user
// gesture, as in the earlier audible implementation. No PCM buffer rendering,
// no OfflineAudioContext, and no compressor node on the touch thread.
// Phones use three partials; desktop keeps the original four-partial timbre.
const BELL_DESKTOP_PARTIALS = [
  [1,    0.74, 0.86],
  [2.01, 0.22, 0.48],
  [3.91, 0.085, 0.23],
  [5.14, 0.035, 0.15],
];
const BELL_PHONE_PARTIALS = BELL_DESKTOP_PARTIALS.slice(0, 3);

function ensureBellAudioRunning(context) {
  if (!context || context.state === 'closed') {
    return Promise.reject(new Error('Bell audio context is unavailable'));
  }
  if (context.state === 'running') return Promise.resolve(context);
  // ALWAYS request resume in the current real user gesture. Avoid a cached
  // pending promise that can remain unresolved after Android changes audio
  // focus, causing every subsequent tap to stay silent.
  try {
    return Promise.resolve(context.resume()).then(() => {
      if (context.state !== 'running') throw new Error('Bell audio did not resume');
      return context;
    });
  } catch (error) { return Promise.reject(error); }
}

function playPitchedBellNote(context, frequency, volume, startTime, durationSeconds) {
  const t = Math.max(context.currentTime + 0.004, startTime ?? 0);
  const master = context.createGain();
  master.gain.setValueAtTime(0.45 * Math.max(0, Math.min(1, volume)), t);
  master.connect(context.destination);

  const mobile = isMobileBellDevice();
  const partials = mobile ? BELL_PHONE_PARTIALS : BELL_DESKTOP_PARTIALS;
  let remaining = partials.length;
  let started = 0;
  try {
    partials.forEach(([multiple, level, ringTime]) => {
      // A quick tap always gets the full original natural ring. Autoplay may
      // shorten articulation slightly for the song's actual note lengths.
      const decay = durationSeconds == null ? ringTime :
        Math.max(0.13, Math.min(1.48, ringTime * 1.65, durationSeconds));
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency * multiple, t);
      oscillator.frequency.exponentialRampToValueAtTime(
        frequency * multiple * 0.998, t + decay);
      // 6ms soft attack and 16ms zero-crossing fade prevent speaker clicks.
      envelope.gain.setValueAtTime(0.0001, t);
      envelope.gain.exponentialRampToValueAtTime(level, t + 0.006);
      envelope.gain.exponentialRampToValueAtTime(0.0001, t + decay - 0.016);
      envelope.gain.linearRampToValueAtTime(0, t + decay);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.onended = () => {
        try { oscillator.disconnect(); envelope.disconnect(); } catch { /* done */ }
        if (--remaining === 0) {
          try { master.disconnect(); } catch { /* done */ }
        }
      };
      oscillator.start(t);
      started += 1;
      oscillator.stop(t + decay + 0.012);
    });
  } catch (error) {
    // Never leave a broken Web Audio graph silently connected. The caller
    // catches the exception and switches to the existing WAV note fallback.
    if (!started) {
      try { master.disconnect(); } catch { /* done */ }
    }
    throw error;
  }
}

// Preserve the ORIGINAL complete crystal-bell one-shot on EVERY press. It
// should ring naturally for ~0.86 s, even if a finger/key is released in 30ms.
// A held key adds a quiet continuous tone only after the hold threshold; this
// never restarts the bell's sharp attack. Two extra oscillators run only for
// keys actually held down, keeping mobile performance reasonable.
function startSustainedBellTail(context, frequency, volume) {
  const start = context.currentTime + 0.003;
  const master = context.createGain();
  const strength = Math.max(0, Math.min(1, volume));
  master.gain.setValueAtTime(0, start);
  // The held tail enters softly. setTargetAtTime transitions from the current
  // amplitude, so releasing during its attack does not produce a click.
  master.gain.setTargetAtTime(Math.max(0.0002, strength * 0.065), start + 0.012, 0.075);
  master.connect(context.destination);

  const voices = [
    [1, 0.85], [2.01, 0.15],
  ].map(([multiple, level]) => {
    const osc = context.createOscillator();
    const partialGain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency * multiple, start);
    partialGain.gain.value = level;
    osc.connect(partialGain);
    partialGain.connect(master);
    osc.start(start);
    return { osc, partialGain };
  });

  let released = false;
  let ended = 0;
  voices.forEach(({ osc }) => {
    osc.onended = () => {
      ended += 1;
      if (ended === voices.length) {
        voices.forEach(({ osc: sound, partialGain }) => {
          try { sound.disconnect(); partialGain.disconnect(); } catch { /* done */ }
        });
        master.disconnect();
      }
    };
  });

  return {
    release() {
      if (released) return;
      released = true;
      const now = Math.max(context.currentTime, start + 0.016);
      // Do not cancel the gain automation and jump to a future gain.value.
      // This release smoothly approaches silence from the actual current level.
      master.gain.setTargetAtTime(0, now, 0.048);
      voices.forEach(({ osc }) => {
        try { osc.stop(now + 0.35); } catch { /* already stopped */ }
      });
    },
  };
}

function startHeldBellVoice(context, frequency, volume) {
  // The unmodified four-partial bell strike plays at key-down and is NEVER
  // interrupted on release. This is the same one-shot used before hold notes.
  playPitchedBellNote(context, frequency, volume);

  let released = false;
  let sustaining = null;
  let holdTimer = window.setTimeout(() => {
    holdTimer = 0;
    if (!released && context.state === 'running') {
      sustaining = startSustainedBellTail(context, frequency, volume);
    }
  }, BELL_HOLD_THRESHOLD_MS);

  return {
    release() {
      if (released) return;
      released = true;
      if (holdTimer) window.clearTimeout(holdTimer);
      holdTimer = 0;
      // Stop only the optional held tail. Leave the original chime untouched.
      sustaining?.release();
    },
  };
}

// ===== SONG-SPECIFIC CHRISTMAS ACCOMPANIMENT ===============================
// Five DIFFERENT arrangements for the exact five-bell melody events already
// used by the guided piano. Do not edit the existing lead notes, rhythms,
// pitch selector, bell sample fallback, or Android-tested bell oscillator.
// Each chord change is aligned to the actual musical bar/phrase; no generic
// repeated four-chord backing and no fixed-pitch A6 'sleigh' oscillator that
// clashes with C/F/G. Sparse Web Audio tones are scheduled in the EXISTING
// 600 ms look-ahead audio loop, using the same clock as the bell melody.
// Chord voicings deliberately include passing-note-friendly extensions to
// harmonize the simplified five-note C-D-E-F-G carol adaptations.
const HOLIDAY_HARMONY = {
  C:      [48, 52, 55],     // C3 E3 G3
  Cadd9:  [48, 52, 55, 62], // C3 E3 G3 D4
  F:      [53, 57, 60],     // F3 A3 C4 (phone-audible bass)
  Fmaj7:  [53, 57, 60, 64], // F3 A3 C4 E4; soft, not dissonant on E melody
  G7:     [55, 59, 62, 65], // G3 B3 D4 F4
  G7sus4: [55, 60, 62, 65], // G3 C4 D4 F4 (for simplified D-C phrases)
  Dm7:    [50, 53, 57, 60], // D3 F3 A3 C4
  Am7:    [45, 48, 52, 55], // A2 C3 E3 G3, bridge in Deck
};

// Chords are aligned BAR FOR BAR with the already-existing fixed-bell lead.
// To resolve the final note naturally, the last Jingle / Tree bars change
// from the dominant to C within the bar. All other bars have one chord.
// Chord names are for THIS five-note adaptation, not a purported literal
// transcription of an unrelated commercial recording.
const HOLIDAY_BACKING_SCORES = {
  jingle: {
    beatsPerBar: 4, pickupBeats: 0,
    label: 'Toy-piano chords, rounded bass and delicate sleigh chimes',
    chords: [
      'C', 'C', 'Cadd9', 'C', 'F', 'Fmaj7', 'Cadd9', 'G7',
      'C', 'C', 'Cadd9', 'C', 'F', 'Fmaj7', 'G7',
      [{ chord: 'G7', beats: 1 }, { chord: 'C', beats: 3 }],
    ],
  },
  wishing: {
    beatsPerBar: 3, pickupBeats: 0,
    label: 'Bright plucked harp, a lively bass and gentle festive chimes',
    chords: ['F', 'Dm7', 'G7', 'Fmaj7', 'C', 'Fmaj7', 'Cadd9', 'G7', 'C'],
  },
  silent: {
    beatsPerBar: 3, pickupBeats: 0,
    label: 'Slow, warm organ/strings and a soft bass (no sleigh bells)',
    chords: [
      'F', 'G7', 'F', 'G7', 'G7sus4', 'C', 'F', 'F',
      'G7', 'C', 'F', 'G7', 'G7', 'C', 'F', 'G7',
      'G7', 'G7sus4', 'Cadd9', 'Dm7', 'Cadd9', 'C',
    ],
  },
  tree: {
    beatsPerBar: 3, pickupBeats: 1,
    label: 'Gentle music-box harp, waltz bass and soft strings',
    chords: [
      'Cadd9', 'C', 'Fmaj7', 'G7sus4',
      'Cadd9', 'C', 'Fmaj7', 'G7sus4',
      'C', 'G7', 'G7', 'Fmaj7',
      'Cadd9', 'C', 'Fmaj7',
      [{ chord: 'G7sus4', beats: 1 }, { chord: 'C', beats: 2 }],
    ],
  },
  deck: {
    beatsPerBar: 4, pickupBeats: 0,
    label: 'Bright brass-like chords, marching bass and light chimes',
    chords: [
      // Familiar I-IV-V-I harmonic arc beneath the original A-A-B-A form.
      // Sus4/added-9/maj7 voicings soften five-note melodic substitutions.
      'C', 'Cadd9', 'Fmaj7',
      [{ chord: 'G7sus4', beats: 2 }, { chord: 'C', beats: 2 }],
      'C', 'Cadd9', 'Fmaj7',
      [{ chord: 'G7sus4', beats: 2 }, { chord: 'C', beats: 2 }],
      'G7', 'C', 'Am7', 'G7',
      'C', 'Cadd9', 'Fmaj7',
      [{ chord: 'G7sus4', beats: 2 }, { chord: 'C', beats: 2 }],
    ],
  },
};

function backingMidiHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Voice envelopes reach zero before oscillator.stop(). No source needs an
// AudioBuffer, AudioWorklet, ScriptProcessor, external recording or compressor.
// This keeps the successful Android oscillator path completely intact.
function scheduleHolidayTone(context, frequency, at, duration, level,
                             wave = 'sine', attack = 0.012, release = 0.16) {
  const t = Math.max(context.currentTime + 0.006, at);
  const seconds = Math.max(0.06, duration);
  const rise = Math.min(attack, seconds * 0.32);
  const fall = Math.min(release, seconds * 0.58);
  const peak = Math.min(0.07, Math.max(0.0002, level));
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(Math.max(28, frequency), t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + rise);
  gain.gain.setValueAtTime(peak, Math.max(t + rise, t + seconds - fall));
  gain.gain.linearRampToValueAtTime(0, t + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(t);
  oscillator.stop(t + seconds + 0.012);
  oscillator.onended = () => {
    try { oscillator.disconnect(); gain.disconnect(); } catch { /* done */ }
  };
}

// Build events at true measure boundaries, including O Christmas Tree's
// 1-beat pickup. Explicit intra-bar cadences never shift any bell melody.
function buildHolidayBackingEvents(carolId, beatMs, totalMs) {
  const score = HOLIDAY_BACKING_SCORES[carolId];
  if (!score) return [];
  const totalBeats = totalMs / beatMs;
  const events = [];
  let barStart = score.pickupBeats;
  for (let bar = 0; bar < score.chords.length && barStart < totalBeats - 0.01; bar++) {
    const measure = score.chords[bar];
    const segments = typeof measure === 'string'
      ? [{ chord: measure, beats: score.beatsPerBar }]
      : measure;
    let inBar = 0;
    for (const segment of segments) {
      const available = Math.min(segment.beats, totalBeats - barStart - inBar);
      if (available < 0.01) break;
      events.push({
        at: (barStart + inBar) * beatMs,
        beats: available,
        chord: segment.chord,
        bar,
        inBar,
        lastBar: bar === score.chords.length - 1,
      });
      inBar += segment.beats;
    }
    barStart += score.beatsPerBar;
  }
  return events;
}

function playHolidayBackingBar(context, event, at, beatMs, pitchRatio, carolId) {
  const chord = HOLIDAY_HARMONY[event.chord];
  if (!chord) return;
  const mobile = isMobileBellDevice();
  const beat = beatMs / 1000;
  const duration = event.beats * beat;
  const bass = backingMidiHz(chord[0]) * pitchRatio;
  const root = backingMidiHz(chord[0] + 12) * pitchRatio;
  const third = backingMidiHz(chord[1] + 12) * pitchRatio;
  const fifth = backingMidiHz(chord[2] + 12) * pitchRatio;
  const color = chord.length > 3 ? backingMidiHz(chord[3] + 12) * pitchRatio : fifth;
  const softEnding = event.lastBar ? 0.78 : 1;

  // Clip each articulation to the CURRENT chord segment. Especially on
  // Jingle's last D->C, no old dominant-pad note lingers over the final C.
  const tone = (hz, withinBeats, seconds, loudness, wave, attack, release) => {
    const remaining = duration - withinBeats * beat;
    if (remaining <= 0.07) return;
    scheduleHolidayTone(context, hz, at + withinBeats * beat,
      Math.min(seconds, remaining * 0.92), loudness * softEnding,
      wave, attack, release);
  };

  if (carolId === 'jingle') {
    // Classic upbeat toy piano: pulse bass and restrained keyboard plucks.
    tone(bass, 0, Math.min(0.52, duration * 0.55), 0.042, 'sine', 0.014, 0.16);
    tone(third, 0, 0.30, 0.026, 'triangle', 0.008, 0.16);
    if (!mobile) tone(fifth, 0, 0.27, 0.011, 'sine', 0.009, 0.14);
    if (event.beats > 2.2) tone(fifth, 2, 0.27, 0.023, 'triangle', 0.008, 0.16);
    if (!event.lastBar) {
      // A tiny on-key glint, not the old fixed A6 note.
      tone(fifth * 2, mobile ? 2 : 1, 0.095, 0.007, 'sine', 0.004, 0.072);
    }
  } else if (carolId === 'wishing') {
    // Cheerful 3/4: plucked 'harp' figures C-F-G-compatible in each bar.
    tone(bass, 0, Math.min(0.54, duration * 0.47), 0.046, 'sine', 0.010, 0.17);
    tone(root, 0, 0.25, 0.017, 'triangle', 0.005, 0.12);
    if (event.beats > 1.15) tone(third, 1, 0.26, 0.027, 'sine', 0.005, 0.14);
    if (event.beats > 2.15) tone(color, 2, 0.28, 0.025, 'sine', 0.005, 0.15);
    if (!mobile && !event.lastBar && event.bar % 2 === 0) {
      tone(fifth * 2, 2.5, 0.08, 0.006, 'sine', 0.004, 0.06);
    }
  } else if (carolId === 'silent') {
    // Silent Night: legato organ-like sine + very soft string-like triangle,
    // no rhythmic sleigh chime. Repeated notes breathe; no busy arpeggios.
    tone(bass, 0, duration * 0.79, 0.027, 'sine', 0.08, 0.38);
    tone(third, 0.04, duration * 0.83, 0.025, 'sine', 0.17, 0.37);
    if (!mobile) tone(fifth, 0.08, duration * 0.80, 0.012, 'triangle', 0.23, 0.39);
  } else if (carolId === 'tree') {
    // O Christmas Tree: clear 1-2-3 waltz, music-box harp above a soft bass.
    tone(bass, 0, Math.min(0.63, duration * 0.50), 0.037, 'sine', 0.020, 0.22);
    tone(root, 0, 0.36, 0.013, 'sine', 0.008, 0.21);
    if (event.beats > 1.15) tone(third, 1, 0.32, 0.022, 'sine', 0.007, 0.19);
    if (event.beats > 2.15) tone(color, 2, 0.36, 0.020, 'sine', 0.007, 0.21);
    if (!mobile) tone(fifth, 0.06, duration * 0.80, 0.011, 'triangle', 0.12, 0.28);
  } else if (carolId === 'deck') {
    // Deck the Halls: short, bright brass-like triangle chord stabs plus a
    // measured bass march. No continuous high-pitched chimes on Android.
    tone(bass, 0, 0.35, 0.049, 'triangle', 0.015, 0.13);
    if (event.beats > 2.20) tone(bass * 1.5, 2, 0.30, 0.028, 'sine', 0.012, 0.11);
    tone(third, 0, 0.23, 0.032, 'triangle', 0.025, 0.11);
    if (!mobile) tone(fifth, 0, 0.23, 0.016, 'triangle', 0.024, 0.11);
    if (event.beats > 2.22) tone(color, 2, 0.25, 0.026, 'triangle', 0.020, 0.12);
  }
}

// Bright, quick crystalline overtones arrive WITH the final C note,
// never after it. Scheduled through Web Audio for accurate timing on phones.
// Four small sine tones keep this much lighter than loading a new sound file.
function playEndingCrystalShine(context, startTime, volume, pitchMultiplier = 1) {
  const strength = Math.max(0, Math.min(1, volume)) * 0.27;
  const chimes = [
    // C6, G6, C7, E7: a sparkling high-register major-chord flourish.
    { hz: 1046.50, offset: 0.000, level: 0.62, seconds: 0.88 },
    { hz: 1567.98, offset: 0.055, level: 0.48, seconds: 0.71 },
    { hz: 2093.00, offset: 0.110, level: 0.33, seconds: 0.55 },
    { hz: 2637.02, offset: 0.165, level: 0.19, seconds: 0.39 },
  ];
  chimes.forEach(({ hz, offset, level, seconds }) => {
    const t = startTime + offset;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(hz * pitchMultiplier, t);
    oscillator.frequency.exponentialRampToValueAtTime(hz * pitchMultiplier * 0.997, t + seconds);
    envelope.gain.setValueAtTime(0.0001, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, strength * level), t + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(t);
    oscillator.stop(t + seconds + 0.012);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  });
}

export default function JingleBellOverlay() {
  const [viewport, setViewport] = useState({ width: 0, height: 0, reserved: [] });
  const [snowBursts, setSnowBursts] = useState([]);
  const [selectedCarolId, setSelectedCarolId] = useState('jingle');
  const selectedCarolRef = useRef('jingle');
  // No automatic per-song transposition: every song starts with the original
  // Jingle Bells C5 piano. A manual key/octave choice persists across songs.
  const [pitchMode, setPitchMode] = useState('C');
  const [pitchOctave, setPitchOctave] = useState(5);
  const [allInstruments, setAllInstruments] = useState(false); // Bells-only by default; full ensemble is opt-in.
  // The five-song chooser is a reward: it does not appear until Jingle Bells has
  // been completed. It's shown INSIDE the completion popup, never constantly.
  const [songSelectorUnlocked, setSongSelectorUnlocked] = useState(false);
  const [guidedStep, setGuidedStep] = useState(0);
  const [heldBellIds, setHeldBellIds] = useState([]);
  const activeInputsRef = useRef(new Map());
  const [chorusPopup, setChorusPopup] = useState(null);
  // The completing bell is pressed BEFORE the popup exists. On Android its
  // later synthetic click may land on the newly mounted card/backdrop. Only
  // accept clicks that began with a fresh pointerdown INSIDE the popup.
  const popupPointerOriginRef = useRef(null);
  const [chorusPlaying, setChorusPlaying] = useState(false);
  const [autoplayGlowNote, setAutoplayGlowNote] = useState(null);
  const [autoplayStep, setAutoplayStep] = useState(0);
  const autoplayActiveRef = useRef(false);
  const autoplayTimersRef = useRef([]);
  const ornamentsRef = useRef([]);
  const nextBurstId = useRef(0);
  const bellNoteFallbacksRef = useRef({});
  const audioContextRef = useRef(null);
  const melodyProgressRef = useRef(0);
  const cleanUpTimers = useRef([]);

  function selectCarol(nextId) {
    if (!CHRISTMAS_CAROLS[nextId] || autoplayActiveRef.current) return;
    if (nextId !== selectedCarolRef.current) {
      activeInputsRef.current.forEach((input) => input.voice?.release());
      activeInputsRef.current.clear();
      setHeldBellIds([]);
      melodyProgressRef.current = 0;
      setGuidedStep(0);
      setAutoplayGlowNote(null);
      setAutoplayStep(0);
      selectedCarolRef.current = nextId;
      setSelectedCarolId(nextId);
      // Selecting a different song is only a selection, NOT a dismissal.
      // Keep the pitch/ensemble controls and Play button visible until the
      // visitor explicitly plays, presses Continue, or taps outside.
      setChorusPopup((previous) => previous ? {
        ...previous,
        carolId: nextId,
        hasPlayed: false,
        songChosen: true,
      } : previous);
    }
  }

  // Called directly from touch/pointerdown to unlock iOS Safari audio.
  // The completion popup uses this same AudioContext for full-chorus playback.
  function unlockAudioForGesture() {
    if (!BELL_PIANO_ENABLED) return null;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      let context = audioContextRef.current;
      if (!context || context.state === 'closed') {
        context = new AudioContextClass();
        audioContextRef.current = context;
      }
      // Called synchronously on the actual tap. iOS also reports
      // 'interrupted' when the audio session needs to be resumed.
      if (context.state === 'suspended' || context.state === 'interrupted') {
        // Request unlock immediately while the user's finger is down.
        try { context.resume()?.catch?.(() => {}); } catch { /* WAV fallback below */ }
      }
      return context;
    } catch { return null; }
  }

  function queueAutoplayTimer(callback, delay) {
    const timer = window.setTimeout(callback, Math.max(0, delay));
    autoplayTimersRef.current.push(timer);
    return timer;
  }

  // One explicit press plays the finished chorus ONCE, never automatically.
  // Every synthesized note is scheduled in the already-unlocked audio graph,
  // so iPhone background timer throttling cannot change the musical timing.
  function playCompletedChorusOnce() {
    if (!BELL_CHORUS_AUTOPLAY_ENABLED || autoplayActiveRef.current ||
        !chorusPopup) return;
    autoplayActiveRef.current = true;
    activeInputsRef.current.forEach((entry) => entry.voice?.release());
    activeInputsRef.current.clear();
    setHeldBellIds([]);
    // Hide the song selector throughout automatic playback, then restore it
    // when the final note has rung out. Keep the same safe popup position.
    const completedPrompt = { ...chorusPopup };
    popupPointerOriginRef.current = null;
    setChorusPopup(null);
    setChorusPlaying(true);
    const carolId = selectedCarolRef.current;
    const carol = CHRISTMAS_CAROLS[carolId];
    // Use the exact same manual pitch for all five guided songs and autoplay.
    // Freeze the pitch for this performance so the notes do not drift.
    const pitchRatio = Math.pow(2, semitonesForCarol(carolId, pitchMode, pitchOctave) / 12);
    const useFullEnsemble = allInstruments; // Freeze the checked option for this performance.
    setAutoplayGlowNote(carol.autoplayNotes[0]);
    setAutoplayStep(0);
    const beatMs = 60000 / carol.bpm;
    const context = unlockAudioForGesture();
    const events = [];
    let elapsed = 0;
    carol.autoplayNotes.forEach((name, index) => {
      const beats = carol.autoplayBeats[index];
      events.push({ name, index, at: elapsed, beats });
      elapsed += beats * beatMs;
    });
    // Each carol now has a hand-aligned chord map and its own voicing pattern.
    // All parts transpose with the selected pitch; unchecked still means the
    // untouched, original crystal-bell-only automatic playback.
    const backingEvents = useFullEnsemble
      ? buildHolidayBackingEvents(carolId, beatMs, elapsed) : [];

    function startPlayback(audioContext) {
      if (!autoplayActiveRef.current) return;
      const hasWebAudio = audioContext?.state === 'running';
      const startAt = hasWebAudio ? audioContext.currentTime + 0.085 : null;
      let audioCursor = 0;
      let backingCursor = 0;
      let schedulerId = null;

      const scheduleAudio = () => {
        if (!autoplayActiveRef.current || audioContext?.state !== 'running') {
          if (schedulerId) window.clearInterval(schedulerId);
          return;
        }
        // Web Audio clock provides note accuracy, while small look-ahead
        // batches avoid flooding Android with an entire 50–70-note sequence.
        const horizon = audioContext.currentTime + 0.60;
        while (audioCursor < events.length &&
               startAt + events[audioCursor].at / 1000 <= horizon) {
          const { name, index, at, beats } = events[audioCursor++];
          const note = carol.scale.find((entry) => entry.name === name);
          if (!note) continue;
          const isFinalNote = index === carol.autoplayNotes.length - 1;
          const noteTime = Math.max(audioContext.currentTime + 0.006, startAt + at / 1000);
          const durationSeconds = beats * beatMs / 1000 * 0.88;
          try {
            playPitchedBellNote(audioContext, note.hz * pitchRatio,
              BELL_PIANO_VOLUME * 0.80, noteTime, durationSeconds);
            if (isFinalNote) {
              playEndingCrystalShine(audioContext, noteTime, BELL_PIANO_VOLUME, pitchRatio);
            }
          } catch { /* The guide continues even if a device rejects audio. */ }
        }
        // Share the original 600ms look-ahead scheduler; never queue an
        // entire orchestration at once on Android. Original lead is unchanged.
        while (backingCursor < backingEvents.length &&
               startAt + backingEvents[backingCursor].at / 1000 <= horizon) {
          const backingEvent = backingEvents[backingCursor++];
          const backingAt = Math.max(audioContext.currentTime + 0.006,
            startAt + backingEvent.at / 1000);
          try {
            playHolidayBackingBar(audioContext, backingEvent, backingAt,
              beatMs, pitchRatio, carolId);
          } catch { /* Accompaniment is optional; the lead bell keeps playing. */ }
        }
        if (audioCursor === events.length &&
            backingCursor === backingEvents.length && schedulerId) {
          window.clearInterval(schedulerId);
        }
      };

      if (hasWebAudio) {
        scheduleAudio();
        if (audioCursor < events.length || backingCursor < backingEvents.length) {
          schedulerId = window.setInterval(scheduleAudio, 100);
          autoplayTimersRef.current.push(schedulerId);
        }
      }
      events.forEach(({ name, index, at }) => {
        const isFinalNote = index === carol.autoplayNotes.length - 1;
        if (!hasWebAudio) {
          // Legacy fallback only. Never play WAV over an active Web Audio
          // voice, since overlapping sources can sound like double strikes.
          queueAutoplayTimer(() => {
            const playSample = (sampleName, rate, level) => {
              const template = bellNoteFallbacksRef.current[sampleName];
              if (!template) return;
              const sound = template.cloneNode(true);
              sound.volume = Math.min(1, BELL_PIANO_VOLUME * level);
              sound.playbackRate = rate;
              sound.preservesPitch = false;
              sound.webkitPreservesPitch = false;
              sound.play()?.catch?.(() => {});
            };
            playSample(name, pitchRatio, 0.80);
            if (isFinalNote) {
              playSample('C', 2 * pitchRatio, 0.28);
              playSample('E', 2 * pitchRatio, 0.19);
              playSample('G', 2 * pitchRatio, 0.12);
            }
          }, at);
        }
        queueAutoplayTimer(() => {
          setAutoplayGlowNote(name);
          setAutoplayStep(index);
        }, at + (hasWebAudio ? 85 : 0));
      });
      queueAutoplayTimer(() => {
        if (schedulerId) window.clearInterval(schedulerId);
        autoplayActiveRef.current = false;
        setChorusPlaying(false);
        setAutoplayGlowNote(null);
        setGuidedStep(0); // Restart selected carol guide.
        // Show song AND pitch selection after each automated performance.
        // The listener may choose another key and replay without repeating
        // the guided challenge (always one playback per deliberate press).
        setSongSelectorUnlocked(true);
        popupPointerOriginRef.current = null;
        setChorusPopup({
          ...completedPrompt,
          id: ++nextBurstId.current,
          carolId,
          hasPlayed: true,
          songChosen: false,
        });
      }, elapsed + 780);
    }

    if (context?.state === 'running') {
      startPlayback(context);
    } else if (context && (context.state === 'suspended' || context.state === 'interrupted')) {
      ensureBellAudioRunning(context).then(() => startPlayback(context))
        .catch(() => startPlayback(null));
    } else {
      startPlayback(null);
    }
  }

  // Keep the 7 WAV files as fallback; Web Audio's cached PCM is primary.
  useEffect(() => {
    if (!JINGLE_BELLS_ENABLED || !BELL_PIANO_ENABLED) return undefined;
    const fallbacks = {};
    BELL_NOTE_SCALE.forEach(({ name }) => {
      const audio = new Audio(`${BELL_NOTE_WAV_BASE}${name.toLowerCase()}.wav`);
      audio.preload = 'auto'; // Preload seven small WAV fallbacks for reliable first Android touch.
      audio.volume = BELL_PIANO_VOLUME;
      fallbacks[name] = audio;
    });
    bellNoteFallbacksRef.current = fallbacks;
    return () => {
      Object.values(fallbacks).forEach((audio) => audio.pause());
      bellNoteFallbacksRef.current = {};
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!JINGLE_BELLS_ENABLED) return undefined;
    let raf = 0;
    let signature = '';
    function measure() {
      raf = 0;
      const next = measureProtectedUI();
      const nextSignature = JSON.stringify(next);
      if (nextSignature !== signature) {
        signature = nextSignature;
        setViewport(next);
      }
    }
    function scheduleMeasure() {
      if (!raf) raf = window.requestAnimationFrame(measure);
    }
    scheduleMeasure();
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    // Critical mobile optimization: don't watch the whole document for
    // mutations. The intro uses frequent React state/DOM updates, and forcing
    // layout for every change was competing with its Three.js renderer.
    // Poll protected UI geometry lightly; checks during taps remain immediate.
    const timer = window.setInterval(scheduleMeasure, 1100);
    window.addEventListener('orientationchange', scheduleMeasure, { passive: true });
    document.addEventListener('visibilitychange', scheduleMeasure);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.clearInterval(timer);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('orientationchange', scheduleMeasure);
      document.removeEventListener('visibilitychange', scheduleMeasure);
    };
  }, []);

  const { width, height, reserved } = viewport;
  const isMobile = isMobileBellDevice();
  const speed = Math.max(0.1, BELL_SWAY_SPEED);
  const currentCarol = CHRISTMAS_CAROLS[selectedCarolId];
  const pitchSemitones = semitonesForCarol(selectedCarolId, pitchMode, pitchOctave);
  // Transpose the whole piano together. The guide's physical key order stays
  // C D E F G (plus A B on desktop), even when their sounding key changes.
  const noteBank = useMemo(() => noteBankForSong(isMobile, pitchSemitones), [isMobile, pitchSemitones]);
  const activePitchLabels = noteBank.map((note) => pitchLabelForBell(note.name, pitchSemitones)).join('  ·  ');
  const guidingNote = autoplayGlowNote ??
    (currentCarol.guidedNotes[guidedStep] ?? currentCarol.guidedNotes[0]);

  // Keep the hanging PNGs entirely outside logo and Translate with extra
  // room for the +/-3 degree sway. Unlike the prior SVG mask, this does not
  // punch an abrupt hole in the horizontal tinsel strand.
  const ornaments = useMemo(() => {
    if (!width || !height) return [];
    return BELLS.filter((bell) => !isMobile || bell.mobile).map((bell, index) => {
      const note = noteBank[index]; // Same physical key, transposed sounding pitch.
      const x = width * (isMobile ? bell.mobileX : bell.x) / 100;
      const top = garlandY(x, width, isMobile);
      let cord = (isMobile ? (bell.mobileCord ?? bell.cord) : bell.cord) * (isMobile ? 0.54 : 0.76);
      const diameter = Math.round(bell.diameter * (isMobile ? 0.67 : 1) * BELL_SIZE_MULTIPLIER);
      const ballHeight = diameter * 1.18;
      const bounds = () => ({
        left: x - diameter * 0.62 - 9,
        right: x + diameter * 0.62 + 9,
        top: top + cord - 9,
        bottom: top + cord + ballHeight + (BELL_NOTE_LABELS ? 23 : 9),
      });
      // On phones, move bells BELOW the logo/Translate if needed instead of
      // deleting the entire right half of the ornament set. The strings simply
      // become a little longer, still anchored to the exact tinsel wave.
      if (isMobile) {
        for (let attempt = 0; attempt < 6; attempt += 1) {
          const collision = reserved.find((region) => overlaps(bounds(), region));
          if (!collision) break;
          cord += Math.max(1, collision.bottom + 12 - (top + cord - 9));
        }
      }
      const isClear = !reserved.some((region) => overlaps(bounds(), region));
      return { ...bell, x, top, cord, diameter, isClear, note };
    }).filter((bell) => bell.isClear);
  }, [width, height, isMobile, reserved, noteBank]);


// Photo ornaments remain behind the live UI and pointer-events: none.
// A passive pointer listener detects a *free* tap at their current on-screen
// location. Existing site clicks, controls, 3D canvas and drags are untouched.
ornamentsRef.current = ornaments;
useEffect(() => {
  if (!BELL_TAP_SPARKLE_ENABLED) return undefined;
  let pointerStart = null;

  function bellAt(x, y) {
    // Match the exact visible sprite, with a small finger-friendly allowance.
    return ornamentsRef.current.find((item) => {
      const centerY = item.top + item.cord + item.diameter * 0.56;
      const radius = Math.max(23, item.diameter * 0.65);
      return Math.hypot(x - item.x, y - centerY) < radius;
    });
  }

  function playFallbackNote(note) {
    const template = bellNoteFallbacksRef.current[note.name];
    if (!template) return null;
    try {
      const sound = template.cloneNode(true);
      sound.volume = Math.max(0, Math.min(1, BELL_PIANO_VOLUME));
      sound.playbackRate = note.hz / note.baseHz; // Match the selected key/octave.
      // Chrome normally preserves speech pitch while changing speed. Musical
      // bells must instead shift the sound's actual pitch with playbackRate.
      sound.preservesPitch = false;
      sound.webkitPreservesPitch = false;
      sound.play()?.catch?.(() => {});
      return {
        release() {
          // WAV fallback is a short one-shot. Let quick taps ring naturally:
          // immediately pausing on pointerup would make them inaudible.
        },
      };
    } catch { return null; }
  }

  function startLiveNote(note) {
    if (!BELL_PIANO_ENABLED) return null;
    const frequency = note.hz; // Already transposed by the popup selection.
    const context = unlockAudioForGesture();
    if (context && context.state !== 'closed') {
      try {
        if (context.state === 'running') {
          return BELL_HOLD_NOTES_ENABLED
            ? startHeldBellVoice(context, frequency, BELL_PIANO_VOLUME)
            : (playPitchedBellNote(context, frequency, BELL_PIANO_VOLUME), null);
        }
        // iOS Safari can unlock Web Audio asynchronously. Keep the gesture
        // alive, and if the finger was released before the context resumed,
        // ring one short bell rather than losing the tap entirely.
        let released = false;
        let sustaining = null;
        let holdTimer = 0;
        const pressedAt = Date.now();
        // Crucial Android recovery: play the WAV while this pointerdown still
        // holds user activation. A delayed HTMLAudio.play() after resume()
        // resolves can be blocked even though the bell visually lights up.
        const fallbackVoice = playFallbackNote(note);
        try {
          ensureBellAudioRunning(context).then(() => {
            if (context.state !== 'running') return;
            if (!fallbackVoice) {
              // No WAV assets available: use Web Audio when it finally runs.
              playPitchedBellNote(context, frequency, BELL_PIANO_VOLUME);
            }
            if (!BELL_HOLD_NOTES_ENABLED || released) return;
            const remainingMs = BELL_HOLD_THRESHOLD_MS - (Date.now() - pressedAt);
            const beginHold = () => {
              if (!released && context.state === 'running') {
                sustaining = startSustainedBellTail(context, frequency, BELL_PIANO_VOLUME);
              }
            };
            if (remainingMs <= 0) beginHold();
            else holdTimer = window.setTimeout(beginHold, remainingMs);
          }).catch(() => { /* The WAV strike was started on pointerdown. */ });
        } catch { /* The WAV strike was started on pointerdown. */ }
        return {
          release() {
            released = true;
            if (holdTimer) window.clearTimeout(holdTimer);
            sustaining?.release();
          },
        };
      } catch { /* Fall back to the prerecorded bell note. */ }
    }
    return playFallbackNote(note);
  }

  function updateHeldBellGlow() {
    setHeldBellIds(Array.from(new Set(
      [...activeInputsRef.current.values()].map((item) => item.bell.id),
    )));
  }

  function stopHeldInput(inputId) {
    const entry = activeInputsRef.current.get(inputId);
    if (!entry) return false;
    activeInputsRef.current.delete(inputId);
    entry.voice?.release();
    updateHeldBellGlow();
    return true;
  }

  function stopAllHeldInputs() {
    for (const entry of activeInputsRef.current.values()) entry.voice?.release();
    activeInputsRef.current.clear();
    setHeldBellIds([]);
  }

  function pressBell(inputId, bell) {
    if (autoplayActiveRef.current || activeInputsRef.current.has(inputId)) return;
    if (!BELL_MULTITOUCH_CHORDS_ENABLED && activeInputsRef.current.size) return;
    // A hanging bell is a single physical key. Multiple fingers can hold
    // DIFFERENT bells, but a second finger won't retrigger the same key.
    if ([...activeInputsRef.current.values()].some((item) => item.bell.id === bell.id)) return;

    const voice = startLiveNote(bell.note);
    activeInputsRef.current.set(inputId, { bell, voice });
    updateHeldBellGlow();

    // The guide advances once on NOTE DOWN for either selected carol.
    // Holding does not advance through repeated notes.
    const melodyComplete = registerMelodyTap(bell.note.name);
    if (melodyComplete && BELL_CHORUS_AUTOPLAY_ENABLED) {
      if (selectedCarolRef.current === 'jingle') setSongSelectorUnlocked(true);
      const promptPosition = findSafeChorusPrompt(
        bell.x, bell.top + bell.cord + bell.diameter * 1.25);
      const promptId = ++nextBurstId.current;
      popupPointerOriginRef.current = null;
      setChorusPopup({ id: promptId, carolId: selectedCarolRef.current, ...promptPosition });
      // Keep the completion choices available when another song is selected.
      // They disappear only for autoplay, Continue, or an outside tap.
      // A hard 20-second timeout previously hid the song selector while the
      // 50-note chorus was playing, especially on mobile browsers.
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = ++nextBurstId.current;
    const centerY = bell.top + bell.cord + bell.diameter * 0.56;
    setSnowBursts((old) => [...old.slice(-(BELL_TAP_MAX_SIMULTANEOUS - 1)),
      { ...makeSnowBurst(bell.x, centerY, id), completed: melodyComplete }]);
    const timeout = window.setTimeout(() => {
      setSnowBursts((old) => old.filter((burst) => burst.id !== id));
    }, BELL_TAP_SNOW_DURATION + 650);
    cleanUpTimers.current.push(timeout);
  }

  function registerMelodyTap(noteName) {
    // Each carol has its own pitch sequence. Wrong keys still ring,
    // without resetting the guide or advancing it.
    const carol = CHRISTMAS_CAROLS[selectedCarolRef.current];
    if (noteName !== carol.guidedNotes[melodyProgressRef.current]) {
      return false;
    }
    const next = melodyProgressRef.current + 1;
    if (next >= carol.guidedNotes.length) {
      melodyProgressRef.current = 0;
      setGuidedStep(0); // Replay-ready: the first E bell lights up again.
      return true;
    }
    melodyProgressRef.current = next;
    // Even repeated E/F notes advance the step and restart the guide pulse.
    setGuidedStep(next);
    return false;
  }

  function onPointerDown(event) {
    // Multiple pointer IDs are essential for real five-finger phone chords.
    if (autoplayActiveRef.current || event.button > 0) return;
    // Popup taps (including the backdrop) select/dismiss the popup, never ring
    // a bell below it. The bell listeners run on document in capture phase.
    if (event.target?.closest?.('[data-amj-completed-chorus]')) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const x = event.clientX;
    const y = event.clientY;
    const bell = bellAt(x, y);
    if (!bell || isTapProtected(x, y, event.target)) return;
    pressBell(`pointer:${event.pointerId}`, bell);
    // Only the visible musical bell area consumes the press. This prevents
    // the 3D intro/game beneath a bell from also reacting to a long hold.
    if (activeInputsRef.current.has(`pointer:${event.pointerId}`)) {
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    }
  }

  function onPointerUp(event) {
    if (stopHeldInput(`pointer:${event.pointerId}`)) {
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    }
  }

  function onPointerCancel(event) {
    stopHeldInput(`pointer:${event.pointerId}`);
  }

  function onKeyDown(event) {
    if (!BELL_KEYBOARD_CHORDS_ENABLED || autoplayActiveRef.current ||
        event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target?.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"]')) return;
    // Do not trigger keyboard bells while the song chooser is visible.
    const songChooser = document.querySelector('[data-amj-completed-chorus]');
    if (songChooser && window.getComputedStyle(songChooser).display !== 'none') return;
    if (document.querySelector('[aria-modal="true"]')) return;
    // 1–7 are optional desktop piano keys: 1 = leftmost bell, 7 = rightmost.
    const match = /^(?:Digit|Numpad)([1-7])$/.exec(event.code || '');
    if (!match) return;
    const bell = ornamentsRef.current[Number(match[1]) - 1];
    if (!bell) return;
    pressBell(`key:${event.code}`, bell);
    if (activeInputsRef.current.has(`key:${event.code}`)) event.preventDefault();
  }

  function onKeyUp(event) {
    if (stopHeldInput(`key:${event.code}`)) event.preventDefault();
  }

  function onVisibilityChange() {
    if (document.visibilityState !== 'visible') stopAllHeldInputs();
  }
  function onWindowBlur() { stopAllHeldInputs(); }

  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: false });
  document.addEventListener('pointerup', onPointerUp, { capture: true, passive: false });
  document.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true });
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onWindowBlur);
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('pointerup', onPointerUp, true);
    document.removeEventListener('pointercancel', onPointerCancel, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('keyup', onKeyUp, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('blur', onWindowBlur);
    stopAllHeldInputs();
    for (const timer of cleanUpTimers.current) window.clearTimeout(timer);
    cleanUpTimers.current.length = 0;
    for (const timer of autoplayTimersRef.current) window.clearTimeout(timer);
    autoplayTimersRef.current.length = 0;
    autoplayActiveRef.current = false;
  };
}, []);

  // Restore the scattered, independently twinkling stars from the earlier
  // Christmas rope, while keeping the new photo-textured tinsel completely
  // fixed in place. The rope and hanging-thread attachment points never drift.
  const tinselGlints = useMemo(() => {
    if (!width || !height || !TINSEL_GLITTER_ENABLED || !BELL_GLITTER_ENABLED) return [];
    const count = isMobile
      ? Math.min(8, Math.max(6, Math.floor(width / 52)))
      : Math.min(42, Math.max(12, Math.floor(width / 68)));
    const glints = [];
    for (let i = 0; i < count; i += 1) {
      const x = width * ((i + 0.37) / count);
      const y = garlandY(x, width, isMobile) + ((i % 5) - 2) * (isMobile ? 3.0 : 4.5);
      const radius = i % 6 === 0 ? 9 : i % 3 === 0 ? 6 : 4;
      const box = { left: x - radius - 7, right: x + radius + 7,
        top: y - radius - 7, bottom: y + radius + 7 };
      // Do not sparkle on top of the live logo or translation controls.
      if (reserved.some((r) => overlaps(box, r))) continue;
      glints.push({ id: i, x, y, radius, delay: -((i * 13) % 29) * 0.29,
        duration: (2.65 + (i % 5) * 0.26) / speed });
    }
    return glints;
  }, [width, height, isMobile, reserved, speed]);

  if (!JINGLE_BELLS_ENABLED) return null;

  return (
    <>
    <div
      className={styles.overlay}
      style={{ zIndex: BELL_LAYER_Z_INDEX, visibility: width ? 'visible' : 'hidden' }}
      aria-hidden="true"
      data-jingle-bell-overlay="true"
    >
      {/* Single, full-bleed tinsel PNG. No SVG clipping mask, so the rope
          never stops abruptly at the Translate button or the right edge. */}
      <img
        className={styles.tinsel}
        src={isMobile ? '/images/amj-tinsel-garland-mobile.png' : '/images/amj-tinsel-garland-desktop.png'}
        alt=""
        draggable="false"
        decoding="async"
        style={{ height: isMobile ? TINSEL_MOBILE_HEIGHT : TINSEL_DESKTOP_HEIGHT, opacity: TINSEL_OPACITY }}
      />

      {/* Matching the old rope's sparkling animation, now over the silver
          tinsel PNG. These do not modify or crop the continuous garland. */}
      {tinselGlints.map((glint) => (
        <span
          key={`tinsel-glint-${glint.id}`}
          className={`${styles.tinselGlint} ${styles.glitterStar}`}
          style={{
            left: glint.x,
            top: glint.y,
            width: glint.radius * 2,
            height: glint.radius * 2,
            '--glitter-delay': `${glint.delay}s`,
            '--glitter-duration': `${glint.duration}s`,
          }}
        />
      ))}

      {ornaments.map((bell) => (
        <div
          key={bell.id}
          className={styles.hanger}
          style={{
            left: bell.x,
            top: bell.top,
            '--bell-sway-duration': `${((bell.diameter % 3) + 6.4) / speed}s`,
            '--bell-sway-delay': `${bell.delay}s`,
          }}
        >
          <span className={styles.thread} style={{ height: bell.cord }} />
          <span className={styles.anchor} />
          <span className={styles.ball} style={{ top: bell.cord, width: bell.diameter }}>
            {BELL_GUIDED_MELODY_ENABLED && bell.note.name === guidingNote && (
              <span
                key={`guide-${bell.id}-${chorusPlaying ? `autoplay-${autoplayStep}` : `step-${guidedStep}`}`}
                className={styles.guidedBellGlow}
                aria-hidden="true"
              />
            )}
            <img className={styles.ballImage} src={BALL_PNGS[bell.tone]} alt="" draggable="false" />
            {heldBellIds.includes(bell.id) && (
              <span className={styles.heldBellGlow} aria-hidden="true" />
            )}
            {BELL_GLITTER_ENABLED && (
              <>
                {/* Same four out-of-phase flashes as the original bells. */}
                <span className={`${styles.glint} ${styles.glintOne} ${styles.glitterStar}`}
                  style={{ '--glitter-delay': `${bell.delay}s` }} />
                <span className={`${styles.glint} ${styles.glintTwo} ${styles.glitterStar}`}
                  style={{ '--glitter-delay': `${bell.delay - 1.8}s` }} />
                {/* Two animated highlights per bauble on mobile; all four on desktop. */}
                {!isMobile && <span className={`${styles.glint} ${styles.glintThree} ${styles.glitterStar}`}
                  style={{ '--glitter-delay': `${bell.delay - 0.65}s` }} />}
                {!isMobile && <span className={`${styles.glint} ${styles.glintFour} ${styles.glitterStar}`}
                  style={{ '--glitter-delay': `${bell.delay - 2.2}s` }} />}
              </>
            )}
          </span>
        </div>
      ))}
    </div>
    {typeof document !== 'undefined' && snowBursts.length > 0 && createPortal(
      <div
        className={styles.burstOverlay}
        style={{ zIndex: BELL_TAP_LAYER_Z_INDEX }}
        aria-hidden="true"
        data-amj-bell-snow-burst="true"
      >
        {snowBursts.map((burst) => (
          <div
            key={burst.id}
            className={styles.burstOrigin}
            style={{ left: burst.x, top: burst.y }}
          >
            <span className={styles.burstRing} />
            {burst.pieces.map((piece) => {
              const pieceStyle = {
                width: piece.size,
                height: piece.size,
                opacity: piece.alpha,
                '--burst-mid-x': `${piece.midX}px`,
                '--burst-mid-y': `${piece.midY}px`,
                '--burst-end-x': `${piece.endX}px`,
                '--burst-end-y': `${piece.endY}px`,
                '--burst-spin': piece.spin,
                '--burst-delay': piece.delay,
                '--burst-duration': piece.duration,
                '--burst-alpha': piece.alpha,
              };
              return piece.type === 'flake' ? (
                <img
                  key={piece.id}
                  className={`${styles.burstParticle} ${styles.burstSnowflake}`}
                  src={BELL_TAP_SNOWFLAKE_URL}
                  alt=""
                  draggable="false"
                  style={pieceStyle}
                />
              ) : (
                <span
                  key={piece.id}
                  className={`${styles.burstParticle} ${piece.type === 'dot' ? styles.burstDot : styles.burstSparkle}`}
                  style={pieceStyle}
                />
              );
            })}
          </div>
        ))}
      </div>,
      document.body,
    )}
    {/* Pitch and song selection exist ONLY here after a completed guide.
        Hide both while a song autoplays, then restore both afterward. */}
    {typeof document !== 'undefined' && chorusPopup && createPortal(
      <div
        className={styles.chorusReplayLayer}
        data-amj-completed-chorus="true"
        onPointerDownCapture={(event) => {
          // An intentional tap inside this popup must start here. The finger
          // that completed the guide started on a bell underneath, so it
          // cannot accidentally operate newly mounted popup controls.
          popupPointerOriginRef.current = {
            pointerId: event.pointerId,
            target: event.target,
          };
        }}
        onPointerCancelCapture={(event) => {
          if (popupPointerOriginRef.current?.pointerId === event.pointerId) {
            popupPointerOriginRef.current = null;
          }
        }}
        onClickCapture={(event) => {
          // Guard buttons AND the backdrop against a ghost click when the
          // final bell press causes the popup to mount mid-gesture.
          // detail===0 preserves keyboard and assistive-technology clicks.
          if (event.detail > 0 && !popupPointerOriginRef.current) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onClick={(event) => {
          // Outside dismissal requires a NEW tap that actually began on this
          // backdrop, not the release/click of the completing bell gesture.
          const beganOutside = popupPointerOriginRef.current?.target === event.currentTarget;
          if (event.target === event.currentTarget &&
              (beganOutside || event.detail === 0)) {
            setChorusPopup(null);
          }
          popupPointerOriginRef.current = null;
        }}
      >
        <div
          className={styles.chorusCompleteCard}
          style={{ left: chorusPopup.x, top: chorusPopup.y }}
          role="group"
          aria-label="Completed Christmas chorus"
        >
          <div className={styles.chorusCompleteHeading}>
            {chorusPopup.songChosen
              ? `♫ ${currentCarol.title} selected`
              : chorusPopup.hasPlayed
                ? `${currentCarol.title} finished! ✨`
                : `${currentCarol.title}! ❄️`}
          </div>
          {chorusPopup.hasPlayed && (
            <div className={styles.chorusAutoplayFinished} role="status">
              ✓ Song finished. Choose another song or pitch to hear it again!
            </div>
          )}
          <label className={styles.completedInstrumentChoice}>
            <input
              type="checkbox"
              className={styles.completedInstrumentCheckbox}
              checked={allInstruments}
              onChange={(event) => setAllInstruments(event.target.checked)}
              aria-label="All instruments during automatic playback"
            />
            <span className={styles.completedInstrumentText}>
              <strong>🎻 All instruments</strong>
              <span>{HOLIDAY_BACKING_SCORES[selectedCarolId].label}</span>
            </span>
          </label>
          <button
            type="button"
            className={styles.chorusReplayButton}
            onPointerDown={unlockAudioForGesture}
            onClick={playCompletedChorusOnce}
            disabled={chorusPlaying}
            aria-label={`Play ${currentCarol.title} automatically at ${pitchMode}${pitchOctave}${allInstruments ? ' with all instruments' : ' with solo bells'}`}
          >
            <span className={styles.chorusReplayHint}>
              {chorusPopup.songChosen
                ? '▶ Play selected song automatically'
                : chorusPopup.hasPlayed
                  ? '▶ Replay at selected pitch'
                  : '▶ Play the full chorus once'}
            </span>
          </button>
          <button
            type="button"
            className={styles.chorusContinue}
            disabled={chorusPlaying}
            onClick={() => setChorusPopup(null)}
          >
            Continue playing
          </button>
          {songSelectorUnlocked && (
            <div className={styles.completedPitchControls} role="group" aria-label="Choose the piano pitch">
              <label className={styles.completedPitchLabel} htmlFor="amj-bell-pitch-mode">
                🎼 Piano pitch
              </label>
              <div className={styles.completedPitchRow}>
                <select
                  id="amj-bell-pitch-mode"
                  className={styles.completedPitchSelect}
                  value={pitchMode}
                  onChange={(event) => {
                    activeInputsRef.current.forEach((entry) => entry.voice?.release());
                    activeInputsRef.current.clear();
                    setHeldBellIds([]);
                    setPitchMode(event.target.value);
                  }}
                  aria-label="Choose musical key for all songs and automatic playback"
                >
                  {BELL_PITCH_KEYS.map((key) => (
                    <option key={key.id} value={key.id}>{key.label} major</option>
                  ))}
                </select>
                {(
                  <select
                    className={`${styles.completedPitchSelect} ${styles.completedOctaveSelect}`}
                    value={pitchOctave}
                    onChange={(event) => {
                      activeInputsRef.current.forEach((entry) => entry.voice?.release());
                      activeInputsRef.current.clear();
                      setHeldBellIds([]);
                      setPitchOctave(Number(event.target.value));
                    }}
                    aria-label="Choose piano octave"
                  >
                    <option value={4}>Low · 4</option>
                    <option value={5}>Classic · 5</option>
                    <option value={6}>High · 6</option>
                  </select>
                )}
              </div>
              <div className={styles.completedPitchInfo} aria-live="polite">
                {`Piano: ${pitchMode}${pitchOctave} · shared by all five songs and autoplay`}
                <span className={styles.completedPitchNotes}>{activePitchLabels}</span>
              </div>
            </div>
          )}
          {songSelectorUnlocked && (
            <div className={styles.completedSongChoices} role="group" aria-label="Choose the next Christmas song">
              <div className={styles.completedSongLabel}>Choose your next song</div>
              {Object.entries(CHRISTMAS_CAROLS).map(([id, carol]) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.completedSongOption} ${selectedCarolId === id ? styles.completedSongSelected : ''}`}
                  aria-pressed={selectedCarolId === id}
                  disabled={chorusPlaying}
                  onClick={() => selectCarol(id)}
                  title={carol.title}
                  aria-label={`Select ${carol.title} for automatic or guided playing`}
                >
                  {carol.icon} {carol.shortTitle}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>,
      document.body,
    )}
    </>
  );
}
