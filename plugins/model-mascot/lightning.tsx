import type { MascotDefinition, MascotStyle } from "./mascots.js";

// Both layers share the sprite’s square. Highlights flash on the rear arcs
// before running across the shoulders from left to right.
const arcs = [
  {
    layer: "back",
    shape:
      "M76 72 89 46 94 49 84 28 93 31 82 17 82 23 58 10 78 15 76 8 98 35 90 33 99 54 92 51Z M93 29 97 17 97 24 99 22Z M54 11 35 14 37 8 16 27 16 21 6 34 9 23 10 26 21 13 20 19 41 4 39 10Z M27 76 11 69 12 73 1 51 7 53 4 34 13 43 25 32 13 48 8 42 11 57 6 55 11 65 11 62Z M10 59 2 63 5 63 3 68Z",
    core: "M83 62 90 49 96 51 87 31 95 33 80 13 81 19 70 14 M43 11 37 12 39 6 18 23 18 17 9 29 M20 39 13 45 6 38 9 55 4 53 11 69 11 66 18 70",
  },
  {
    layer: "front",
    shape:
      "M8 64 14 75 17 70 22 84 44 79 40 85 68 73 64 80 83 69 82 65 97 56 87 72 87 68 77 79 78 76 55 89 59 81 29 96 35 86 19 90 16 78 13 82Z M26 87 17 96 19 92 12 94Z",
    core: "M10 70 13.5 78 16.5 74 20.5 87 39 82.5 35.5 90 64 77 60 84 85 69 84 66 93 60",
  },
];

export function Lightning({
  mascot,
  style,
  animate,
  withHalo,
}: {
  mascot: MascotDefinition;
  style: MascotStyle;
  animate: boolean;
  withHalo: boolean;
}) {
  // Original Fast sprites already have their own lightning painted in.
  if (style === "original" || mascot.assetId === mascot.id) return null;
  // Leave the space behind the head to the halo when both modes are on.
  const visible = arcs.filter(({ layer }) => !withHalo || layer === "front");
  return (
    <>
      {visible.map(({ layer, shape, core }) => (
        <svg
          key={layer}
          aria-hidden="true"
          data-style={style}
          className={`mm-accessory mm-lightning mm-lightning-${layer}`}
          viewBox="0 0 100 100"
          strokeLinejoin="round"
        >
          {style === "chibi" ? (
            <g fill="none" strokeLinecap="round">
              <path d={core} stroke="#fff7e8" strokeWidth="7.5" />
              <path d={core} stroke="currentColor" strokeWidth="5" />
              <path d={core} stroke="#ffbf26" strokeWidth="2.9" />
              <path d={core} stroke="#fff9ce" strokeWidth="1" />
            </g>
          ) : (
            <>
              <path d={shape} stroke="#fff7e8" strokeWidth="2.3" />
              <path d={shape} fill="#ffb514" stroke="currentColor" strokeWidth="1.1" />
              <path d={core} fill="none" stroke="#fff9ce" strokeWidth="1.25" />
            </>
          )}
          {animate && (
            <path
              className="mm-current"
              d={core}
              pathLength="100"
              fill="none"
              stroke="white"
              strokeWidth="2.6"
              strokeDasharray="19 101"
            />
          )}
          {style === "chibi" && layer === "front" && (
            <path
              d="M92 53 Q93 59 98 60 Q93 61 92 67 Q91 61 86 60 Q91 59 92 53Z"
              stroke="currentColor"
              strokeWidth="1.2"
              fill="#ffdf60"
            />
          )}
        </svg>
      ))}
    </>
  );
}
