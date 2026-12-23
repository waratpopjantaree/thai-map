const $ = (id) => document.getElementById(id);
const KINDS = {
  city: 'เมือง', town: 'เมือง', village: 'หมู่บ้าน', hamlet: 'หมู่บ้าน', suburb: 'ย่าน', neighbourhood: 'ย่าน', quarter: 'ย่าน',
  province: 'จังหวัด', state: 'จังหวัด', island: 'เกาะ', islet: 'เกาะ', road: 'ถนน', fuel: 'ปั๊มน้ำมัน', hospital: 'โรงพยาบาล', clinic: 'คลินิก',
  restaurant: 'ร้านอาหาร', fast_food: 'ร้านอาหาร', food_court: 'ศูนย์อาหาร', cafe: 'คาเฟ่', convenience: 'ร้านสะดวกซื้อ', supermarket: 'ซูเปอร์มาร์เก็ต',
  mall: 'ห้างสรรพสินค้า', marketplace: 'ตลาด', atm: 'ตู้ ATM', bank: 'ธนาคาร', police: 'สถานีตำรวจ', pharmacy: 'ร้านขายยา', toilets: 'ห้องน้ำ',
  place_of_worship: 'ศาสนสถาน', school: 'โรงเรียน', kindergarten: 'โรงเรียนอนุบาล', university: 'มหาวิทยาลัย', college: 'วิทยาลัย', hotel: 'โรงแรม',
  guest_house: 'ที่พัก', hostel: 'โฮสเทล', attraction: 'ที่เที่ยว', viewpoint: 'จุดชมวิว', museum: 'พิพิธภัณฑ์', park: 'สวน', beach: 'ชายหาด',
  waterfall: 'น้ำตก', peak: 'ยอดเขา', station: 'สถานีรถไฟ', halt: 'ที่หยุดรถไฟ', aerodrome: 'สนามบิน', parking: 'ที่จอดรถ',
  charging_station: 'ที่ชาร์จรถไฟฟ้า', government: 'หน่วยงานราชการ', townhall: 'ที่ว่าการ',
};
const CHIPS = [
  ['ปั๊มน้ำมัน', ['fuel']], ['ร้านอาหาร', ['restaurant', 'fast_food', 'food_court']], ['โรงพยาบาล', ['hospital', 'clinic']],
  ['ร้านสะดวกซื้อ', ['convenience', 'supermarket']], ['คาเฟ่', ['cafe']], ['ATM', ['atm', 'bank']], ['ร้านขายยา', ['pharmacy']],
  ['ที่พัก', ['hotel', 'guest_house', 'hostel']], ['ตำรวจ', ['police']], ['ห้องน้ำ', ['toilets']], ['ชาร์จรถ', ['charging_station']],
];
const BIG = new Set(['city', 'town', 'province', 'state', 'island']);
const kindName = (k) => KINDS[k] || 'สถานที่';
const mb = (n) => Math.round(n / 1e6).toLocaleString() + ' MB';

