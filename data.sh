#!/usr/bin/env bash
# ดึงข้อมูลแผนที่ไทยล่าสุดลง data/ (map.pmtiles + places.tsv)
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p data

url=
for d in 0 1 2 3 4 5 6 7; do
  try="https://build.protomaps.com/$(date -u -d "-$d day" +%Y%m%d).pmtiles"
  if curl -sf -r 0-0 -o /dev/null "$try"; then url=$try; break; fi
done
[ -n "$url" ] || { echo "ไม่พบไฟล์แผนที่จาก Protomaps"; exit 1; }

# GitHub Pages จำกัดเว็บละ 1 GB: ถ้าละเอียดสุดแล้วใหญ่ไป ลดความละเอียดลงทีละขั้น
ok=
for z in 15 14 13; do
  pmtiles extract "$url" data/map.pmtiles --region=thailand.geojson --maxzoom=$z
  size=$(stat -c %s data/map.pmtiles)
  echo "ซูมสูงสุด $z = $((size / 1000000)) MB"
  if [ "$size" -lt 850000000 ]; then ok=1; break; fi
done
[ -n "$ok" ] || { echo "แผนที่ใหญ่เกิน GitHub Pages"; exit 1; }
pmtiles verify data/map.pmtiles

curl -fL --retry 3 -o data/thailand.osm.pbf https://download.geofabrik.de/asia/thailand-latest.osm.pbf
bash places.sh data/thailand.osm.pbf data/places.tsv
