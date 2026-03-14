"use strict";

const STATE = {
  IDLE: "idle",
  OPENED: "opened",
  NOTE_1: "note1",
  NOTE_2: "note2",
  NOTE_3: "note3",
  NOTE_4: "note4",
  FUNNY: "funny",
};

const HINTS = {
  [STATE.IDLE]: "Tap the envelope for your Eidi",
  [STATE.OPENED]: "Ooh — tap again!",
  [STATE.NOTE_1]: "That's just the beginning…",
  [STATE.NOTE_2]: "More Eidi? Tap!",
  [STATE.NOTE_3]: "One more… GO!",
  [STATE.NOTE_4]: "Tap one last time for a surprise…",
  [STATE.FUNNY]: "",
};

// Bill denominations in order of appearance
const BILLS = [
  {
    denom: 1,
    label: "ONE",
    color1: "#2d6a2d",
    color2: "#1a4a1a",
    accent: "#5aad5a",
    face: "WASHINGTON",
  },
  {
    denom: 20,
    label: "TWENTY",
    color1: "#1f5c38",
    color2: "#0e3b22",
    accent: "#44a06a",
    face: "JACKSON",
  },
  {
    denom: 50,
    label: "FIFTY",
    color1: "#1a4a6b",
    color2: "#0b2e47",
    accent: "#4a8fb5",
    face: "GRANT",
  },
  {
    denom: 100,
    label: "ONE HUNDRED",
    color1: "#1c5050",
    color2: "#0d3333",
    accent: "#3a9898",
    face: "FRANKLIN",
  },
];

let currentState = STATE.IDLE;

/* audios */