/* ---------- ที่เก็บแผนที่ในเครื่อง (IndexedDB) ---------- */
const db = new Promise((ok, no) => {
  const r = indexedDB.open('thaimap', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function store(method, ...args) {
  const tx = (await db).transaction('files', method.startsWith('get') ? 'readonly' : 'readwrite');
  const r = tx.objectStore('files')[method](...args);
  return new Promise((ok, no) => {
    tx.oncomplete = () => ok(r.result);
    tx.onerror = tx.onabort = () => no(tx.error);
  });
}
const latest = async () => {
  const r = await fetch('data/map.json', { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};

async function download(man, onProgress) {
  navigator.storage?.persist?.();
  // จอดับแล้วการโหลดจะหยุด
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const active = await store('get', 'active');
    const have = new Set();
    for (const k of await store('getAllKeys')) {
      if (k.startsWith(man.version + '/')) have.add(k);
      else if (k !== 'active' && !k.startsWith(active?.version + '/')) await store('delete', k);
    }
    const total = man.files.reduce((s, f) => s + f.size, 0);
    let done = 0;
    for (const f of man.files) {
      const key = `${man.version}/${f.name}`;
      if (!have.has(key)) {
        const r = await fetch('data/' + key);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const blob = await r.blob();
        if (blob.size !== f.size) throw new Error('ไฟล์มาไม่ครบ');
        await store('put', blob, key);
      }
      onProgress((done += f.size), total);
    }
    await store('put', man, 'active');
    if (active) for (const f of active.files) await store('delete', `${active.version}/${f.name}`);
  } finally {
    lock?.release();
  }
}

async function setup(man) {
  $('setup').hidden = false;
  $('ui').hidden = true;
  const text = $('setup-text'), bar = $('setup-bar'), go = $('setup-go');
  try {
    man ||= await latest();
  } catch {
    text.textContent = 'ยังไม่มีแผนที่ในเครื่อง ต่ออินเทอร์เน็ตแล้วลองใหม่';
    go.textContent = 'ลองใหม่';
    go.hidden = false;
    go.onclick = () => location.reload();
    return;
  }
  const total = man.files.reduce((s, f) => s + f.size, 0);
  text.textContent = `โหลดครั้งเดียว ${mb(total)} แนะนำให้ใช้ Wi-Fi หลังจากนั้นใช้ได้แม้ไม่มีเน็ต`;
  go.hidden = false;
  go.onclick = async () => {
    go.hidden = true;
    bar.hidden = false;
    text.textContent = 'กำลังเริ่มโหลด เปิดหน้านี้ค้างไว้';
    try {
      await download(man, (n, t) => {
        bar.value = n / t;
        text.textContent = `โหลดแล้ว ${mb(n)} จาก ${mb(t)} เปิดหน้านี้ค้างไว้`;
      });
      location.reload();
    } catch (e) {
      text.textContent = e.name === 'QuotaExceededError'
        ? `พื้นที่ในเครื่องไม่พอ ต้องว่างอย่างน้อย ${mb(total)}`
        : 'การโหลดหยุดกลางทาง กดโหลดต่อได้ ไม่ต้องเริ่มใหม่ ถ้ายังไม่ได้ให้ปิดแล้วเปิดแอปใหม่';
      go.textContent = 'โหลดต่อ';
      go.hidden = false;
    }
  };
}

/* ---------- แผนที่ ---------- */
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let dark = read('thaimap-dark', false);
let saved = read('thaimap-saved', []);
let measuring = null, me = null, map, rows = [], pin;

const fc = (features) => ({ type: 'FeatureCollection', features });
const pt = (c, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: c } });
const savedData = () => fc(saved.map((p) => pt([p.lng, p.lat], { name: p.name })));
const measureData = () => fc([
  ...(measuring || []).map((c) => pt(c)),
  ...(measuring?.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: measuring } }] : []),
]);

function style() {
  const name = dark ? 'dark' : 'light', accent = dark ? '#5fd0ba' : '#0b6e5f', halo = dark ? '#111' : '#fff';
  return {
    version: 8,
    glyphs: 'glyph://{fontstack}/{range}',
    sprite: new URL('lib/' + name, location.href).href,
    sources: {
      th: { type: 'vector', url: 'pmtiles://thailand', attribution: '© OpenStreetMap' },
      saved: { type: 'geojson', data: savedData() },
      measure: { type: 'geojson', data: measureData() },
    },
    layers: [
      ...basemaps.layers('th', basemaps.namedFlavor(name), { lang: 'th' }),
      { id: 'measure-line', type: 'line', source: 'measure', filter: ['==', '$type', 'LineString'], paint: { 'line-color': '#d9480f', 'line-width': 4 } },
      { id: 'measure-dot', type: 'circle', source: 'measure', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-width': 3, 'circle-stroke-color': '#d9480f' } },
      { id: 'saved-dot', type: 'circle', source: 'saved', paint: { 'circle-radius': 8, 'circle-color': accent, 'circle-stroke-width': 3, 'circle-stroke-color': halo } },
      { id: 'saved-name', type: 'symbol', source: 'saved', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 13, 'text-offset': [0, 1.2], 'text-anchor': 'top' }, paint: { 'text-color': accent, 'text-halo-color': halo, 'text-halo-width': 2 } },
    ],
  };
}

const dist = (a, b) => new maplibregl.LngLat(a.lng, a.lat).distanceTo(new maplibregl.LngLat(b.lng, b.lat));
const km = (m) => (m < 1000 ? Math.round(m) + ' ม.' : (m / 1000).toFixed(m < 1e5 ? 1 : 0) + ' กม.');

function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
function sheet(title, sub, ...kids) {
  $('sheet').replaceChildren(
    el('header', {}, el('h2', { textContent: title }), el('button', { textContent: 'ปิด', onclick: closeSheet })),
    el('p', { textContent: sub }), ...kids);
  $('sheet').hidden = false;
  $('sheet').scrollTop = 0;
}
function closeSheet() {
  $('sheet').hidden = true;
  pin?.remove();
  if (measuring) setMeasure(false);
}
const list = (places) => el('ul', {}, ...places.map((p) => el('li', {}, el('button', { onclick: () => show(p, true) },
  p.name || kindName(p.kind), el('small', { textContent: [kindName(p.kind), p.en, p.d != null && km(p.d)].filter(Boolean).join(' · ') })))));

