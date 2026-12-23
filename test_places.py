import json

from places import convert


def f(kind, coords, **tags):
    return json.dumps({"geometry": {"type": kind, "coordinates": coords}, "properties": tags})


rows = list(convert([
    f("Point", [100.5, 13.75], place="city", name="Bangkok", **{"name:th": "กรุงเทพ\tมหานคร", "name:en": "Bangkok"}),
    f("Polygon", [[[100, 13], [102, 13], [102, 15], [100, 15], [100, 13]]], amenity="school", name="ร.ร."),
    f("LineString", [[100, 13], [102, 13], [102, 15], [100, 13]], amenity="school", name="ร.ร."),
    f("LineString", [[100, 13], [100.01, 13], [100.02, 13]], highway="primary", name="สุขุมวิท"),
    f("LineString", [[100.01, 13], [100.011, 13], [100.02, 13]], highway="primary", name="สุขุมวิท"),
    f("Point", [100, 13], amenity="atm"),
    f("Point", [100, 13], amenity="bench"),
]))
assert rows == [
    "กรุงเทพ มหานคร\tBangkok\tcity\t13.75000\t100.50000",
    "ร.ร.\t\tschool\t14.00000\t101.00000",
    "สุขุมวิท\t\troad\t13.00000\t100.01000",
    "\t\tatm\t13.00000\t100.00000",
], rows
print("ok")