const Audio = (() => {
  let ctx = null;

  /** Lazily create / resume AudioContext (autoplay policy) */
  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  /** Simple oscillator helper */
  function osc(type, freq, gainVal, start, duration, freqEnd) {
    const c = getCtx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.connect(g);
    g.connect(c.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime + start);
    if (freqEnd)
      o.frequency.exponentialRampToValueAtTime(
        freqEnd,
        c.currentTime + start + duration,
      );
    g.gain.setValueAtTime(gainVal, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(
      0.001,
      c.currentTime + start + duration,
    );
    o.start(c.currentTime + start);
    o.stop(c.currentTime + start + duration + 0.01);
    return { o, g };
  }

  /** White-noise burst (paper rustle / swoosh) */
  function noise(gainVal, start, duration, filterFreq = 1200, Q = 1) {
    const c = getCtx();
    const buf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = c.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = filterFreq;
    flt.Q.value = Q;
    const g = c.createGain();
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    g.gain.setValueAtTime(gainVal, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(
      0.001,
      c.currentTime + start + duration,
    );
    src.start(c.currentTime + start);
    src.stop(c.currentTime + start + duration + 0.05);
  }

  /** ── MOON RISING: ethereal ascending choir pad ── */
  function moonRise() {
    try {
      const c = getCtx();
      // Three layered sine waves forming a minor chord — slow attack
      [
        [165, 0.18],
        [247, 0.13],
        [330, 0.1],
        [494, 0.07],
      ].forEach(([hz, vol], i) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.connect(g);
        g.connect(c.destination);
        o.type = "sine";
        o.frequency.value = hz;
        // Slow detune wave for richness
        o.detune.setValueAtTime(-8, c.currentTime);
        o.detune.linearRampToValueAtTime(8, c.currentTime + 3);
        g.gain.setValueAtTime(0, c.currentTime);
        g.gain.linearRampToValueAtTime(vol, c.currentTime + 1.8 + i * 0.4);
        g.gain.linearRampToValueAtTime(0, c.currentTime + 4.5);
        o.start(c.currentTime);
        o.stop(c.currentTime + 5);
      });
      // Shimmer overtone
      osc("triangle", 990, 0.04, 1.4, 2.5, 660);
      osc("triangle", 1320, 0.03, 1.8, 2.0, 880);
    } catch (e) {
      /* silent */
    }
  }

  /** ── EID MUBARAK: celebratory bell arpeggio ── */
  function eidBells() {
    try {
      // C major pentatonic bells: C5 E5 G5 A5 C6
      [523, 659, 784, 880, 1047, 1319].forEach((hz, i) => {
        const delay = i * 0.14;
        osc("sine", hz, 0.35, delay, 0.9, hz * 0.5);
        osc("triangle", hz * 2, 0.08, delay, 0.5, hz);
      });
      // Low resonant base note
      osc("sine", 131, 0.2, 0.05, 1.2);
    } catch (e) {
      /* silent */
    }
  }

  /** ── ENVELOPE APPEARS: magic shimmer whoosh ── */
  function envAppear() {
    try {
      // Descending shimmer
      [1400, 1100, 850, 650].forEach((hz, i) => {
        osc("sine", hz, 0.12, i * 0.1, 0.35, hz * 0.7);
      });
      noise(0.06, 0, 0.3, 2000, 4);
    } catch (e) {
      /* silent */
    }
  }

  /** ── ENVELOPE OPENS: paper crinkle + soft pop ── */
  function envOpen() {
    try {
      // Paper rustle (noise with rising bandpass sweep)
      noise(0.22, 0, 0.22, 800, 2);
      noise(0.16, 0.08, 0.18, 1600, 1.5);
      noise(0.1, 0.15, 0.25, 400, 3);
      // Soft pop
      osc("sine", 380, 0.28, 0.04, 0.18, 160);
      osc("sine", 520, 0.15, 0.06, 0.14, 240);
    } catch (e) {
      /* silent */
    }
  }

  function notePop(noteIndex) {
    // 0-3
    try {
      const base = [440, 550, 660, 880][noteIndex] || 440;
      const volume = [0.28, 0.32, 0.36, 0.44][noteIndex] || 0.3;
      // The "ching" ring
      osc("sine", base, volume, 0, 0.5, base * 0.6);
      osc("triangle", base * 2, volume * 0.5, 0, 0.3, base);
      osc("sine", base * 3, volume * 0.2, 0, 0.2);
      // Mechanical "click"
      noise(0.15, 0, 0.06, 3000, 8);
      // Final note gets triumphant high bell
      if (noteIndex === 3) {
        osc("sine", 1760, 0.22, 0.12, 0.6, 1047);
        osc("sine", 2093, 0.12, 0.18, 0.5, 1319);
        osc("sine", 523, 0.3, 0, 0.8);
      }
    } catch (e) {
      /* silent */
    }
  }

  /** ── FUNNY MESSAGE: cartoon "wah-wah" fail trombone ── */
  function funny() {
    try {
      // Descending wah: four notes falling
      const notes = [392, 349, 311, 261, 220];
      notes.forEach((hz, i) => {
        osc("sawtooth", hz, 0.14, i * 0.22, 0.28, hz * 0.88);
        osc("square", hz / 2, 0.06, i * 0.22, 0.28, hz * 0.44);
      });
      // Comic spring boing
      osc("sine", 800, 0.18, 0.05, 0.35, 100);
      // Sad tuba
      osc("sawtooth", 55, 0.12, 0.9, 0.6);
    } catch (e) {
      /* silent */
    }
  }

  return { moonRise, eidBells, envAppear, envOpen, notePop, funny };
})();

(function createStars() {
  const container = document.getElementById("stars-container");
  const FA_ICONS = ["fa-star", "fa-star", "fa-star", "fa-circle"];
  const COUNT = window.innerWidth < 480 ? 90 : 140;

  for (let i = 0; i < COUNT; i++) {
    const star = document.createElement("i");
    star.className = `star fa-solid ${FA_ICONS[i % FA_ICONS.length]}`;
    const x = Math.random() * 100;
    const y = Math.random() * 82;
    const size = (0.18 + Math.random() * 0.72).toFixed(2);
    const pk = (0.45 + Math.random() * 0.55).toFixed(2);
    const dur = (1.8 + Math.random() * 4.2).toFixed(1);
    const dl = (Math.random() * 9).toFixed(2);
    star.style.cssText = `left:${x}%;top:${y}%;font-size:${size}rem;--pk:${pk};--dur:${dur}s;--dl:${dl}s`;
    container.appendChild(star);
  }
})();

const moonWrap = document.getElementById("moon-wrap");

const T_MOON_RISE = 500;
const T_MOON_DONE = 4600;
const T_EID_TEXT = 5200;
const T_ENV_SCENE = 7000;

setTimeout(() => {
  moonWrap.classList.add("risen");
  Audio.moonRise();
}, T_MOON_RISE);

const eidText = document.getElementById("eid-text");

setTimeout(() => {
  eidText.classList.add("visible");
  Audio.eidBells();
}, T_EID_TEXT);

const envScene = document.getElementById("envelope-scene");
const envelope = document.getElementById("envelope");
const envHint = document.getElementById("env-hint");
const notesFan = document.getElementById("notes-fan");
const funnyCard = document.getElementById("funny-card");
const funnyText = document.getElementById("funny-text");
const resetBtn = document.getElementById("reset-btn");

setTimeout(() => {
  envScene.classList.add("visible");
  Audio.envAppear();
  // Build note placeholders now (hidden, waiting to be revealed)
  buildNotePlaceholders();
}, T_ENV_SCENE);

function buildDollarSVG({ denom, label, color1, color2, accent, face }) {
  // US bill proportions: ~336 × 140 px viewBox
  const id = `b${denom}`;
  return `
<svg viewBox="0 0 336 140" xmlns="http://www.w3.org/2000/svg" role="img"
     aria-label="US ${denom} dollar bill">
  <defs>
    <linearGradient id="${id}G" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%"  stop-color="${color1}"/>
      <stop offset="100%" stop-color="${color2}"/>
    </linearGradient>
    <linearGradient id="${id}Sh" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%"   stop-color="rgba(255,255,255,.10)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,.12)"/>
    </linearGradient>
    <filter id="${id}F">
      <feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-color="rgba(0,0,0,.5)"/>
    </filter>
  </defs>

  <!-- Base -->
  <rect x="2" y="2" width="332" height="136" rx="5" fill="url(#${id}G)" filter="url(#${id}F)"/>
  <!-- Shine -->
  <rect x="2" y="2" width="332" height="136" rx="5" fill="url(#${id}Sh)"/>

  <!-- Outer border -->
  <rect x="5"  y="5"  width="326" height="130" rx="3.5"
        fill="none" stroke="${accent}" stroke-width="1.2" opacity=".55"/>
  <!-- Inner border -->
  <rect x="10" y="10" width="316" height="120" rx="2"
        fill="none" stroke="${accent}" stroke-width=".7" opacity=".35"/>

  <!-- Left numeral -->
  <text x="18" y="52"  font-family="Georgia,serif" font-size="36" font-weight="900"
        fill="${accent}" opacity=".9">$${denom}</text>
  <text x="18" y="72" font-family="Georgia,serif" font-size="8"
        fill="${accent}" opacity=".6" letter-spacing="1">THE UNITED STATES</text>
  <text x="18" y="82" font-family="Georgia,serif" font-size="8"
        fill="${accent}" opacity=".6" letter-spacing="1">OF AMERICA</text>

  <!-- Right numeral -->
  <text x="${denom >= 100 ? 272 : denom >= 50 ? 279 : denom >= 20 ? 285 : 290}" y="52"
        font-family="Georgia,serif" font-size="36" font-weight="900"
        fill="${accent}" opacity=".9">$${denom}</text>

  <!-- Portrait oval -->
  <ellipse cx="168" cy="72" rx="36" ry="44" fill="rgba(0,0,0,.22)" stroke="${accent}" stroke-width="1" opacity=".7"/>
  <ellipse cx="168" cy="72" rx="30" ry="38" fill="rgba(0,0,0,.15)"/>
  <!-- Simplified face (geometric portrait placeholder) -->
  <!-- Head shape -->
  <ellipse cx="168" cy="66" rx="18" ry="22" fill="rgba(255,235,180,.18)"/>
  <!-- Collar/shoulders -->
  <path d="M148 96 Q155 88 168 90 Q181 88 188 96 L192 108 Q168 112 144 108 Z"
        fill="rgba(255,255,255,.12)"/>
  <!-- Eye suggestion -->
  <line x1="160" y1="64" x2="165" y2="64" stroke="${accent}" stroke-width="1.5" opacity=".5"/>
  <line x1="171" y1="64" x2="176" y2="64" stroke="${accent}" stroke-width="1.5" opacity=".5"/>
  <!-- Portrait label -->
  <text x="168" y="106" text-anchor="middle" font-family="Georgia,serif" font-size="6.5"
        fill="${accent}" opacity=".65" letter-spacing=".5">${face}</text>

  <!-- "THIS NOTE IS LEGAL TENDER" strip -->
  <text x="168" y="18" text-anchor="middle" font-family="Georgia,serif" font-size="5.5"
        fill="${accent}" opacity=".5" letter-spacing="1">FEDERAL RESERVE NOTE</text>

  <!-- Denomination text at bottom -->
  <text x="168" y="130" text-anchor="middle" font-family="Georgia,serif" font-size="9"
        font-weight="bold" fill="${accent}" opacity=".8" letter-spacing="2">
    ${label} DOLLAR${denom > 1 ? "S" : ""}
  </text>

  <!-- Serial number top-right -->
  <text x="230" y="22" font-family="monospace" font-size="5.5" fill="${accent}"
        opacity=".55" letter-spacing="1">EID ${String(Math.floor(Math.random() * 90000 + 10000)).substring(0, 4)} 2025</text>

  <!-- Security thread (vertical) -->
  <rect x="96" y="5" width="3" height="130" fill="${accent}" opacity=".08"/>

  <!-- Decorative rosette right -->
  <g transform="translate(295,70)" opacity=".4">
    <circle cx="0" cy="0" r="22" fill="none" stroke="${accent}" stroke-width="1"/>
    <circle cx="0" cy="0" r="16" fill="none" stroke="${accent}" stroke-width=".7"/>
    <circle cx="0" cy="0" r="8"  fill="none" stroke="${accent}" stroke-width=".5"/>
    <!-- Radiating lines -->
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 * Math.PI) / 180;
      return `<line x1="${Math.cos(a) * 10}" y1="${Math.sin(a) * 10}"
                    x2="${Math.cos(a) * 20}" y2="${Math.sin(a) * 20}"
                    stroke="${accent}" stroke-width=".7" opacity=".6"/>`;
    }).join("")}
  </g>

  <!-- Star watermark bottom-left -->
  <text x="34" y="118" font-family="Georgia,serif" font-size="9" fill="${accent}"
        opacity=".25">✦</text>
</svg>`;
}

/** Build 4 hidden note divs inside #notes-fan */
function buildNotePlaceholders() {
  notesFan.innerHTML = "";
  BILLS.forEach((bill, i) => {
    const card = document.createElement("div");
    card.className = "dollar-note";
    card.id = `note-${i}`;
    card.innerHTML = buildDollarSVG(bill);
    notesFan.appendChild(card);
  });
}

/** Advance state machine on each tap */
function handleEnvelopeTap() {
  switch (currentState) {
    /* ── IDLE → OPENED: open the envelope flap ── */
    case STATE.IDLE:
      currentState = STATE.OPENED;
      envelope.classList.remove("state-closed");
      envelope.classList.add("opened");
      document.getElementById("notes-fan").style.height =
        "clamp(200px,36vw,260px)";
      Audio.envOpen();
      spawnBurst(envelope, 16, ["#ffd700", "#0c6b35", "#fffde7", "#44a06a"]);
      setHint(STATE.OPENED);
      break;

    /* ── OPENED → NOTE_1 ── */
    case STATE.OPENED:
      showNote(0);
      Audio.notePop(0);
      currentState = STATE.NOTE_1;
      setHint(STATE.NOTE_1);
      break;

    /* ── NOTE_1 → NOTE_2 ── */
    case STATE.NOTE_1:
      showNote(1);
      Audio.notePop(1);
      currentState = STATE.NOTE_2;
      setHint(STATE.NOTE_2);
      break;

    /* ── NOTE_2 → NOTE_3 ── */
    case STATE.NOTE_2:
      showNote(2);
      Audio.notePop(2);
      currentState = STATE.NOTE_3;
      setHint(STATE.NOTE_3);
      break;

    /* ── NOTE_3 → NOTE_4 ── */
    case STATE.NOTE_3:
      showNote(3);
      Audio.notePop(3);
      // Big burst for the $100!
      spawnBurst(envelope, 28, [
        "#ffd700",
        "#00d2ff",
        "#ff6b6b",
        "#fff8e1",
        "#3a9898",
      ]);
      currentState = STATE.NOTE_4;
      setHint(STATE.NOTE_4);
      break;

    /* ── NOTE_4 → FUNNY ── */
    case STATE.NOTE_4:
      showFunny();
      Audio.funny();
      currentState = STATE.FUNNY;
      setHint(STATE.FUNNY);
      break;

    default:
      break;
  }
}

/** Animate one note into view */
function showNote(index) {
  const card = document.getElementById(`note-${index}`);
  if (!card) return;
  // Force layout reset then trigger transition
  card.getBoundingClientRect();
  requestAnimationFrame(() => {
    card.classList.add("show");
  });
}

/** Update hint paragraph */
function setHint(state) {
  const hint = HINTS[state] || "";
  envHint.style.opacity = hint ? ".75" : "0";
  envHint.textContent = hint;
}

/* BIND CLICK / TAP / KEYBOARD */
envelope.addEventListener("click", handleEnvelopeTap);
envelope.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    handleEnvelopeTap();
  }
});

