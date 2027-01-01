import { DEPTH_ART, type DepthEffect, type MascotDefinition, type MascotStyle } from "./mascots.js";
import { Lightning } from "./lightning.js";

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
