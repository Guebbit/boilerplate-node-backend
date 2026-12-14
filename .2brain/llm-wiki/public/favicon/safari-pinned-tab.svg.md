---
source: public/favicon/safari-pinned-tab.svg
source_sha256: 60736c080988dab89ef0c9a0f9c924e520df61727f1d3883a8414f479dcb1192
context_sha256: a29aab09128ace61f3e072cfd6e6126a813119e4f807122d31e0ffa06d7b6228
generated_at: 2026-12-14T07:02:07.824656+00:00
model: claude-code:claude-sonnet-5-5
---

# public/favicon/safari-pinned-tab.svg

## Purpose
A monochrome SVG icon intended for Safari's pinned-tab (mask icon) feature. It is a single black vector shape on a 558×558pt canvas. The file is a potrace-generated trace of a raster image, as the `<metadata>` block says.

## Key elements
- **`<svg>` root**: SVG 1.0 with `width`/`height` of `558pt` and `viewBox="0 0 558 558"`. `preserveAspectRatio="xMidYMid meet"` keeps the icon centered and proportional.
- **`<metadata>`**: Records "Created by potrace 1.14, written by Peter Selinger 2001-2017".
- **`<g>`**: Applies potrace's usual transform, `translate(0,558) scale(0.1,-0.1)`. This flips the Y axis and scales the 5580-unit path coordinates down to the viewBox. Fill is `#000000` and there is no stroke.
- **`<path>`**: One compound path of relative cubic Bézier commands that draws the whole glyph. It has an outer closed outline and a second sub-path (starting at `m 548 -2258`) that makes an inner cutout.

## Relationships
- `public/favicon/android-chrome-512x512.png` is a sibling icon in the same favicon folder. It is presumably the raster source or a companion of this vector, but the SVG doesn't reference it or any other file. Neither file imports the other.

## Notes
- The fill is plain black with no colors or gradients. Safari's mask-icon feature uses the shape only, and the color is normally set by the `color` attribute on the HTML `<link rel="mask-icon">` tag, not in the SVG. The tag isn't in this file, so check the site's HTML head for it.
- The path is machine-generated, so edit it by re-tracing the source image, not by hand.
