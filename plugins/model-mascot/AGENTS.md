# Model mascot review

Apply these checks to new or replaced art, styles, effects, layout and selection changes.
Read [the supported poses and modes](README.md) first. Scope the review to the
affected surfaces. For shared CSS or selection changes, include every style.

## Before generating any artwork

- Start with the [new set brief](CHARACTERS.md#artwork-for-a-new-set).
  Budget idle and working only. Skip a separate error image unless
  requested. Use an accessory for Fast and Ultrafast. Preserve the
  existing optional poses and full-body speed variants.
- For the `manga` style, use the [manga portrait guide](CHARACTERS.md#manga-portraits)
  to choose the ink treatment and color accents for each character.
- For every style and pose involving a prop, describe [how the character
  uses it](CHARACTERS.md#how-the-character-uses-a-prop) in the prompt.
  Specify what she sees and touches, how the object is supported, and
  which surfaces the camera can see. If the viewer needs to see what she
  sees, use a side or over-the-shoulder view or stage a deliberate reveal.
- For a new style, start with the original character design and the
  [character guide](CHARACTERS.md). Choose the palette for the style and
  invent a pose and expression that suit the character. Leave earlier
  portraits out of the image references unless revisiting a specific look.
- Once an idle design is approved, use it to align that character’s other
  states within the same style. Before making a batch, try one character
  in idle and its most crowded working pose. Check
  both the new-thread view and the floating thread header before scaling up.
- Keep the same transparent canvas, camera angle, face size and eye line
  across expressions and speed variants. Give the head, ears, horns and
  effects room inside the frame. Fit the character first, then add effects.
  Reduce or reposition lightning before shrinking the face or lowering the head.
- Follow the [accessory design guide](README.md#accessory-design). Choose the
  path to fit the style, then reuse it across poses. Keep the face and
  neckline clear in the full portrait and the header crop. Check Fast
  and reasoning effects separately and together.
  Preserve the mode cues in the static fallback. Only enable the sitting
  easter egg for characters and styles with dedicated seated artwork.

## Inspect the finished art in BB

Check each interaction at full resolution and at avatar size. Trace the
gaze and hand or tool to the intended surface. Check grip, support and
occlusion across poses. Fix reversed props, floating objects and contact
on the wrong side before approving a sample or shipping a replacement.

1. Make a comparison sheet for each changed set at the same rendered size
   and crop. Include idle and working (still and animation extremes).
   Check error with the dedicated pose or with the same-style idle
   fallback and error indicator. Include sitting where supported and
   compare standard and accelerated modes on the same pose. Include an
   unchanged reference when replacing art. Keep transparent padding intact.
2. Draw a vertical guide at the center of the **character slot** and a
   horizontal guide through the reference eyes. Use the midpoint between
   the two eye centers, or the eyelids when closed. Aim to center it
   horizontally and keep it on the same line within each view. Compare
   the eye spacing too. Centering the bounding box of hair, halo or
   lightning can leave the face off center.
3. As a review target, flag horizontal offset or vertical drift over 3% of
   the rendered slot width or height respectively (about 3 CSS px at 100 px).
   Blink between renders even below that threshold. Fix visible jumps.
   Compare seated poses against the seated reference at the bar, and check
   the return to idle. Record intentional offsets such as a head tilt.
4. Capture the **whole viewport** with the host header and composer visible.
   Check the top safe area, parent clipping, masks, labels and controls at
   rest and at maximum motion. No head, horn or essential effect may run
   off screen. A deliberate shoulder fade or lower-body crop is fine.
   Check that the face stays readable and effects remain visible in the
   half-body header without pushing the head down.

Use the actual plugin CSS and host layout for final review. A gallery or
isolated image cannot establish viewport safety. Keep this matrix small:

- Check each changed pose in the new-thread view or its applicable live
  thread view. Include a narrow phone (e.g. 320 CSS px), a typical phone
  and desktop. Check the floating header and the bar avatar separately.
- At compact and large sizes, stress the most crowded supported cases,
  including Fast + Ultra and Fast + Persistent on GPT. Check medium at
  normal scale. Spot-check the card, rail, gallery and mapping preview.
- Check light and dark backgrounds, motion on and reduced motion. Inspect
  a full loop and the static fallback. In a desktop test profile, set
  the sitting chance to 100% and open an empty draft. Switch from a
  seated mascot to each style without seated artwork and check that it
  stays centered with its label visible. Switch back, type to dismiss the
  pose, then restore the previous setting.

## Check transitions, including the first frame

Record a short clip or inspect successive frames and image requests.
Run once cold with slow image loading and once with a warm cache.
A correct final screenshot alone misses flashes.

- Enable Fast **before sending the first message**. Start on the new-thread
  page and follow the transition into the running thread. When reproducing
  with a fixture, expose the same provider and model first, omit
  `serviceTier`, then supply `fast`. The first visible thread frame must
  already show Fast. Check the lightning layer too when the URL is shared.
- Exercise idle → working → idle, error, retry, a temporary composer gap,
  and remounting the header. Watch for a blank frame, ordinary art, fallback
  character, missing effect or eye-line jump. Keep the previous image and
  its alignment while the next pose loads. Avoid redundant preloads.
  With a two-pose style, verify that no error or speed-specific WebP is
  requested and the gallery only offers available poses.
- Switch Fast off explicitly. Standard art must take effect without waiting
  for a timeout. Switch model, provider and thread and check that an old
  tier does not leak into an unrelated selection. Missing tier data and
  explicit `default` have different meanings. Use the existing bounded
  handoff in [selection-cache.ts](selection-cache.ts).

## Evidence before delivery

Run `npm run typecheck`, `npm test` and `npm run build` in this plugin using
the repository's isolation runner. Extend [matching tests](mascots.test.ts)
for new mappings, [asset tests](artwork.test.ts) for routes and fallbacks,
[accessory tests](lightning.test.ts) for mode combinations and
[selection tests](selection-cache.test.ts) for new handoff cases. These
checks do not measure pixels or timing.

Keep the following with the review or handoff, outside the shipped assets:

- Revision, style, character, poses, modes, viewport sizes and motion settings.
- Aligned comparison sheet and uncropped host screenshots for visual changes.
- First-message recording or frame sequence for transition changes, including
  the explicit return to standard. Distinguish simulated data from live BB.
- Check results, intentional differences, and any unverified cases. Identify
  emulated phones separately from physical devices. Recheck affected cases
  after the last adjustment and verify the installed revision after release.