/* RESET BUTTON */
resetBtn.addEventListener("click", () => {
  // Reset state
  currentState = STATE.IDLE;

  // Reset envelope visuals
  envelope.classList.remove("opened");
  envelope.classList.add("state-closed");

  // Hide funny card
  funnyCard.style.display = "none";
  funnyCard.classList.remove("show");

  // Remove all shown notes
  document
    .querySelectorAll(".dollar-note")
    .forEach((n) => n.classList.remove("show"));

  // Rebuild placeholders so transitions reset cleanly
  setTimeout(buildNotePlaceholders, 50);

  // Restore hint
  setHint(STATE.IDLE);
});

const FUNNY_MSGS = [
  "Eidi mil gayi... ab treat bhi tumhari trf sy 😌",
  "Itni Eidi de di... ab kya Land Cruiser bhi nikalni hai 😂",
  "Breaking news: tum ab official 'Eidi millionaire' ho 💸",
  "Agar aur click kartay tu shayad ATM bhi nikal aata 😏",
  "Itni eidi ka kya krogy btw? 😎",
  "Ab sach batao… aur Eidi chahiye ya bas? 🤭",
];

function showFunny() {
  // Hide dollar notes
  document.querySelectorAll(".dollar-note").forEach((n) => {
    n.classList.remove("show");
  });

  funnyText.textContent =
    FUNNY_MSGS[Math.floor(Math.random() * FUNNY_MSGS.length)];

  funnyCard.style.display = "flex";

  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      funnyCard.classList.add("show");
    }),
  );

  envHint.style.opacity = "0";
  envelope.classList.add("done");
}

