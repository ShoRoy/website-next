"""Draw a text string as SVG path data (no <text> element).

The rendered name then has no literal text in the markup, only coordinates.
Reads a TTF (static or variable), sets the variable axes, applies the font's
pair kerning, and writes one SVG.

Run from the website root, for example:

    python3 scripts/text-to-svg-path.py --font Literata.ttf \
        --axes opsz=72,wght=400 --out assets/name.svg
    python3 scripts/text-to-svg-path.py --font Literata.ttf \
        --axes opsz=24,wght=500 --fill "#1C1B19" --out assets/wordmark.svg

The viewBox is the ink box of the text (top of the ascenders to the bottom
of the descenders), so the drawing sits flush with its box; for Literata and
"Shobhan Roy" the box height is about 0.98 of the font size. Coordinates are
rounded to whole font units. Default fill is currentColor (for inline use);
pass --fill for an SVG loaded as an image.
"""

import argparse

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def pair_kerning(font):
    """Return a function (left, right) -> x-advance adjustment from GPOS 'kern'."""
    if "GPOS" not in font:
        return lambda a, b: 0
    gpos = font["GPOS"].table
    lookup_ids = set()
    for rec in gpos.FeatureList.FeatureRecord:
        if rec.FeatureTag == "kern":
            lookup_ids.update(rec.Feature.LookupListIndex)
    subtables = []
    for i in sorted(lookup_ids):
        lookup = gpos.LookupList.Lookup[i]
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                if st.ExtensionLookupType != 2:
                    continue
                st = st.ExtSubTable
            elif lookup.LookupType != 2:
                continue
            subtables.append(st)

    def kern(left, right):
        for st in subtables:
            cov = st.Coverage.glyphs
            if left not in cov:
                continue
            if st.Format == 1:
                pair_set = st.PairSet[cov.index(left)]
                for rec in pair_set.PairValueRecord:
                    if rec.SecondGlyph == right:
                        return getattr(rec.Value1, "XAdvance", 0) or 0
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs.get(left, 0)
                c2 = st.ClassDef2.classDefs.get(right, 0)
                rec = st.Class1Record[c1].Class2Record[c2]
                value = getattr(rec.Value1, "XAdvance", 0) or 0
                if value:
                    return value
        return 0

    return kern


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--text", default="Shobhan Roy")
    ap.add_argument("--font", required=True, help="path to a .ttf")
    ap.add_argument("--axes", default="", help="e.g. opsz=72,wght=400")
    ap.add_argument("--fill", default="currentColor")
    ap.add_argument("--label", default="Site header", help="aria-label of the svg")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    font = TTFont(args.font)
    if "fvar" in font and args.axes:
        axes = {k: float(v) for k, v in (p.split("=") for p in args.axes.split(","))}
        font = instantiateVariableFont(font, axes)

    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    kern = pair_kerning(font)

    pen = SVGPathPen(glyph_set, ntos=lambda v: "%d" % round(v))
    bounds = BoundsPen(glyph_set)
    x = 0
    prev = None
    for ch in args.text:
        name = cmap.get(ord(ch))
        if name is None:
            continue
        if prev is not None:
            x += kern(prev, name)
        glyph_set[name].draw(TransformPen(pen, (1, 0, 0, 1, x, 0)))
        glyph_set[name].draw(TransformPen(bounds, (1, 0, 0, 1, x, 0)))
        x += glyph_set[name].width
        prev = name

    x_min, y_min, x_max, y_max = (round(v) for v in bounds.bounds)
    width, height = x_max - x_min, y_max - y_min
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x_min} 0 {width} {height}" '
        f'role="img" aria-label="{args.label}">\n'
        f'  <g transform="translate(0,{y_max}) scale(1,-1)">\n'
        f'    <path d="{pen.getCommands()}" fill="{args.fill}"/>\n'
        f"  </g>\n</svg>\n"
    )
    with open(args.out, "w") as f:
        f.write(svg)
    print(f"{args.out}: viewBox {x_min} 0 {width} {height}, {len(svg)} bytes")


if __name__ == "__main__":
    main()
