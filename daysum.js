/* ============================================================
   배냇함 — 하루 요약 (daysum.js)   빌드 343

   ⚠️ 맘마 · 기저귀 · 잠 기록은 최근 500개(하루 열여덟 개면 4주 남짓)만 남는다
      (script.js TRK_MAX — 합칠 때 · 가족 보관함에 올릴 때 크기. 이 폰 · 짝꿍 폰 · 서버 모두 같다).
      그보다 오래된 기록은 지워졌고, 그날의 숫자도 같이 사라졌다.
      배냇함 하루 카드의 '분유 820ml · 잠 13시간' 이 4주가 지나면 비었고, 내려받기에도 없었다.
   그래서 날마다 '그날의 숫자' 를 따로 남긴다.
      m 분유 · 유축 ml · mn 그 횟수 · b 모유 분 · bn 모유 횟수 · f 이유식 g · fn 이유식 횟수
      d 기저귀 · dp 소변이 있던 기저귀 · dc 대변이 있던 기저귀 · s 잠 분 (자정을 넘긴 잠은 나눠 센다)
      t 센 시각 (나중에 센 쪽이 이긴다) · x 지운 날 (그날 기록을 다 지웠다)
   셈은 배냇함 하루 카드(memorybox.js dayNumbers) · 기록 · 통계 날짜 칸과 같다.

   언제 세나 — 기록이 바뀔 때마다 (updateTrackerDashboard 뒤)
      목록이 꽉 차면(500) 가장 옛날은 앞부분이 이미 잘렸을 수 있다 → 그날과 그 전은 다시 세지 않는다 (floor)
      그 뒤 날들은 목록에 다 있으니 다시 센다. 그 사이 날에 기록이 하나도 없으면 지운 날(x)이다.
   어디에 두나 — 이 폰 tosil_daysums (아기마다 따로 · script.js BABY_SPECIFIC_KEYS)
                가족 보관함 settings_{가족코드}{아기} / daysums (새 폰 · 짝꿍 폰도 같은 숫자를 본다)

   index.html 에서 script.js 다음 (memorybox.js · export.js 보다 앞)
   ============================================================ */
