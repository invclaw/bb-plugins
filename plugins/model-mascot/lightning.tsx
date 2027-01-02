import type { PortraitId } from "./artwork.js";

// Geometry lives in the portrait's 100 × 100 square. The highlight follows
// the same path as the still core, including breaks between separate bolts.
const manga = {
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

// The little sticker has its own red bursts. Add short impact marks behind
// the hair and keep both yellow flashes outside the hands and props.
const impact = "M4 28 12 33 M12 19 17 27 M88 19 84 27 M96 28 89 32";
const chibi = {
  back: { shape: impact, core: impact },
  front: {
    shape: "M15 41 3 60 11 59 8 72 22 52 14 53Z M95 37 80 56 88 55 85 68 97 49 90 50Z",
    core: "M13 48 7 58 14 57 11 66 M92 44 84 54 91 53 87 62",
  },
};

// Gold forks with jade scrolls along the hair, clear of the embroidered collar.
const jade = {
  back: {
    shape: "M7 35 10 19 12 24 26 10 12 30 11 25Z M88 29 75 10 89 22 93 19 95 35 91 24Z",
    core: "M21 16 12 27 11 23 8 32 M80 15 88 25 92 22 94 31",
  },
  front: {
    shape: "M20 27Q14 36 2 58L13 54 6 80Q12 69 20 46L9 51Z M80 29Q90 39 98 55L87 52 94 77Q84 58 81 45L91 49Z",
    core: "M15 36 5 55 16 50 9 73 M85 36 95 52 84 48 91 68",
  },
};

// Sweeping warm-amber storybook magic arcs framing the silhouette, clear of face & neckline.
const storybook = {
  back: {
    shape: "M30 10 12 24 18 25 5 44 23 26 17 25Z M70 10 88 24 82 25 95 44 77 26 83 25Z",
    core: "M26 14 15 24 20 25 9 39 M74 14 85 24 80 25 91 39",
  },
  front: {
    shape: "M17 34 3 57 12 54 6 76 21 51 12 54Z M83 34 97 57 88 54 94 76 79 51 88 54Z",
    core: "M15 40 7 55 15 53 9 70 M85 40 93 55 85 53 91 70",
  },
};

// Orthogonal stepped 16-bit pixel lightning bolts (zero diagonals).
const pixel = {
  back: {
    shape:
      "M26 10 H20 V16 H14 V22 H8 V30 H14 V24 H20 V18 H26 Z M74 10 H80 V16 H86 V22 H92 V30 H86 V24 H80 V18 H74 Z",
    core: "M23 13 H19 V19 H13 V26 M77 13 H81 V19 H87 V26",
  },
  front: {
    shape:
      "M16 34 H10 V44 H4 V54 H12 V62 H6 V72 H12 V64 H18 V52 H12 V44 H16 Z M84 34 H90 V44 H96 V54 H88 V62 H94 V72 H88 V64 H82 V52 H88 V44 H84 Z",
    core: "M13 37 V46 H8 V53 H14 V63 H9 V69 M87 37 V46 H92 V53 H86 V63 H91 V69",
  },
};

type BoltProps = { shape: string; core: string; front: boolean };

function JadeBolt({ shape, core, front }: BoltProps) {
  return (
    <g fill="none" stroke="#185a55">
      <path d={shape} fill="#f7be53" strokeWidth="1.15" />
      <path d={core} stroke="#fff6cd" strokeWidth="1.25" />
      {front && (
        <path
          d="M8 49 2 41 5 42 3 34 8 44 6 44 10 46Z M93 47 98 38 95 39 96 31 92 42 95 41 91 45Z"
          fill="#ffda75"
          strokeWidth=".7"
        />
      )}
      {front && ["translate(10 77)", "translate(90 71) scale(-1 1)"].map((transform) => (
        <g key={transform} transform={transform}>
          <path
            d="M-9 6Q-5 5-6 2C-10-4-2-10 4-5Q8-3 9-5C14-1 17-2 21-3Q16 3 8 2C5 7 2 4-2 5Z"
            fill="#fbe0a2"
            strokeWidth="1"
          />
          <path d="M-5 3Q5 4 5 0C5-5-2-5-2-1Q-2 2 1 0M6-2Q9 1 14 0" stroke="#258176" strokeWidth="1.4" />
          <path d="M-5 8Q0 5 6 6T17 4Q13 9 6 8Z" fill="#f7cc76" strokeWidth=".65" />
        </g>
      ))}
    </g>
  );
}

function StickerBolt({ shape, core, front }: BoltProps) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={shape} stroke="#fff7e8" strokeWidth={front ? 4.5 : 7} />
      <path
        d={shape}
        stroke="currentColor"
        fill={front ? "#ffbe22" : "none"}
        strokeWidth={front ? 1.8 : 4.5}
      />
      <path d={core} stroke={front ? "#fff8bc" : "#ffbe22"} strokeWidth="2" />
      {front && (
        <path
          d="M19 71Q20 78 26 79Q20 80 19 87Q18 80 12 79Q18 78 19 71Z M91 66Q92 73 97 74Q92 75 91 82Q90 75 85 74Q90 73 91 66Z"
          stroke="currentColor"
          strokeWidth="1.4"
          fill="#ffdb48"
        />
      )}
    </g>
  );
}

