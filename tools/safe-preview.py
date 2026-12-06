#!/usr/bin/env python3
"""Turns a PDF into flat JPG pictures and hides private details (a "preview-only" copy).

Why pictures: black boxes drawn on top of a PDF can be removed again (the text and
images stay underneath). A JPG is flat: whatever is under the box is gone for good.

Install once:   pip install pymupdf pillow
(Without pymupdf it uses the pdftoppm program instead, but then --hide by text does not work.)

Examples
  python safe-preview.py diploma.pdf                         plain pages -> safe/diploma-1.jpg ...
  python safe-preview.py diploma.pdf --grid                  same, with a 10% grid, to read coordinates from
  python safe-preview.py diploma.pdf --hide "Ana Silva" --hide 12345678
  python safe-preview.py diploma.pdf --box 1,0.10,0.20,0.55,0.26 --box 2,0,0.9,1,1
  python safe-preview.py diploma.pdf --watermark "PREVIEW COPY"

--box page,left,top,right,bottom   all four as fractions of the page (0 = left/top, 1 = right/bottom)
--hide TEXT                        black box over every place this text appears (text PDFs only, not scans)
Then LOOK at every picture before using it. Put the results in data/<profile>/files/certificates/
and add them in the editor (Experience > Diplomas and certificates).
"""
import argparse, io, os, shutil, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None


def render(pdf, dpi):
    """-> list of (PIL image, list of text rectangles lookup function)"""
    if fitz:
        doc = fitz.open(pdf)
        for page in doc:
            pix = page.get_pixmap(dpi=dpi, alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            yield img, (lambda text, page=page, pix=pix: [
                (r.x0 / page.rect.width, r.y0 / page.rect.height, r.x1 / page.rect.width, r.y1 / page.rect.height)
                for r in page.search_for(text)])
        return
    if not shutil.which("pdftoppm"):
        sys.exit("Install PyMuPDF (pip install pymupdf) or poppler (pdftoppm).")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", str(dpi), "-png", pdf, os.path.join(tmp, "p")], check=True)
        for name in sorted(os.listdir(tmp)):
            yield Image.open(os.path.join(tmp, name)).convert("RGB"), (lambda text: [])


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("pdf")
    a.add_argument("--out", default="safe", help="folder for the pictures (default: safe)")
    a.add_argument("--dpi", type=int, default=150)
    a.add_argument("--quality", type=int, default=85, help="JPG quality 1-100")
    a.add_argument("--hide", action="append", default=[], metavar="TEXT")
    a.add_argument("--box", action="append", default=[], metavar="PAGE,L,T,R,B")
    a.add_argument("--grid", action="store_true", help="draw a 10%% grid with numbers")
    a.add_argument("--watermark", default="", help='faint text across the page, e.g. "PREVIEW COPY"')
    o = a.parse_args()

    boxes = {}
    for b in o.box:
        n, *c = b.split(",")
        boxes.setdefault(int(n), []).append([float(x) for x in c])
    os.makedirs(o.out, exist_ok=True)
    base = os.path.splitext(os.path.basename(o.pdf))[0]

    for n, (img, find) in enumerate(render(o.pdf, o.dpi), 1):
        w, h = img.size
        d = ImageDraw.Draw(img)
        found = 0
        for text in o.hide:
            for r in find(text):
                boxes.setdefault(n, []).append(list(r)); found += 1
        for l, t, r, b in boxes.get(n, []):
            pad = 0.004   # a little margin around the text
            d.rectangle([(l - pad) * w, (t - pad) * h, (r + pad) * w, (b + pad) * h], fill="black")
        if o.watermark:
            size = int(w / 9)
            try: font = ImageFont.truetype("DejaVuSans-Bold.ttf", size)
            except OSError: font = ImageFont.load_default()
            layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
            tw = ImageDraw.Draw(layer).textlength(o.watermark, font=font)
            tile = Image.new("RGBA", (int(tw) + 20, size + 20), (0, 0, 0, 0))
            ImageDraw.Draw(tile).text((10, 0), o.watermark, font=font, fill=(120, 120, 120, 70))
            tile = tile.rotate(30, expand=True)
            layer.paste(tile, ((w - tile.width) // 2, (h - tile.height) // 2), tile)
            img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
            d = ImageDraw.Draw(img)
        if o.grid:
            for i in range(1, 10):
                d.line([(w * i / 10, 0), (w * i / 10, h)], fill=(255, 0, 0), width=1)
                d.line([(0, h * i / 10), (w, h * i / 10)], fill=(255, 0, 0), width=1)
                d.text((w * i / 10 + 3, 3), f"{i/10:.1f}", fill=(255, 0, 0))
                d.text((3, h * i / 10 + 3), f"{i/10:.1f}", fill=(255, 0, 0))
        path = os.path.join(o.out, f"{base}-{n}.jpg")
        img.save(path, "JPEG", quality=o.quality, optimize=True)   # no metadata is copied
        print(f"page {n}: {path}  ({len(boxes.get(n, []))} hidden area(s){', ' + str(found) + ' found by text' if o.hide else ''})")
    if o.hide and not fitz:
        print("Note: --hide by text needs PyMuPDF (pip install pymupdf). Use --box instead.")


if __name__ == "__main__":
    main()
