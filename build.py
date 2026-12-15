"""Make the portable, offline WebGL 2 scene. Python 3, standard library only."""
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def text(path):
    return (ROOT / path).read_text(encoding="utf-8")

def build():
    page = text("index.html")
    for src in ("vendor/three.min.js", "letters.js", "riverside.js", "town.js"):
        tag = f'<script src="{src}"></script>'
        if page.count(tag) != 1:
            raise RuntimeError(f"Cannot find the script tag for {src}")
        page = page.replace(tag, "<script>" + text(src) + "</script>")

    audio = "audio/ambience.m4a"
    encoded = base64.b64encode((ROOT / audio).read_bytes()).decode("ascii")
    page = page.replace(audio, "data:audio/mp4;base64," + encoded)
    for license_path in ("THREE-LICENSE.txt", "NOTO-LICENSE.txt"):
        page += "\n<!--" + text(license_path).replace("--", "- -") + "-->\n"

    target = ROOT / "Hoshikawa.html"
    target.write_bytes(page.encode("utf-8"))
    print(f"{target.name}  {target.stat().st_size:,} bytes")

if __name__ == "__main__":
    build()
