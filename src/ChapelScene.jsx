import React from "react";

// Vitral da entrada (12/12/2026): Nossa Senhora Aparecida numa janela de capela, iluminada por trás,
// com o rio Paraíba aos pés. Desenho próprio em SVG (sem imagem baixada); só opacidade e posição se
// movem, e tudo para quando o aparelho pede "reduzir movimento". É decorativo: leitor de tela ignora.
const CX = 160, CY = 158;
const at = (r, a) => [CX + r * Math.cos(a), CY + r * Math.sin(a)].map((n) => n.toFixed(1)).join(" ");
const RINGS = [
  { from: 50, to: 86, n: 16, colors: ["#ffd978", "#f6b94a", "#ffe7a8", "#eda53a"] },
  { from: 86, to: 130, n: 16, colors: ["#7cc3f2", "#4d9be0", "#a5daf7", "#5fb0ea"] },
  { from: 130, to: 182, n: 16, colors: ["#2f74cf", "#2460b8", "#4b8fdf", "#8a3f74"] },
  { from: 182, to: 250, n: 32, colors: ["#1c4f9c", "#163f86", "#2a65b8", "#1b7a78", "#173f80", "#7a2f5d"] },
  { from: 250, to: 360, n: 32, colors: ["#12346f", "#1a4a92", "#0f2d63", "#1f5aa8", "#14606a"] },
];
const PANES = RINGS.flatMap(({ from, to, n, colors }, r) =>
  Array.from({ length: n }, (_, i) => {
    const shift = r % 2 ? Math.PI / n : 0;
    const a = (i * 2 * Math.PI) / n + shift - Math.PI / 2, b = a + (2 * Math.PI) / n;
    return { key: r + "-" + i, fill: colors[(i * 7 + r) % colors.length], d: `M${at(from, a)} L${at(to, a)} A${to} ${to} 0 0 1 ${at(to, b)} L${at(from, b)} A${from} ${from} 0 0 0 ${at(from, a)}Z` };
  }),
);
const ARCH = "M18 432V176C18 98 82 38 160 10C238 38 302 98 302 176V432Z";
const STARS = [[140, 236], [128, 284], [117, 332], [180, 236], [192, 284], [203, 332]];

