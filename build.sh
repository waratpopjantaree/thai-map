#!/usr/bin/env bash
# ประกอบเว็บจาก app/ + data/ ลง site/
set -euo pipefail
cd "$(dirname "$0")"
rm -rf site vendor
mkdir -p site/lib site/fonts vendor
cp -r app/. site/

npm install --silent --no-save --prefix vendor maplibre-gl@5.24.2 pmtiles@4.5.0 @protomaps/basemaps@5.7.2
nm=vendor/node_modules
cp $nm/maplibre-gl/dist/maplibre-gl.{js,css} $nm/pmtiles/dist/pmtiles.js $nm/@protomaps/basemaps/dist/basemaps.js site/lib/

git init -q vendor/assets
git -C vendor/assets fetch -q --depth 1 https://github.com/protomaps/basemaps-assets 028c18f713baecad011301ff7a69acc39bcc2ae7
git -C vendor/assets checkout -q FETCH_HEAD
cp vendor/assets/sprites/v4/{light,dark}* site/lib/
# ละติน ไทย ลาว พม่า เขมร เวียดนาม และเครื่องหมาย
for font in "Noto Sans Regular" "Noto Sans Medium" "Noto Sans Italic"; do
  mkdir -p "site/fonts/$font"
  for r in 0-255 256-511 512-767 768-1023 3584-3839 4096-4351 5888-6143 7680-7935 8192-8447; do
    cp "vendor/assets/fonts/$font/$r.pbf" "site/fonts/$font/"
  done
done

VERSION=$(date -u +%Y%m%d%H%M%S) python3 - <<'P'
import json, os, pathlib
v = os.environ["VERSION"]
site = pathlib.Path("site")
shell = ["./"] + sorted(p.relative_to(site).as_posix() for p in site.rglob("*")
                        if p.is_file() and p.name not in ("sw.js", "index.html"))
sw = site / "sw.js"
sw.write_text(sw.read_text().replace("__VERSION__", v).replace("['__FILES__']", json.dumps(shell)))
# หั่นไฟล์เป็นชิ้นละ 16 MB เพื่อให้โหลดต่อจากเดิมได้เมื่อเน็ตหลุด
out = site / "data" / v
out.mkdir(parents=True)
files = []
with open("data/map.pmtiles", "rb") as f:
    while chunk := f.read(16 << 20):
        name = f"{len(files):03}.bin"
        (out / name).write_bytes(chunk)
        files.append({"name": name, "size": len(chunk)})
places = pathlib.Path("data/places.tsv").read_bytes()
(out / "places.bin").write_bytes(places)
files.append({"name": "places.bin", "size": len(places)})
(site / "data/map.json").write_text(json.dumps({"version": v, "files": files}))
print("ขนาดที่ต้องโหลด", sum(x["size"] for x in files) // 1000000, "MB")
P
