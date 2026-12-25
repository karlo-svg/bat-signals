// One drawing per case: the impostor shown on top of the thing it only sounds like.
// They are the hint. Six cover pieces sit over the drawing and are lifted one at a time.
// All drawings share one 240 x 160 frame and a fixed palette, so they read the same in light and dark.
const P = { sky: '#fdf3e3', ink: '#2a1a12', red: '#c2301c', green: '#2c7a4b', leaf: '#4f9a63', sun: '#f3c22f', sea: '#8fc6d6', wood: '#8a5a3c', tan: '#e6c79c', blue: '#3f6fa8', grey: '#9c8f86', white: '#fffaf2' };
const line = { fill: 'none', stroke: P.ink, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' };

// Two big symbols: the thing it sounds like at the back, the real thing in front.
const duo = (front, back, bg, extra, ink) => (
  <>
    <rect width="240" height="160" fill={bg} />
    <text x="166" y="116" fontSize="104" textAnchor="middle" fill={ink || P.ink}>{back}</text>
    <text x="88" y="124" fontSize="84" textAnchor="middle">{front}</text>
    {extra}
  </>
);

const ART = {
  // A bowl of chili sitting on the long thin country.
  chili: (
    <>
      <rect width="240" height="160" fill={P.sea} />
      <path d="M118 4 l10 14 -6 16 9 18 -7 18 8 20 -8 18 6 20 -9 16 3 12 -12 0 -3 -14 5 -18 -7 -18 6 -20 -8 -18 5 -18 -6 -16 4 -16 z" fill={P.leaf} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M131 30 l8 -10 8 10 8 -12 8 12" {...line} stroke={P.grey} />
      <path d="M74 84 h92 a46 40 0 0 1 -92 0 z" fill={P.white} stroke={P.ink} strokeWidth="3" />
      <ellipse cx="120" cy="84" rx="46" ry="11" fill={P.red} stroke={P.ink} strokeWidth="3" />
      <ellipse cx="104" cy="83" rx="6" ry="3.5" fill={P.wood} /><ellipse cx="124" cy="86" rx="6" ry="3.5" fill={P.wood} /><ellipse cx="140" cy="82" rx="6" ry="3.5" fill={P.wood} />
      <path d="M102 62 q-8 -9 0 -18 M120 60 q-8 -9 0 -18 M138 62 q-8 -9 0 -18" {...line} />
    </>
  ),
  // A beetle with a mop of hair and a guitar.
  beetle: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M86 70 l-30 -14 M84 92 l-34 2 M90 112 l-28 18 M154 70 l30 -14 M156 92 l34 2 M150 112 l28 18" {...line} />
      <ellipse cx="120" cy="96" rx="38" ry="46" fill={P.green} stroke={P.ink} strokeWidth="3" />
      <path d="M120 54 v88" {...line} />
      <circle cx="120" cy="46" r="20" fill={P.ink} />
      <path d="M98 44 q4 -26 22 -26 q18 0 22 26 q-10 -10 -22 -8 q-12 -2 -22 8 z" fill={P.wood} stroke={P.ink} strokeWidth="3" />
      <path d="M150 124 l52 -52" stroke={P.wood} strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="140" cy="128" rx="22" ry="16" transform="rotate(-45 140 128)" fill={P.sun} stroke={P.ink} strokeWidth="3" />
      <circle cx="140" cy="128" r="5" fill={P.ink} />
      <path d="M30 40 v-18 l12 -4 v18 M196 30 v-16" {...line} /><circle cx="26" cy="41" r="5" fill={P.ink} /><circle cx="38" cy="37" r="5" fill={P.ink} /><circle cx="192" cy="31" r="5" fill={P.ink} />
    </>
  ),
  // A dessert glass of mousse wearing antlers.
  mousse: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M96 52 l-14 -22 m6 10 l-14 -2 m20 6 l-2 -16 M144 52 l14 -22 m-6 10 l14 -2 m-20 6 l2 -16" {...line} stroke={P.wood} strokeWidth="5" />
      <path d="M84 78 q-4 -30 20 -26 q16 -18 32 0 q24 -4 20 26 z" fill={P.wood} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M80 78 h80 l-12 40 h-56 z" fill={P.white} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M120 118 v22 M96 142 h48" {...line} />
      <circle cx="108" cy="94" r="4" fill={P.ink} /><circle cx="132" cy="94" r="4" fill={P.ink} />
      <path d="M182 60 l26 -18 M196 70 a8 5 0 1 0 16 -10" {...line} />
    </>
  ),
  // A sack of flour where the middle of a flower should be.
  flour: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M120 96 v60 M120 130 q-26 -4 -30 -24 q26 0 30 24 M120 140 q26 -4 30 -24 q-26 0 -30 24" {...line} stroke={P.green} strokeWidth="5" />
      {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="120" cy="22" rx="17" ry="26" transform={`rotate(${a} 120 62)`} fill={P.sun} stroke={P.ink} strokeWidth="3" />)}
      <path d="M100 44 q20 -10 40 0 l6 40 q-26 10 -52 0 z" fill={P.tan} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M104 44 q16 8 32 0" {...line} />
      <path d="M120 58 v20 M120 64 l-7 -5 M120 64 l7 -5 M120 71 l-7 -5 M120 71 l7 -5" {...line} strokeWidth="2.5" />
      <circle cx="60" cy="130" r="3" fill={P.grey} /><circle cx="70" cy="140" r="2" fill={P.grey} /><circle cx="184" cy="136" r="3" fill={P.grey} />
    </>
  ),
  // A pie with the Greek letter cut into its crust.
  pie: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <ellipse cx="120" cy="96" rx="92" ry="50" fill={P.grey} stroke={P.ink} strokeWidth="3" />
      <ellipse cx="120" cy="88" rx="82" ry="44" fill={P.tan} stroke={P.ink} strokeWidth="3" />
      <ellipse cx="120" cy="88" rx="64" ry="33" fill={P.sun} stroke={P.ink} strokeWidth="3" strokeDasharray="6 7" />
      <path d="M90 74 h60 M104 74 v30 M136 74 v26 q0 8 8 6" stroke={P.red} strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M96 30 q-8 -9 0 -18 M120 28 q-8 -9 0 -18 M144 30 q-8 -9 0 -18" {...line} />
    </>
  ),
  // A leafy tree growing out of a little beach, parasol and all.
  beach: (
    <>
      <rect width="240" height="160" fill={P.sea} />
      <path d="M0 150 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0" {...line} stroke={P.white} />
      <ellipse cx="120" cy="134" rx="92" ry="22" fill={P.tan} stroke={P.ink} strokeWidth="3" />
      <rect x="92" y="62" width="14" height="70" fill={P.wood} stroke={P.ink} strokeWidth="3" />
      <path d="M99 70 q-52 4 -44 -30 q-4 -30 30 -24 q18 -20 36 0 q30 -4 26 26 q6 30 -48 28 z" fill={P.leaf} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M166 132 v-40" {...line} />
      <path d="M138 96 q28 -30 56 0 z" fill={P.red} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="62" cy="130" r="9" fill={P.sun} stroke={P.ink} strokeWidth="3" />
      <circle cx="208" cy="28" r="14" fill={P.sun} />
    </>
  ),
  // A clock growing in a pot of herbs.
  time: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M92 110 q-20 -30 -34 -62 M148 110 q20 -30 34 -62 M120 110 v-30" {...line} stroke={P.green} strokeWidth="4" />
      {[[72, 78], [64, 60], [82, 92], [168, 78], [176, 60], [158, 92]].map(([x, y]) => <ellipse key={x + '-' + y} cx={x} cy={y} rx="9" ry="5" fill={P.leaf} stroke={P.ink} strokeWidth="2" transform={`rotate(${x < 120 ? 35 : -35} ${x} ${y})`} />)}
      <circle cx="120" cy="52" r="34" fill={P.white} stroke={P.ink} strokeWidth="4" />
      <path d="M120 52 v-20 M120 52 l14 8" {...line} strokeWidth="4" />
      <path d="M120 22 v6 M120 76 v6 M90 52 h6 M144 52 h6" {...line} />
      <path d="M78 110 h84 l-10 44 h-64 z" fill={P.red} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M72 110 h96" {...line} strokeWidth="6" />
    </>
  ),
  // A road sign pointing right, made out of a pencil.
  write: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <rect x="112" y="70" width="12" height="86" fill={P.grey} stroke={P.ink} strokeWidth="3" />
      <path d="M34 40 h124 v44 h-124 z" fill={P.sun} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M158 40 l40 22 l-40 22 z" fill={P.tan} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M184 54 l14 8 l-14 8 z" fill={P.ink} />
      <path d="M34 40 h-14 v44 h14 z" fill={P.red} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M48 62 h84 M118 50 l14 12 l-14 12" {...line} strokeWidth="5" />
      <path d="M150 124 q14 -12 26 0 t26 0" {...line} />
    </>
  ),
  // A measuring jug filled with rubbish.
  litter: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M160 52 q40 0 34 34 q-4 22 -36 22" {...line} strokeWidth="6" />
      <path d="M74 26 h88 l-8 118 h-72 z" fill={P.white} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M78 70 h80 l-5 72 h-70 z" fill={P.tan} />
      <path d="M92 84 l14 -12 l10 10 l-8 14 z" fill={P.grey} stroke={P.ink} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="122" y="92" width="18" height="30" rx="3" fill={P.red} stroke={P.ink} strokeWidth="2.5" />
      <path d="M88 126 q14 -16 28 0 q-14 8 -28 0 z" fill={P.sun} stroke={P.ink} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M130 62 q8 -10 18 -2" {...line} strokeWidth="2.5" />
      <path d="M74 26 h88 l-8 118 h-72 z" {...line} />
      <path d="M84 50 h16 M85 74 h10 M86 98 h16 M88 122 h10" {...line} strokeWidth="2.5" />
      <circle cx="44" cy="40" r="3" fill={P.ink} /><circle cx="54" cy="62" r="3" fill={P.ink} /><path d="M40 36 l-5 -4 M58 58 l5 -4" {...line} strokeWidth="2" />
    </>
  ),
  // A deer delivering a letter with a heart on it.
  dear: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M98 44 l-16 -30 m8 14 l-16 -4 m22 8 l-2 -18 M142 44 l16 -30 m-8 14 l16 -4 m-22 8 l2 -18" {...line} stroke={P.wood} strokeWidth="5" />
      <path d="M92 50 l-22 -8 l10 20 z M148 50 l22 -8 l-10 20 z" fill={P.tan} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M90 48 q30 -16 60 0 l-10 50 q-20 14 -40 0 z" fill={P.tan} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="106" cy="64" r="4" fill={P.ink} /><circle cx="134" cy="64" r="4" fill={P.ink} />
      <ellipse cx="120" cy="92" rx="9" ry="6" fill={P.ink} />
      <rect x="70" y="100" width="100" height="52" rx="4" fill={P.white} stroke={P.ink} strokeWidth="3" />
      <path d="M70 102 l50 30 l50 -30" {...line} />
      <path d="M120 144 q-16 -10 -9 -18 q6 -5 9 3 q3 -8 9 -3 q7 8 -9 18 z" fill={P.red} />
    </>
  ),
  // A pair of jeans with a double helix running down one leg.
  jeans: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <path d="M72 14 h96 l14 138 h-50 l-12 -92 l-12 92 h-50 z" fill={P.blue} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M72 30 h96 M120 30 v30" {...line} />
      <path d="M84 30 q2 16 18 16 M156 30 q-2 16 -18 16" {...line} stroke={P.sun} strokeWidth="2.5" />
      <path d="M138 62 q22 12 0 24 q-22 12 0 24 q22 12 0 24 M160 62 q-22 12 0 24 q22 12 0 24 q-22 12 0 24" {...line} stroke={P.white} />
      <path d="M142 68 h14 M142 80 h14 M142 92 h14 M142 104 h14 M142 116 h14 M142 128 h14" {...line} stroke={P.sun} strokeWidth="2.5" />
    </>
  ),
  // ----- second batch: the real thing in front, the thing it sounds like behind it -----
  steak: duo('🥩', '🎰', '#2c7a4b', <><circle cx="40" cy="132" r="14" fill={P.red} stroke={P.white} strokeWidth="4" strokeDasharray="6 5" /><circle cx="64" cy="140" r="14" fill={P.blue} stroke={P.white} strokeWidth="4" strokeDasharray="6 5" /></>),
  wine: duo('🍷', '😭', P.sky),
  sundae: duo('🍨', '📅', P.sea),
  night: duo('🌙', '♞', '#1d2b4f', <><circle cx="30" cy="28" r="3" fill={P.sun} /><circle cx="70" cy="18" r="2" fill={P.white} /><circle cx="112" cy="34" r="2.5" fill={P.white} /></>, P.white),
  leek: (
    <>
      <rect width="240" height="160" fill={P.sea} />
      <text x="176" y="92" fontSize="92" textAnchor="middle">🚰</text>
      <path d="M176 104 q-9 16 0 22 q9 -6 0 -22 z M150 122 q-7 12 0 17 q7 -5 0 -17 z M200 126 q-7 12 0 17 q7 -5 0 -17 z" fill={P.blue} stroke={P.ink} strokeWidth="2.5" />
      <path d="M24 136 l64 -70 l18 16 l-64 70 q-16 2 -18 -16 z" fill={P.white} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M88 66 l10 -46 l14 44 l20 -40 l-6 50 l30 -24 l-26 46 l-24 -14 z" fill={P.leaf} stroke={P.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M22 140 l-8 10 M30 146 l-4 12 M38 150 l0 10" {...line} strokeWidth="2.5" />
    </>
  ),
  palette: duo('🎨', '👄', P.tan),
  flea: (
    <>
      <rect width="240" height="160" fill={P.sky} />
      <text x="182" y="100" fontSize="84" textAnchor="middle">🚪</text>
      <path d="M150 36 h64" {...line} stroke={P.green} strokeWidth="14" /><text x="182" y="41" fontSize="13" fontWeight="700" textAnchor="middle" fill={P.white}>EXIT</text>
      <path d="M22 132 q30 -70 78 -40" {...line} strokeDasharray="3 9" />
      <path d="M70 110 l-16 20 l-12 -2 M84 114 l-6 22 l-12 2 M98 110 l10 20 l12 0" {...line} />
      <ellipse cx="86" cy="94" rx="30" ry="20" transform="rotate(-18 86 94)" fill={P.wood} stroke={P.ink} strokeWidth="3" />
      <circle cx="116" cy="78" r="11" fill={P.wood} stroke={P.ink} strokeWidth="3" /><circle cx="120" cy="76" r="2.5" fill={P.ink} />
      <path d="M122 70 l10 -10 M30 88 h16 M24 100 h16 M34 112 h12" {...line} strokeWidth="2.5" />
    </>
  ),
  lynx: duo('🐱', '🔗', P.leaf, <path d="M66 50 l-10 -26 M118 50 l10 -26" {...line} strokeWidth="5" />),
  cereal: duo('🥣', '📺', P.sun),
  sole: duo('👞', '🎷', P.tan),
  sail: duo('⛵', '🏷️', P.sea),
  patients: duo('🤒', '⏳', P.sky),
  symbol: duo('⚠️', '🥁', P.tan),
  weight: duo('⚖️', '🐕', P.leaf),
  straight: duo('📏', '🌊', P.sun),
};

export default function Picture({ id, label }) {
  return (
    <svg viewBox="0 0 240 160" role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      {ART[id]}
    </svg>
  );
}
