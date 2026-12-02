"""
Build the engraved plates in public/plates/ from the founder deck.

The deck's illustrations are raster (1672x941). Each crop is upscaled,
thresholded and traced to one SVG path (potrace), so a plate is resolution
independent and carries no colour: pages paint it with the theme's ink
through a CSS mask (see src/components/plates).

    python3 -m venv .venv && .venv/bin/pip install pymupdf pillow numpy potracer
    .venv/bin/python scripts/plates.py <deck.pdf> public/plates

Crops are (page, left, top, right, bottom) in native pixels. They are chosen
to contain illustration only: no slide text, no photographs, no figures.
"""
import io, sys
import fitz, numpy as np, potrace
from PIL import Image, ImageFilter, ImageDraw

CROPS = {
    "colossus":   (1,   44,  44,  905, 655),
    "arms":       (1, 1120, 300, 1642, 655),
    "rocket":     (1,  690,  40,  960, 150),
    "watchers":   (4,   26, 400,  372, 800),
    "skyline":    (4,  372, 565,  835, 800),
    "sentinel":   (4,   30, 190,  330, 560),
    "works":      (4, 1060, 545, 1645, 800),
    "airship":    (4, 1480,  35, 1625, 115),
    "drones":     (5,   26, 190,  575, 400),
    "herald":     (5, 1180,  22, 1645, 290),
    "convoy":     (5,   26, 745,  720, 928),
    "foundry":    (5,  930, 760, 1645, 928),
    "ziggurat":   (6,   58, 590,  425, 815),
    "genoa":      (6,  455, 600,  805, 815),
    "dice":       (6,  835, 610, 1190, 815),
    "exchange":   (6, 1215, 575, 1640, 820),
    "pascal":     (6, 1100,  20, 1645, 340),
}
# Rectangles to blank inside a crop (crop-local pixels): stray slide furniture.
ERASE = {
    "arms": [(0, 0, 335, 92)],
    "works": [(0, 0, 432, 108)],
    "skyline": [(262, 0, 463, 50)],
}

def trace(img, scale=3, level=118, turd=5):
    big = img.convert("L").resize((img.width * scale, img.height * scale), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    ink = np.asarray(big) >= level         # potrace traces the False cells: False where the engraving is dark
    plist = potrace.Bitmap(ink).trace(turdsize=turd, alphamax=1.0, opttolerance=0.4)
    f = lambda v: f"{v / scale:.1f}".rstrip("0").rstrip(".")
    out = []
    for c in plist:
        s = c.start_point
        p = f"M{f(s.x)} {f(s.y)}"
        for g in c.segments:
            if g.is_corner:
                p += f"L{f(g.c.x)} {f(g.c.y)}L{f(g.end_point.x)} {f(g.end_point.y)}"
            else:
                p += f"C{f(g.c1.x)} {f(g.c1.y)} {f(g.c2.x)} {f(g.c2.y)} {f(g.end_point.x)} {f(g.end_point.y)}"
        out.append(p + "Z")
    return "".join(out)

def main(pdf, outdir, only=None):
    doc = fitz.open(pdf)
    pages = {}
    for name, (page, l, t, r, b) in CROPS.items():
        if only and name not in only:
            continue
        if page not in pages:
            xref = doc[page - 1].get_images(full=True)[0][0]
            pages[page] = Image.open(io.BytesIO(doc.extract_image(xref)["image"])).convert("RGB")
        crop = pages[page].crop((l, t, r, b))
        paper = crop.getpixel((2, 2))
        draw = ImageDraw.Draw(crop)
        for box in ERASE.get(name, []):
            draw.rectangle(box, fill=(235, 200, 140))
        d = trace(crop)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {crop.width} {crop.height}"><path fill-rule="evenodd" d="{d}"/></svg>'
        open(f"{outdir}/{name}.svg", "w").write(svg)
        print(f"{name:10s} {crop.width}x{crop.height}  {len(svg) // 1024} KB")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], set(sys.argv[3:]) or None)
