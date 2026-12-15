#!/usr/bin/env python3
"""Inline assets/textures/*.jpg into src/textures-data.js as WebP data URLs.

Online mf/ ships no assets/ directory, so every texture must be a data URL
or it 404s (black sky incident). WebP q82 roughly halves the payload vs JPEG
(Android Chrome + iOS 14+ Safari decode it natively)."""
import base64, io, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
TEX = os.path.join(ROOT, "assets", "textures")
OUT = os.path.join(ROOT, "src", "textures-data.js")

entries, total = [], 0
for f in sorted(os.listdir(TEX)):
    if not f.endswith(".jpg"):
        continue
    name = f[:-4]
    im = Image.open(os.path.join(TEX, f)).convert("RGB")
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=82, method=6)
    data = buf.getvalue(); total += len(data)
    entries.append(f'  "{name}": "data:image/webp;base64,{base64.b64encode(data).decode()}"')
    print(name, im.size, len(data))

with open(OUT, "w") as fh:
    fh.write("// Procedural textures embedded as WebP data URLs (online mf/ has no\n"
             "// assets dir). Regenerate: python3 tools/make_textures.py &&\n"
             "// python3 tools/embed_textures.py\n")
    fh.write("export const TEX_DATA = {\n" + ",\n".join(entries) + "\n};\n")
print("webp total", total, "file", os.path.getsize(OUT))
