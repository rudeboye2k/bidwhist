/* Give Me Da Kitty — sleigh-art.js
 * Artwork for the Christmas flyover (see flyover.js).
 * Part of the app (js/app/*.js, loaded in order; they share one scope). */
'use strict';

// Santa's sleigh team, drawn facing right (the way it flies), so it looks the
// same on every phone (emoji face different ways on different devices).
const SLEIGH_SVG = (() => {
  const wrap = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  // A reindeer in a flying gallop. legs: 'a' | 'b' (two poses, swapped as it runs); rudolph: red nose.
  const deer = (legs, rudolph) => {
    const L = legs === 'a'
      ? { ff: 'M122 86 L138 104 L154 102', fb: 'M66 84 L46 100 L30 104', nf: 'M128 84 L148 98 L164 92', nb: 'M62 80 L40 92 L22 88', h: [[154, 102], [30, 104], [164, 92], [22, 88]] }
      : { ff: 'M122 86 L146 96 L162 90', fb: 'M66 84 L42 92 L24 88', nf: 'M128 84 L154 90 L170 82', nb: 'M62 80 L36 82 L18 76', h: [[162, 90], [24, 88], [170, 82], [18, 76]] };
    return wrap(200, 170, `
<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a06a3c"/><stop offset="1" stop-color="#6b4222"/></linearGradient>
<radialGradient id="n"><stop offset="0" stop-color="#ffb3a6"/><stop offset=".45" stop-color="#ff2b2b"/><stop offset="1" stop-color="#b30000"/></radialGradient></defs>
<g transform="translate(0,30)" stroke-linecap="round" stroke-linejoin="round">
<path d="${L.ff}" fill="none" stroke="#4e2f18" stroke-width="7"/><path d="${L.fb}" fill="none" stroke="#4e2f18" stroke-width="7"/>
<path d="M150 16 C146 4 140 -4 128 -10 M142 2 L131 -1 M136 -6 L134 -18" fill="none" stroke="#5a3a1f" stroke-width="4"/>
<ellipse cx="44" cy="62" rx="9" ry="6" fill="#f4e7d4" transform="rotate(-25 44 62)"/>
<ellipse cx="92" cy="72" rx="52" ry="23" fill="url(#f)"/>
<ellipse cx="98" cy="85" rx="34" ry="8" fill="#e0b183" opacity=".55"/>
<path d="M122 58 C134 44 144 32 152 22 L170 32 C158 44 150 58 144 76 Z" fill="url(#f)"/>
<path d="${L.nf}" fill="none" stroke="#7a4b28" stroke-width="8"/><path d="${L.nb}" fill="none" stroke="#7a4b28" stroke-width="8"/>
${L.h.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="#2b1a0e"/>`).join('')}
<path d="M112 50 C107 62 107 82 112 95" fill="none" stroke="#c8102e" stroke-width="6"/>
<rect x="104" y="67" width="9" height="9" rx="1.5" fill="none" stroke="#f2c14e" stroke-width="2.4"/>
<ellipse cx="164" cy="27" rx="18" ry="12.5" fill="#8f5d34" transform="rotate(18 164 27)"/>
<ellipse cx="181" cy="36" rx="11.5" ry="8.5" fill="#b07c4e"/>
<ellipse cx="149" cy="17" rx="9.5" ry="4.2" fill="#7a4b28" transform="rotate(-35 149 17)"/>
<ellipse cx="149" cy="17" rx="5.5" ry="2" fill="#e9b9a3" transform="rotate(-35 149 17)"/>
<path d="M158 13 C156 -1 150 -11 138 -19 M154 -1 L165 -11 M148 -9 L150 -23 M143 -14 L133 -22" fill="none" stroke="#6b4423" stroke-width="4.6"/>
<circle cx="166" cy="22" r="2.7" fill="#1d120a"/><circle cx="167" cy="21" r=".9" fill="#fff"/>
<circle cx="190.5" cy="35" r="${rudolph ? 6.2 : 4.8}" fill="${rudolph ? 'url(#n)' : '#3a2416'}"/>
<path d="M135 47 C141 57 145 65 148 74" fill="none" stroke="#c8102e" stroke-width="7"/>
<circle cx="148" cy="75" r="5.2" fill="#f2c14e" stroke="#b8862a" stroke-width="1.5"/><circle cx="141" cy="62" r="3.6" fill="#f2c14e" stroke="#b8862a" stroke-width="1.2"/>
</g>`);
  };
  const sleigh = wrap(260, 230, `
<defs><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3293c"/><stop offset="1" stop-color="#94101f"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9962e"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#c9962e"/></linearGradient></defs>
<g transform="translate(0,70)" stroke-linecap="round" stroke-linejoin="round">
<path d="M40 62 C30 30 44 -2 66 0 C88 2 96 30 92 62 Z" fill="#8b5e34"/>
<path d="M50 20 C60 26 74 26 86 18" fill="none" stroke="#6e4724" stroke-width="2"/>
<g transform="rotate(-12 57 8)"><rect x="46" y="-2" width="22" height="18" rx="2" fill="#2e8b57"/><path d="M57 -2 V16 M46 7 H68" stroke="#f2c14e" stroke-width="3"/></g>
<g transform="rotate(10 76 -6)"><rect x="67" y="-14" width="18" height="16" rx="2" fill="#3f6fd8"/><path d="M76 -14 V2 M67 -6 H85" stroke="#fff" stroke-width="2.6"/></g>
<path d="M96 64 L94 20 C94 6 104 0 118 0 C132 0 142 8 142 22 L142 64 Z" fill="#d42430"/>
<rect x="128" y="4" width="8" height="58" rx="3" fill="#fff"/>
<rect x="94" y="40" width="48" height="7" fill="#1c1c1c"/><rect x="125" y="38.5" width="11" height="10" rx="1.5" fill="none" stroke="#f2c14e" stroke-width="2.6"/>
<path d="M128 16 C142 22 156 30 170 30" fill="none" stroke="#c41e2a" stroke-width="13"/>
<circle cx="170" cy="30" r="7.2" fill="#fff"/><circle cx="178.5" cy="30" r="6.8" fill="#1f5135"/>
<circle cx="122" cy="-16" r="15" fill="#f6c9a4"/>
<path d="M106 -17 C103 8 114 23 125 23 C139 23 147 6 141 -14 C134 -6 116 -6 106 -17 Z" fill="#fff"/>
<path d="M121 -8 C127 -13 135 -13 141 -8 C135 -4 127 -4 121 -8 Z" fill="#f3f3f3" stroke="#d9d9d9" stroke-width=".8"/>
<circle cx="133" cy="-13" r="4" fill="#f4a3a3" opacity=".6"/><circle cx="137" cy="-13" r="3.6" fill="#e8958a"/>
<path d="M126 -21 Q130 -24 134 -21" fill="none" stroke="#2b1a12" stroke-width="2.2"/>
<path d="M107 -30 C106 -52 127 -60 142 -50 C150 -45 151 -37 141 -30 Z" fill="#d42430"/>
<path d="M113 -47 C99 -60 83 -58 77 -46" fill="none" stroke="#d42430" stroke-width="11"/>
<circle cx="76" cy="-43" r="7.5" fill="#fff"/>
<rect x="103" y="-34" width="41" height="10" rx="5" fill="#fff"/>
<path d="M24 64 C22 44 34 34 46 38 C54 41 56 52 60 60 L176 60 C196 60 206 46 214 34 C224 20 246 24 246 42 C246 56 232 62 226 52 C222 46 228 40 234 44 C226 70 210 124 178 126 L58 126 C36 126 26 100 24 64 Z" fill="url(#r)"/>
<path d="M46 38 C54 41 56 52 60 60 L176 60 C196 60 206 46 214 34 C224 20 246 24 246 42" fill="none" stroke="url(#g)" stroke-width="4.5"/>
<path d="M52 74 L178 74 C192 74 200 90 192 108 C188 116 180 118 172 118 L64 118 C52 118 46 100 52 74 Z" fill="#b5142a" stroke="#f2c14e" stroke-width="2.5"/>
<path d="M84 98 C94 84 112 84 118 96 C124 108 142 108 150 94" fill="none" stroke="#f2c14e" stroke-width="3"/><circle cx="84" cy="98" r="3" fill="#f2c14e"/><circle cx="150" cy="94" r="3" fill="#f2c14e"/>
<path d="M70 126 V148 M162 126 V148" stroke="#e8b84a" stroke-width="5"/>
<path d="M18 138 C10 142 12 150 22 150 L196 150 C230 150 246 132 236 116 C230 106 218 110 222 120" fill="none" stroke="url(#g)" stroke-width="6"/>
</g>`);
  return { deerA: deer('a'), deerB: deer('b'), rudolphA: deer('a', true), rudolphB: deer('b', true), sleigh };
})();