function show(p, fly) {
  pin?.remove();
  pin = new maplibregl.Marker({ color: '#d9480f' }).setLngLat([p.lng, p.lat]).addTo(map);
  if (fly) map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), BIG.has(p.kind) ? 11 : 16) });
  const pos = `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
  const at = saved.findIndex((s) => s.lat === p.lat && s.lng === p.lng);
  const save = el('button', { className: 'primary', textContent: at < 0 ? 'บันทึกหมุด' : 'ลบหมุด' });
  save.onclick = () => {
    if (at < 0) {
      const name = nameBox.value.trim() || pos;
      saved.push({ name, kind: p.kind, lat: p.lat, lng: p.lng });
      p = { ...p, name };
    } else saved.splice(at, 1);
    localStorage.setItem('thaimap-saved', JSON.stringify(saved));
    map.getSource('saved').setData(savedData());
    show(p);
  };
  const nameBox = el('input', { value: p.name || '', placeholder: 'ตั้งชื่อหมุด', ariaLabel: 'ชื่อหมุด' });
  const share = el('button', { textContent: 'แชร์พิกัด' });
  share.onclick = async () => {
    const url = `https://www.google.com/maps?q=${p.lat},${p.lng}`;
    if (navigator.share) return navigator.share({ title: p.name || pos, url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    share.textContent = 'คัดลอกแล้ว';
  };
  sheet(p.name || (p.kind ? kindName(p.kind) : 'ตำแหน่งที่เลือก'),
    [p.kind && kindName(p.kind), p.en, pos, me && `ห่างจากคุณ ${km(dist(me, p))} (เส้นตรง)`].filter(Boolean).join(' · '),
    el('div', { className: 'row' }, ...(at < 0 ? [nameBox] : []), save, share));
}

function setMeasure(on) {
  measuring = on ? [] : null;
  $('b-measure').ariaPressed = String(on);
  map.getSource('measure').setData(measureData());
  if (on) { pin?.remove(); measureSheet(); } else $('sheet').hidden = true;
}
function measureSheet() {
  map.getSource('measure').setData(measureData());
  let m = 0;
  for (let i = 1; i < measuring.length; i++) m += new maplibregl.LngLat(...measuring[i - 1]).distanceTo(new maplibregl.LngLat(...measuring[i]));
  sheet(measuring.length > 1 ? km(m) : 'วัดระยะ', 'แตะบนแผนที่ทีละจุดเพื่อวัดระยะ',
    el('div', { className: 'row' }, el('button', { textContent: 'ถอยหนึ่งจุด', onclick: () => { measuring.pop(); measureSheet(); } })));
}

/* ---------- ค้นหา ---------- */
// แต่ละแถว: ชื่อ, อังกฤษ, ชนิด, lat, lng, ข้อความตัวเล็กไว้ค้น
function find(match) {
  const c = map.getCenter(), out = [];
  for (const r of rows) {
    const rank = match(r);
    if (rank == null) continue;
    const lat = +r[3], lng = +r[4];
    // ระยะโดยประมาณ ใช้แค่จัดอันดับ
    out.push([rank, Math.hypot(lat - c.lat, (lng - c.lng) * 0.97), r, lat, lng]);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 40)
    .map(([, , r, lat, lng]) => ({ name: r[0], en: r[1], kind: r[2], lat, lng, d: dist(c, { lat, lng }) }));
}
function results(title, places) {
  if (measuring) setMeasure(false);
  sheet(title, places.length ? 'ระยะวัดจากกลางจอ' : 'ไม่พบ ลองสะกดแบบอื่นหรือใช้คำสั้นลง', list(places));
}
function search() {
  const q = $('q').value.trim().toLowerCase();
  if (q.length < 2) return;
  results(`ผลค้นหา “${$('q').value.trim()}”`, find((r) => {
    const i = r[5].indexOf(q);
    if (i < 0) return null;
    return (BIG.has(r[2]) ? 0 : 2) + (i === 0 || r[5][i - 1] === '\t' ? 0 : 1);
  }));
}