function InkBolt({ shape, core }: BoltProps) {
  return (
    <>
      <path d={shape} stroke="#fff7e8" strokeWidth="2.3" />
      <path d={shape} fill="#ffb514" stroke="currentColor" strokeWidth="1.1" />
      <path d={core} fill="none" stroke="#fff9ce" strokeWidth="1.25" />
    </>
  );
}

function TarotBolt({ shape, core, front }: BoltProps) {
  return (
    <g stroke="#2a1955" strokeWidth="1.2">
      <path d={shape} fill="#ffbd37" />
      <path d={core} fill="none" stroke="#fff7c1" strokeWidth="1.3" />
      {!front && (
        <path
          d="M11 19 13 25 18 27 13 29 11 35 9 29 4 27 9 25Z M89 19 91 25 96 27 91 29 89 35 87 29 82 27 87 25Z"
          fill="#fff2a4"
        />
      )}
    </g>
  );
}

function CelBolt({ shape, core, front }: BoltProps) {
  return (
    <g stroke="#392048">
      <path d={shape} fill="#fa805b" strokeWidth="1.6" />
      <path d={core} fill="none" stroke="#ffef70" strokeWidth="2.7" />
      <path d={core} fill="none" stroke="#ffffdc" strokeWidth="1" />
      <path
        d={!front
          ? "M10 32 11.5 38 17 40 11.5 42 10 48 8.5 42 3 40 8.5 38Z"
          : "M92 51 93.5 58 99 60 93.5 62 92 69 90.5 62 85 60 90.5 58Z"}
        fill="#fff49b"
        strokeWidth="1.2"
      />
    </g>
  );
}

function StorybookBolt({ shape, core, front }: BoltProps) {
  return (
    <g stroke="#3b2218" strokeLinejoin="round">
      <path d={shape} fill="#f2b23d" strokeWidth="1.4" />
      <path d={core} fill="none" stroke="#fff6d1" strokeWidth="1.5" />
      <path
        d={!front
          ? "M9 17 10.6 22 15 23.5 10.6 25 9 30 7.4 25 3 23.5 7.4 22Z M91 17 92.6 22 97 23.5 92.6 25 91 30 89.4 25 85 23.5 89.4 22Z"
          : "M18 70 19.5 74 23 75.5 19.5 77 18 81 16.5 77 13 75.5 16.5 74Z M82 70 83.5 74 87 75.5 83.5 77 82 81 80.5 77 77 75.5 80.5 74Z"}
        fill="#ffe88f"
        strokeWidth="1.05"
      />
    </g>
  );
}

function PixelBolt({ shape, core, front }: BoltProps) {
  return (
    <g shapeRendering="crispEdges" stroke="#2b1e42" strokeLinejoin="miter">
      <path d={shape} fill="#ffd83b" strokeWidth="1.6" />
      <path d={core} fill="none" stroke="#fffce0" strokeWidth="1.6" />
      {front ? (
        <>
          <rect x="16" y="70" width="4" height="4" fill="#fff8c4" strokeWidth="1.2" />
          <rect x="80" y="70" width="4" height="4" fill="#fff8c4" strokeWidth="1.2" />
        </>
      ) : (
        <>
          <rect x="6" y="14" width="4" height="4" fill="#ffe76b" strokeWidth="1.2" />
          <rect x="90" y="14" width="4" height="4" fill="#ffe76b" strokeWidth="1.2" />
        </>
      )}
    </g>
  );
}

// Each portrait style chooses both its geometry and how to paint it.
const bolts = {
  manga: { paths: manga, Bolt: InkBolt },
  chibi: { paths: chibi, Bolt: StickerBolt },
  tarot: { paths: tarot, Bolt: TarotBolt },
  "neo-chinese": { paths: jade, Bolt: JadeBolt },
  "retro-cel": { paths: cel, Bolt: CelBolt },
  vanillaware: { paths: storybook, Bolt: StorybookBolt },
  pixel: { paths: pixel, Bolt: PixelBolt },
};

export function Lightning({
  style,
  animate,
  withHalo,
}: {
  style: PortraitId;
  animate: boolean;
  withHalo: boolean;
}) {
  const { paths, Bolt } = bolts[style];
  // Leave the space behind the head to the halo when both modes are on.
  const layers = withHalo ? (["front"] as const) : (["back", "front"] as const);
  return (
    <>
      {layers.map((layer) => {
        const { shape, core } = paths[layer];
        return (
          <svg
            key={layer}
            aria-hidden="true"
            data-style={style}
            data-motion={animate}
            className={`mm-accessory mm-lightning mm-lightning-${layer}`}
            viewBox="0 0 100 100"
            strokeLinejoin="round"
          >
            <Bolt shape={shape} core={core} front={layer === "front"} />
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
          </svg>
        );
      })}
    </>
  );
}
