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

// The front arc follows the gilt divider so the miniature below stays legible.
const tarotFront = "M4 54 13 73 14 66 21 78 35 75 31 80 61 73 57 78 81 71 85 75 95 53";

function GiltBolt({ path, tarot, front }: { path: string; tarot: boolean; front: boolean }) {
  const edge = tarot ? "#2a1955" : "#14655f";
  return (
    <g fill="none" strokeLinecap="round">
      <path d={path} stroke={edge} strokeWidth="5" />
      <path d={path} stroke={tarot ? "#ffbd37" : "#eebb67"} strokeWidth="3.5" />
      <path d={path} stroke={tarot ? "#fff8c7" : "#edfffa"} strokeWidth="1.7" />
      {!front && (
        <path
          d="M8 27 10 32 15 34 10 36 8 41 6 36 1 34 6 32Z"
          fill="#ffed95"
          stroke={edge}
          strokeWidth="1.2"
        />
      )}
      {front &&
        (tarot ? (
          <path
            d="M85 66 87 73 92 75 87 77 85 84 83 77 78 75 83 73Z"
            fill="#fff2a4"
            stroke={edge}
            strokeWidth="1.3"
          />
        ) : (
          <path
            d="M58 86Q84 76 86 82Q89 89 80 90Q75 90 78 86Q80 84 82 86Q85 82 72 85Z"
            fill="#ffefbd"
            stroke={edge}
            strokeWidth="1"
          />
        ))}
    </g>
  );
}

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
  const tarot = style === "tarot";
  const visible = arcs.filter(({ layer }) => !withHalo || layer === "front");
  return (
    <>
      {visible.map(({ layer, shape, core }) => {
        const path = tarot && layer === "front" ? tarotFront : core;
        return (
          <svg
            key={layer}
            aria-hidden="true"
            data-style={style}
            className={`mm-accessory mm-lightning mm-lightning-${layer}`}
            viewBox="0 0 100 100"
            strokeLinejoin="round"
          >
            {tarot || style === "neo-chinese" ? (
              <GiltBolt path={path} tarot={tarot} front={layer === "front"} />
            ) : style === "retro-cel" ? (
              <g stroke="#392048">
                <path d={shape} fill="#fa805b" strokeWidth="1.6" />
                <path d={core} fill="none" stroke="#ffef70" strokeWidth="2.7" />
                <path d={core} fill="none" stroke="#ffffdc" strokeWidth="1" />
                {layer === "front" && (
                  <path
                    d="M92 50 94 58 99 60 94 62 92 70 90 62 85 60 90 58Z"
                    fill="#fff49b"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            ) : style === "chibi" ? (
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
                d={path}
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
        );
      })}
    </>
  );
}