(function () {
    'use strict';
    if (window.DaySum) return;

    var KEY = "tosil_daysums";
    var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    var F = ["m", "mn", "b", "bn", "f", "fn", "d", "dp", "dc", "s"];

    function pad(n) { return String(n).padStart(2, "0"); }
    function key(ts) { var d = new Date(ts); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
    function nextKey(k) { var p = k.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2] + 1); return key(d.getTime()); }
    function recs() { try { var l = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; return Array.isArray(l) ? l : []; } catch (e) { return []; } }
    function load() {
        var s = null;
        try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
        if (!s || typeof s !== "object" || !s.d || typeof s.d !== "object") s = { v: 1, floor: 0, d: {}, p: {} };
        if (!s.p || typeof s.p !== "object") s.p = {};
        return s;
    }
    function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
    function same(a, b) {
        if (!a || !b || a.x || b.x) return false;
        for (var i = 0; i < F.length; i++) if ((Number(a[F[i]]) || 0) !== (Number(b[F[i]]) || 0)) return false;
        return true;
    }

    /* 기록 목록 → 날마다 숫자 */
    function count(list) {
        var out = {};
        function slot(k) {
            if (!out[k]) { out[k] = {}; F.forEach(function (f) { out[k][f] = 0; }); }
            return out[k];
        }
        list.forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (!t) return;
            if (r.type === "sleep") {
                var e = r.endTs ? Number(r.endTs) : (Number(r.amount) ? t + Number(r.amount) * MIN : 0);
                if (!e || e <= t || e - t > 20 * HOUR) return;          // 끝을 안 누른 잠은 세지 않는다
                var c = t;
                while (c < e) {
                    var d0 = new Date(c); d0.setHours(24, 0, 0, 0);
                    var to = Math.min(e, d0.getTime());
                    slot(key(c)).s += Math.round((to - c) / MIN);
                    c = to;
                }
                return;
            }
            var s = slot(key(t)), amt = Number(r.amount) || 0, sub = String(r.subType || "");
            if (r.type === "feed") {
                if (sub.indexOf("모유") > -1) { s.b += amt; s.bn++; }
                else if (sub.indexOf("이유식") > -1 || sub.indexOf("유아식") > -1) { s.f += amt; s.fn++; }
                else { s.m += amt; s.mn++; }
            } else if (r.type === "diaper") {
                s.d++;
                if (sub.indexOf("소변") > -1 || sub === "둘 다") s.dp++;
                if (sub.indexOf("대변") > -1 || sub === "둘 다") s.dc++;
            }
        });
        // 약만 적은 날처럼 숫자가 하나도 없는 날은 남기지 않는다
        Object.keys(out).forEach(function (k) { if (!F.some(function (f) { return out[k][f]; })) delete out[k]; });
        return out;
    }

    /* 이 날부터는 목록에 다 들어 있다 (그 전 날은 앞부분이 잘렸을 수 있다) */
    function liveFrom(list, s) {
        if (!list.length) return null;
        var oldest = Infinity;
        list.forEach(function (r) { var t = Number(r && r.timestamp); if (t && t < oldest) oldest = t; });
        if (!isFinite(oldest)) return null;
        var MAX = Number(window.__TRK_MAX) || 500;
        if (list.length >= MAX - 1) s.floor = Math.max(Number(s.floor) || 0, oldest);
        return s.floor ? nextKey(key(s.floor)) : key(oldest);
    }

    var pushTimer = null;
    function update() {
        var list = recs(), s = load(), from = liveFrom(list, s);
        if (!from) return s;
        var today = key(Date.now()), now = Date.now(), fresh = count(list), touched = false;
        Object.keys(fresh).forEach(function (k) {
            if (k < from || k > today) return;
            if (same(s.d[k], fresh[k])) return;
            fresh[k].t = now; s.d[k] = fresh[k]; s.p[k] = 1; touched = true;
        });
        Object.keys(s.d).forEach(function (k) {
            if (k < from || k > today || fresh[k] || (s.d[k] && s.d[k].x)) return;
            s.d[k] = { x: 1, t: now }; s.p[k] = 1; touched = true;      // 그날 기록을 다 지웠다
        });
        s.from = from;
        save(s);
        if (touched || Object.keys(s.p).length) { clearTimeout(pushTimer); pushTimer = setTimeout(push, 4000); }
        return s;
    }

    /* ---------- 가족 보관함 ---------- */
    function code() { var c = localStorage.getItem("family_sync_code"); return c && c.indexOf("unlinked") === -1 ? c : ""; }
    function ref() {
        var c = code();
        if (!c || !window.db || typeof window.doc !== "function" || !(window.auth && window.auth.currentUser)) return null;
        return window.doc(window.db, "settings_" + c + (window.currentBabySuffix || ""), "daysums");
    }
    var pushing = false;
    async function push() {
        var r = ref(), s = load();
        if (!r || pushing || typeof window.setDoc !== "function") return;
        var days = Object.keys(s.p);
        if (!days.length) return;
        /* ⚠️ merge 는 칸 안까지 합친다 — 지운 날(x:1)에 다시 기록이 생기면 x 를 0 으로 꼭 덮어야 한다 */
        var d = {};
        days.forEach(function (k) { var v = s.d[k]; if (v) d[k] = v.x ? { x: 1, t: v.t } : Object.assign({}, v, { x: 0 }); });
        pushing = true;
        try {
            await window.setDoc(r, { d: d, floor: Number(s.floor) || 0, at: Date.now() }, { merge: true });
            var now = load();
            days.forEach(function (k) { if (now.d[k] && s.d[k] && now.d[k].t === s.d[k].t) delete now.p[k]; });
            save(now);
        } catch (e) { /* 다음에 다시 — 남은 표시(p)는 그대로 */ }
        pushing = false;
    }
    var pulled = "";
    async function pull() {
        var r = ref();
        if (!r || typeof window.getDoc !== "function") return false;
        try {
            var snap = await window.getDoc(r);
            var data = (snap && snap.exists && snap.exists()) ? (snap.data() || {}) : {};
            var s = load(), sd = (data.d && typeof data.d === "object") ? data.d : {}, changed = false;
            Object.keys(sd).forEach(function (k) {
                var v = sd[k];
                if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") return;
                var mine = s.d[k];
                if (!mine || (Number(v.t) || 0) > (Number(mine.t) || 0)) {
                    var c = { t: Number(v.t) || 0 };
                    if (v.x) c.x = 1; else F.forEach(function (f) { c[f] = Math.max(0, Number(v[f]) || 0); });
                    s.d[k] = c; delete s.p[k]; changed = true;
                }
            });
            Object.keys(s.d).forEach(function (k) {   // 서버에 없거나 이 폰이 더 나중에 센 날은 올린다
                var v = sd[k];
                if (!v || (Number(s.d[k].t) || 0) > (Number(v.t) || 0)) s.p[k] = 1;
            });
            var fl = Number(data.floor) || 0;
            if (fl > (Number(s.floor) || 0)) { s.floor = fl; changed = true; }
            save(s);
            pulled = code() + (window.currentBabySuffix || "");
            if (Object.keys(s.p).length) { clearTimeout(pushTimer); pushTimer = setTimeout(push, 2000); }
            if (changed) update();
            return true;
        } catch (e) { return false; }
    }

    /* ---------- 밖에서 쓰는 것 ---------- */
    window.DaySum = {
        count: count,
        update: update,
        pull: pull,
        push: push,
        /* 날마다 숫자 — 지운 날은 빼고 { 'YYYY-MM-DD': { m, mn, b, bn, f, fn, d, dp, dc, s } } */
        all: function () {
            var s = load(), out = {};
            Object.keys(s.d).forEach(function (k) { if (s.d[k] && !s.d[k].x) out[k] = s.d[k]; });
            return out;
        },
        /* 이 날 전은 기록이 잘렸다 (그날 숫자는 이 장부가 맞다) — 'YYYY-MM-DD' 또는 '' */
        liveFrom: function () { var s = load(); return s.floor ? nextKey(key(s.floor)) : ""; }
    };

    /* 기록이 바뀌면 (저장 · 짝꿍 폰에서 받음) 다시 센다 */
    var t0 = null;
    function soon() { clearTimeout(t0); t0 = setTimeout(function () { try { update(); } catch (e) {} }, 400); }
    function hook() {
        var u = window.updateTrackerDashboard;
        if (typeof u === "function" && !u.__ds) {
            var w = function () { var out = u.apply(this, arguments); soon(); return out; };
            w.__ds = true;
            window.updateTrackerDashboard = w;
        }
        var st = window.startTrackerRealtimeSync;
        if (typeof st === "function" && !st.__ds) {
            var w2 = function () { var out = st.apply(this, arguments); setTimeout(function () { if (pulled !== code() + (window.currentBabySuffix || "")) pull(); }, 3000); return out; };
            w2.__ds = true;
            window.startTrackerRealtimeSync = w2;
        }
    }
    hook();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { hook(); soon(); });
    else soon();
    // 로그인이 늦게 붙는 폰 — 한 번 더 (이미 받았으면 안 한다)
    setTimeout(function () { hook(); if (pulled !== code() + (window.currentBabySuffix || "")) pull(); }, 9000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") push(); });

    /* ---------- 점검용 ---------- */
    window.daySumDebug = function () {
        var s = load(), ks = Object.keys(s.d).sort();
        console.log("하루 요약", ks.length + "일", ks[0] || "", "~", ks[ks.length - 1] || "", "· 잘린 날", s.floor ? key(s.floor) : "없음", "· 올릴 것", Object.keys(s.p).length);
        return s;
    };
})();
