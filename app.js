/* งาน QC รายลัง · หน้าเว็บ v1.2 (ห้อง 06 · 17/12/69 · v1.1: ปืนยิงบาร์โค้ด + ปิด/เปิดกล้อง (คอม) · ซ่อนช่องล็อต · ไอคอนหน้าจอ
 *   v1.3 (18/12/69 · K-46 ข้อ 5 · รุ้งเคาะ 13:39): เปิดช่อง "เลข PO" ในหน้าแจกงาน · สแกน QR/บาร์โค้ดใบสั่งซื้อ A4 (กล้อง/ปืน/รูป) · ป้ายสินค้า ≠ PO · ปุ่ม "PO เดิม" (ลังถัดไป PO เดียวกัน)
 *   v1.4 (18/12/69 · ไอซ์ตอบ K-46 · รุ้งเคาะ 17:16): คนแจกงาน "✏️ แก้จำนวน" ลังที่แจกวันนี้ยังไม่เสร็จ · ป้าเริ่มแล้ว = ถาม [ตอนแจกใส่จำนวนผิด] / [ของในลังไม่ครบ/เกินจริง]
 *        จอป้า: เข้าขั้นนับดึงจำนวนล่าสุด + ส่ง shown ตอนบันทึก · ถูกแก้ระหว่างนับ = ป้ายเหลืองให้นับใหม่ · "พี่พรแจก" → ชื่อคนแจกจริง
 *   v1.7 (25/12/69 · K-61 · รุ้งเคาะ 21:23): ปุ่ม "📷 ถ่ายใบ PO จีน" (สต็อค) สแกน QR บนใบเป็นหลัก → ถ่ายใบจดลัง → มาครบแล้ว/ยังมีมาอีก · ไม่มีรูปใส่หมายเหตุ · แก้/ย้าย/เอาออก/เปิดกลับได้
 *        · ปุ่มสแกนเลข PO ในหน้าแจกงาน เปลี่ยนชื่อเป็น "สแกน PO แจกงาน" (วิธีทำงานเดิม)
 *   v1.8 (26/12/69 · K-61 · รุ้ง 15:22 ขอลองหน้างาน): ปุ่ม "🚚 รับของจาก LS" (สต็อค) เลือกเลขตู้ → นับลัง → ลังขาด → ถ่ายใบส่งของ → วัดขนาดลัง · จอไม่โชว์ขนาด LS จนวัดครบ 2 ลัง
 *   v1.8.1 (27/12/69 · รุ้งเคาะ 08:26 ตามห้อง 07): วัดลัง — ถาม "ลังนี้เลขท้ายอะไร" เมื่อขนาดใกล้แถวอื่นกว่า · LS เล็กกว่า = จดไว้ ไม่วัดซ้ำ
 *   v1.2: ลิงก์เปิดครั้งเดียวจากปุ่ม "งาน QC" ในน้องวิ๊ง (#t=) → แลกเป็นรหัสเครื่อง · รายชื่อเรียงทีม QC ก่อน แล้ว "มาช่วย")
 * ต่อ API: Apps Script "QC สแกนทดสอบ (ห้อง 06)" (POST text/plain JSON {a,k,p?,...})
 * ไม่มีข้อมูลบริษัทในไฟล์นี้ · รหัสส่วนตัวมาจากลิงก์ (#k= หรือ ?k=) แล้วเก็บในเครื่อง (localStorage) และลบออกจากแถบที่อยู่
 */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbxM6OprVBIPHk0u-xS7gEtJ8Lt6GgEOTgadS4POt779YMvMjzA4otTzwO0XO_DoC91b/exec';
  var VER = 'web-v1.8.1';
  var SHOW_LOT = true;  // v1.3 เปิด (รุ้ง 18/12: ใบสั่งซื้อ A4 ทุกลังมี QR เลข PO · เทมเพลต "ใช้อันนี้แหละ")
  var TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  var KEY_RE = /^[A-Za-z0-9]{24,64}$/;
  var LS = {
    get: function (k) { try { return localStorage.getItem('qc_' + k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('qc_' + k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('qc_' + k); } catch (e) {} }
  };
  // ทางทดสอบ (ห้อง 06): ?api=<url> ใช้ได้เฉพาะ localhost
  try {
    var tu = new URLSearchParams(location.search).get('api');
    if (tu && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) API = tu;
  } catch (e) {}

  var S = { key: null, me: null, pid: null, jobs: [], job: null, ticks: {}, randN: 0, randNeed: 3, count: 0,
            defect: { kind: '', n: 1, photo: '' }, prod: null, form: null, camMode: '', lastScan: '', lastAt: 0, handling: false };

  // ---------- เครื่องมือ ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function normG(raw) { var s = String(raw || '').replace(/\s+/g, '').toUpperCase(); return /^[A-Z0-9]{4,32}$/.test(s) ? s : ''; }
  /** v1.3 อ่านเลข PO จากที่สแกน: QR อาจเป็นเลขล้วนหรือมีข้อความ/ลิงก์ปน → หา PO… · ป้ายสินค้า (GTIN 885…) = ไม่ใช่ PO */
  function parsePO(raw) {
    var s = String(raw || '').replace(/\s+/g, ' ').trim(), u = s.toUpperCase();
    var m = u.match(/(?:^|[^A-Z0-9])(PO[A-Z0-9\-]{4,36})(?![A-Z0-9])/);
    if (m) return { po: m[1] };
    var g = normG(s);
    if (g && /^885/.test(g)) return { err: 'prod' };
    if (!s) return { err: 'empty' };
    return { po: s.slice(0, 40), odd: true };
  }
  function lastPO() { return LS.get('pod') === today() ? (LS.get('po') || '') : ''; }
  /** v1.5 ป้ายลังค้างจากวันก่อน */
  function dayTag(j) { if (!j || !j.day || j.day === today()) return ''; var d = j.day.split('-'); return ' <span class="st" style="background:#fff3c4;color:#5a4300">ค้างจาก ' + Number(d[2]) + '/' + Number(d[1]) + '</span>'; }
  function tail(g) { var m = String(g).match(/[A-Z][A-Z0-9]*$/); return m ? m[0] : String(g); }
  function isBoss() { return !!(S.me && /แจกงาน|หัวหน้า/.test(S.me.role || '')); }
  function img(src, cls, alt) { return src ? '<img class="' + cls + '" src="' + esc(src) + '" alt="' + esc(alt || 'รูปสินค้า') + '" loading="lazy">' : '<div class="' + cls + '"></div>'; }
  var AC = null;
  function audio() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
  function beep(ok) {
    try {
      audio(); if (!AC) return;
      var seq = ok ? [[880, 0, .15]] : [[300, 0, .35], [220, .45, .35], [300, .9, .35], [220, 1.35, .5]];
      seq.forEach(function (x) { var o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = x[0]; g.gain.value = .4; o.connect(g); g.connect(AC.destination); o.start(AC.currentTime + x[1]); o.stop(AC.currentTime + x[1] + x[2]); });
    } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate(ok ? 120 : [400, 150, 400, 150, 600]); } catch (e) {}
  }
  var toastT = null;
  function toast(t, bad) { if (!t) return; var el = $('toast'); el.textContent = t; el.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(function () { el.className = ''; }, bad ? 5000 : 2600); }
  function busy(on, t) { $('busytxt').textContent = t || 'กำลังบันทึก…'; $('busy').className = on ? 'on' : ''; }
  var lastScr = '';
  function paint(top, bottom, cam, name) {
    var keep = name && name === lastScr, y = window.scrollY; lastScr = name || '';
    if (!cam) { camStop(); S.camScreen = null; }
    $('top').innerHTML = top || ''; $('bottom').innerHTML = bottom || '';
    var f = document.querySelector('div.full.red, div.full.yel'); if (f) f.remove();
    $('camwrap').className = (cam && camPref() === 'on') ? 'on' : '';
    window.scrollTo(0, keep ? y : 0);
  }
  function overlay(html, cls) { var f = document.querySelector('div.full.red, div.full.yel'); if (f) f.remove(); var d = document.createElement('div'); d.className = 'full ' + cls; d.innerHTML = html; document.body.appendChild(d); }
  function bar(title, right, color) {
    return '<div class="bar ' + (color || '') + '"><b>' + esc(title) + '</b><span>' + (right || '') + '</span></div>';
  }
  function whoRight() {
    var s = '<span class="who">' + esc(S.me ? S.me.name : '') + '</span>';
    if (S.me && S.me.type === 'เครื่อง') s += ' <button class="link" style="color:#fff" data-go="changePerson">เปลี่ยนคน</button>';
    return s;
  }

  // ---------- API ----------
  var ERR = {
    auth: 'ลิงก์นี้ใช้ไม่ได้แล้ว ขอลิงก์ใหม่จากทราย', action: 'ระบบไม่รู้จักคำสั่ง (แจ้งทราย)', person: 'ยังไม่ได้เลือกชื่อ',
    role: 'ชื่อนี้ไม่มีสิทธิ์แจกงาน', g: 'อ่านป้ายไม่ได้ ลองสแกนใหม่', to: 'ไม่พบชื่อคนรับงาน', qty: 'จำนวนไม่ถูกต้อง',
    input: 'ข้อมูลไม่ครบ ลองใหม่', job: 'ไม่พบงานนี้ (อาจเป็นงานของคนอื่น)', kind: 'เลือกแบบของเสียก่อน',
    photo: 'รูปใช้ไม่ได้ ลองถ่ายใหม่', type: 'ชนิดเรื่องไม่ถูกต้อง', busy: 'ระบบยุ่งอยู่ ลองอีกครั้ง', server: 'ระบบขัดข้อง ลองอีกครั้ง (ถ้าซ้ำแจ้งทราย)',
    net: 'เน็ตไม่ต่อ/ช้า ลองอีกครั้ง', dup: 'รอสักครู่ ระบบกำลังทำงาน แล้วกดอีกครั้ง',
    used: 'ปุ่มนี้ใช้ไปแล้ว · กดปุ่ม "📦 งาน QC" ในน้องวิ๊งใหม่อีกครั้ง', expired: 'ปุ่มนี้หมดเวลาแล้ว · กดปุ่ม "📦 งาน QC" ในน้องวิ๊งใหม่อีกครั้ง',
    link: 'ปุ่มนี้ใช้ไม่ได้ · กดปุ่ม "📦 งาน QC" ในน้องวิ๊งใหม่อีกครั้ง',
    day: 'ลังนี้ค้างเกิน 7 วัน แก้ไม่ได้ (บอกทราย)', same: 'เท่าเดิม ไม่ต้องแก้', cancelled: 'ลังนี้ถูกยกเลิกแล้ว',
    done: 'ลังนี้นับเสร็จแล้ว แก้ไม่ได้ · ถ้าการ์ดนับไม่ครบขึ้นในกลุ่ม ให้กด "✏️ ตอนแจกใส่จำนวนผิด" ที่การ์ด',
    porole: 'ปุ่มนี้สำหรับทีมสต็อคค่ะ', po: 'เลข PO ไม่ถูกต้อง · สแกน QR บนใบ PO ใหม่', round: 'ใบนี้แบ่งรถกับเรือ · เลือกรอบก่อน', why2: 'เลือกเหตุผลก่อน',
    mix: 'ใส่เลข PO ที่มาปนกันก่อน (คนละใบกับใบนี้)', text: 'พิมพ์หมายเหตุก่อน', item: 'รายการนี้ถูกเอาออกหรือย้ายไปแล้ว',
    ct: 'ไม่พบตู้นี้ กลับไปเลือกใหม่', rxsum: 'จำนวนลังที่ขาด ยังไม่ตรงกับที่นับได้', side: 'ใส่ กว้าง ยาว สูง ให้ครบ',
    why: 'ลังนี้เริ่มทำแล้ว · เลือกเหตุผลก่อน', qtychanged: 'จำนวนลังนี้ถูกแก้ · นับใหม่อีกครั้ง'
  };
  function post(a, p) {
    var body = { a: a, k: S.key, v: VER };
    if (S.pid) body.p = S.pid;
    for (var x in (p || {})) body[x] = p[x];
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 40000);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, err: 'net' }; })
      .then(function (r) { clearTimeout(t); return r || { ok: false, err: 'server' }; });
  }
  /** เรียก API พร้อมจอ "กำลังบันทึก…" กันกดซ้ำ · ยุ่ง = ลองซ้ำเอง 1 ครั้ง */
  function call(a, p, txt) {
    if (S.calling) return Promise.resolve({ ok: false, err: 'dup' });
    S.calling = true; busy(true, txt);
    return post(a, p).then(function (r) {
      if (!r.ok && r.err === 'busy') return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return post(a, p); });
      return r;
    }).then(function (r) {
      S.calling = false; busy(false);
      if (!r.ok && r.err === 'auth') { LS.del('k'); S.key = null; screenBadKey(); }
      return r;
    });
  }
  function errText(r) { var e = r && r.err; return Object.prototype.hasOwnProperty.call(ERR, e) ? ERR[e] : ('ไม่สำเร็จ (' + esc(e) + ')'); }

  // ---------- กล้อง ----------
  var qr = null, camOn = false, camStarting = false, stopP = null;
  function formats() { var F = window.Html5QrcodeSupportedFormats; return F ? [F.CODE_128, F.CODE_39, F.EAN_13, F.QR_CODE] : undefined; }
  function scanner() {
    if (!qr) qr = new Html5Qrcode('reader', { formatsToSupport: formats(), experimentalFeatures: { useBarCodeDetectorIfSupported: true }, verbose: false });
    return qr;
  }
  function camPref() { var v = LS.get('cam'); return v ? v : (TOUCH ? 'on' : 'off'); }
  function camStart(mode) {
    S.camMode = mode;
    if (camPref() === 'off') { $('camwrap').className = ''; return Promise.resolve(false); }
    if (stopP) return stopP.then(function () { return S.camMode === mode ? camStart(mode) : false; });
    if (camOn || camStarting) return Promise.resolve(true);
    camStarting = true;
    return scanner().start({ facingMode: 'environment' },
      { fps: 10, qrbox: function (w, h) { return { width: Math.floor(w * 0.9), height: Math.floor(Math.min(h, w) * 0.4) }; }, aspectRatio: 1.333 },
      function (txt) { onScan(txt, 'กล้อง'); }, function () {})
      .then(function () { camOn = true; camStarting = false; if (!S.camMode) camStop(); return true; })
      .catch(function (e) {
        camStarting = false; camOn = false;
        var m = $('camerr'); if (m) m.innerHTML = '❌ เปิดกล้องไม่ได้ · กดปุ่ม "ถ่ายรูปป้ายแทน" ได้<br><span class="small">' + esc((e && e.name ? e.name + ' ' : '') + String((e && e.message) || e).slice(0, 120)) + '</span>';
        return false;
      });
  }
  function camStop() {
    S.camMode = '';
    if (!qr || !camOn) return Promise.resolve();
    camOn = false;
    stopP = qr.stop().catch(function () {}).then(function () { stopP = null; });
    return stopP;
  }
  function camPause() { try { if (qr && camOn) qr.pause(true); } catch (e) {} }
  function camResume() { try { if (qr && camOn) qr.resume(); } catch (e) {} }
  function onScan(txt, how) {
    var now = Date.now();
    if (S.handling) return;
    if (txt === S.lastScan && now - S.lastAt < 3000) return;
    S.lastScan = txt; S.lastAt = now;
    var mode = S.camMode; if (!mode) return;
    S.handling = true; camPause();
    Promise.resolve(HANDLERS[mode](txt, how)).catch(function () {}).then(function () {
      S.handling = false;
      if (S.camMode) setTimeout(camResume, S.camMode === 'random' ? 2000 : 600);
    });
  }
  function fromPhoto(input) {
    var f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    var mode = S.camMode;
    var go = function () {
      busy(true, 'กำลังอ่านรูป…');
      return scanner().scanFile(f, false).then(function (txt) { busy(false); S.camMode = mode; S.lastScan = ''; onScan(txt, 'รูปถ่าย'); })
        .catch(function () { busy(false); S.camMode = mode; toast('อ่านจากรูปไม่ได้ ลองถ่ายใกล้ขึ้น ไม่ให้แสงสะท้อน', true); if (camOn) camResume(); });
    };
    if (camOn) camStop().then(go); else (stopP || Promise.resolve()).then(go);
  }
  function camBlock(hint) {
    var sub = camPref() === 'on' ? 'ส่องป้ายให้อยู่ในกรอบ · ถ้ากล้องขึ้นถามให้กด "อนุญาต"' + (TOUCH ? '' : ' · ยิงปืนบาร์โค้ดได้ด้วย') : '🔫 ยิงปืนบาร์โค้ดที่ป้ายได้เลย (กล้องปิดอยู่)';
    return '<div class="pad" style="padding-bottom:4px"><div class="h">' + hint + '</div><div id="camerr" class="muted">' + sub + '</div></div>';
  }
  function camFoot(extra) {
    var t = TOUCH ? '<button class="btn dark" data-go="labelPhoto">' + (/data-go="(poList|poMixBack|poBack)"/.test(extra || '') ? '🔳 สแกนไม่ติด ถ่ายเฉพาะ QR' : '📸 ถ่ายรูปป้ายแทน') + '</button>' : '';
    if (!TOUCH || camPref() === 'off') t += '<button class="btn line" data-go="camToggle">' + (camPref() === 'on' ? '🔫 ใช้ปืนยิงอย่างเดียว (ปิดกล้อง)' : '📷 เปิดกล้อง') + '</button>';
    return '<div class="foot">' + t + (extra || '') + '</div>';
  }
  /** ปืนยิงบาร์โค้ด (เสียบ USB/บลูทูธ · พิมพ์เร็วแล้วกด Enter) · อ่านจากปุ่มจริง (e.code) จึงไม่เพี้ยนเมื่อคีย์บอร์ดเป็นภาษาไทย */
  var GUN = { buf: '', t0: 0, last: 0, el: null, val: '' };
  function gunChar(e) {
    var c = e.code || '';
    if (/^Key[A-Z]$/.test(c)) return c.slice(3);
    if (/^Digit[0-9]$/.test(c)) return c.slice(5);
    if (/^Numpad[0-9]$/.test(c)) return c.slice(6);
    return { Minus: '-', NumpadSubtract: '-', Slash: '/', NumpadDivide: '/', Period: '.', NumpadDecimal: '.', Space: ' ' }[c] || null;
  }
  document.addEventListener('keydown', function (e) {
    var now = Date.now();
    if (e.key === 'Enter' || e.key === 'Tab' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      var n = GUN.buf.length, fast = n >= 4 && now - GUN.last < 120 && (GUN.last - GUN.t0) / Math.max(1, n - 1) < 45;
      var code = GUN.buf; GUN.buf = '';
      if (!fast) return;
      e.preventDefault(); e.stopPropagation();
      if (GUN.el) { GUN.el.value = GUN.val; GUN.el.blur(); }
      if (S.calling) return;
      if (!S.camMode && $('flot') && SHOW_LOT) { var pr = parsePO(code); if (!pr.err) { setLot(code, false); return; } }   // v1.3 ยิงใบ PO ในหน้าแจกงาน
      if (!S.camMode) { beep(false); toast($('asave') ? 'กด "บันทึก" ลังนี้ก่อน แล้วค่อยยิงลังถัดไป' : 'ยังไม่อยู่หน้าสแกน', true); return; }
      S.lastScan = ''; onScan(code, 'ปืน');
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) { GUN.buf = ''; return; }
    var ch = gunChar(e);
    if (ch === null) { if (!/Shift|CapsLock/.test(e.key)) GUN.buf = ''; return; }
    if (!GUN.buf || now - GUN.last > 80) {
      var a = document.activeElement;
      GUN.buf = ''; GUN.t0 = now; GUN.el = (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) ? a : null; GUN.val = GUN.el ? GUN.el.value : '';
    }
    GUN.buf += ch; GUN.last = now;
  }, true);

  // ---------- เริ่ม ----------
  function readKeyFromUrl() {
    var k = null;
    var h = location.hash.replace(/^#/, ''), hp = new URLSearchParams(h), sp = new URLSearchParams(location.search);
    if (hp.get('k')) k = hp.get('k'); else if (sp.get('k')) k = sp.get('k');
    var t = hp.get('t') || sp.get('t');
    S.openT = (t && /^[A-Za-z0-9]{32,64}$/.test(t)) ? t : null;
    if (hp.get('go') === 'po' || sp.get('go') === 'po') S.goPo = true;                  // v1.7 ปุ่ม 📷 ถ่ายใบ PO จีน ในน้องวิ๊ง
    if (h || sp.get('k') || sp.get('t')) {
      sp.delete('k'); sp.delete('t'); sp.delete('go');
      var q = sp.toString();
      try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '')); } catch (e) {}
    }
    return (k && KEY_RE.test(k)) ? k : null;
  }
  function boot() {
    var k = readKeyFromUrl();
    if (k) { LS.set('k', k); LS.del('p'); LS.del('pd'); }
    if (S.openT) return openWithLink(S.openT);
    S.key = LS.get('k');
    if (!S.key) return screenNoKey();
    startMe();
  }
  /** v1.2: ลิงก์จากปุ่มในน้องวิ๊ง → แลกเป็นรหัสเครื่อง (ครั้งเดียว) */
  function openWithLink(t) {
    S.openT = null;
    paint(bar('งาน QC', ''), '<div class="pad"><div class="h">กำลังเปิด…</div></div>');
    call('activate', { t: t }, 'กำลังเปิด…').then(function (r) {
      if (r.ok && r.k) { LS.set('k', r.k); LS.del('p'); LS.del('pd'); S.key = r.k; return startMe(); }
      S.key = LS.get('k');
      if (S.key && (r.err === 'used' || r.err === 'expired')) return startMe();   // เครื่องนี้เคยเปิดแล้ว → ใช้รหัสเดิม
      if (r.err === 'net' || r.err === 'server' || r.err === 'busy') { S.retry = function () { openWithLink(t); }; return screenRetry(r); }
      paint(bar('งาน QC', ''), '<div class="pad"><div class="note">' + errText(r) + '</div><div class="muted">ถ้าไม่มีปุ่ม "📦 งาน QC" ในเมนู บอกทรายนะคะ</div></div>');
    });
  }
  function startMe() {
    paint(bar('งาน QC', ''), '<div class="pad"><div class="h">กำลังเปิด…</div></div>');
    call('me', {}, 'กำลังเปิด…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') screenRetry(r); return; }
      S.me = r;
      if (r.type === 'เครื่อง') {
        var pid = LS.get('p'), pd = LS.get('pd');
        if (pid && pd === today() && (r.people || []).some(function (x) { return x.id === pid; })) return choosePerson(pid);
        return screenPick();
      }
      afterMe();
    });
  }
  function afterMe() { if (S.goPo && canPo()) { S.goPo = false; return screenPoScan(); } S.goPo = false; if (isBoss()) screenMenu(); else screenHome(); }
  function canPo() { return !!(S.me && (/สต็อค/.test(S.me.role || '') || S.me.id === 'P01')); }
  function screenRetry(r) {
    paint(bar('งาน QC', ''), '<div class="pad"><div class="yellow">' + errText(r) + '</div></div><div class="foot"><button class="btn" data-go="reload">ลองใหม่</button></div>');
  }
  function screenBadKey() {
    camStop();
    paint(bar('งาน QC', ''), '<div class="pad"><div class="note">เครื่องนี้ยังเปิดงานไม่ได้<br>กดปุ่ม "📦 งาน QC" ในเมนูน้องวิ๊ง<br><span style="font-size:16px">(ถ้าไม่มีปุ่ม บอกทราย)</span></div></div><div class="foot"><button class="btn line" data-go="camTest">ทดสอบกล้องอย่างเดียว</button></div>');
  }
  function screenNoKey() {
    paint(bar('งาน QC', ''), '<div class="pad"><div class="yellow">ลิงก์นี้ยังไม่มีรหัสส่วนตัว · <b>ใช้ทดสอบกล้องได้อย่างเดียว</b><br>จะเริ่มงาน QC ให้กดปุ่ม "📦 งาน QC" ในเมนูน้องวิ๊ง</div></div><div class="foot"><button class="btn green" data-go="camTest">▶ ทดสอบสแกนป้าย</button></div>');
  }

  // ---------- โหมดทดสอบกล้อง (ไม่มีรหัส · ไม่ส่งอะไร) ----------
  var testN = 0;
  function screenCamTest() {
    paint(bar('ทดสอบสแกนป้าย', '<span class="small" style="color:#fff">ไม่บันทึกอะไร</span>') + camBlock('📷 ส่องป้ายสินค้า'),
      '<div class="pad"><div id="testres" class="msg" style="background:#f3f5f8;color:#1b1b1b">รอสแกน…</div><div class="small">เครื่อง: ' + esc(navigator.userAgent.slice(0, 120)) + '</div></div>' + camFoot('<button class="btn line" data-go="back">กลับ</button>'), true, 'test'); S.camScreen = screenCamTest;
    camStart('test');
  }

  // ---------- มือถือกลาง: เลือกชื่อ ----------
  /** รายชื่อ: ทีม QC ก่อน แล้ว "มาช่วย" (คนทีมอื่น) */
  function peopleGrid(attr, sel, cls) {
    var all = S.me.people || [], qc = [], other = [];
    all.forEach(function (p) { (/QC/i.test(p.role || '') ? qc : other).push(p); });
    var btn = function (p) { return '<button class="pick' + (cls || '') + (sel === p.id ? ' on' : '') + '" data-' + attr + '="' + esc(p.id) + '">' + esc(p.name) + '</button>'; };
    if (!all.length) return '<div class="muted">ยังไม่มีรายชื่อ (แจ้งทราย)</div>';
    var h = '<div class="grid2">' + (qc.length ? qc : other).map(btn).join('') + '</div>';
    if (qc.length && other.length) h += '<div class="h" style="font-size:17px;color:#4a5560">มาช่วย</div><div class="grid2">' + other.map(btn).join('') + '</div>';
    return h;
  }
  function screenPick() {
    S.pid = null;
    paint(bar('งาน QC · ' + (S.me.device || 'มือถือกลาง'), ''), '<div class="pad"><div class="h" style="font-size:26px">ใครใช้เครื่องนี้ตอนนี้</div>' + peopleGrid('pid', '') + '</div>');
  }
  function choosePerson(pid) {
    var p = (S.me.people || []).filter(function (x) { return x.id === pid; })[0];
    if (!p) return screenPick();
    S.pid = pid; LS.set('p', pid); LS.set('pd', today());
    call('me', {}, 'กำลังเปิด…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') screenRetry(r); return; }
      var people = S.me.people, dev = S.me.device;
      S.me = r; S.me.people = r.people || people; S.me.device = r.device || dev;
      S.me.name = p.name; if (!S.me.role && p.role) S.me.role = p.role;
      afterMe();
    });
  }

  // ---------- เมนูหัวหน้า/ผู้แจกงาน ----------
  function screenMenu() {
    paint(bar('งาน QC', whoRight(), 'blue'),
      '<div class="pad" style="gap:16px;padding-top:24px"><button class="btn big" data-go="assign">📦 แจกงาน QC</button>' +
      (S.me.rx ? '<div><button class="btn big rx" data-go="rx">🚚 รับของจาก LS</button><div class="muted" style="text-align:center;margin-top:4px">นับลัง · วัดขนาดลัง (ทดลอง)</div></div>' : '') +
      (canPo() ? '<div><button class="btn big po" data-go="po">📷 ถ่ายใบ PO จีน</button><div class="muted" style="text-align:center;margin-top:4px">นับเสร็จแล้ว ถ่ายใบจดลัง</div></div>' : '') +
      '<button class="btn big green" data-go="home">🔍 สแกนลัง (งานของฉัน)</button><button class="btn big line" data-go="hist">🔎 ประวัติ QC (ย้อนหลัง)</button></div>');
  }

  // ---------- จอป้า: หน้าแรก ----------
  function screenHome() {
    S.job = null;
    paint(bar('งาน QC', whoRight()) + camBlock('สแกนป้ายสินค้าในลัง เพื่อเริ่มลังใหม่'), '<div class="pad"><div id="jobs" class="muted">กำลังโหลดงานวันนี้…</div></div>' +
      camFoot(isBoss() ? '<button class="btn line" data-go="menu">กลับเมนู</button>' : '<button class="btn line" data-go="refresh">โหลดงานใหม่</button>'), true, 'home'); S.camScreen = screenHome;
    camStart('box');
    post('mytasks', {}).then(function (r) {
      var el = $('jobs'); if (!el) return;
      if (!r.ok) { el.innerHTML = '<span class="muted">' + errText(r) + '</span>'; return; }
      S.jobs = r.jobs || [];
      if (!S.jobs.length) { el.innerHTML = '<div class="yellow">วันนี้ยังไม่มีลังที่แจกให้ · รอพี่พรแจกงาน</div>'; return; }
      var done = S.jobs.filter(function (j) { return j.status === 'เสร็จ'; }).length;
      var carry = S.jobs.filter(function (j) { return j.day && j.day !== today(); }).length;
      el.innerHTML = '<div class="h">งานวันนี้ ' + S.jobs.length + ' ลัง · เสร็จ ' + done + (carry ? ' · ค้างจากวันก่อน ' + carry : '') + '</div><div class="jobs">' + S.jobs.map(function (j) {
        var st = j.status === 'เสร็จ' ? '<span class="st ok">เสร็จ ' + esc(j.counted) + '</span>' : (j.status === 'กำลังทำ' ? '<span class="st go">กำลังทำ</span>' : '<span class="st">รอทำ</span>');
        return '<div class="job">' + img(j.img, '', j.code) + '<div class="t"><b>' + esc(j.code) + '</b> · ' + esc(j.qty) + ' ชิ้น' + dayTag(j) + '<div>' + esc(j.name) + '</div></div>' + st + '</div>';
      }).join('') + '</div>';
    });
  }
  function boxNo(j) {
    var i = S.jobs.map(function (x) { return x.j; }).indexOf(j);
    return S.jobs.length ? ('ลังที่ ' + (i >= 0 ? i + 1 : S.jobs.length + 1) + ' / ' + Math.max(S.jobs.length, i + 1)) : '';
  }
  function onBoxScan(raw) {
    var g = normG(raw);
    if (!g) { beep(false); toast('อ่านได้แต่ไม่ใช่ป้ายสินค้า ลองใหม่', true); return; }
    return call('open', { g: g, raw: String(raw).slice(0, 60) }, 'กำลังเช็กลัง…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') { beep(false); toast(errText(r), true); } return; }
      if (!r.match) { camStop(); beep(false); return screenWrong({ g: g, code: r.code, name: r.name, known: r.known, j: '' }); }
      beep(true); camStop();
      S.job = r; S.ticks = loadTicks(r.j);
      if (!S.jobs.some(function (x) { return x.j === r.j; })) S.jobs.push(r);
      screenJob();
      if (!r.known) {
        overlay('<div class="big">สินค้าใหม่</div><div class="mid">ยังไม่มีในระบบ<br>ทำงานต่อได้ตามปกติ</div><div class="box">รหัส <b>' + esc(r.code) + '</b><br><span class="small">' + esc(g) + '</span></div><div class="foot"><button class="btn green" data-go="closeFull">ทำต่อ</button></div>', 'yel');
      }
    });
  }

  // ---------- จอป้า: งานของลัง ----------
  function loadTicks(j) { try { return JSON.parse(LS.get('t_' + j) || '{}'); } catch (e) { return {}; } }
  function saveTicks() { if (S.job) LS.set('t_' + S.job.j, JSON.stringify(S.ticks)); }
  function screenJob() {
    var J = S.job;
    if (J.status === 'เสร็จ') {
      paint(bar(J.code, boxNo(J.j)), img(J.img, 'hero', J.code) + '<div class="pad"><div class="done"><b>ลังนี้เสร็จแล้ว</b>' + esc(J.counted) + ' ชิ้น</div></div><div class="foot"><button class="btn" data-go="home">สแกนลังถัดไป</button><button class="btn warn" data-go="defect">เจอของเสีย / มีปัญหา</button></div>');
      return;
    }
    var tasks = J.tasks || [];
    var all = tasks.every(function (t) { return S.ticks[t]; });
    var th = tasks.map(function (t) { return '<button class="task' + (S.ticks[t] ? ' on' : '') + '" data-tick="' + esc(t) + '"><i>' + (S.ticks[t] ? '✓' : '') + '</i>' + esc(t) + '</button>'; }).join('');
    paint(bar('งาน QC · ' + (S.me.name || ''), boxNo(J.j)),
      img(J.img, 'hero', J.code) +
      '<div class="pad"><div class="row" style="justify-content:space-between"><div><div class="code">' + esc(J.code) + '</div><div class="name">' + esc(J.name || 'สินค้าใหม่ (ยังไม่มีชื่อในระบบ)') + '</div></div>' +
      '<div class="qtybox">ลังนี้<b>' + esc(J.qty) + '</b>ชิ้น</div></div>' +
      (J.note ? '<div class="note">ข้อควรดู: ' + esc(J.note) + '</div>' : '') +
      (tasks.length ? '<div class="h">แตะเมื่อทำเสร็จ</div>' + th : '') + '</div>' +
      '<div class="foot"><button class="btn warn" data-go="defect">เจอของเสีย / มีปัญหา</button><button class="btn" data-go="random"' + (all ? '' : ' disabled') + '>ต่อไป: สแกนสุ่ม ' + Math.min(3, J.qty || 3) + ' ชิ้น</button>' +
      (all ? '' : '<div class="muted" style="text-align:center">แตะงานให้ครบก่อน</div>') + '<button class="link" data-go="home">กลับหน้าแรก</button></div>', false, 'job');
  }

  // ---------- จอป้า: สุ่ม 3 ชิ้น ----------
  function screenRandom() {
    var J = S.job; S.randNeed = Math.max(1, Math.min(3, J.qty || 3));
    var dots = ''; for (var i = 0; i < S.randNeed; i++) dots += '<div class="dot' + (i < S.randN ? ' ok' : '') + '">' + (i < S.randN ? '✓' : (i + 1)) + '</div>';
    var fin = S.randN >= S.randNeed;
    paint(bar(J.code + ' · สแกนสุ่ม', boxNo(J.j)) +
      (fin ? '' : camBlock('หยิบ ' + S.randNeed + ' ชิ้นที่ติดป้ายแล้ว สแกนทีละชิ้น<br><span class="muted">สแกนชิ้นหนึ่งแล้วเปลี่ยนเป็นชิ้นใหม่</span>')),
      '<div class="pad"><div class="dots">' + dots + '</div><div class="msg' + (fin ? ' allok' : '') + '">' + (fin ? 'ตรงครบ ' + S.randNeed + ' ชิ้น ✓ ป้ายถูกต้อง' : 'ตรงแล้ว ' + S.randN + ' ชิ้น · อีก ' + (S.randNeed - S.randN) + ' ชิ้น') + '</div></div>' +
      (fin ? '<div class="foot"><button class="btn" data-go="count">ต่อไป: ยืนยันจำนวน</button></div>' : camFoot('<button class="link" data-go="job">กลับ</button>')), !fin, 'random'); S.camScreen = screenRandom;
    if (!fin) camStart('random'); else camStop();
  }
  function onRandomScan(raw) {
    var g = normG(raw), J = S.job;
    post('check', { j: J.j, g: g || 'X000', raw: String(raw).slice(0, 60) }); // บันทึกเบื้องหลัง (ไม่ต้องรอ)
    if (g && g === J.g) { beep(true); S.randN++; screenRandom(); return; }
    camStop(); beep(false);
    screenWrong({ g: g, code: g ? tail(g) : String(raw).slice(0, 20), name: '', known: true, j: J.j, random: true });
  }

  // ---------- จอแดง: ไม่ตรง ----------
  function screenWrong(w) {
    S.wrong = w;
    var mine = S.job ? '<br>ลังของงานนี้: <b>' + esc(S.job.code) + '</b>' : '';
    overlay('<div style="font-size:110px;line-height:1">✖</div><div class="big">ไม่ตรง<br>หยุดก่อนนะ</div>' +
      '<div class="mid">' + (w.random ? 'ชิ้นนี้ป้ายไม่ตรงกับสินค้าในลัง' : 'ลังนี้ยังไม่ได้แจกให้วันนี้<br>หรือป้ายติดผิดสินค้า') + '</div>' +
      '<div class="box">สแกนได้: <b>' + esc(w.code) + '</b> ' + esc(w.name || '') + mine + '</div>' +
      '<div class="foot"><button class="btn white" data-go="wrongReport">แจ้งหัวหน้า</button><div>กดแล้วรอขึ้นแถบเขียว · แล้วเรียกหัวหน้ามาดูด้วยนะ</div>' +
      '<div style="height:56px"></div><button class="link" data-go="wrongBack">✕ ไม่แจ้ง · กลับไปสแกนใหม่</button></div>', 'red');
  }
  function wrongReport() {
    if (S.calling) { toast('รอสักครู่ ระบบกำลังทำงาน แล้วกดอีกครั้ง', true); return; }
    var w = S.wrong || {}, p = { type: 'สแกนไม่ตรง', qty: 1 };
    if (w.j) p.j = w.j; else p.g = w.g;
    if (!p.j && !p.g) { toast('อ่านป้ายไม่ได้ แจ้งหัวหน้าด้วยปากก่อน', true); return; }
    call('issue', p, 'กำลังแจ้งหัวหน้า…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      toast('บันทึกแล้ว ✓ เรียกหัวหน้ามาดูด้วยนะ');
      S.wrong = null;
      if (S.job && w.random) { S.randN = 0; screenJob(); } else screenHome();
    });
  }

  // ---------- จอป้า: ยืนยันจำนวน ----------
  function screenCount(mode) {
    var J = S.job; camStop();
    var mid;
    if (mode === 'adjust') {
      var d = S.count - J.qty;
      mid = '<div class="pad" style="align-items:center"><div class="stepper"><button data-go="cMinus" aria-label="ลด">−</button><div class="n">' + S.count + '</div><button data-go="cPlus" aria-label="เพิ่ม">+</button></div>' +
        '<div style="color:#6b3f00;font-size:18px">ต่างจากที่แจก ' + (d > 0 ? '+' : '') + d + ' ชิ้น' + (d ? ' · ระบบบันทึกไว้ บอกหัวหน้าด้วย' : '') + '</div>' +
        '<button class="btn" data-go="cSave">บันทึก ' + S.count + ' ชิ้น</button><button class="link" data-go="countAsk">กลับ</button></div>';
    } else {
      mid = '<div class="pad"><button class="btn big green" style="min-height:110px" data-go="cFull">ครบ ' + esc(J.qty) + ' ชิ้น</button><button class="btn warn" style="min-height:72px;font-size:24px" data-go="cShort">ไม่ครบ / เกิน</button></div>';
    }
    paint(bar(J.code + ' · ยืนยันจำนวน', boxNo(J.j)),
      '<div class="pad"><div class="row">' + img(J.img, 'thumb', J.code) + '<div class="name">' + esc(J.name) + '<br><span class="muted">' + esc(J.by || 'หัวหน้า') + 'แจก ' + esc(J.qty) + ' ชิ้น</span></div></div>' + (S.qtyNote ? '<div class="note">' + esc(S.qtyNote) + '</div>' : '') +
      '<div class="h" style="font-size:26px;text-align:center">นับได้ครบ ' + esc(J.qty) + ' ชิ้นไหม</div><div class="yellow" style="text-align:center">นับ<b>รวม</b>ชิ้นเสียในตะกร้าแดงด้วย · นับเสร็จแล้วค่อยแจ้งของเสีย</div></div>' + mid,
      false, 'count-' + (mode || 'ask'));
  }
  function countSave(n) {
    var J = S.job;
    call('done', { j: J.j, counted: n, shown: J.qty }).then(function (r) {
      if (!r.ok && r.err === 'qtychanged') { qtyChanged(r.qty); return; }
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      S.qtyNote = '';
      J.status = 'เสร็จ'; J.counted = n; LS.del('t_' + J.j);
      var txt = r.already ? 'ลังนี้บันทึกไว้แล้ว' : (r.mismatch ? n + ' ชิ้น (แจก ' + J.qty + ') · บันทึกแล้ว บอกหัวหน้าด้วยนะ' : 'ครบ ' + n + ' ชิ้น · ลังนี้เสร็จแล้ว');
      beep(true);
      S.doneTxt = txt; S.doneDefects = 0; S.doneList = (r.defects || []).slice(); screenAfterCount();
    });
  }
  /** v1.6.1 นับเสร็จ → ถามว่ามีของเสียไหม (ทั้งครบและไม่ครบ เจอเสียได้ · รุ้ง 19/12 15:22) */
  function screenAfterCount() {
    var J = S.job, L = S.doneList || [], n = L.length;
    var list = n ? '<div class="yellow" style="margin-top:10px"><b>ลังนี้แจ้งของเสียไว้แล้ว ' + n + ' เรื่อง</b>' + L.map(function (x) { return '<div>🟧 ' + esc(x.kind) + ' ' + esc(x.n) + ' ชิ้น</div>'; }).join('') +
      '<div class="muted">ชิ้นที่แจ้งแล้ว ไม่ต้องแจ้งซ้ำ</div></div>' : '';
    paint(bar(J.code + ' · นับเสร็จ', boxNo(J.j)), '<div class="pad"><div class="done"><b>บันทึกแล้ว</b>' + esc(S.doneTxt || '') + '</div>' + list +
      '<div class="h" style="font-size:26px;text-align:center">' + (n ? 'มีของเสีย<b>เพิ่ม</b>จากนี้ไหม?' : 'ลังนี้มีของเสียไหม?') + '</div>' +
      '<button class="btn big green" data-go="home">' + (n ? '✅ ไม่มีเพิ่ม → สแกนลังถัดไป' : '✅ ไม่มีของเสีย → สแกนลังถัดไป') + '</button>' +
      '<button class="btn warn" style="min-height:72px;font-size:24px" data-go="defect">🟧 ' + (n ? 'มีเพิ่ม' : 'มีของเสีย') + ' → แจ้ง</button></div>', false, 'afterdone');
  }

  /** v1.4 คนแจกแก้จำนวนระหว่างป้านับ → ป้ายเหลือง + นับใหม่ */
  function qtyChanged(n) {
    var J = S.job; if (!J || !(n >= 1)) return;
    var old = J.qty; J.qty = n; S.count = n;
    S.qtyNote = (J.by || 'หัวหน้า') + 'แก้จำนวนลังนี้เป็น ' + n + ' ชิ้น (เดิม ' + old + ') · นับใหม่อีกครั้ง';
    beep(false); screenCount();
  }
  /** v1.4 เข้าขั้นนับ: ดึงจำนวนล่าสุดจากระบบ (ไม่ต้องรอ) */
  function countEnter() {
    var J = S.job; S.qtyNote = ''; screenCount();
    post('mytasks', {}).then(function (r) {
      if (!r.ok || !S.job || S.job.j !== J.j || !/^count/.test(lastScr)) return;
      var x = (r.jobs || []).filter(function (y) { return y.j === J.j; })[0];
      if (x && x.qty !== J.qty && x.status !== 'เสร็จ') qtyChanged(x.qty);
    });
  }

  // ---------- จอแจกงาน: ✏️ แก้จำนวน (v1.4) ----------
  function screenFixList() {
    camStop(); S.fix = null;
    paint(bar('✏️ แก้ลังที่แจก', '', 'blue'),
      '<div class="pad"><div class="muted">แตะลังที่จะแก้จำนวน / เลข PO / ยกเลิก · ลังที่นับเสร็จแล้ว แก้ได้แค่เลข PO</div><div id="fixjobs" class="muted">กำลังโหลด…</div></div>' +
      '<div class="foot"><button class="btn line" data-go="assign">กลับไปแจกงาน</button></div>', false, 'fixlist');
    post('myjobs', {}).then(function (r) {
      var el = $('fixjobs'); if (!el) return;
      if (!r.ok) { el.innerHTML = errText(r); return; }
      S.fixJobs = r.jobs || [];
      if (!S.fixJobs.length) { el.innerHTML = '<div class="yellow">ไม่มีลังที่แก้ได้</div>'; return; }
      el.innerHTML = '<div class="jobs">' + S.fixJobs.map(function (j) {
        var st = j.status === 'เสร็จ' ? '<span class="st ok">เสร็จแล้ว</span>' : (j.status === 'กำลังทำ' ? '<span class="st go">กำลังทำ</span>' : '<span class="st">รอทำ</span>');
        return '<button class="job" style="background:#fff;text-align:left;cursor:pointer;font:inherit" data-fix="' + esc(j.j) + '">' + img(j.img, '', j.code) +
          '<div class="t"><b>' + esc(j.code) + '</b> · ' + esc(j.qty) + ' ชิ้น' + dayTag(j) + '<div>' + esc(j.toName) + (j.lot ? ' · ' + esc(j.lot) : '') + (j.by ? ' · แจกโดย ' + esc(j.by) : '') + '</div></div>' + st + '</button>';
      }).join('') + '</div>';
    });
  }
  function screenFix() {
    var F = S.fix, J = F.job, done = J.status === 'เสร็จ';
    if (F.lot === undefined) F.lot = J.lot || '';
    var lotChanged = F.lot !== (J.lot || '');
    var qtyPart = done
      ? '<div class="yellow" style="margin-top:12px">นับเสร็จแล้ว ' + esc(J.counted) + ' ชิ้น · จำนวนแก้ที่นี่ไม่ได้ (ถ้าการ์ดนับไม่ครบขึ้นในกลุ่ม กด "✏️ ตอนแจกใส่จำนวนผิด" ที่การ์ด)</div>'
      : '<div class="h" style="text-align:center">จำนวนที่ถูกต้อง</div><div class="stepper"><button data-go="fMinus" aria-label="ลด">−</button><div class="n">' + F.n + '</div><button data-go="fPlus" aria-label="เพิ่ม">+</button></div>' +
        '<div class="row" style="justify-content:center"><input id="fixn" class="num" type="number" inputmode="numeric" min="1" max="5000" value="' + F.n + '"></div>' +
        '<button class="btn green" style="margin-top:10px" data-go="fSave"' + (F.n !== J.qty ? '' : ' disabled') + '>บันทึก ' + F.n + ' ชิ้น</button>';
    paint(bar('✏️ แก้ลัง · ' + J.code, '', 'blue'),
      '<div class="pad"><div class="row">' + img(J.img, 'thumb', J.code) + '<div><div class="code" style="font-size:28px">' + esc(J.code) + dayTag(J) + '</div><div class="name">' + esc(J.name || '') + '</div>' +
      '<div class="muted">ให้ ' + esc(J.toName) + ' · ตอนนี้ ' + esc(J.qty) + ' ชิ้น' + (J.status === 'กำลังทำ' ? ' · เริ่มทำแล้ว' : '') + '</div></div></div>' + qtyPart +
      '<div class="h">เลข PO <span class="muted">(ตอนนี้: ' + esc(J.lot || 'ไม่มี') + ')</span></div>' +
      '<div class="row"><input id="fixlot" class="txt" maxlength="40" value="' + esc(F.lot) + '" placeholder="เช่น POWT…"></div><button class="chip" data-go="fLotScan" style="width:100%">สแกน PO แจกงาน</button>' +
      '<button class="btn line" style="margin-top:10px" data-go="fLotSave"' + (lotChanged ? '' : ' disabled') + '>บันทึกเลข PO</button>' +
      (done ? '' : '<div class="h">เปลี่ยนคนทำ <span class="muted">(คนเดิมไม่มา / งานรีบ)</span></div>' + peopleGrid('reto', J.to) +
        '<div style="height:18px"></div><button class="btn white" style="color:#b3261e;border-color:#b3261e" data-go="fCancel">🗑 ยกเลิกลังนี้ (แจกซ้ำ / แจกผิด)</button>') +
      '</div><div class="foot"><button class="link" data-go="fixList">กลับ</button></div>', false, 'fix');
  }
  function fixRead() {
    var el = $('fixn'); if (el && S.fix) { var v = Math.floor(Number(el.value)); if (v >= 1 && v <= 5000) S.fix.n = v; }
    var l = $('fixlot'); if (l && S.fix) S.fix.lot = l.value.trim();
  }
  /** v1.5 แก้เลข PO */
  function fixLotSave() {
    fixRead(); var F = S.fix, J = F.job;
    if (F.lot === (J.lot || '')) { toast(ERR.same, true); return; }
    call('fixlot', { j: J.j, lot: F.lot }, 'กำลังแก้เลข PO…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); if (r.err === 'day' || r.err === 'job' || r.err === 'cancelled') screenFixList(); return; }
      beep(true); toast('แก้เลข PO ' + J.code + ': ' + (r.old || 'ไม่มี') + ' → ' + (r.lot || 'ไม่มี'));
      screenFixList();
    });
  }
  function screenFixLotScan() {
    fixRead();
    paint(bar('สแกน PO แจกงาน', '', 'blue') + camBlock('ส่อง QR บนใบสั่งซื้อ (มุมขวาบน ใต้ Tracking Number)'), camFoot('<button class="btn line" data-go="fLotBack">กลับ</button>'), true, 'fixlotscan'); S.camScreen = screenFixLotScan;
    camStart('fixlot');
  }
  function setFixLot(raw) {
    var r = parsePO(raw);
    if (r.err === 'prod') { beep(false); toast('นี่คือป้ายสินค้า ไม่ใช่ใบ PO · สแกน QR บนใบสั่งซื้อ', true); return; }
    if (r.err) { beep(false); toast('อ่านไม่ได้ ลองใหม่', true); return; }
    beep(true); camStop(); S.fix.lot = r.po; screenFix();
    toast(r.odd ? 'ใส่แล้ว แต่ไม่ขึ้นต้นด้วย PO · ตรวจอีกครั้ง แล้วกดบันทึก' : 'เลข PO ' + r.po + ' · กด "บันทึกเลข PO"', !!r.odd);
  }
  /** v1.5.1 เปลี่ยนคนทำ (ถามก่อน) */
  function screenReassign(to) {
    fixRead(); var J = S.fix.job;
    if (to === J.to) { toast('ลังนี้เป็นของ ' + J.toName + ' อยู่แล้ว', true); return; }
    var p = (S.me.people || []).filter(function (x) { return x.id === to; })[0]; if (!p) return;
    S.fix.reto = to;
    overlay('<div class="big">ย้ายให้ ' + esc(p.name) + '?</div><div class="mid">' + esc(J.code) + ' · ' + esc(J.qty) + ' ชิ้น' + dayTag(J) + '<br>จาก ' + esc(J.toName) +
      (J.status === 'กำลังทำ' ? '<br><b>' + esc(J.toName) + ' เริ่มทำไปแล้ว</b> · ' + esc(p.name) + ' ทำต่อ ตอนจบนับทั้งลัง' : '') + '</div>' +
      '<div class="foot"><button class="btn green" data-go="fReYes">ย้ายให้ ' + esc(p.name) + '</button><div style="height:20px"></div><button class="link" data-go="fixBack">✕ ไม่ย้าย</button></div>', 'yel');
  }
  function fixReassign() {
    var J = S.fix.job, to = S.fix.reto;
    call('reassign', { j: J.j, to: to }, 'กำลังย้าย…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); screenFixList(); return; }
      beep(true); toast('ย้ายแล้ว ' + J.code + ': ' + r.fromName + ' → ' + r.toName + (r.started ? ' · บอก ' + r.toName + ' ให้สแกนลังนี้ทำต่อ' : '')); screenFixList();
    });
  }
  /** v1.5 ยกเลิกลัง (ถามก่อน) */
  function screenFixCancel() {
    fixRead(); var J = S.fix.job;
    overlay('<div class="big">ยกเลิกลังนี้?</div><div class="mid">' + esc(J.code) + ' · ' + esc(J.qty) + ' ชิ้น · ' + esc(J.toName) + dayTag(J) +
      (J.status === 'กำลังทำ' ? '<br><b>เริ่มทำลังนี้แล้ว</b>' : '') + '<br>ใช้เมื่อแจกซ้ำ หรือแจกผิดคน/ผิดลัง</div>' +
      '<div class="foot"><button class="btn" style="background:#b3261e" data-go="fCancelYes">ยกเลิกลังนี้</button><div style="height:20px"></div><button class="link" data-go="fixBack">✕ ไม่ยกเลิก</button></div>', 'yel');
  }
  function fixCancel() {
    var J = S.fix.job;
    call('cancel', { j: J.j }, 'กำลังยกเลิก…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); screenFixList(); return; }
      beep(true); toast('ยกเลิกแล้ว ' + J.code + ' ' + J.qty + ' ชิ้น · ' + J.toName); screenFixList();
    });
  }
  function fixSave(why) {
    fixRead(); var F = S.fix, J = F.job, p = { j: J.j, qty: F.n };
    if (why) p.why = why;
    call('fixqty', p, 'กำลังแก้จำนวน…').then(function (r) {
      if (!r.ok && r.err === 'why') { J.status = 'กำลังทำ'; return screenFixWhy(); }
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); if (r.err === 'done' || r.err === 'day' || r.err === 'job' || r.err === 'cancelled') screenFixList(); return; }
      beep(true); toast('แก้แล้ว ' + J.code + ' ' + r.old + ' → ' + r.qty + ' ชิ้น' + (r.started ? ' · จอคนทำจะเปลี่ยนตาม' : ''));
      screenFixList();
    });
  }
  function screenFixWhy() {
    var F = S.fix, J = F.job;
    overlay('<div class="big">ลังนี้เริ่มทำแล้ว</div><div class="mid">' + esc(J.code) + ' · ' + esc(J.qty) + ' → ' + F.n + ' ชิ้น<br>แก้เพราะอะไร</div>' +
      '<div class="foot"><button class="btn green" data-go="fTypo">ตอนแจกใส่จำนวนผิด</button><div style="height:12px"></div>' +
      '<button class="btn white" style="color:#6b3f00;font-size:24px" data-go="fReal">ของในลังไม่ครบ/เกินจริง</button><div style="height:20px"></div><button class="link" data-go="fixBack">✕ กลับ</button></div>', 'yel');
  }
  function screenFixReal() {
    overlay('<div class="big">ไม่ต้องแก้จำนวน</div><div class="mid">ให้คนทำนับของจริง<br>แล้วกด <b>"ไม่ครบ / เกิน"</b><br>ระบบจะแจ้งหัวหน้าในกลุ่มเอง</div>' +
      '<div class="foot"><button class="btn green" data-go="fixList">เข้าใจแล้ว</button></div>', 'yel');
  }

  // ---------- จอป้า: ของเสีย ----------
  function screenDefect() {
    var J = S.job, D = S.defect; camStop();
    var kinds = (S.me.defects || []).map(function (k) { return '<button class="pick or' + (D.kind === k ? ' on' : '') + '" data-kind="' + esc(k) + '">' + esc(k) + '</button>'; }).join('');
    var ready = !!D.kind;
    paint(bar(J.code + ' · แจ้งของเสีย', esc(S.me.name), 'orange'),
      '<div class="pad"><div class="h">1. เป็นแบบไหน</div><div class="grid2">' + kinds + '</div>' +
      '<div class="h">2. เสียกี่ชิ้น</div><div class="stepper"><button data-go="dMinus" aria-label="ลด">−</button><div class="n">' + D.n + '</div><button data-go="dPlus" aria-label="เพิ่ม">+</button></div>' +
      '<div class="h">3. ถ่ายรูปของเสีย (ไม่บังคับ)</div><div class="row"><button class="btn dark" data-go="shoot">📷 ' + (D.photo ? 'ถ่ายใหม่' : 'ถ่ายรูป') + '</button>' + (D.photo ? '<img class="thumb" src="' + D.photo + '" alt="รูปของเสีย">' : '') + '</div>' +
      '<div class="muted">แยกชิ้นเสียใส่ตะกร้าแดง · ตอนนับจำนวน นับรวมชิ้นเสียด้วย</div></div>' +
      '<div class="foot"><button class="btn" style="background:#b3261e" data-go="dSend"' + (ready ? '' : ' disabled') + '>ส่งแจ้งหัวหน้า</button>' +
      (ready ? (D.photo ? '' : '<div class="muted" style="text-align:center">กล้องใช้ได้ ถ่ายรูปแนบด้วยนะ · ถ่ายไม่ได้ ส่งได้เลย</div>') : '<div class="muted" style="text-align:center">เลือกแบบก่อน</div>') +
      '<button class="link" data-go="defectBack">ยกเลิก</button></div>', false, 'defect');
  }
  /** ย่อรูปในเครื่องให้ ≤1.4MB (API รับ ≤1.5MB) */
  function shrink(file, side0, q0, max0) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var side = side0 || 1280, q = q0 || 0.72, out = '';
          for (var i = 0; i < 6; i++) {
            var s = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight));
            var c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            out = c.toDataURL('image/jpeg', q);
            if ((out.length - 23) * 0.75 <= (max0 || 1400000)) break;
            side = Math.round(side * 0.8); q = Math.max(0.5, q - 0.06);
          }
          URL.revokeObjectURL(u); ok(out);
        } catch (e) { URL.revokeObjectURL(u); no(e); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('img')); };
      im.src = u;
    });
  }
  function defectSend() {
    var D = S.defect, J = S.job, sent = { kind: D.kind, n: D.n };
    call('issue', { type: 'ของเสีย', j: J.j, kind: D.kind, qty: D.n, photo: D.photo }, D.photo ? 'กำลังส่งรูป…' : 'กำลังส่ง…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      S.defect = { kind: '', n: 1, photo: '' };
      toast('บันทึกแล้ว ✓ แยกชิ้นเสียใส่ตะกร้าแดง · บอกหัวหน้าด้วยนะ');
      if (S.afterDefect === 'done') { (S.doneList = S.doneList || []).push({ kind: sent.kind, n: sent.n }); return screenAfterCount(); }
      S.afterDefect === 'count' ? screenCount() : screenJob();
    });
  }

  // ---------- จอแจกงาน ----------
  function assignedToday() { return LS.get('ad') === today() ? Number(LS.get('an') || 0) : 0; }
  function screenAssignScan() {
    S.prod = null; S.form = null;
    paint(bar('แจกงาน QC · ' + (S.me.name || ''), 'แจกแล้ว ' + assignedToday() + ' ลัง', 'blue') + camBlock('สแกนป้ายสินค้าในลังที่จะแจก'),
      camFoot('<button class="btn line" data-go="fixList">✏️ แก้จำนวน / PO / ยกเลิก ลังที่แจก</button><button class="btn line" data-go="menu">กลับเมนู</button>'), true, 'ascan'); S.camScreen = screenAssignScan;
    camStart('assign');
  }
  function onAssignScan(raw) {
    var g = normG(raw);
    if (!g) { beep(false); toast('อ่านได้แต่ไม่ใช่ป้ายสินค้า ลองใหม่', true); return; }
    return call('product', { g: g, raw: String(raw).slice(0, 60) }, 'กำลังดูสินค้า…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') { beep(false); toast(errText(r), true); } return; }
      beep(true); camStop();
      S.prod = r;
      var tasks = (r.tasks && r.tasks.length) ? r.tasks.slice() : ['แปะบาร์โค้ด', 'QC'];
      S.form = { to: '', qty: '', tasks: tasks, note: r.note || '', lot: '' };
      screenAssignForm();
    });
  }
  function readForm() {
    if (!S.form) return;
    var q = $('fqty'), n = $('fnote'), l = $('flot');
    if (q) S.form.qty = q.value; if (n) S.form.note = n.value; if (l) S.form.lot = l.value;
  }
  function screenAssignForm() {
    camStop();
    var P = S.prod, F = S.form;
    var ppl = peopleGrid('to', F.to);
    var tasks = (S.me.tasks || []).map(function (t) { var on = F.tasks.indexOf(t) >= 0; return '<button class="chip' + (on ? ' on' : '') + '" data-task="' + esc(t) + '">' + (on ? '✓ ' : '') + esc(t) + '</button>'; }).join('');
    var ok = F.to && Number(F.qty) >= 1;
    paint(bar('แจกงาน QC · ' + (S.me.name || ''), 'แจกแล้ว ' + assignedToday() + ' ลัง', 'blue'),
      '<div class="pad"><div class="row">' + img(P.img, 'thumb', P.code) + '<div><div class="code" style="font-size:28px">' + esc(P.code) + '</div><div class="name">' + esc(P.name || '') + '</div>' +
      (P.found ? '<div style="color:#1e6b3a;font-weight:700;font-size:15px">สแกนแล้ว ✓</div>' : '') + '</div></div>' +
      (P.found ? '' : '<div class="yellow"><b>สินค้าใหม่ ยังไม่มีในระบบ</b> · แจกต่อได้ (ระบบใช้รหัส ' + esc(P.code) + ')</div>') +
      (!SHOW_LOT ? '' : '<div class="h">เลข PO <span class="muted">(สแกน QR ใบสั่งซื้อที่ติดลัง' + (TOUCH ? '' : ' หรือยิงปืน') + ')</span></div>' +
      '<div class="row"><input id="flot" class="txt" maxlength="40" value="' + esc(F.lot) + '" placeholder="เช่น POWT…"></div><button class="chip" data-go="lotScan" style="width:100%">สแกน PO แจกงาน</button>' +
      '<div class="chips">' + (lastPO() && F.lot !== lastPO() ? '<button class="chip" data-go="lotLast">↺ PO เดิม ' + esc(lastPO()) + '</button>' : '') +
      '<button class="chip blue' + (F.lot === 'ไม่แน่ใจ' ? ' on' : '') + '" data-go="lotUnsure">ไม่มีใบ/ไม่แน่ใจ</button></div>') +
      '<div class="h">1. ให้ใคร</div>' + ppl +
      '<div class="h">2. จำนวนชิ้น</div><div class="row" style="justify-content:center"><button class="chip" style="width:64px;height:60px;font-size:30px" data-go="qMinus">−</button><input id="fqty" class="num" type="number" inputmode="numeric" min="1" max="5000" value="' + esc(F.qty) + '"><button class="chip" style="width:64px;height:60px;font-size:30px" data-go="qPlus">+</button></div>' +
      '<div class="h">3. งาน <span class="muted">(จำจากครั้งก่อนของสินค้านี้ · แก้ได้)</span></div><div class="chips">' + tasks + '</div>' +
      '<div class="h">4. ข้อควรดู <span class="muted">(ไม่บังคับ)</span></div><input id="fnote" class="txt" maxlength="120" value="' + esc(F.note) + '"></div>' +
      '<div class="foot"><button class="btn green" data-go="aSave" id="asave"' + (ok ? '' : ' disabled') + '>บันทึก แล้วสแกนลังถัดไป</button>' +
      '<button class="link" data-go="assign">ยกเลิกลังนี้</button></div>', false, 'aform');
  }
  function refreshSave() { readForm(); var b = $('asave'); if (b) b.disabled = !(S.form.to && Number(S.form.qty) >= 1); }
  function assignSave() {
    readForm();
    var F = S.form, P = S.prod, n = Math.floor(Number(F.qty));
    if (!F.to) { toast('เลือกคนรับงานก่อน', true); return; }
    if (!(n >= 1 && n <= 5000)) { toast('ใส่จำนวนชิ้น 1–5000', true); return; }
    var who = (S.me.people || []).filter(function (p) { return p.id === F.to; })[0];
    call('assign', { g: P.g, to: F.to, qty: n, tasks: F.tasks, note: F.note, lot: F.lot }).then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      if (!r.merged) { LS.set('an', String(assignedToday() + 1)); LS.set('ad', today()); }
      if (F.lot && F.lot !== 'ไม่แน่ใจ') { LS.set('po', F.lot); LS.set('pod', today()); }   // v1.3 จำ PO ล่าสุดของวัน
      var old = (r.older || [])[0], od = old ? old.day.split('-') : null;
      if (old) { beep(false); toast('แจกแล้ว แต่ ' + (who ? who.name : '') + ' ยังมีลัง ' + P.code + ' ค้างจาก ' + Number(od[2]) + '/' + Number(od[1]) + ' (' + old.qty + ' ชิ้น) · ถ้าแจกซ้ำ กด ✏️ แล้วยกเลิกลังที่เกิน', true); }
      else toast((r.merged ? 'รวมกับงานเดิม → ' + r.qty + ' ชิ้น' : 'แจกแล้ว ' + n + ' ชิ้น') + ' · ' + (who ? who.name : ''));
      screenAssignScan();
    });
  }
  function screenLotScan() {
    readForm();
    paint(bar('สแกน PO แจกงาน', '', 'blue') + camBlock('ส่อง QR บนใบสั่งซื้อ (มุมขวาบน ใต้ Tracking Number)'), camFoot('<button class="btn line" data-go="lotBack">กลับ</button>'), true, 'lot'); S.camScreen = screenLotScan;
    camStart('lot');
  }

  function setLot(raw, fromCam) {                                      // v1.3 ใส่เลข PO จากกล้อง/รูป/ปืน
    var r = parsePO(raw);
    if (r.err === 'prod') { beep(false); toast('นี่คือป้ายสินค้า ไม่ใช่ใบ PO · สแกน QR บนใบสั่งซื้อ', true); return; }
    if (r.err) { beep(false); toast('อ่านไม่ได้ ลองใหม่', true); return; }
    beep(true); if (fromCam) camStop();
    readForm(); S.form.lot = r.po; screenAssignForm();
    toast(r.odd ? 'ใส่แล้ว แต่ไม่ขึ้นต้นด้วย PO · ตรวจอีกครั้ง' : 'เลข PO ' + r.po, !!r.odd);
  }
  // ---------- v1.6 ประวัติ QC (ดูอย่างเดียว · คนแจกงาน/หัวหน้า) ----------
  function dm(d) { if (!d) return ''; var a = String(d).split('-'); return Number(a[2]) + '/' + Number(a[1]); }
  function screenHist() {
    paint(bar('🔎 ประวัติ QC', '', 'blue') + camBlock('สแกนป้ายสินค้า หรือ QR ใบ PO'),
      '<div class="pad"><div class="row"><input id="hq" class="txt" maxlength="40" placeholder="หรือพิมพ์ รหัสสินค้า / เลข PO" value="' + esc(S.histQ || '') + '"><button class="chip" data-go="histGo" style="white-space:nowrap">ค้นหา</button></div>' +
      '<div class="muted">ย้อนหลัง 90 วัน · ดูอย่างเดียว แก้ไม่ได้ (แก้ลังใช้ปุ่ม ✏️ ในหน้าแจกงาน)</div></div>' +
      camFoot('<button class="btn line" data-go="menu">กลับเมนู</button>'), true, 'hist');
    S.camScreen = screenHist; camStart('hist');
  }
  function histFind(raw) {
    var p = parsePO(raw), q;
    if (!p.err && !p.odd) q = p.po; else q = normG(raw) || String(raw || '').replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9\-]{3,40}$/.test(q)) { beep(false); toast('อ่านไม่ได้ ลองใหม่ หรือพิมพ์รหัสสินค้า / เลข PO', true); return; }
    S.histQ = q; camStop();
    return call('hist', { s: q }, 'กำลังค้นประวัติ…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return screenHist(); }
      beep(true); S.histR = r; screenHistRes();
    });
  }
  function histIssue(x) {
    var ic = x.type === 'ของเสีย' ? '🟧' : (x.type === 'นับไม่ครบ' ? '🟨' : '🟥');
    var what = x.type === 'นับไม่ครบ' ? (x.kind || 'ไม่ตรง') + ' ' + Math.abs(x.n) + ' ชิ้น' : x.type + (x.kind ? ' · ' + x.kind : '') + ' ' + Math.abs(x.n) + ' ชิ้น';
    var res = x.res || (x.st === 'ปิดแล้ว' ? 'ปิดแล้ว' : (x.st || 'ยังไม่ปิด'));
    return '<div style="font-size:16px;margin-top:4px;white-space:normal">' + ic + ' ' + esc(what) + ' → <b>' + esc(res) + '</b>' + (x.wh ? ' · ' + esc(x.wh) : '') +
      (x.by ? ' <span class="muted">(' + esc(x.by) + ')</span>' : '') +
      (/^https:\/\/drive\.google\.com\//.test(x.photo) ? ' <a href="' + esc(x.photo) + '" target="_blank" rel="noopener">📷 รูป</a>' : '') + '</div>';
  }
  function screenHistRes() {
    var r = S.histR, m = r.sum || {}, po = r.mode === 'po';
    var head = po ? '<div class="code" style="font-size:24px;word-break:break-all">PO ' + esc(r.s) + '</div>'
      : '<div class="row">' + img(r.img, 'thumb', r.code) + '<div><div class="code" style="font-size:28px">' + esc(r.code || r.s) + '</div><div class="name">' + esc(r.name || '') + '</div></div></div>';
    var body;
    if (!m.boxes) body = '<div class="yellow" style="margin-top:12px">ไม่พบลังที่แจกใน ' + esc(r.days) + ' วันที่ผ่านมา' + (m.cancelled ? ' (มีลังที่ยกเลิก ' + esc(m.cancelled) + ' ลัง)' : '') + '</div>';
    else {
      body = '<div style="margin-top:12px;padding:12px;border-radius:14px;background:#f3f5f8;font-size:18px;line-height:1.6">' +
        '<b>แจก ' + esc(m.boxes) + ' ลัง</b> · ' + esc(dm(m.first)) + (m.last !== m.first ? '–' + esc(dm(m.last)) : '') + '<br>' +
        'รวม ' + esc(m.qty) + ' ชิ้น · นับได้ ' + esc(m.counted) + ' · เสร็จ ' + esc(m.done) + ' ลัง' + (m.open ? ' · ยังไม่เสร็จ ' + esc(m.open) : '') + '<br>' +
        (m.bad ? '🟧 ของเสีย <b>' + esc(m.badN) + ' ชิ้น</b> (' + esc(m.bad) + ' เรื่อง)' : '✅ ไม่มีแจ้งของเสีย') +
        (m.miss ? '<br>🟨 นับไม่ครบ/เกิน ' + esc(m.miss) + ' เรื่อง' : '') +
        (m.cancelled ? '<div class="muted">ไม่นับลังที่ยกเลิก ' + esc(m.cancelled) + ' ลัง</div>' : '') + '</div>' +
        '<div class="h">รายลัง (ใหม่สุดก่อน)</div><div class="jobs">' + (r.jobs || []).map(function (j) {
          var st = j.status === 'เสร็จ' ? '<span class="st ok">เสร็จ ' + esc(dm(j.doneDay)) + '</span>' : (j.status === 'กำลังทำ' ? '<span class="st go">กำลังทำ</span>' : '<span class="st">รอทำ</span>');
          return '<div class="job" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div><b style="font-size:19px">' + esc(dm(j.day)) + '</b> · ' +
            (po ? '<b>' + esc(j.code) + '</b> · ' : '') + esc(j.qty) + ' ชิ้น' + (j.counted !== null && j.counted !== j.qty ? ' · นับได้ ' + esc(j.counted) : '') + '</div>' + st + '</div>' +
            '<div class="muted" style="white-space:normal">' + esc(j.toName) + (!po && j.lot ? ' · ' + esc(j.lot) : '') + (j.by ? ' · แจกโดย ' + esc(j.by) : '') + '</div>' +
            (j.issues || []).map(histIssue).join('') +
            (j.fix ? '<div class="small">✏️ ' + esc(j.fix) + '</div>' : '') + '</div>';
        }).join('') + '</div>' +
        (r.more ? '<div class="muted" style="margin-top:8px">มีอีก ' + esc(r.more) + ' ลังที่เก่ากว่า (ไม่แสดง)</div>' : '');
    }
    paint(bar('🔎 ประวัติ QC', '', 'blue'), '<div class="pad">' + head + body + '</div>' +
      '<div class="foot"><button class="btn" data-go="hist">🔎 ค้นอันอื่น</button><button class="btn line" data-go="menu">กลับเมนู</button></div>', false, 'histres');
  }

  // ---------- v1.8 รับของจาก LS + วัดขนาดลัง (K-61 · ทีมสต็อค) ----------
  function rxBar(t, sub, c) { return '<div class="bar ' + (c || 'rx') + '"><div><b>' + esc(t) + '</b>' + (sub ? '<div style="font-size:15px">' + esc(sub) + '</div>' : '') + '</div><span>' + esc(S.me.name || '') + '</span></div>'; }
  function rxFail(r) { if (r.err === 'auth') return; beep(false); toast(errText(r), true); }
  function rxWay(c) { return (c.way === 'เรือ' ? '🚢 เรือ' : '🚚 รถ') + (c.out ? ' ออกจีน ' + c.out : ''); }
  function screenRx() {
    camStop(); S.rx = null; S.rxM = null;
    paint(rxBar('รับของจาก LS'), '<div class="pad"><div class="h">เลขตู้อะไร</div><div id="rxl" class="muted">กำลังโหลด…</div></div><div class="foot"><button class="btn line" data-go="menu">กลับเมนู</button></div>', false, 'rx');
    return post('rxlist', {}).then(function (r) {
      var el = $('rxl'); if (!el) return;
      if (!r.ok) { el.innerHTML = '<div class="yellow">' + errText(r) + '</div><button class="btn" style="margin-top:10px" data-go="rx">ลองใหม่</button>'; return; }
      el.className = 'jobs'; el.style.gap = '12px';
      el.innerHTML = (r.list || []).map(function (c) {
        var st = !c.got ? '<b style="font-size:26px;color:#0b57d0">' + c.n + '</b><br>ลัง' : (c.got.miss ? '<span class="st" style="background:#fdeceb;color:#b3261e">ขาด ' + c.got.miss + '</span>' : '<span class="st ok">รับครบ ✓</span>') + (c.todo && !c.late ? '<br><span class="st" style="background:#fff3c4;color:#5a4300;display:inline-block;margin-top:6px">รอวัด ' + c.todo + '</span>' : '');
        return '<button class="rxc" data-rx="' + esc(c.ct) + '"><span style="text-align:left"><b>' + esc(c.no) + '</b><small>' + rxWay(c) + (c.came ? ' · มาส่ง ' + c.came : '') + '</small></span><span style="text-align:center;font-size:15px">' + st + '</span></button>';
      }).join('') || '<div class="yellow">ยังไม่มีตู้ในระบบ</div>';
    });
  }
  function rxOpen(ct) {
    return call('rxget', { ct: ct }, 'กำลังเปิดตู้…').then(function (r) {
      if (!r.ok) return rxFail(r);
      S.rx = r.ct; S.rxN = ''; S.rxS = {}; S.rxD = {}; S.rxPend = null; S.rx.got ? screenRxDone() : screenRxCount();
    });
  }
  function screenRxCount() {
    var c = S.rx;
    paint(rxBar('ตู้ ' + c.no, rxWay(c)), '<div class="pad"><div class="rxbox"><div>ในใบเขียน</div><b>' + c.n + '</b><div>ลัง/กระสอบ</div></div>' +
      '<div class="h" style="text-align:center;font-size:24px;margin-top:10px">นับได้จริงกี่ลัง</div><input id="rxn" class="rxin" type="number" inputmode="numeric" min="0" value="' + esc(S.rxN) + '" aria-label="นับได้จริงกี่ลัง"></div>' +
      '<div class="foot"><button class="btn rx" data-go="rxNext">ถัดไป</button><button class="btn line" data-go="rx">เลือกตู้อื่น</button></div>', false, 'rxcount');
  }
  function rxNext() {
    var v = String(($('rxn') || {}).value || '').trim(); if (!/^\d{1,4}$/.test(v)) { beep(false); return toast('ใส่จำนวนลังที่นับได้ก่อน', true); }
    S.rxN = v; var n = Number(v), c = S.rx;
    if (n >= c.n) return rxSave();
    S.rxS = {}; screenRxShort();
  }
  function rxMiss() { var t = 0; for (var k in S.rxS) t += S.rxS[k]; return t; }
  function screenRxShort() {
    var c = S.rx, need = c.n - Number(S.rxN), left = need - rxMiss();
    var rows = c.rows.map(function (r) {
      var k = S.rxS[r.ref] || 0;
      return '<button class="rxr' + (k ? ' bad' : '') + '" data-rxs="' + esc(r.ref) + '"><span><b>' + esc(r.ref) + '</b> · ' + r.n + ' ลัง</span><span>' + (k ? '<b style="color:#b3261e">ขาด ' + k + '</b>' : 'ครบ') + '</span></button>'; }).join('');
    var list = Object.keys(S.rxS).filter(function (k) { return S.rxS[k]; });
    paint(rxBar('ตู้ ' + c.no + ' · ขาด ' + need + ' ลัง', 'ใบเขียน ' + c.n + ' · นับได้ ' + S.rxN, 'red'), '<div class="pad"><div class="h">แตะเลข SHIP ที่ขาด' + (left > 0 ? ' (เหลืออีก ' + left + ')' : '') + '</div><div class="muted">แตะซ้ำ = ขาดเพิ่ม · แตะจนวนกลับ = ครบ</div><div class="jobs">' + rows + '</div>' +
      (left === 0 ? '<div class="note" style="font-size:22px"><span style="font-size:17px">เขียนบนใบก่อนเซ็น</span><br>' + list.map(function (k) { return 'ขาด ' + S.rxS[k] + ' ลัง SHIP ' + esc(k); }).join('<br>') + '</div>' : '') + '</div>' +
      '<div class="foot"><button class="btn rx" data-go="rxSave"' + (left === 0 ? '' : ' disabled') + '>บันทึก</button><button class="btn line" data-go="rxRecount">นับใหม่</button></div>', false, 'rxshort');
  }
  function rxTap(ref) {
    var c = S.rx, r = c.rows.filter(function (x) { return x.ref === ref; })[0], need = c.n - Number(S.rxN), k = S.rxS[ref] || 0;
    if (k < r.n && rxMiss() < need) S.rxS[ref] = k + 1; else S.rxS[ref] = 0;
    screenRxShort();
  }
  function rxSave() {
    var sh = Object.keys(S.rxS).filter(function (k) { return S.rxS[k]; }).map(function (k) { return { ref: k, n: S.rxS[k] }; });
    call('rxsave', { ct: S.rx.ct, counted: Number(S.rxN), short: sh, dent: [] }).then(function (r) { if (!r.ok) return rxFail(r); S.rx = r.ct; beep(true); toast('บันทึกแล้ว ✓'); screenRxPics(); });
  }
  function screenRxPics() {
    var c = S.rx;
    paint(rxBar('ตู้ ' + c.no + ' · ถ่ายใบส่งของ'), '<div class="pad"><div class="h">ใบนี้มี ' + c.lines + ' แถว น่าจะ ' + c.sheets + ' แผ่น</div><div>ถ่ายหลังเซ็น ให้เห็นลายเซ็น</div>' +
      (c.pics ? '<div class="msg">ถ่ายแล้ว ' + c.pics + ' แผ่น ✓</div>' : '') + (S.rxPend ? '<div class="yellow"><b>รูปล่าสุดยังไม่ส่ง</b> อย่าปิดหน้านี้</div><button class="btn rx" data-go="rxRetry">↻ ส่งรูปอีกครั้ง</button>' : '') + '</div>' +
      '<div class="foot"><button class="btn ' + (c.pics >= c.sheets ? 'line' : 'rx big') + '" data-go="rxShoot">📷 ' + (c.pics ? 'ถ่ายเพิ่มอีกแผ่น' : 'ถ่ายใบส่งของ') + '</button>' +
      (c.pics ? '<button class="btn green" data-go="rxDone">รับของเสร็จ</button>' : '<button class="link" data-go="rxDone">ไว้ถ่ายทีหลัง</button>') + '</div>', false, 'rxpics');
  }
  function rxPicSend() {
    if (!S.rxPend) return screenRxPics();
    call('rxshot', S.rxPend, 'กำลังส่งรูป…').then(function (r) { if (!r.ok) { rxFail(r); if (r.err === 'photo') S.rxPend = null; return screenRxPics(); } S.rxPend = null; S.rx = r.ct; beep(true); toast('ส่งรูปแล้ว ✓'); screenRxPics(); });
  }
  function rxMissText(c) { return 'ตู้ ' + c.ct + ' ส่งวันที่ ' + c.came + '\nไม่ได้รับ SHIP ' + c.got.list.replace(/ x(\d+)/g, ' จำนวน $1 ลัง') + ' นะคะ\nช่วยเช็กให้หน่อยค่ะ'; }
  function screenRxDone() {
    var c = S.rx, top = c.rows.filter(function (r) { return r.top; }), wait = top.filter(function (r) { return !r.res || r.res === 'รอลังที่ 2'; });
    var h = '';
    if (c.got.miss) h += '<div class="rxred"><b>แจ้ง LS ภายใน ' + c.due + '</b><div class="rxmsg">' + esc(rxMissText(c)) + '</div><button class="btn red" data-go="rxCopyMiss">ก๊อปข้อความ</button><div class="muted">แล้ววางในกลุ่ม ST-HRUNG</div></div>';
    if (c.got.n > c.n) h += '<div class="yellow">มาเกินใบ ' + (c.got.n - c.n) + ' ลัง · บอกรุ้งด้วยนะ</div>';
    (c.far || []).forEach(function (f, i) { h += '<button class="rxr bad" data-rxfar="' + i + '"><span><b>' + esc(f.ref) + '</b> ขนาดไม่ตรง</span><b style="color:#b3261e">ยังไม่แจ้ง LS</b></button>'; });
    if (wait.length && !c.late) h += '<div class="h">📏 ช่วยวัด ' + wait.length + ' ลังนี้</div><div>รถไปแล้วค่อยวัดก็ได้ · ถึง ' + c.due + '</div>' + wait.map(function (r) { return '<button class="rxr or" data-rxm="' + esc(r.ref) + '"><span><b>' + esc(r.ref) + '</b> · มา ' + r.n + ' ลัง</span><b style="color:#8a5200">วัด</b></button>'; }).join('');
    else if (top.length && !wait.length) h += '<div class="msg">วัดลังใหญ่ครบแล้ว ✓</div>';
    var fin = c.rows.filter(function (r) { return r.res; }).length;
    paint(rxBar('ตู้ ' + c.no + ' · รับแล้ว ' + c.got.n + ' จาก ' + c.n, '', 'green'), '<div class="pad">' + h + (c.pics ? '' : '<button class="btn warn" data-go="rxPics">📷 ยังไม่ได้ถ่ายใบส่งของ</button>') + '</div>' +
      '<div class="foot">' + (c.late ? '' : '<button class="btn or" data-go="rxPick">📏 วัดลังอื่น' + (fin ? ' (วัดแล้ว ' + fin + ')' : '') + '</button>') + (c.pics ? '<button class="link" data-go="rxPics">ถ่ายใบส่งของเพิ่ม (มี ' + c.pics + ')</button>' : '') + '<button class="link" data-go="rxRecount">แก้จำนวนลังที่นับ</button><button class="btn dark" data-go="rx">ตู้ถัดไป</button></div>', false, 'rxdone');
  }
  function rxShips() { var L = [], by = {}; S.rx.rows.forEach(function (r) { var x = by[r.ship]; if (!x) { x = by[r.ship] = { ship: r.ship, n: 0, rows: [], sack: true }; L.push(x); } x.n += r.n; x.rows.push(r); if (!r.sack) x.sack = false; }); return L.filter(function (x) { return !x.sack; }); }
  function screenRxPick() {
    var c = S.rx; S.rxM = null;
    paint(rxBar('📏 วัดขนาดลัง', 'ตู้ ' + c.no + ' · วัดได้ถึง ' + c.due, 'or'), '<div class="pad"><div class="h">เลข SHIP บนลัง</div>' + rxShips().map(function (x) {
      var one = x.rows.length === 1, ok = function (r) { return r.res ? (r.res === 'รอลังที่ 2' ? ' · รอลังที่ 2' : r.res === 'ไม่ตรง' ? ' · ไม่ตรง' : ' ✓') : ''; };
      if (one) return '<button class="rxr' + (x.rows[0].top ? ' or' : '') + '" data-rxm="' + esc(x.rows[0].ref) + '"><b style="font-size:24px">' + esc(x.ship) + '</b><span>' + x.n + ' ลัง' + ok(x.rows[0]) + '</span></button>';
      return '<div class="rxg"><div class="row" style="justify-content:space-between"><b style="font-size:24px">' + esc(x.ship) + '</b><span>' + x.n + ' ลัง</span></div><div>ท้ายเลขเขียนว่าอะไร</div><div class="rxt">' + x.rows.map(function (r) {
        return '<button class="pick' + (r.top ? ' ort' : '') + '" data-rxm="' + esc(r.ref) + '">' + esc(r.ref.slice(x.ship.length)) + '<small>' + r.n + ' ลัง' + (r.res ? ok(r) : r.top ? ' · วัดก่อน' : '') + '</small></button>'; }).join('') + '</div><button class="pick" data-rxship="' + esc(x.ship) + '">ไม่มีขีดท้าย</button></div>';
    }).join('') + '</div><div class="foot"><button class="btn line" data-go="rxDone">กลับ</button></div>', false, 'rxpick');
  }
  function rxStart(ref, ship) {
    var r = ref && S.rx.rows.filter(function (x) { return x.ref === ref; })[0];
    S.rxM = { ref: ref || '', ship: r ? r.ship : ship, n: r ? r.n : 0, v: ['', '', ''], prev: '', odd: false }; screenRxDim();
  }
  function rxTitle() { var M = S.rxM; return 'ตู้ ' + S.rx.no + ' · SHIP ' + (M.ref || M.ship); }
  function screenRxDim() {
    var M = S.rxM, f = function (i, t) { return '<label class="rxd"><span>' + t + '</span><input id="rx' + i + '" class="rxin" type="number" inputmode="decimal" value="' + esc(M.v[i]) + '"><small>ซม.</small></label>'; };
    paint(rxBar('📏 วัดขนาดลัง', rxTitle(), 'or'), '<div class="pad">' + (M.prev ? '<div class="yellow"><b>ไม่ตรงกับใบ</b> · ' + (M.one ? 'วัดลังนี้ซ้ำอีกครั้ง' : 'วัดอีก 1 ลังให้แน่ใจ') + '<br>เก็บลังไว้ก่อน อย่าเพิ่งเปิด</div>' : '') +
      '<div class="h">' + (M.prev ? (M.one ? 'วัดซ้ำได้เท่าไร' : 'ลังที่ 2 วัดได้เท่าไร') : 'หยิบมา 1 ลัง วัดได้เท่าไร') + '</div>' + f(0, 'กว้าง') + f(1, 'ยาว') + f(2, 'สูง') + '<div class="muted">วัดจากลังจริง ไม่ต้องดูขนาดในใบ · สลับช่องกันก็ได้</div>' + (M.odd ? '<div class="yellow"><b>เลขแปลกๆ ดูอีกที</b> · ถูกแล้วกดเทียบอีกครั้ง</div>' : '') + '</div>' +
      '<div class="foot"><button class="btn or" data-go="rxCmp">เทียบให้</button>' + (M.prev ? '' : '<button class="btn line gr" data-go="rxCant">วัดไม่ได้ (กระสอบ / ลังบุบ)</button>') + '<button class="link" data-go="rxPick">เลือก SHIP ใหม่</button></div>', false, 'rxdim');
  }
  function rxCmp() {
    var M = S.rxM, bad = false; M.v = [0, 1, 2].map(function (i) { return String(($('rx' + i) || {}).value || '').trim(); });
    var a = M.v.map(Number); a.forEach(function (x) { if (!(x > 0)) bad = true; });
    if (bad) { beep(false); return toast(ERR.side, true); }
    if (!M.odd && a.some(function (x) { return x < 5 || x > 150; })) { M.odd = true; beep(false); return screenRxDim(); }
    M.cid = poCid(); rxMeas(null);
  }
  function rxMeas(same, tail) {
    var M = S.rxM, p = { ct: S.rx.ct, ship: M.ship, ref: M.ref, dim: M.v.map(Number), prev: M.prev, cid: M.cid }; if (same !== null) p.same = same; if (tail !== undefined) p.tail = tail;
    call('rxmeas', p, 'กำลังเทียบ…').then(function (r) {
      if (!r.ok) return rxFail(r);
      if (r.res === 'which') { M.opts = r.opts; M.total = r.total; return screenRxWhich(); }
      if (r.res === 'tail') { M.tails = r.opts; beep(false); return screenRxTail(); }
      S.rx = r.ct;
      if (r.res === 'again') { beep(false); M.prev = r.id; M.ref = r.ref; M.one = r.one; M.v = ['', '', '']; M.odd = false; return screenRxDim(); }
      if (r.res === 'far') { beep(false); S.rxF = r.farx; return screenRxFar(); }
      if (r.ref) M.ref = r.ref; beep(true); screenRxOk(r.res);
    });
  }
  function screenRxOk(res) {
    var ok = res === 'ok', less = res === 'less';
    paint(rxBar('📏 วัดขนาดลัง', rxTitle(), 'or'), '<div class="pad">' + (ok ? '<div class="done"><b>ใช้ได้ ✓</b>ใกล้เคียงกับใบ</div>' : less ? '<div class="done"><b>จดไว้แล้ว ✓</b>ไม่ต้องวัดซ้ำ ไม่ต้องแจ้ง LS</div>' : '<div class="yellow" style="font-size:20px"><b>จดไว้แล้ว</b><br>ระบบยังไม่รู้ว่าเป็นลังขนาดไหนในใบ เดี๋ยวรุ้งดูให้</div>') + '</div><div class="foot"><button class="btn or" data-go="rxPick">วัดลังอื่น</button><button class="btn dark" data-go="rxDone">เสร็จ</button></div>', false, 'rxok');
  }
  function screenRxTail() {
    var M = S.rxM;
    paint(rxBar('ดูเลขบนลังอีกที', 'SHIP ' + M.ship, 'or'), '<div class="pad"><div class="h" style="font-size:24px">ลังนี้เลขท้ายอะไร</div><div class="muted">ดูสติกเกอร์บนลังที่เพิ่งวัด</div>' + M.tails.map(function (x) { return '<button class="btn line orl" data-rxtail="' + esc(x.ref) + '">' + esc(x.ref.slice(M.ship.length) || x.ref) + ' <small style="font-weight:400">(มา ' + x.n + ' ลัง)</small></button>'; }).join('') + '<button class="btn line gr" data-rxtail="?">ไม่มีเลขท้าย / ไม่แน่ใจ</button></div>', false, 'rxtail');
  }
  function screenRxWhich() {
    var M = S.rxM;
    paint(rxBar('ลังนี้ไม่มีขีดท้าย', 'SHIP ' + M.ship + ' · มา ' + M.total + ' ลัง', 'or'), '<div class="pad"><div class="h" style="font-size:22px">ใน ' + M.total + ' ลังนี้ ขนาดเท่าใบที่วัด มีกี่ลัง</div>' + M.opts.map(function (n) { return '<button class="btn line orl" data-rxn="' + n + '">' + n + ' ลัง</button>'; }).join('') + '<button class="btn line gr" data-rxn="0">ไม่แน่ใจ</button></div>', false, 'rxwhich');
  }
  function rxFarText(f) { return 'ตู้ ' + f.ct + ' ส่งวันที่ ' + S.rx.came + '\nSHIP ' + f.ref + ' จำนวน ' + f.n + ' ลัง\nในใบเขียน ' + f.ls.join('×') + '\nวัดจริงได้ ' + (f.a1 ? f.a1.join('×') + ' และ ' : '') + f.a2.join('×') + '\nต่างรวมประมาณ ' + f.cbm + ' คิว ช่วยเช็กให้หน่อยค่ะ'; }
  function screenRxFar() {
    var f = S.rxF, one = f.n === 1, li = function (a, b, c) { return '<div class="row" style="justify-content:space-between"><span>' + a + '</span><b style="font-size:22px' + (c ? ';color:#b3261e' : '') + '">' + esc(b.join('×')) + '</b></div>'; };
    paint(rxBar('ขนาดลังไม่ตรง', 'ตู้ ' + S.rx.no + ' · SHIP ' + f.ref, 'red'), '<div class="pad"><div class="rxg" style="border-color:#9e9e9e;background:#fff">' + (f.a1 ? li(one ? 'ครั้งที่ 1' : 'ลังที่ 1', f.a1) : '') + li(one ? 'ครั้งที่ 2' : 'ลังที่ 2', f.a2) + li('LS เขียน', f.ls, 1) + '</div>' +
      '<div class="rxred" style="text-align:center"><b style="font-size:24px">LS วัด' + (f.pct > 0 ? 'ใหญ่' : 'เล็ก') + 'กว่า ' + Math.abs(f.pct) + '%</b></div>' +
      '<div class="h">1. ถ่ายวิดีโอ' + (one ? 'ลังนี้' : 'ลังที่ 2') + ' คลิปเดียว</div><div class="rxmsg"><b>เลข SHIP → กว้าง → ยาว → สูง</b>\nเห็นเลข 0 และเลขที่วัดได้ ค้างด้านละ 2 วินาที</div><div class="h">2. ส่งวิดีโอกับข้อความนี้ในกลุ่ม ST-HRUNG</div><div class="rxmsg">' + esc(rxFarText(f)) + '</div><div class="h" style="font-size:18px">' + (one ? 'เก็บลังนี้ไว้' : 'เก็บลังทั้ง 2 ใบไว้') + 'จน LS ตอบ</div></div>' +
      '<div class="foot"><button class="btn red" data-go="rxCopyFar">ก๊อปข้อความ</button><button class="btn green" data-go="rxSent">ส่งแล้ว</button><button class="link" data-go="rxDone">ไว้ส่งทีหลัง</button></div>', false, 'rxfar');
  }
  function rxCopy(t) {
    var done = function () { beep(true); toast('ก๊อปแล้ว ✓ ไปวางในกลุ่ม ST-HRUNG'); }, old = function () {
      var x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(x); x.select(); var k = false; try { k = document.execCommand('copy'); } catch (e) {} x.remove(); k ? done() : toast('ก๊อปไม่ได้ กดค้างที่ข้อความแล้วเลือกคัดลอก', true); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, old); else old();
  }

  // ---------- v1.7 ถ่ายใบ PO จีน (K-61 · ทีมสต็อค) ----------
  var PO_WHY = [['มาปนกับ PO อื่น', '📦 มาปนกับ PO อื่น'], ['ส่งรูปในกลุ่ม LINE แล้ว', '💬 ส่งรูปในกลุ่ม LINE แล้ว'], ['ใบหาย', '❓ ใบหาย / ไม่มีใบ'], ['อื่นๆ', '✏️ อื่นๆ (พิมพ์)']];
  function poCid() { var c = 'abcdefghijkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < 20; i++) s += c.charAt(Math.floor(Math.random() * c.length)); return s; }
  function poBar(t, right) { return bar(t, right === undefined ? esc(S.me.name || '') : right, 'po'); }
  function poRead(raw) {                                                // เลข PO จาก QR / พิมพ์ (พิมพ์แค่ตัวเลขท้ายได้)
    var s = String(raw || '').toUpperCase().replace(/\s+/g, ''), m = s.match(/POWT\d{5,12}/);
    if (m) return m[0];
    if (/^885/.test(s) && s.length > 9) return 'prod';
    return /^\d{5,7}$/.test(s) ? 'POWT' + ('0000000' + s).slice(-7) : '';
  }
  function poErr(v) { beep(false); toast(v === 'prod' ? 'นี่คือป้ายสินค้า ไม่ใช่ใบ PO · สแกน QR บนใบสั่งซื้อ' : 'ไม่ใช่เลข PO · สแกน QR บนใบสั่งซื้อ (มุมขวาบน)', true); }
  function screenPoScan() {
    S.po = null; S.poRnd = ''; S.poPend = null; S.poAll = false;
    paint(poBar('📷 ถ่ายใบ PO จีน') + camBlock('สแกน QR บนใบ PO (มุมขวาบน ใต้ Tracking Number)'),
      '<div class="pad"><div class="row"><input id="poq" class="txt" maxlength="20" placeholder="สแกนไม่ติด พิมพ์เลข PO"><button class="chip" data-go="poGo" style="white-space:nowrap">เปิด</button></div><div id="powait"></div></div>' +
      camFoot('<button class="btn line po" data-go="poList">📋 ใบที่รอรูป / รายการ PO</button>' + (isBoss() ? '<button class="btn line" data-go="menu">กลับเมนู</button>' : '')), true, 'poscan');
    S.camScreen = screenPoScan; camStart('po');
    post('polist', {}).then(function (r) {
      var el = $('powait'); if (!el || !r.ok) return; S.poL = r;
      var n = r.list.filter(function (x) { return x.tag === 'รอรูป'; }).length;
      if (n) el.innerHTML = '<div class="yellow">🔴 <b>รอรูป ' + n + ' ใบ</b> · กดดูรายการด้านล่าง</div>';
    });
  }
  function poOpen(raw) {
    var v = poRead(raw); if (!v || v === 'prod') return poErr(v);
    camStop();
    return call('poget', { po: v }, 'กำลังเปิดใบ…').then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') { beep(false); toast(errText(r), true); screenPoScan(); } return; }
      beep(true); S.po = r.po; S.poRnd = ''; S.poPend = null; S.poAll = false; screenPo();
    });
  }
  function poSplit() { return !!(S.po && S.po.car && S.po.sea); }
  function poRound() { return poSplit() ? S.poRnd : ''; }
  function poNeedRound() { if (poSplit() && !S.poRnd) { beep(false); toast('ใบนี้แบ่งรถกับเรือ · เลือกรอบก่อน', true); return true; } return false; }
  function poLog(rd) { return (S.po.log || []).filter(function (x) { return !poSplit() || x.round === rd || x.round === ''; }); }
  function poEndOf(rd) { var e = S.po.end || {}; return poSplit() ? (e[rd] || '') : (e[''] || e['รถ'] || e['เรือ'] || ''); }
  function poDt(s) { var m = String(s || '').match(/^\d{4}-(\d\d)-(\d\d) (\d\d:\d\d)/); return m ? Number(m[2]) + '/' + Number(m[1]) + ' ' + m[3] : ''; }
  var PO_ST = { '0': 'ใบร่าง', '5': 'รอจัดส่ง', '1': 'กำลังมา', '2': 'รับบางส่วน', '3': 'ปิดใบแล้ว', '4': 'ยกเลิก' };
  function screenPo() {
    camStop();
    var P = S.po, sp = poSplit(), rd = poRound(), L = (!sp || rd) ? poLog(rd) : [], e = (!sp || rd) ? poEndOf(rd) : '';
    var ph = L.filter(function (x) { return x.kind === 'รูป'; }), nt = L.filter(function (x) { return x.kind !== 'รูป'; });
    var it = P.items || [], show = S.poAll ? it : it.slice(0, 3);
    var head = '<div><div class="code">' + esc(P.po) + '</div><div class="muted">' + (P.known ? esc(PO_ST[P.st] || '') + ' · สั่ง ' + P.qty + ' ชิ้น' + (P.rec ? ' · รับแล้ว ' + P.rec : '') + (P.ct ? ' · ตู้ ' + esc(P.ct) : '') : '') + '</div></div>';
    if (!P.known) head += '<div class="yellow">ใบนี้ยังไม่อยู่ในรายการ · ถ่ายได้เลย ระบบจำเลข PO ไว้ให้</div>';
    var items = !it.length ? '' : '<div class="jobs">' + show.map(function (x) { return '<div class="muted" style="font-size:16px"><b>' + esc(x[0]) + '</b> ' + esc(x[1]) + ' · ' + x[2] + '</div>'; }).join('') +
      (it.length > 3 ? '<button class="link" style="padding:4px;text-align:left" data-go="poItems">' + (S.poAll ? 'ย่อ' : 'ดูอีก ' + (it.length - 3) + ' รายการ') + '</button>' : '') + '</div>';
    var round = !sp ? '' : '<div class="h">ใบนี้แบ่งรถกับเรือ · รอบไหนมาถึง</div><div class="grid2">' + [['รถ', '🚚 รถ'], ['เรือ', '🚢 เรือ']].map(function (x) {
      var n = (P.log || []).filter(function (y) { return y.round === x[0]; }).length, en = P.end[x[0]];
      return '<button class="pick pr' + (S.poRnd === x[0] ? ' on' : '') + '" data-rnd="' + x[0] + '">' + x[1] + (en === 'ครบ' || en === 'ขาด' ? ' ✓' : n ? ' (' + n + ')' : '') + '</button>'; }).join('') + '</div>';
    var body = '';
    if (!sp || rd) {
      if (P.single && !L.length) body += '<div class="msg">PO นี้มีสินค้าเดียว ไม่ต้องถ่าย ✓</div>';
      if (ph.length) body += '<div class="h">รูปที่ถ่ายแล้ว ' + ph.length + ' หน้า <span class="muted">(แตะรูปเพื่อแก้)</span></div><div class="shots">' + ph.map(function (x, i) {
        return '<button class="shot" data-ph="' + esc(x.id) + '">' + (/^data:image\/jpeg;base64,/.test(x.thumb) ? '<img src="' + x.thumb + '" alt="หน้า ' + (i + 1) + '">' : '<span>📄</span>') + '<small>หน้า ' + (i + 1) + ' · ' + esc(poDt(x.at)) + '</small></button>'; }).join('') + '</div>';
      nt.forEach(function (x) { body += '<button class="note" style="text-align:left;font:inherit;font-weight:700;width:100%;cursor:pointer" data-ph="' + esc(x.id) + '">📝 ' + esc(x.why) + (x.mix ? ' ' + esc(x.mix) : '') + (x.text ? ' · ' + esc(x.text) : '') + '<div class="muted" style="font-weight:400">' + esc(x.by) + ' ' + esc(poDt(x.at)) + ' · แตะเพื่อแก้</div></button>'; });
      if (S.poPend) body += '<div class="yellow"><b>รูปล่าสุดยังไม่ส่ง</b> (เน็ตหลุด) · รูปยังอยู่ อย่าปิดหน้านี้</div><button class="btn po" data-go="poRetry">↻ ส่งรูปอีกครั้ง</button><button class="link" data-go="poDrop0">ไม่ใช้รูปนี้</button>';
      if (e === 'ครบ') body += '<div class="msg">✅ มาครบแล้ว' + (P.st === '3' ? '' : ' · รอปิดใบใน BigSeller') + '</div>';
      if (e === 'ขาด') body += '<div class="note">ไม่มีมาเพิ่มแล้ว · ของขาดจริง</div>';
      if (e === 'รอเพิ่ม') body += '<div class="yellow"><b>🕓 ยังมีมาอีก</b> · ของมาแล้ว สแกนใบนี้ถ่ายเพิ่มได้</div>';
      if (P.st === '4') body += '<div class="yellow">ใบนี้ถูกยกเลิกใน BigSeller แล้ว</div>';
    }
    var foot = '';
    if ((!sp || rd) && !S.poPend) {
      var fin = e === 'ครบ' || e === 'ขาด';
      foot += '<button class="btn ' + (L.length || P.single ? 'line po' : 'po big') + '" data-go="poShoot">📷 ' + (ph.length ? 'ถ่ายเพิ่มอีกหน้า' : 'ถ่ายใบจดลัง') + '</button>';
      if (L.length && !fin && e !== 'รอเพิ่ม') foot += '<div class="h" style="text-align:center">ของ' + (rd ? 'รอบ' + rd : 'ใบนี้') + 'มาครบหรือยัง</div><button class="btn green" data-go="poFull">✅ มาครบแล้ว</button><button class="btn warn" data-go="poMore">🕓 ยังมีมาอีก</button>';
      if (e === 'รอเพิ่ม') foot += '<button class="btn green" data-go="poFull">✅ มาครบแล้ว</button><button class="btn warn" data-go="poNoMore">ไม่มีมาเพิ่มแล้ว</button>';
      if (fin) foot += '<button class="link" data-go="poMore">↩ กดผิด · เปิดกลับเป็น "ยังมีมาอีก"</button>';
      if (!L.length) foot += '<button class="btn line po" data-go="poNote">📝 ไม่มีรูป ใส่หมายเหตุ</button>'; else foot += '<button class="link" data-go="poNote">📝 เพิ่มหมายเหตุ</button>';
    }
    foot += '<button class="btn dark" data-go="po">สแกนใบถัดไป</button>';
    paint(poBar('📷 ถ่ายใบ PO จีน'), '<div class="pad">' + head + items + round + body + '</div><div class="foot">' + foot + '</div>', false, 'po');
  }
  function poSend() {
    var x = S.poPend; if (!x) return screenPo();
    return call('poshot', x, 'กำลังส่งรูป…').then(function (r) {
      if (!r.ok) { beep(false); if (r.err === 'auth') return; if (r.err === 'photo') S.poPend = null; toast(errText(r), true); return screenPo(); }
      S.poPend = null; S.po = r.po; beep(true); toast('ส่งรูปแล้ว ✓'); screenPo();
    });
  }
  function poEnd(v) {
    if (poNeedRound()) return;
    call('poend', { po: S.po.po, round: poRound(), v: v }).then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      S.po = r.po; beep(true);
      toast(v === 'ครบ' ? 'บันทึกแล้ว ✓ มาครบ' : v === 'ขาด' ? 'บันทึกแล้ว ✓ ของขาดจริง' : 'บันทึกแล้ว ✓ รอของมาเพิ่ม'); screenPo();
    });
  }
  function screenPoNoMore() {
    overlay('<div class="big">ไม่มีมาเพิ่มแล้ว</div><div class="mid">' + esc(S.po.po) + (poRound() ? ' · รอบ' + poRound() : '') + '<br>นับแล้วได้ครบไหม</div>' +
      '<div class="foot"><button class="btn green" data-go="poFull">✅ ครบแล้ว</button><div style="height:10px"></div><button class="btn white" style="color:#6b3f00;font-size:24px" data-go="poShort">ของขาดจริง ไม่ส่งมาแล้ว</button><div style="height:18px"></div><button class="link" data-go="poBack">✕ กลับ</button></div>', 'yel');
  }
  function poNoteRead() { var a = $('pontext'), b = $('ponmix'); if (a) S.poN.text = a.value; if (b) S.poN.mix = b.value; }
  function screenPoNote() {
    var N = S.poN;
    paint(poBar('📝 ใส่หมายเหตุ', esc(S.po.po)), '<div class="pad"><div class="h">ไม่มีรูปเพราะอะไร</div>' + PO_WHY.map(function (x) { return '<button class="task' + (N.why === x[0] ? ' on' : '') + '" data-pwhy="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (N.why === 'มาปนกับ PO อื่น' ? '<div class="h">มาปนกับใบไหน</div><div class="row"><input id="ponmix" class="txt" maxlength="20" value="' + esc(N.mix) + '" placeholder="เลข PO อีกใบ"></div><button class="chip" style="width:100%" data-go="poMixScan">📷 สแกน QR ใบนั้น</button>' : '') +
      (N.why ? '<div class="h">หมายเหตุ <span class="muted">' + (N.why === 'อื่นๆ' ? '(ต้องพิมพ์)' : '(ไม่บังคับ)') + '</span></div><input id="pontext" class="txt" maxlength="200" value="' + esc(N.text) + '">' : '') +
      '</div><div class="foot"><button class="btn po" data-go="poNoteSend"' + (N.why ? '' : ' disabled') + '>บันทึกหมายเหตุ</button><button class="link" data-go="poBack">กลับ</button></div>', false, 'ponote');
  }
  function screenPoMixScan() {
    poNoteRead();
    paint(poBar('สแกนใบที่มาปนกัน', '') + camBlock('สแกน QR ของ PO อีกใบ'), camFoot('<button class="btn line" data-go="poMixBack">กลับ</button>'), true, 'pomix'); S.camScreen = screenPoMixScan; camStart('pomix');
  }
  function poMixSet(raw) { var v = poRead(raw); if (!v || v === 'prod') return poErr(v); if (v === S.po.po) { beep(false); toast('นี่คือใบเดิม · สแกนอีกใบที่มาปนกัน', true); return; } beep(true); camStop(); S.poN.mix = v; screenPoNote(); }
  function poNoteSend() {
    poNoteRead(); var N = S.poN, mix = N.why === 'มาปนกับ PO อื่น' ? poRead(N.mix) : '';
    if (N.why === 'มาปนกับ PO อื่น' && (!mix || mix === 'prod' || mix === S.po.po)) { toast(ERR.mix, true); return; }
    if (N.why === 'อื่นๆ' && N.text.trim().length < 3) { toast(ERR.text, true); return; }
    call('ponote', { po: S.po.po, round: poRound(), why: N.why, text: N.text, mix: mix }).then(function (r) {
      if (!r.ok) { if (r.err !== 'auth') toast(errText(r), true); return; }
      S.po = r.po; beep(true); toast('บันทึกหมายเหตุแล้ว ✓'); screenPo();
    });
  }
  /** แตะรูป/หมายเหตุ → ย้ายใบ · เปลี่ยนรอบ · เอาออก */
  function screenPoItem(id) {
    var x = (S.po.log || []).filter(function (y) { return y.id === id; })[0]; if (!x) return;
    S.poBad = x; var pic = x.kind === 'รูป', other = x.round === 'รถ' ? 'เรือ' : 'รถ';
    overlay((pic && /^data:image\/jpeg;base64,/.test(x.thumb) ? '<img src="' + x.thumb + '" alt="รูป" style="max-height:220px;border-radius:12px">' : '') + '<div class="mid">' + (pic ? 'รูปนี้' : '📝 ' + esc(x.why)) + ' · ' + esc(S.po.po) + (x.round ? ' รอบ' + esc(x.round) : '') + '<br><span class="muted">' + esc(x.by) + ' ' + esc(poDt(x.at)) + '</span></div>' +
      '<div class="foot"><button class="btn po" data-go="phMove">' + (pic ? 'ถ่ายผิดใบ' : 'ใส่ผิดใบ') + ' → ย้ายไป PO อื่น</button>' + (poSplit() ? '<button class="btn line po" data-go="phRound">เปลี่ยนเป็นรอบ' + other + '</button>' : '') +
      '<button class="btn white" style="min-height:60px;font-size:22px" data-go="phDrop">เอา' + (pic ? 'รูป' : 'หมายเหตุ') + 'นี้ออก</button><div style="height:14px"></div><button class="link" data-go="poBack">✕ ไม่แก้</button></div>', 'yel');
  }
  function screenPoMove() {
    paint(poBar('ย้ายไปใบที่ถูก', '') + camBlock('สแกน QR ของใบที่ถูก'), '<div class="pad"><div class="row"><input id="pomvq" class="txt" maxlength="20" placeholder="หรือพิมพ์เลข PO ที่ถูก"><button class="chip" data-go="phMoveGo" style="white-space:nowrap">ย้าย</button></div></div>' + camFoot('<button class="btn line" data-go="poBack">ไม่ย้าย</button>'), true, 'pomv');
    S.camScreen = screenPoMove; camStart('pomv');
  }
  function poMoveTo(raw) {
    var v = poRead(raw); if (!v || v === 'prod') return poErr(v);
    if (v === S.po.po) { beep(false); toast('นี่คือใบเดิม · สแกนใบที่ถูก', true); return; }
    camStop(); return poMove({ id: S.poBad.id, po: v });
  }
  function poMoveRound() { poMove({ id: S.poBad.id, po: S.po.po, round: S.poBad.round === 'รถ' ? 'เรือ' : 'รถ' }); }
  function poMove(p) {
    return call('pomove', p, 'กำลังย้าย…').then(function (r) {
      S.poBad = S.poBad || {};
      if (!r.ok) {
        if (r.err === 'auth') return;
        if (r.err === 'round') { S.poMv = p; return screenPoMoveRound(p.po); }
        beep(false); toast(errText(r), true); return screenPo();
      }
      S.po = r.po; S.poRnd = p.round || (S.po.log.length ? S.po.log[S.po.log.length - 1].round : ''); S.poBad = null; beep(true); toast('ย้ายแล้ว ✓ ตอนนี้อยู่ที่ ' + r.po.po + (p.round ? ' รอบ' + p.round : '')); screenPo();
    });
  }
  function screenPoMoveRound(po) {
    overlay('<div class="big">' + esc(po) + '</div><div class="mid">ใบนี้แบ่งรถกับเรือ<br>ย้ายไปรอบไหน</div><div class="foot"><button class="btn po" data-go="mvCar">🚚 รถ</button><button class="btn po" data-go="mvSea">🚢 เรือ</button><div style="height:14px"></div><button class="link" data-go="poBack">✕ ไม่ย้าย</button></div>', 'yel');
  }
  function screenPoDrop() {
    var pic = S.poBad.kind === 'รูป';
    overlay('<div class="big">เอา' + (pic ? 'รูป' : 'หมายเหตุ') + 'นี้ออก?</div><div class="mid">' + esc(S.po.po) + '</div><div class="foot"><button class="btn" style="background:#b3261e" data-go="phDropYes">เอาออก</button><div style="height:20px"></div><button class="link" data-go="poBack">✕ ไม่เอาออก</button></div>', 'yel');
  }
  function poDrop() {
    call('podrop', { id: S.poBad.id }).then(function (r) {
      S.poBad = null; if (!r.ok) { if (r.err !== 'auth') { toast(errText(r), true); screenPo(); } return; }
      S.po = r.po; beep(true); toast('เอาออกแล้ว ✓'); screenPo();
    });
  }
  var PO_GRP = [['รอรูป', '🔴 รอรูป'], ['รอปิดรอบ', '❓ ถ่ายแล้ว ยังไม่บอกว่าครบไหม'], ['รอของเพิ่ม', '🕓 ยังมีมาอีก'], ['รอปิดใน BigSeller', '🟦 มาครบแล้ว รอปิดใน BigSeller'], ['ถึงไทยแล้ว', '🟢 ถึงไทยแล้ว'], ['รับบางส่วน', '🟡 รับบางส่วน'], ['ไม่อยู่ในรายการ', '⚪ ใบที่เพิ่มเอง'], ['ระหว่างทาง', '⚪ ระหว่างทาง'], ['รอจัดส่ง', '⚪ รอจัดส่ง'], ['ร่าง', '⚪ ใบร่าง']];
  function screenPoList() {
    camStop();
    paint(poBar('📋 รายการ PO จีน'), '<div class="pad"><div id="pol" class="muted">กำลังโหลด…</div></div><div class="foot"><button class="btn po" data-go="po">📷 สแกนใบ PO</button></div>', false, 'polist');
    post('polist', {}).then(function (r) {
      var el = $('pol'); if (!el) return;
      if (!r.ok) { el.innerHTML = errText(r); return; }
      S.poL = r; var h = '';
      PO_GRP.forEach(function (g) {
        var L = r.list.filter(function (x) { return x.tag === g[0]; }); if (!L.length) return;
        h += '<div class="h" style="margin-top:12px;color:#1b1b1b">' + g[1] + ' (' + L.length + ')</div><div class="jobs">' + L.map(function (x) {
          return '<button class="job" style="background:#fff;text-align:left;cursor:pointer;font:inherit" data-po="' + esc(x.po) + '"><div class="t"><b>' + esc(x.po) + '</b>' + (x.car && x.sea ? ' 🚚🚢' : x.sea ? ' 🚢' : x.car ? ' 🚚' : '') +
            '<div>' + esc(x.items.length ? x.items[0][0] + ' ' + x.items[0][1] + (x.n > 1 ? ' +' + (x.n - 1) : '') : '') + '</div><div>' + (x.qty ? x.qty + ' ชิ้น' : '') + (x.ct ? ' · ตู้ ' + esc(x.ct) : '') + (x.n === 1 ? ' · สินค้าเดียว ไม่ต้องถ่าย' : '') + '</div></div>' +
            (x.shots ? '<span class="st ok">📷 ' + x.shots + '</span>' : x.notes ? '<span class="st go">📝</span>' : '') + '</button>'; }).join('') + '</div>';
      });
      el.innerHTML = (r.at ? '<div class="muted">ข้อมูลจาก BigSeller เมื่อ ' + esc(poDt(r.at + ':00')) + '</div>' : '') + (h || '<div class="yellow">ไม่มีรายการ</div>');
    });
  }

  var HANDLERS = {
    test: function (raw, how) { testN++; beep(true); var el = $('testres'); if (el) { el.className = 'msg'; el.innerHTML = '✅ ' + esc(tail(normG(raw) || raw)) + '<br><span class="small">' + esc(raw) + ' · ' + how + ' · ครั้งที่ ' + testN + '</span>'; } },
    box: onBoxScan,
    random: onRandomScan,
    assign: onAssignScan,
    lot: function (raw) { return setLot(raw, true); },
    fixlot: function (raw) { return setFixLot(raw); },
    hist: function (raw) { return histFind(raw); },
    po: function (raw) { return poOpen(raw); },
    pomv: function (raw) { return poMoveTo(raw); },
    pomix: function (raw) { return poMixSet(raw); }
  };

  // ---------- ปุ่ม ----------
  var GO = {
    reload: function () { var f = S.retry; S.retry = null; if (f) f(); else location.reload(); },
    camTest: screenCamTest,
    back: function () { camStop(); S.key ? afterMe() : screenNoKey(); },
    changePerson: function () { LS.del('p'); LS.del('pd'); S.me.name = ''; S.me.role = ''; screenPick(); },
    menu: screenMenu,
    home: screenHome,
    refresh: screenHome,
    assign: screenAssignScan,
    labelPhoto: function () { $('labelpic').click(); },
    camToggle: function () {
      var on = camPref() === 'on'; LS.set('cam', on ? 'off' : 'on');
      var m = S.camMode, f = S.camScreen;
      (on ? camStop() : Promise.resolve()).then(function () { if (f) f(); else if (m) camStart(m); });
    },
    closeFull: function () { var f = document.querySelector('div.full.red, div.full.yel'); if (f) f.remove(); },
    job: function () { camStop(); S.randN = 0; screenJob(); },
    random: function () { S.randN = 0; screenRandom(); },
    count: countEnter,
    countAsk: function () { screenCount(); },
    cFull: function () { countSave(S.job.qty); },
    cShort: function () { S.count = S.job.qty; screenCount('adjust'); },
    cMinus: function () { S.count = Math.max(0, S.count - 1); screenCount('adjust'); },
    cPlus: function () { S.count = Math.min(5000, S.count + 1); screenCount('adjust'); },
    cSave: function () { countSave(S.count); },
    defect: function () { S.afterDefect = lastScr === 'afterdone' ? 'done' : (document.querySelector('[data-go="cFull"],[data-go="cSave"]') ? 'count' : 'job'); S.defect = { kind: '', n: 1, photo: '' }; screenDefect(); },
    defectBack: function () { if (S.afterDefect === 'done') return screenAfterCount(); S.afterDefect === 'count' ? screenCount() : screenJob(); },
    dMinus: function () { S.defect.n = Math.max(1, S.defect.n - 1); screenDefect(); },
    dPlus: function () { S.defect.n = Math.min(5000, S.defect.n + 1); screenDefect(); },
    shoot: function () { $('photo').click(); },
    dSend: defectSend,
    wrongReport: wrongReport,
    wrongBack: function () { var w = S.wrong || {}; S.wrong = null; if (S.job && w.random) { S.randN = 0; screenRandom(); } else screenHome(); },
    lotScan: screenLotScan,
    lotBack: function () { camStop(); screenAssignForm(); },
    lotLast: function () { readForm(); S.form.lot = lastPO(); screenAssignForm(); },
    lotUnsure: function () { readForm(); S.form.lot = S.form.lot === 'ไม่แน่ใจ' ? '' : 'ไม่แน่ใจ'; screenAssignForm(); },
    qMinus: function () { readForm(); S.form.qty = String(Math.max(1, (Number(S.form.qty) || 1) - 1)); screenAssignForm(); },
    qPlus: function () { readForm(); S.form.qty = String(Math.min(5000, (Number(S.form.qty) || 0) + 1)); screenAssignForm(); },
    aSave: assignSave,
    fixList: screenFixList,
    hist: function () { camStop(); screenHist(); },
    histGo: function () { var el = $('hq'); if (el && el.value.trim()) histFind(el.value); else toast('สแกน หรือพิมพ์รหัสสินค้า / เลข PO ก่อน', true); },
    fixBack: function () { screenFix(); },
    fMinus: function () { fixRead(); S.fix.n = Math.max(1, S.fix.n - 1); screenFix(); },
    fPlus: function () { fixRead(); S.fix.n = Math.min(5000, S.fix.n + 1); screenFix(); },
    fSave: function () { fixRead(); if (S.fix.n === S.fix.job.qty) { toast(ERR.same, true); return; } if (S.fix.job.status === 'กำลังทำ') return screenFixWhy(); fixSave(''); },
    fTypo: function () { fixSave('typo'); },
    fLotSave: fixLotSave,
    fLotScan: screenFixLotScan,
    fLotBack: function () { camStop(); screenFix(); },
    fCancel: screenFixCancel,
    fCancelYes: fixCancel,
    fReYes: fixReassign,
    fReal: screenFixReal,
    po: function () { camStop(); screenPoScan(); },
    poGo: function () { var el = $('poq'); if (el && el.value.trim()) poOpen(el.value); else toast('สแกน QR หรือพิมพ์เลข PO ก่อน', true); },
    poList: screenPoList,
    poBack: function () { S.poBad = null; screenPo(); },
    poShoot: function () { if (poNeedRound()) return; $('popic').click(); },
    poRetry: poSend,
    poDrop0: function () { S.poPend = null; screenPo(); },
    poFull: function () { poEnd('ครบ'); },
    poMore: function () { poEnd('รอเพิ่ม'); },
    poShort: function () { poEnd('ขาด'); },
    poNoMore: screenPoNoMore,
    poNote: function () { if (poNeedRound()) return; S.poN = { why: '', text: '', mix: '' }; screenPoNote(); },
    poNoteSend: poNoteSend,
    poMixScan: screenPoMixScan,
    poItems: function () { S.poAll = !S.poAll; screenPo(); },
    phMove: screenPoMove,
    phMoveGo: function () { var el = $('pomvq'); if (el && el.value.trim()) poMoveTo(el.value); else toast('สแกน QR หรือพิมพ์เลข PO ที่ถูกก่อน', true); },
    phRound: function () { poMoveRound(); },
    phDrop: screenPoDrop,
    phDropYes: poDrop,
    poMixBack: function () { camStop(); screenPoNote(); },
    mvCar: function () { S.poMv.round = 'รถ'; poMove(S.poMv); },
    mvSea: function () { S.poMv.round = 'เรือ'; poMove(S.poMv); },
    rx: screenRx,
    rxNext: rxNext,
    rxSave: rxSave,
    rxRecount: function () { S.rxS = {}; screenRxCount(); },
    rxPics: screenRxPics,
    rxShoot: function () { $('rxpic').click(); },
    rxRetry: rxPicSend,
    rxDone: screenRxDone,
    rxPick: screenRxPick,
    rxCmp: rxCmp,
    rxCant: function () { call('rxcant', { ct: S.rx.ct, ref: S.rxM.ref, ship: S.rxM.ship }).then(function (r) { if (!r.ok) return rxFail(r); S.rx = r.ct; toast('จดไว้แล้ว ✓'); screenRxDone(); }); },
    rxCopyMiss: function () { rxCopy(rxMissText(S.rx)); },
    rxCopyFar: function () { rxCopy(rxFarText(S.rxF)); },
    rxSent: function () { call('rxsent', { id: S.rxF.id }).then(function (r) { if (!r.ok) return rxFail(r); S.rx = r.ct; beep(true); toast('บันทึกแล้ว ✓ รอ LS ตอบ'); screenRxDone(); }); }
  };

  document.addEventListener('click', function (ev) {
    audio();
    var t = ev.target.closest('button'); if (!t || t.disabled || S.calling) return;
    if (t.dataset.go && GO[t.dataset.go]) return GO[t.dataset.go]();
    if (t.dataset.pid) return choosePerson(t.dataset.pid);
    if (t.dataset.rx) return rxOpen(t.dataset.rx);
    if (t.dataset.rxs) return rxTap(t.dataset.rxs);
    if (t.dataset.rxm) return rxStart(t.dataset.rxm, '');
    if (t.dataset.rxship) return rxStart('', t.dataset.rxship);
    if (t.dataset.rxn) return rxMeas(Number(t.dataset.rxn));
    if (t.dataset.rxtail) return rxMeas(null, t.dataset.rxtail);
    if (t.dataset.rxfar) { S.rxF = S.rx.far[Number(t.dataset.rxfar)]; return screenRxFar(); }
    if (t.dataset.po) return poOpen(t.dataset.po);
    if (t.dataset.rnd) { S.poRnd = t.dataset.rnd; return screenPo(); }
    if (t.dataset.ph) return screenPoItem(t.dataset.ph);
    if (t.dataset.pwhy) { poNoteRead(); S.poN.why = t.dataset.pwhy; return screenPoNote(); }
    if (t.dataset.reto && S.fix) return screenReassign(t.dataset.reto);
    if (t.dataset.fix) { var fj = (S.fixJobs || []).filter(function (x) { return x.j === t.dataset.fix; })[0]; if (fj) { S.fix = { job: fj, n: fj.qty }; screenFix(); } return; }
    if (t.dataset.tick) { var k = t.dataset.tick; S.ticks[k] = !S.ticks[k]; saveTicks(); return screenJob(); }
    if (t.dataset.kind) { S.defect.kind = t.dataset.kind; return screenDefect(); }
    if (t.dataset.to) { readForm(); S.form.to = t.dataset.to; return screenAssignForm(); }
    if (t.dataset.task) { readForm(); var a = S.form.tasks, i = a.indexOf(t.dataset.task); if (i >= 0) a.splice(i, 1); else a.push(t.dataset.task); return screenAssignForm(); }
  });
  document.addEventListener('error', function (ev) { var t = ev.target; if (t && t.tagName === 'IMG') { t.removeAttribute('alt'); t.style.visibility = 'hidden'; } }, true);
  document.addEventListener('keydown', function (ev) { if (ev.target && ev.target.id === 'hq' && ev.key === 'Enter' && !S.calling) { ev.preventDefault(); GO.histGo(); }
    else if (ev.target && ev.target.id === 'poq' && ev.key === 'Enter' && !S.calling) { ev.preventDefault(); GO.poGo(); } });
  document.addEventListener('input', function (ev) { if (ev.target && (ev.target.id === 'fqty')) refreshSave();
    if (ev.target && ev.target.id === 'fixlot' && S.fix) { var lb = document.querySelector('[data-go="fLotSave"]'); if (lb) lb.disabled = ev.target.value.trim() === (S.fix.job.lot || ''); }
    if (ev.target && ev.target.id === 'fixn' && S.fix) { fixRead(); var b = document.querySelector('[data-go="fSave"]'); if (b) { b.disabled = S.fix.n === S.fix.job.qty; b.textContent = 'บันทึก ' + S.fix.n + ' ชิ้น'; } var nn = document.querySelector('.stepper .n'); if (nn) nn.textContent = S.fix.n; } });
  $('labelpic').addEventListener('change', function () { fromPhoto(this); });
  $('photo').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f) return;
    busy(true, 'กำลังย่อรูป…');
    shrink(f).then(function (d) { busy(false); S.defect.photo = d; screenDefect(); })
      .catch(function () { busy(false); toast('ใช้รูปนี้ไม่ได้ ลองถ่ายใหม่', true); });
  });
  $('popic').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f || !S.po) return;
    busy(true, 'กำลังเตรียมรูป…');
    shrink(f, 2400, 0.8, 2200000).then(function (d) {
      return shrink(f, 220, 0.5, 28000).then(function (th) { busy(false); S.poPend = { po: S.po.po, round: poRound(), photo: d, thumb: th, cid: poCid() }; poSend(); });
    }).catch(function () { busy(false); toast('ใช้รูปนี้ไม่ได้ ลองถ่ายใหม่', true); });
  });
  $('rxpic').addEventListener('change', function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f || !S.rx) return;
    busy(true, 'กำลังเตรียมรูป…');
    shrink(f, 2400, 0.8, 2200000).then(function (d) { busy(false); S.rxPend = { ct: S.rx.ct, photo: d, cid: poCid() }; rxPicSend(); })
      .catch(function () { busy(false); toast('ใช้รูปนี้ไม่ได้ ลองถ่ายใหม่', true); });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && camOn) { var m = S.camMode; camStop().then(function () { S.camMode = m; S.resumeCam = m; }); } else if (!document.hidden && S.resumeCam) { var r = S.resumeCam; S.resumeCam = ''; if ($('camwrap').className === 'on') camStart(r); } });

  // ให้ห้อง 06 ทดสอบจำลองได้ (เหมือนสแกนจริง · ไม่ข้ามรหัส)
  window.QC = { scan: function (t) { S.lastScan = ''; onScan(String(t), 'ทดสอบ'); }, state: function () { return { screen: S.camMode, job: S.job && S.job.j, me: S.me && S.me.name }; } };

  if (!window.Html5Qrcode) { paint(bar('งาน QC', ''), '<div class="pad"><div class="note">โหลดตัวอ่านบาร์โค้ดไม่สำเร็จ ลองเปิดใหม่</div></div><div class="foot"><button class="btn" data-go="reload">เปิดใหม่</button></div>'); return; }
  boot();
})();
