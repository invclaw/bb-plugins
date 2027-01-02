import type { MascotDefinition, MascotStyle } from "./mascots.js";

// Geometry lives in the portrait's 100 × 100 square. The highlight follows
// the same path as the still core, including breaks between separate bolts.
const wrap = {
  back: {
    shape:
      "M76 72 89 46 94 49 84 28 93 31 82 17 82 23 58 10 78 15 76 8 98 35 90 33 99 54 92 51Z M93 29 97 17 97 24 99 22Z M54 11 35 14 37 8 16 27 16 21 6 34 9 23 10 26 21 13 20 19 41 4 39 10Z M27 76 11 69 12 73 1 51 7 53 4 34 13 43 25 32 13 48 8 42 11 57 6 55 11 65 11 62Z M10 59 2 63 5 63 3 68Z",
    core: "M83 62 90 49 96 51 87 31 95 33 80 13 81 19 70 14 M43 11 37 12 39 6 18 23 18 17 9 29 M20 39 13 45 6 38 9 55 4 53 11 69 11 66 18 70",
  },
  front: {
    shape:
      "M8 64 14 75 17 70 22 84 44 79 40 85 68 73 64 80 83 69 82 65 97 56 87 72 87 68 77 79 78 76 55 89 59 81 29 96 35 86 19 90 16 78 13 82Z M26 87 17 96 19 92 12 94Z",
    core: "M10 70 13.5 78 16.5 74 20.5 87 39 82.5 35.5 90 64 77 60 84 85 69 84 66 93 60",
  },
};

// Stagger the two flashes along the flying hair. Keep the neckline open
// even with the halo replacing the rear sparks.
const cel = {
  back: {
    shape: "M34 9 10 24 16 25 2 46 26 21 19 21Z M96 63 81 80 87 78 80 91 98 73 91 74Z",
    core: "M29 13 15 23 20 23 7 39 M94 68 86 77 92 76 85 85",
  },
  front: {
    shape: "M25 36 2 66 12 63 4 86 26 54 17 56Z M98 9 81 30 90 28 85 52 99 22 92 24Z",
    core: "M22 42 7 63 16 60 8 79 M96 14 85 28 93 26 87 45",
  },
};

// Paired gold bolts follow the medallion edges, clear of the relief and
// entirely inside the floating header's shorter crop.
const tarot = {
  back: {
    shape: "M32 7 18 17 18 11 8 29 21 19 21 24Z M68 7 82 17 82 11 92 29 79 19 79 24Z",
    core: "M28 11 19.5 20 19.5 15 12 26 M72 11 80.5 20 80.5 15 88 26",
  },
  front: {
    shape: "M12 27 1 55 9 51 6 66 16 42 7 47 14 32Z M88 27 99 55 91 51 94 66 84 42 93 47 86 32Z",
    core: "M12 32 4 51 12 47 8 59 M88 32 96 51 88 47 92 59",
  },
};

const bolts = {
  manga: wrap,
  chibi: wrap,
  "neo-chinese": wrap,
  "retro-cel": cel,
  tarot,
};

function JadeBolt({ path, front }: { path: string; front: boolean }) {
  const edge = "#14655f";
  return (
    <g fill="none" strokeLinecap="round">
      <path d={path} stroke={edge} strokeWidth="5" />
      <path d={path} stroke="#eebb67" strokeWidth="3.5" />
      <path d={path} stroke="#edfffa" strokeWidth="1.7" />
      {front ? (
        <path
          d="M58 86Q84 76 86 82Q89 89 80 90Q75 90 78 86Q80 84 82 86Q85 82 72 85Z"
          fill="#ffefbd"
          stroke={edge}
          strokeWidth="1"
        />
      ) : (
        <path
          d="M8 27 10 32 15 34 10 36 8 41 6 36 1 34 6 32Z"
          fill="#ffed95"
          stroke={edge}
          strokeWidth="1.2"
        />
      )}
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
  const layers = withHalo ? (["front"] as const) : (["back", "front"] as const);
  return (
    <>
      {layers.map((layer) => {
        const { shape, core } = bolts[style][layer];
        return (
          <svg
            key={layer}
            aria-hidden="true"
            data-style={style}
            className={`mm-accessory mm-lightning mm-lightning-${layer}`}
            viewBox="0 0 100 100"
            strokeLinejoin="round"
          >
            {style === "neo-chinese" ? (
              <JadeBolt path={core} front={layer === "front"} />
            ) : style === "tarot" ? (
              <g stroke="#2a1955" strokeWidth="1.2">
                <path d={shape} fill="#ffbd37" />
                <path d={core} fill="none" stroke="#fff7c1" strokeWidth="1.3" />
                {layer === "back" && (
                  <path
                    d="M11 19 13 25 18 27 13 29 11 35 9 29 4 27 9 25Z M89 19 91 25 96 27 91 29 89 35 87 29 82 27 87 25Z"
                    fill="#fff2a4"
                  />
                )}
              </g>
            ) : style === "retro-cel" ? (
              <g stroke="#392048">
                <path d={shape} fill="#fa805b" strokeWidth="1.6" />
                <path d={core} fill="none" stroke="#ffef70" strokeWidth="2.7" />
                <path d={core} fill="none" stroke="#ffffdc" strokeWidth="1" />
                <path
                  d={layer === "back"
                    ? "M10 32 11.5 38 17 40 11.5 42 10 48 8.5 42 3 40 8.5 38Z"
                    : "M92 51 93.5 58 99 60 93.5 62 92 69 90.5 62 85 60 90.5 58Z"}
                  fill="#fff49b"
                  strokeWidth="1.2"
                />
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
        );
      })}
    </>
  );
}
