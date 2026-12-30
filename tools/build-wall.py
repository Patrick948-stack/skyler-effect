#!/usr/bin/env python3
"""Build the Issue wall from the PDFs in pdfs/.

Follows "How Claude Code must process the PDFs" in PLAN.md:
  - every page with a cast block ("PLAYED BY") is one show; anything else (a cover) is skipped
  - each show page is rendered as-is (never edited, cropped or merged)
  - two WebP sizes per page: 800 px wide (ring) and 3300 px wide (enlarged view, readable when zoomed)
  - the page's show name and characters are used only for the file name and hidden alt text
  - with several PDFs, pages alternate between them so ring neighbours come from different batches
  - writes data/wall.json with id, show, pdf, page, thumb, full, alt

Run from the project folder (needs macOS for PDFKit, plus `cwebp`):
    python3 tools/build-wall.py
To add a batch, drop the new PDF into pdfs/ and run it again.
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDFS = sorted((ROOT / "pdfs").glob("*.pdf"))
OUT = ROOT / "assets" / "wall"
THUMB_W, FULL_W = 800, 3300


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def after(lines, label):
    """The line that follows a spaced-out label such as 'M A L E A N T I - H E R O'."""
    for i, l in enumerate(lines):
        if l.replace(" ", "") == label.replace(" ", "") and i + 1 < len(lines):
            return lines[i + 1].strip()
    return ""


def unkern(s):
    """PDF text splits some kerned capitals: 'The V ampire Diaries', 'Y ou'."""
    return re.sub(r"\b([A-Z]) (?=[a-z])", r"\1", s).strip()


def title(lines):
    """Line 1 is 'NETWORK · YEARS · COUNTRY' in spaced capitals; the title is the next line, or is
    stuck to the end of line 1 when the country wraps ('... U N I T E D Lost' / 'S TAT E S')."""
    head = lines[0]
    if re.search(r"(S TAT E S|K I N G D O M)$", head):
        return unkern(lines[1])
    m = re.match(r".*(?:U N I T E D|\d) (.+)$", head)
    return unkern(m.group(1)) if m else unkern(lines[1])


def cast_name(lines, i):
    """The name above 'PLAYED BY ...' at lines[i]. Text comes out as 'Walter White 3 Admired',
    or 'Tony Soprano3' / 'Loved' on two lines, or 'Hannah Horvath 3' with no label."""
    prev = lines[i - 1]
    m = re.match(r"(.+?)\s*\d+\s+(\D+)$", prev)
    if m:
        return m.group(1).strip(), m.group(2).strip()
    if not re.search(r"\d", prev) and i >= 2 and re.search(r"\d$", lines[i - 2]):
        return re.sub(r"\s*\d+$", "", lines[i - 2]).strip(), prev
    return re.sub(r"\s*\d+$", "", prev).strip(), ""


def main():
    if not PDFS:
        sys.exit("No PDFs in pdfs/")
    if not shutil.which("cwebp"):
        sys.exit("cwebp not found (brew install webp)")

    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.webp"):
        f.unlink()

    per_pdf = []
    total_pages = 0
    with tempfile.TemporaryDirectory() as tmp:
        for pdf in PDFS:
            work = Path(tmp) / pdf.stem
            res = subprocess.run(["swift", str(ROOT / "tools" / "render-pages.swift"), str(pdf), str(work), str(THUMB_W), str(FULL_W)],
                                 capture_output=True, text=True, check=True)
            items = []
            for txt in sorted(work.glob("p*.txt")):
                page = int(txt.stem[1:])
                lines = [l.strip() for l in txt.read_text().splitlines() if l.strip()]
                if not any(l.startswith("PLAYED BY") for l in lines):
                    continue                              # cover or other non-show page
                total_pages += 1
                show = title(lines)
                cast = [cast_name(lines, i) for i, l in enumerate(lines) if l.startswith("PLAYED BY") and i]
                vol = slug(pdf.stem)
                pid = f"{vol}-{page:02d}-{slug(show)}"
                for w, kind in ((THUMB_W, "thumb"), (FULL_W, "full")):
                    png = work / f"p{page:02d}-w{w}.png"
                    webp = OUT / f"{pid}-{kind}.webp"
                    subprocess.run(["cwebp", "-quiet", "-q", "82" if kind == "thumb" else "88", str(png), "-o", str(webp)], check=True)
                alt = f"{show}: " + ", ".join(f"{n} {lab.lower()}" if lab else n for n, lab in cast) if cast else show
                items.append({
                    "id": pid, "show": show, "pdf": f"pdfs/{pdf.name}", "page": page,
                    "thumb": f"assets/wall/{pid}-thumb.webp", "full": f"assets/wall/{pid}-full.webp",
                    "alt": alt,
                })
            per_pdf.append(items)

    # alternate between PDFs: one page from each in turn
    wall = []
    for i in range(max(len(p) for p in per_pdf)):
        for items in per_pdf:
            if i < len(items):
                wall.append(items[i])

    expected = total_pages
    (ROOT / "data" / "wall.json").write_text(json.dumps(wall, indent=2, ensure_ascii=False) + "\n")

    # No-JavaScript fallback grid inside pages/issue.html, between the WALL markers.
    issue = ROOT / "pages" / "issue.html"
    html = issue.read_text()
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    rows = "\n".join(
        f'          <a class="grid-item" href="../{w["full"]}"><img src="../{w["thumb"]}" alt="{esc(w["alt"])}" loading="lazy"></a>'
        for w in wall)
    html = re.sub(r"(<!-- WALL:START -->\n).*?(\n\s*<!-- WALL:END -->)", lambda m: m.group(1) + rows + m.group(2), html, flags=re.S)
    issue.write_text(html)
    print(f"{len(wall)} wall items written (expected {expected} show pages)")
    if len(wall) != expected:
        sys.exit("COUNT MISMATCH")
    # refresh the bundle the pages read (data/site-data.js)
    subprocess.run([sys.executable, str(ROOT / "tools" / "build-data.py")], check=True)


if __name__ == "__main__":
    main()
