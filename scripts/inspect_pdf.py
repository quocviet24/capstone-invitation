"""Read Canva PDF layout and font names without publishing embedded font programs."""
from pathlib import Path
import json

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
source = next((ROOT / "canva-source").rglob("*.pdf"))
output = ROOT / ".qa" / "canva"
output.mkdir(parents=True, exist_ok=True)
with pymupdf.open(source) as pdf:
    report = []
    for index, page in enumerate(pdf):
        fonts = sorted({font[3].split("+")[-1] for font in page.get_fonts()})
        print(f"Page {index + 1}: {page.rect.width} × {page.rect.height}, {', '.join(fonts)}")
        spans = [
            {key: span[key] for key in ("text", "bbox", "font", "size", "color")}
            for block in page.get_text("dict", flags=pymupdf.TEXTFLAGS_TEXT)["blocks"]
            for line in block.get("lines", []) for span in line["spans"]
            if span["text"].strip()
        ]
        report.append(dict(page=index + 1, fonts=fonts, spans=spans))
    (output / "pdf-layout.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
