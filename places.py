"""GeoJSONSeq (stdin) -> TSV: ชื่อ, ชื่ออังกฤษ, ชนิด, lat, lng"""
import json
import sys

KEYS = ("place", "amenity", "shop", "tourism", "aeroway", "railway", "waterway",
        "natural", "historic", "leisure", "office", "highway")
# ชนิดที่มีประโยชน์แม้ไม่มีชื่อ
NAMELESS_OK = {"fuel", "atm", "toilets", "hospital", "police", "convenience", "pharmacy", "charging_station"}


def points(c):
    if isinstance(c[0], (int, float)):
        yield c
    else:
        for x in c:
            yield from points(x)


def convert(lines):
    seen = set()
    for line in lines:
        f = json.loads(line)
        t = f["properties"]
        key = next((k for k in KEYS if k in t), None)
        if not key:
            continue
        kind = "road" if key == "highway" else t[key]
        if kind == "yes":
            kind = key
        name = t.get("name:th") or t.get("name") or t.get("brand") or ""
        en = t.get("name:en") or ""
        if not name and kind not in NAMELESS_OK:
            continue
        pts = list(points(f["geometry"]["coordinates"]))
        if f["geometry"]["type"] == "LineString":
            # osmium ส่งเส้นปิดออกมาทั้งแบบเส้นและแบบพื้นที่: ใช้แบบพื้นที่พอ
            if pts[0] == pts[-1] and kind != "road":
                continue
            lng, lat = pts[len(pts) // 2]
        else:
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            lng, lat = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        # ถนนถูกหั่นเป็นหลายท่อนใน OSM: เก็บท่อนเดียวต่อช่องราว 5 กม. ส่วนสถานที่กันซ้ำในระยะราว 10 ม.
        g = 20 if kind == "road" else 10000
        dup = (name, kind, round(lat * g), round(lng * g))
        if dup in seen:
            continue
        seen.add(dup)
        clean = [" ".join(s.split()) for s in (name, "" if en == name else en, kind)]
        yield "\t".join([*clean, f"{lat:.5f}", f"{lng:.5f}"])


if __name__ == "__main__":
    for row in convert(sys.stdin):
        print(row)
