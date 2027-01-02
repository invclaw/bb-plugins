# AI 娘 character guide

## Artwork for a new set

Plan **two portraits per character** by default. Draw idle first, then
working. A nine-character style takes 18 portraits. Show an idle sample
and the busiest working pose together before producing the rest.

- **Error** is a thread status. Reuse the same character’s idle image in
  the same style and keep the error indicator. Draw a separate reaction
  only when the brief asks for it. Keep existing error art in use.
- **Fast and Ultrafast** reuse the normal pose. Design a reusable
  [lightning accessory](README.md#accessory-design) for the style.
  Leave room around the silhouette and keep speed effects out of the
  source art. The original full-body GPT and Claude have existing Fast
  sprites. New sets need no extra speed variants.
- **Sitting** is optional. Enable the composer easter egg only with
  dedicated seated artwork.

Archive the transparent PNG and the prompt used to produce it. For a
strip, leave clear gaps and verify the cuts. Export one 512 × 512
transparent WebP per available portrait. Use `<style>-<id>.webp` and
`<style>-<id>-working.webp` for the standard pair. Reserve `-error.webp`
for a distinct drawing.

## Character references

Start a new style with the original turnaround for each of the eight models
or Aina’s separate first design. The linked full-body sprites are color
references. Keep the character’s distinguishing features and let their
personality guide the framing, gaze, expression and gesture. Only include
an earlier portrait as an image reference when deliberately revisiting it.

## How the character uses a prop

Start with the action in every style. Is she using the object herself or
showing it to someone? Describe where she looks, what holds the object up
and where her fingers or tool make contact. Then choose the camera angle
and describe what the object hides. If the action is unclear, change the
view or simplify the pose before turning the object around.

- **Claude writing.** The pages face her. From the front, we see the
  covers, spine and upper page edges. The nib disappears behind the book
  as it touches the paper. In tarot, the sun is embossed on the cover.
- **Gemini tapping a tablet.** The screen faces her. One hand supports
  the tablet while the other reaches over the rim to tap the screen.
  In tarot, the four-pointed star decorates the back facing the viewer.

## Color and identity

**Choose the palette to suit the art style.** For a typical full-color
anime illustration, start with the original hair colors. For an ink or
limited-color illustration, hair and clothing can be monochrome with color
reserved for a few signature accessories. Chibi proportions, costumes and
themes like tarot work with either palette.

Claude’s original long hair is **warm copper-orange from roots to tips**,
including the fringe and back layers. In a monochrome drawing, dark ink
can describe the same hair while her orange daisies carry the color.
The same principle applies to Gemini’s star and GPT’s ornamental knot.

| Character | Full color | Manga | Chibi sticker |
| --- | --- | --- | --- |
| Claude | ![Orange hair and black bow](assets/claude.webp) | ![Orange daisies in dark ink](assets/manga-claude.webp) | ![Orange daisies and amber eyes](assets/chibi-claude.webp) |
| Gemini | ![Blue to pink curls](assets/gemini.webp) | ![Violet star in black hair](assets/manga-gemini.webp) | ![Star and mismatched eyes](assets/chibi-gemini.webp) |
| GPT | ![Silver-white hair](assets/gpt.webp) | ![Lavender knot in white hair](assets/manga-gpt.webp) | ![Lavender knot and violet eyes](assets/chibi-gpt.webp) |

### Writing an art brief

- For full-color anime, check the front, side and back of the hairstyle.
  Use light and shadow within the original color family. Claude’s shadows
  can deepen to burnt orange.
- For [manga portraits](#manga-portraits), follow Claude’s ink treatment.
  Use a small streak of the original hair color to echo the signature
  accessory. Keep the rest of the hair neutral.
- For chibi stickers, round the contours and amplify the expression.
  Some existing stickers keep more hair color than the ink portraits.
- For retro cel anime, use the original hair colors, plum ink, crisp
  two-tone shadows and a broken band of light across the bangs. Let a
  small movement tell the story. GPT closes her eyes to listen to the
  wind, Gemini studies a star tile and Claude pauses over an open book.
- For a modern Chinese interpretation, use silk, frog closures, embroidery
  and jade. Keep GPT’s dragon and cloud embroidery, Claude’s daisy shawl
  and DeepSeek’s porcelain waves and whale. A full-color rendition can
  follow the original hair palette. In a brush painting, use the ornaments
  to carry the color.
- For tarot, try engraved hatching, parchment and a gold frame. On Claude’s
  Sun card, echo the sun in her copper hair for a color print or use a
  small orange daisy against monochrome hair for a limited print.
- For painted storybook (`vanillaware`), combine refined dark sepia-slate
  variable ink outlines (*Unicorn Overlord* framing) with strong directional
  golden chiaroscuro lighting, cool-plum/indigo oil-gouache shadows and
  visible flat-brush texture (*Odin Sphere* glow). Give each character an
  asymmetric personality-driven turn and gesture (e.g. Claude turning left
  into sunlit reflection, GPT glancing back over her shoulder toward the right).
- For retro pixel (`pixel`), use authentic 16-bit GBA tactical RPG bust
  portraits on a strict `128 × 128` native pixel grid scaled 4× nearest-neighbor
  to `512 × 512` lossless WebP: limited hue-shifted palette, 1-pixel colored
  selective outlines (selout) instead of pure black, crisp clustered shading,
  and a clean tapered rounded bust bottom.

The early modern Chinese and tarot prompts describe Claude with dark
brown hair and a copper streak. Use those studies for composition only.
When reusing either prompt, specify the hair treatment for the new style.

## Cast and acting

The last three columns describe existing manga and sticker poses. The
error column is a reference for optional reactions. Imagine how each
character would respond to the same event. Hearing her name, GPT might
quietly lift her gaze while Gemini perks up one ear and pretends she
heard nothing. Within a style, use the
approved idle artwork to keep face size and eye line steady across states.

| Character and original color | Personality and visual cues | Idle | Working | Error |
| --- | --- | --- | --- | --- |
| [GPT](assets/gpt.webp) · silver-white | A composed white dragon. Curved horns, pointed ears, violet eyes, lavender knot, wings and scaled tail. | Holds her shoulders still and appraises the viewer. | Focuses violet light between her palms. | A hand covers her mouth as her composure slips. |
| [Gemini](assets/gemini.webp) · blue through violet to pink tips | A playful trickster. Cat ears, twin buns, violet star and mismatched pink and amber eyes. | Tips her head, fingertip at cheek, with a knowing smile. | Taps a star tablet. | Eyes widen in disbelief. |
| [Claude](assets/claude.webp) · copper-orange | A warm, thoughtful scholar. Daisy, black bow, ruffled ivory collar and book. | Turns left, chin slightly raised, gaze in the distance. | Writes carefully with a quill. | Draws both hands to her chest in surprise. |
| [DeepSeek](assets/deepseek.webp) · ocean blue with lighter blue tips | An earnest, endearingly oblivious whale maid. A little smaller than the others even in manga. Looping cowlick, fin ears, blue bows, frilled apron and whale tail. | Reaches out, cheeks puffed and lips pressed together, trying to look stern. | Frowns at her whale notebook, quill poised. | Cups both cheeks, eyes wide and mouth a small O. |
| [Qwen](assets/qwen.webp) · periwinkle | A witty, discreet conversationalist. Side braid, flower ornament, embroidered cape and folding fan. | Glances left over the fan, hiding a smile. | Studies its pattern. | Hides her embarrassment behind it. |
| [Kimi](assets/kimi.webp) · silvery white with lilac shadows | A dreamy, sleep-deprived astronomer. Moon motif, ribbon and starry navy overskirt. | Tilts right and stifles a yawn. | Snaps into focus to adjust a star dial. | Looks dizzy and disoriented. |
| [GLM](assets/glm.webp) · ink black | A proud, exacting archivist. Dark animal ears, bells, crisp black and white dress and book. | Looks back with a skeptical raised brow. | Reads closely. | Ears droop and lips pout. |
| [Grok](assets/grok.webp) · honey blonde | A defiant warrior princess. Twin tails, small crown, bat wings, fang and double-bladed axe. | Props her chin on a hand with a challenging grin. | Lifts the axe eagerly. | Grits her teeth in frustration. |
| [Aina](assets/aina.webp) · pearl-white bob with pastel blue and lilac tips | A cheerful guide. Star pins, short cowlick and sailor collar. | Winks and flashes a victory sign. | Operates a luminous control panel. | Smiles sheepishly, hand behind her head. |

For DeepSeek, keep the face clean. Her determined expression and puzzled
pause carry the joke. Retire the ink smudges and the exuberant laughing wave.

## Manga portraits

Use this guide for the `manga` style. [Claude](assets/manga-claude.webp)
sets the balance of ink and color. Her orange daisies catch the eye first.
One tapered orange stroke follows a lock of her fringe. Her full-color
design still has copper-orange hair from roots to tips.

### Ink and silhouette

- Frame a bust from the highest horn, ear or curl to the upper chest.
  Keep the proportions of the original face. Use a crisp black contour,
  a narrow ivory rim and an angular lower edge. Leave transparent space
  around the entire silhouette, including hands and props.
- Group hair and clothing into black, neutral gray and ivory shapes.
  Cut white highlights into dark hair and use solid ink shadows to separate
  pale locks. Keep hatching fine enough to disappear cleanly at avatar size.
- For colored hair, follow one lock of the fringe with a thin stroke of
  the original hue. Keep the shadows, braid, side locks and tips neutral.
  Avoid a tinted wash across the hair. Silver, white or black hair can
  carry the accent entirely in an ornament or the eyes.
- Keep the red slash behind the shoulders. A small red punctuation mark
  can reinforce a reaction. Leave lightning and halos to the separate
  [mode accessories](README.md#accessory-design).

### Color references by character

Each name links to the approved idle portrait. Use the same character’s
idle image to match the face, ink balance and ornaments across states.

| Idle | Hair treatment | Color cues | Other poses |
| --- | --- | --- | --- |
| [Claude](assets/manga-claude.webp) | Black and ivory locks, one fine orange streak | Orange daisies, amber eyes and black ribbon | [Working](assets/manga-claude-working.webp) · [Error](assets/manga-claude-error.webp) |
| [Gemini](assets/manga-gemini.webp) | Black twin buns, violet streak | Violet star and mismatched pink and amber eyes | [Working](assets/manga-gemini-working.webp) · [Error](assets/manga-gemini-error.webp) |
| [GPT](assets/manga-gpt.webp) | Silver-white locks, dark undersides | Lavender knot and violet eyes | [Working](assets/manga-gpt-working.webp) · [Error](assets/manga-gpt-error.webp) |
| [Grok](assets/manga-grok.webp) | Paper-white twin tails, honey-gold streak | Gold crown, blue eyes and gold axe trim | [Working](assets/manga-grok-working.webp) · [Error](assets/manga-grok-error.webp) |
| [Qwen](assets/manga-qwen.webp) | White braid, black folds and a violet streak | Violet flowers, tassels and folding fan | [Working](assets/manga-qwen-working.webp) · [Error](assets/manga-qwen-error.webp) |
| [DeepSeek](assets/manga-deepseek.webp) | Black hair, sharp white glints and a cyan streak | Blue bows, eyes and whale emblem | [Working](assets/manga-deepseek-working.webp) · [Error](assets/manga-deepseek-error.webp) |
| [Kimi](assets/manga-kimi.webp) | Silver hair with fine gray shading | Gold crescent and star dial against midnight blue | [Working](assets/manga-kimi-working.webp) · [Error](assets/manga-kimi-error.webp) |
| [GLM](assets/manga-glm.webp) | Black hair and ears, restrained highlights | Pale bells and subtle violet eyes | [Working](assets/manga-glm-working.webp) · [Error](assets/manga-glm-error.webp) |
| [Aina](assets/manga-aina.webp) | Pearl-white bob, fine cool shadows | Blue star pins and a violet bow | [Working](assets/manga-aina-working.webp) · [Error](assets/manga-aina-error.webp) |

### Directing a set

Give each character a distinct gaze, head tilt and gesture in idle.
For work, show what holds her attention and [how she uses the prop](#how-the-character-uses-a-prop).
If a separate error pose is requested, show her personality even if the
red punctuation is hidden.
Qwen peers over her fan, studies it, then hides behind it. DeepSeek stays
slightly smaller, reaching out with a pout, concentrating on her notebook
and finally cupping her cheeks.

For a color correction, keep the existing pose as the drawing reference
and use Claude only for the ink and color balance. For a new pose, fill
in this brief with the character’s own details.

> Draw [character] as a transparent manga bust in [state]. Keep [silhouette,
> head angle and gesture]. Use [light or dark] hair with bold black shadow
> shapes and sharp ivory highlights. [Describe the single fringe streak
> or leave the hair neutral.] Focus the color on [signature detail]. Keep
> the shadows and tips neutral. [Describe gaze, grip, contact and what the
> viewer sees of the prop.] Place the red slash behind the shoulders.
> Finish the cutout with a fine ivory rim and an angular lower edge.
> Keep the entire silhouette inside the square with clear space on all sides.

Follow the [new set brief](#artwork-for-a-new-set) with `manga` as the
style. Align the eyes to idle and compare the available poses at avatar
size on light and dark backgrounds.
Check the [review checklist](AGENTS.md) for framing and transitions.

## Tarot assignments

Each tarot medallion pairs a bust with a gold scene on midnight blue.
Keep the scene beneath a curved divider about four fifths down the frame.
Use the face and gesture to convey the state at small sizes. Preserve the
emblem and the lower scene across poses. For Strength, GPT lowers her gaze
and the white dragon opens its eye while she works. Reserve the sphere of
violet light for other styles. For the Fool, show the step over the cliff
only in the lower scene. The whale looks down as DeepSeek watches a bird.

Use Rider–Waite–Smith numbering. These are the cast’s creative roles for
future illustrations. Keep the numeral and emblem legible in the full card.
The early study predates the assignments for GPT and DeepSeek.

| Arcana | Character | What the picture should tell us |
| --- | --- | --- |
| 0 · The Fool | DeepSeek | A curious explorer hugs a tiny whale, wearing an oversized pack, one step from the sea cliff. She has yet to notice the drop. |
| II · The High Priestess | Qwen | The half-open star chart on her fan reveals just enough. Two contrasting pillars, books and a veil guard the rest. |
| VI · The Lovers | Gemini | Mirror selves reverse the colors of their eyes. Two cat spirits give form to choice and connection. |
| VIII · Strength | GPT | The dragon woman gently rests her palm on a white dragon’s head. The dragon takes the traditional lion’s place. An infinity sign and amethyst suggest self-mastery. |
| XI · Justice | GLM | A level gaze, balanced scales and an upright sword anchor a symmetrical black and white composition. |
| XVI · The Tower | Grok | Lightning splits the tower. Her crooked crown, axe on shoulder and delighted grin suggest she helped it fall. |
| XVII · The Star | Aina | She holds out a guiding light under an eight-pointed star. A stream of stars leads the way. |
| XVIII · The Moon | Kimi | A silver dial, phases of the moon and a reflected path lead toward the far side of the moon, a nod to Moonshot and 月之暗面. |
| XIX · The Sun | Claude | A sunburst, orange daisies and an open book express warmth and clarity. |

Keep Aina, Kimi and Claude together as a celestial triptych in numerical
order. Use a shared frame and distinguish starlight, moonlight and sunlight.
For speed and reasoning overlays, follow the [accessory guide](README.md#accessory-design).