async function start(active) {
  const blobs = await Promise.all(active.files.map((f) => store('get', `${active.version}/${f.name}`)));
  // เบราว์เซอร์อาจล้างที่เก็บเอง: ถ้าชิ้นไหนหาย ให้โหลดเฉพาะชิ้นนั้น
  if (blobs.some((b) => !b)) { await store('delete', 'active'); return setup(); }
  const places = blobs.pop();
  const protocol = new pmtiles.Protocol();
  protocol.add(new pmtiles.PMTiles(new pmtiles.FileSource(new File(blobs, 'thailand'))));
  maplibregl.addProtocol('pmtiles', protocol.tile);
  // ฟอนต์ช่วงที่ไม่ได้แนบมาให้คืนค่าว่าง ไม่งั้นป้ายทั้งแผ่นจะหาย
  maplibregl.addProtocol('glyph', async ({ url }) => {
    const r = await fetch(`fonts/${url.slice(8)}.pbf`).catch(() => null);
    return { data: r?.ok ? await r.arrayBuffer() : new ArrayBuffer(0) };
  });

  $('ui').hidden = false;
  document.documentElement.classList.toggle('dark', dark);
  $('b-dark').ariaPressed = String(dark);
  map = new maplibregl.Map({ container: 'map', style: style(), bounds: [[97.3, 5.6], [105.7, 20.5]], maxZoom: 20, hash: true, attributionControl: { compact: false } });
  window.map = map;
  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl(), 'bottom-left');
  const gps = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true, showUserHeading: true });
  map.addControl(gps, 'bottom-right');
  gps.on('geolocate', ({ coords }) => {
    me = { lat: coords.latitude, lng: coords.longitude };
    $('speed').hidden = !(coords.speed > 0.5);
    $('speed').textContent = Math.round(coords.speed * 3.6) + ' กม./ชม.';
  });
  gps.on('error', () => sheet('หาตำแหน่งไม่ได้', 'เปิด GPS และอนุญาตให้แอปนี้ใช้ตำแหน่ง แล้วลองอีกครั้ง'));
  gps.on('trackuserlocationend', () => { $('speed').hidden = true; });

  map.on('click', (e) => {
    if (measuring) { measuring.push(e.lngLat.toArray()); return measureSheet(); }
    const { x, y } = e.point;
    const hit = map.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]])
      .find((f) => f.geometry.type === 'Point' && (f.source === 'saved' || f.properties.name));
    if (hit?.source === 'saved') {
      const [lng, lat] = hit.geometry.coordinates;
      // พิกัดจากแผ่นแผนที่ถูกปัดเศษ จึงหาหมุดที่ใกล้สุดแทน
      return show(saved.reduce((a, b) => (dist(a, { lng, lat }) <= dist(b, { lng, lat }) ? a : b)));
    }
    if (hit) {
      const p = hit.properties, [lng, lat] = hit.geometry.coordinates;
      const name = p['name:th'] || p.name, en = p['name:en'];
      return show({ name, en: en === name ? '' : en, kind: p.kind_detail in KINDS ? p.kind_detail : p.kind, lat, lng });
    }
    show({ lat: e.lngLat.lat, lng: e.lngLat.lng });
  });

  $('search').onsubmit = (e) => { e.preventDefault(); $('q').blur(); search(); };
  let wait;
  $('q').oninput = () => { clearTimeout(wait); wait = setTimeout(search, 250); };
  $('chips').append(...CHIPS.map(([label, kinds]) => el('button', { textContent: label, onclick: () => results(label + 'ใกล้เคียง', find((r) => (kinds.includes(r[2]) ? 0 : null))) })));
  $('b-saved').onclick = () => {
    if (measuring) setMeasure(false);
    sheet('หมุดของฉัน', saved.length ? 'เก็บอยู่ในเครื่องนี้เท่านั้น' : 'ยังไม่มีหมุด แตะบนแผนที่แล้วกดบันทึกหมุด', list(saved));
  };
  $('b-measure').onclick = () => setMeasure(!measuring);
  $('b-dark').onclick = () => {
    dark = !dark;
    localStorage.setItem('thaimap-dark', dark);
    document.documentElement.classList.toggle('dark', dark);
    $('b-dark').ariaPressed = String(dark);
    map.setStyle(style());
  };

  latest().then((man) => {
    if (man.version === active.version) return;
    $('b-update').hidden = false;
    $('b-update').onclick = () => setup(man);
  }).catch(() => {}); // ออฟไลน์อยู่ ใช้แผนที่เดิมต่อ

  rows = (await places.text()).trim().split('\n').map((l) => {
    const r = l.split('\t');
    r.push(`${r[0]}\t${r[1]}`.toLowerCase());
    return r;
  });
}

navigator.serviceWorker?.register('sw.js');
store('get', 'active').then((a) => (a ? start(a) : setup())).catch((e) => {
  $('setup').hidden = false;
  $('setup-text').textContent = 'เปิดที่เก็บข้อมูลในเครื่องไม่ได้: ' + e.message;
});