function spawnBurst(el, count = 20, colors = ["#ffd700", "#fff", "#0c6b35"]) {
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < count; i++) {
    const dot = document.createElement("div");
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const dist = 55 + Math.random() * 85;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const size = 4 + Math.random() * 7;
    const dur = (0.45 + Math.random() * 0.4).toFixed(2);
    const color = colors[Math.floor(Math.random() * colors.length)];

    dot.className = "burst-dot";
    Object.assign(dot.style, {
      left: `${cx - size / 2}px`,
      top: `${cy - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      background: color,
      "--pd": `${dur}s`,
      opacity: "1",
      boxShadow: `0 0 6px 2px ${color}80`,
    });
    document.body.appendChild(dot);

    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        dot.style.transform = `translate(${dx}px,${dy}px) scale(.15)`;
        dot.style.opacity = "0";
      }),
    );

    setTimeout(() => dot.remove(), (parseFloat(dur) + 0.15) * 1000);
  }
}

/** Shooting star that streaks across the sky occasionally */
function shootingStar() {
  const star = document.createElement("div");
  const startX = Math.random() * 70;
  const startY = Math.random() * 40;
  const length = 80 + Math.random() * 100;
  Object.assign(star.style, {
    position: "fixed",
    left: `${startX}%`,
    top: `${startY}%`,
    width: `${length}px`,
    height: "2px",
    background:
      "linear-gradient(90deg, rgba(255,255,200,0), rgba(255,255,200,0.95) 50%, rgba(255,255,200,0))",
    borderRadius: "1px",
    transform: "rotate(-25deg)",
    opacity: "0",
    zIndex: "6",
    transition: "opacity .1s ease",
    pointerEvents: "none",
    boxShadow: "0 0 4px 1px rgba(255,255,200,.5)",
  });
  document.body.appendChild(star);
  requestAnimationFrame(() => {
    star.style.opacity = "1";
    star.style.transition = "transform .6s linear, opacity .6s ease";
    star.style.transform = `translateX(${length * 1.5}px) translateY(${length * 0.7}px) rotate(-25deg)`;
    star.style.opacity = "0";
  });
  setTimeout(() => star.remove(), 700);
}

// Schedule shooting stars at random intervals
function scheduleShootingStars() {
  const interval = 4000 + Math.random() * 8000;
  setTimeout(() => {
    shootingStar();
    scheduleShootingStars(); // recurring
  }, interval);
}

// Kick off
scheduleShootingStars();

// iOS / Android: unlock audio context on first touch anywhere
document.addEventListener(
  "touchstart",
  () => {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    c.resume().then(() => c.close());
  },
  { once: true },
);