export function StainedGlass() {
  return (
    <svg className="cs-glass" viewBox="0 0 320 444" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="cs-arch"><path d={ARCH} /></clipPath>
        <radialGradient id="cs-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fffbe6" /><stop offset="0.7" stopColor="#ffe08a" /><stop offset="1" stopColor="#f3b63f" /></radialGradient>
        <linearGradient id="cs-mantle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c6fd6" /><stop offset="0.55" stopColor="#1a4fae" /><stop offset="1" stopColor="#123a86" /></linearGradient>
        <linearGradient id="cs-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset="0.5" stopColor="#f5c64f" /><stop offset="1" stopColor="#d18f25" /></linearGradient>
        <linearGradient id="cs-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff8dc" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <radialGradient id="cs-shade" cx="50%" cy="38%" r="70%"><stop offset="0.45" stopColor="#081a3e" stopOpacity="0" /><stop offset="1" stopColor="#081a3e" stopOpacity="0.55" /></radialGradient>
      </defs>
      <g clipPath="url(#cs-arch)">
        <rect width="320" height="444" fill="#163f86" />
        <g stroke="#0a1c42" strokeWidth="2.2" strokeLinejoin="round">{PANES.map((p) => <path key={p.key} d={p.d} fill={p.fill} />)}</g>
        {/* Rio Paraíba do Sul, onde a imagem foi encontrada */}
        <g stroke="#0a1c42" strokeWidth="2.2">
          <path d="M0 384Q40 370 80 384T160 384T240 384T320 384V444H0Z" fill="#3fa7c9" />
          <path d="M0 402Q40 390 80 402T160 402T240 402T320 402V444H0Z" fill="#2b86b4" />
          <path d="M0 420Q40 409 80 420T160 420T240 420T320 420V444H0Z" fill="#1d6797" />
        </g>
        <rect width="320" height="444" fill="url(#cs-shade)" />
        <circle className="cs-halo" cx={CX} cy={CY} r="50" fill="url(#cs-halo)" stroke="#0a1c42" strokeWidth="2.2" />
        {/* Nuvem e lua aos pés */}
        <path d="M92 388C84 372 104 362 114 372C122 358 144 360 150 370C160 360 180 362 186 372C200 360 226 368 228 388Z" fill="#f3f7ff" stroke="#0a1c42" strokeWidth="2.2" />
        <path d="M104 366C124 388 196 388 216 366C206 400 114 400 104 366Z" fill="url(#cs-gold)" stroke="#0a1c42" strokeWidth="2" />
        {/* Túnica e manto */}
        <path d="M160 178C149 200 138 290 133 376H187C182 290 171 200 160 178Z" fill="#7a4327" stroke="#0a1c42" strokeWidth="2" />
        <path d="M151 250H169M147 290H173M143 332H177" stroke="#f5c64f" strokeWidth="2" opacity="0.8" />
        <path d="M160 122C137 122 130 140 130 158C127 206 100 310 82 372C98 382 120 384 137 380C139 300 148 218 160 186C172 218 181 300 183 380C200 384 222 382 238 372C220 310 193 206 190 158C190 140 183 122 160 122Z" fill="url(#cs-mantle)" stroke="#0a1c42" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M137 379C139 300 148 218 160 186C172 218 181 300 183 379" fill="none" stroke="url(#cs-gold)" strokeWidth="4" strokeLinejoin="round" />
        <path d="M84 371C100 380 120 382 137 379M236 371C220 380 200 382 183 379" fill="none" stroke="url(#cs-gold)" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M132 196C126 250 112 320 104 374M188 196C194 250 208 320 216 374" fill="none" stroke="#0a1c42" strokeWidth="1.6" opacity="0.55" />
        {STARS.map(([x, y]) => <path key={x + "-" + y} d={`M${x} ${y - 6}L${x + 1.8} ${y - 1.8}L${x + 6} ${y}L${x + 1.8} ${y + 1.8}L${x} ${y + 6}L${x - 1.8} ${y + 1.8}L${x - 6} ${y}L${x - 1.8} ${y - 1.8}Z`} fill="#ffe39a" />)}
        {/* Rosto, sem feições, e mãos postas */}
        <ellipse cx="160" cy="152" rx="14.5" ry="18.5" fill="#6b3a22" stroke="#0a1c42" strokeWidth="1.8" />
        <path d="M160 190C154 200 151 210 152 222C156 226 164 226 168 222C169 210 166 200 160 190Z" fill="#8a5232" stroke="#0a1c42" strokeWidth="1.8" />
        <path d="M160 192V224" stroke="#0a1c42" strokeWidth="1.2" opacity="0.6" />
        {/* Coroa */}
        <path d="M137 130C134 112 142 100 160 96C178 100 186 112 183 130C168 124 152 124 137 130Z" fill="url(#cs-gold)" stroke="#0a1c42" strokeWidth="2" strokeLinejoin="round" />
        <path d="M149 126C147 112 152 103 160 97C168 103 173 112 171 126" fill="none" stroke="#0a1c42" strokeWidth="1.4" opacity="0.65" />
        <path d="M137 130C152 124 168 124 183 130" fill="none" stroke="#fff3c4" strokeWidth="3" />
        <circle cx="160" cy="118" r="3.4" fill="#d6374f" /><circle cx="146" cy="121" r="2.4" fill="#4d9be0" /><circle cx="174" cy="121" r="2.4" fill="#4d9be0" />
        <path d="M160 96V78M153 84H167" stroke="url(#cs-gold)" strokeWidth="4" strokeLinecap="round" /><path d="M160 96V78" stroke="#ffe39a" strokeWidth="3.4" strokeLinecap="round" />
        <rect className="cs-sweep" x="-160" y="0" width="150" height="444" fill="url(#cs-sweep)" />
      </g>
      <path d={ARCH} fill="none" stroke="#0b1f45" strokeWidth="12" strokeLinejoin="round" />
      <path d={ARCH} fill="none" stroke="#d9b35c" strokeWidth="2.5" strokeLinejoin="round" transform="translate(160 226) scale(1.03 1.02) translate(-160 -226)" />
    </svg>
  );
}

// Poeira dourada na luz: posições fixas para não mudar a cada toque.
const MOTES = Array.from({ length: 14 }, (_, i) => ({ left: (i * 37 + 11) % 96 + 2 + "%", top: (i * 53 + 20) % 88 + "%", animationDuration: 9 + (i % 5) * 2.5 + "s", animationDelay: -(i * 1.7) + "s", scale: 0.6 + (i % 4) * 0.25 }));

// window=false: só a luz e a poeira (tela da senha).
export default function ChapelScene({ window: glass = true, verse, source }) {
  return (
    <div className={"cs" + (glass ? "" : " soft")}>
      <div className="cs-light" aria-hidden="true"><i /><i /><i /></div>
      <div className="cs-motes" aria-hidden="true">{MOTES.map((style, i) => <i key={i} style={style} />)}</div>
      {glass && <div className="cs-window"><StainedGlass /></div>}
      {verse && <p className="cs-verse">“{verse}” <small>{source}</small></p>}
    </div>
  );
}
