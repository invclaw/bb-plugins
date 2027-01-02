import { DEPTH_ART, type DepthEffect, type MascotDefinition, type MascotStyle } from "./mascots.js";
import { Lightning } from "./lightning.js";

function FramedHalo({ tarot }: { tarot: boolean }) {
  const rim = tarot ? "#2a1e3c" : "#755025";
  const enamel = tarot ? "#20265b" : "#298e86";
  return (
    <g transform="translate(50 48)">
      <circle r="44" stroke={rim} strokeWidth="7" />
      <circle r="44" stroke="#f6cd77" strokeWidth="5.6" />
      <circle r="44" stroke={enamel} strokeWidth="3.5" />
      <circle
        className="mm-orbit"
        r="44"
        stroke={tarot ? "#fff1af" : "#b1fff1"}
        strokeWidth="1.6"
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray={tarot ? "1 3 1 3 5 3 1 8" : "15 2 3 5"}
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(${side} 1) translate(38 -22)`} strokeLinejoin="round">
          {tarot ? (
            <>
              <path
                d="M0-10 2-3 6-6 4-2 9 0 4 2 6 6 2 3 0 10-2 3-6 6-4 2-9 0-4-2-6-6-2-3Z"
                fill="#ffcc55"
                stroke={rim}
                strokeWidth="1.3"
              />
              <path d="M0-6 1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#fffde9" />
            </>
          ) : (
            <g stroke={rim} strokeWidth="1.2">
              <path d="M-10 5Q-8 1-5 1C-9-8 3-9 4-3C12-4 12 5 5 5Z" fill="#fff6da" />
              <path
                d="M-6 3H4Q9 3 7 0Q6-1 4 0C3-6-4-5-2-1Q0 1 1-1"
                stroke={enamel}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

function CelHalo() {
  return (
    <g transform="translate(50 48)" stroke="#392048">
      <circle r="44" strokeWidth="6" />
      <circle r="44" stroke="#f094b7" strokeWidth="4" />
      <circle r="45" stroke="#fff19c" strokeWidth="2" />
      <circle
        className="mm-orbit"
        r="44"
        pathLength="100"
        stroke="#fffde5"
        strokeWidth="3"
        strokeDasharray="7 1 1 1 2 13"
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 40} -18)`} strokeLinejoin="round">
          <path d="M0-11 2-2 8 0 2 2 0 11-2 2-8 0-2-2Z" fill="#ffdb5a" strokeWidth="1.4" />
          <path d="M0-6 1-1 5 0 1 1 0 6-1 1-5 0-1-1Z" fill="#fffde5" stroke="none" />
        </g>
      ))}
    </g>
  );
}

function PortraitHalo({
  style,
  animate,
}: {
  style: Exclude<MascotStyle, "original">;
  animate: boolean;
}) {
  const sticker = style === "chibi";
  const [x, y] = sticker ? [41, 0] : [37, -18];
  const mark = sticker ? "M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6Z" : "M0 -6 3 0 0 6 -3 0Z";

  return (
    <svg
      className="mm-accessory mm-halo"
      data-style={style}
      data-motion={animate}
      aria-hidden="true"
      viewBox="0 0 100 100"
      fill="none"
    >
      {style === "retro-cel" ? (
        <CelHalo />
      ) : style === "tarot" || style === "neo-chinese" ? (
        <FramedHalo tarot={style === "tarot"} />
      ) : (
        <g transform="translate(50 47)">
          <circle r="41" stroke="#fff7e8" strokeWidth={sticker ? 10 : 7} />
          <circle r="41" stroke="currentColor" strokeWidth={sticker ? 8 : 5.5} />
          <circle r="41" stroke="#ffbf26" strokeWidth={sticker ? 5.5 : 3.6} />
          {!sticker && <circle r="36" stroke="currentColor" strokeWidth="1" />}
          <circle
            className="mm-orbit"
            r="41"
            stroke="#fff9ce"
            strokeWidth={sticker ? 3 : 1.6}
            strokeLinecap={sticker ? "round" : "butt"}
            pathLength="100"
            strokeDasharray={sticker ? "5 4 1 15" : "10 1 1 1 1 11"}
          />
          {[-1, 1].map((side) => (
            <g key={side} transform={`translate(${side * x} ${y})`} strokeLinejoin="round">
              <path d={mark} stroke="#fff7e8" strokeWidth="4" />
              <path d={mark} fill="#ffcb36" stroke="currentColor" strokeWidth="1.4" />
              <path d="M0 -2.6 1 0 0 2.6 -1 0Z" fill="#fff" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export function Accessories({
  mascot,
  style,
  effect,
  pluginId,
  animate,
}: {
  mascot: MascotDefinition;
  style: MascotStyle;
  effect: DepthEffect;
  pluginId: string;
  animate: boolean;
}) {
  const halo = effect === "persistent" && style !== "original";
  const src =
    effect && !halo
      ? `/api/v1/plugins/${encodeURIComponent(pluginId)}/http/assets/${DEPTH_ART[effect]}`
      : null;
  return (
    <>
      {halo && <PortraitHalo style={style} animate={animate} />}
      {src && (
        <span aria-hidden="true" className={`mm-depth mm-${effect}`} data-motion={animate}>
          <img src={src} alt="" draggable={false} />
          {effect === "ultra" && <img src={src} alt="" draggable={false} />}
        </span>
      )}
      <Lightning mascot={mascot} style={style} animate={animate} withHalo={halo} />
    </>
  );
}
