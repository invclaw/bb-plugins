import { DEPTH_ART, type DepthEffect, type MascotStyle, type PortraitId } from "./artwork.js";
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

function InkHalo({ sticker }: { sticker: boolean }) {
  const [x, y] = sticker ? [41, 0] : [37, -18];
  const mark = sticker ? "M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6Z" : "M0 -6 3 0 0 6 -3 0Z";

  return (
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
  );
}

function StorybookHalo() {
  return (
    <g transform="translate(50 48)">
      <circle r="44" stroke="#3b2218" strokeWidth="6.4" />
      <circle r="44" stroke="#e9b24c" strokeWidth="4.8" />
      <circle r="44" stroke="#7d4728" strokeWidth="2.4" />
      <circle
        className="mm-orbit"
        r="44"
        stroke="#fff3c4"
        strokeWidth="1.6"
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray="11 3 2 4 6 6"
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 39} -20)`} strokeLinejoin="round">
          <path
            d="M0-10 2.2-2.6 8.5 0 2.2 2.6 0 10-2.2 2.6-8.5 0-2.2-2.6Z"
            fill="#f5c65b"
            stroke="#3b2218"
            strokeWidth="1.3"
          />
          <path d="M0-5.5 1.2-1.2 4.8 0 1.2 1.2 0 5.5-1.2 1.2-4.8 0-1.2-1.2Z" fill="#fff9dc" />
        </g>
      ))}
    </g>
  );
}

function PixelHalo() {
  // Crisp stepped pixel-art halo ring and 16-bit plus-stars (no soft curves).
  const ring =
    "M-20-42 H20 V-38 H30 V-32 H36 V-24 H40 V-14 H42 V14 H40 V24 H36 V32 H30 V38 H20 V42 H-20 V38 H-30 V32 H-36 V24 H-40 V14 H-42 V-14 H-40 V-24 H-36 V-32 H-30 V-38 H-20 Z";
  return (
    <g transform="translate(50 48)" shapeRendering="crispEdges">
      <path d={ring} stroke="#2b1e42" strokeWidth="6" strokeLinejoin="miter" />
      <path d={ring} stroke="#f5c842" strokeWidth="3.6" strokeLinejoin="miter" />
      <path
        className="mm-orbit"
        d={ring}
        pathLength="100"
        stroke="#fff8c4"
        strokeWidth="1.8"
        strokeDasharray="6 4 2 4 4 9"
      />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 38} -20)`}>
          <path
            d="M-2-8 H2 V-2 H8 V2 H2 V8 H-2 V2 H-8 V-2 H-2 Z"
            fill="#ffd83b"
            stroke="#2b1e42"
            strokeWidth="1.6"
          />
          <rect x="-2" y="-2" width="4" height="4" fill="#fffde2" />
        </g>
      ))}
    </g>
  );
}

const halos = {
  manga: () => <InkHalo sticker={false} />,
  chibi: () => <InkHalo sticker />,
  tarot: () => <FramedHalo tarot />,
  "neo-chinese": () => <FramedHalo tarot={false} />,
  "retro-cel": CelHalo,
  vanillaware: StorybookHalo,
  pixel: PixelHalo,
};

function PortraitHalo({
  style,
  animate,
}: {
  style: PortraitId;
  animate: boolean;
}) {
  const Halo = halos[style];
  return (
    <svg
      className="mm-accessory mm-halo"
      data-style={style}
      data-motion={animate}
      aria-hidden="true"
      viewBox="0 0 100 100"
      fill="none"
    >
      <Halo />
    </svg>
  );
}

export function Accessories({
  lightning,
  style,
  effect,
  pluginId,
  animate,
}: {
  lightning: boolean;
  style: MascotStyle["id"];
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
      {lightning && style !== "original" && (
        <Lightning style={style} animate={animate} withHalo={halo} />
      )}
    </>
  );
}
