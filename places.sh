#!/usr/bin/env bash
# places.sh <ไฟล์ OSM> <places.tsv> : ดึงชื่อสถานที่ไว้ค้นหาแบบออฟไลน์
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
osmium tags-filter "$1" nwr/place nwr/amenity nwr/shop nwr/tourism nwr/leisure nwr/office nwr/historic \
  nwr/aeroway=aerodrome nwr/railway=station,halt nwr/natural=peak,beach,cave_entrance nwr/waterway=waterfall w/highway \
  -o "$2.osm.pbf" --overwrite
osmium export "$2.osm.pbf" -f geojsonseq -x print_record_separator=false | python3 "$here/places.py" > "$2"
rm "$2.osm.pbf"
echo "สถานที่ $(wc -l < "$2") แห่ง"
[ -s "$2" ]
