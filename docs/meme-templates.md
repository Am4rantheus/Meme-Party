# Meme templates

## Local template format

Put each image in `memes/`. Supported formats are JPG, JPEG, PNG, GIF, WebP,
and SVG. A sidecar JSON file with the same base name is optional, for example
`mein-meme.jpg` and `mein-meme.json`.

The sidecar supports:

```json
{
  "name": "Display name",
  "quelle": "Image source and license",
  "texts": ["Optional fixed text in the image"],
  "boxes": [
    {
      "x": 5,
      "y": 4,
      "w": 90,
      "h": 18,
      "size": 100,
      "align": "center",
      "valign": "middle",
      "rotation": 0
    }
  ]
}
```

Coordinates and dimensions are percentages of the image, with `x` and `y`
measured from the upper-left corner. Each box must have positive width and
height and remain within the image. `texts` is only for wording already
printed in the source image; it pre-fills the matching text input. It does
not add captions itself. If no sidecar or boxes are supplied, the game uses
the default upper and lower caption areas.

Open `/test` while the server is running to inspect overlays and toggle
templates. Verify the visual placement there, especially for multi-panel or
non-standard layouts; a box can be mathematically inside an image and still
miss the intended meme panel.

## Metadata audit of the supplied archive

The uploaded bundle had 205 images and 205 matching JSON sidecars. Of those,
83 sidecars defined custom text boxes; all provided coordinates were
numerically inside their image bounds. The remaining 122 rely on the
standard top/bottom boxes. This automated bounds check cannot confirm that a
box aligns with the intended region in the actual image, so review those
overlays in `/test`; the images and sidecars are included in `memes/` after
the repository owner confirmed public redistribution rights.

Visual review corrected the most obvious generated-layout mismatches:
`Galaxy Brain` now uses the blank left side of each panel, `Distracted
Girlfriend` and `No Take, Only Throw` map fields to their side-by-side
subjects, `Drowning High Five` uses its four quadrants, `Daily Struggle` uses
its two panels, and `I Made This` places fields in its speech bubbles.
Templates with a single scene and no matching panel layout now use the
standard top/bottom caption areas instead of arbitrary equal-height strips.

The sidecars contained `name`, `quelle`, and optional `boxes`; none contained
template tags. The game's existing “Themenschwerpunkte” are per-room prompt
labels shown during play, not tags used to classify or filter templates.
Consequently, the current game has no template-tag system or reliable way to
identify which source templates are “current” versus “classic”. The sidecars
also contain no creation dates, so that distinction cannot be inferred
reliably from this catalog. Do not treat room topics as template categories.

## Publishing

Only commit images you created or have permission to redistribute. Record the
source and applicable license in `quelle`; do not assume that a meme image is
free to republish just because it is available online. For a public catalog,
prefer original artwork or assets with explicit redistribution permission.
