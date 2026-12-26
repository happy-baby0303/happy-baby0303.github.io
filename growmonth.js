/* ============================================================
   배냇함 — 이달의 자람 (growmonth.js · 빌드 301)
   사용자 평가 (12-26): 발달 지도가 'WHO에서 이 개월수 때 이거 한다' 로 끝난다. 깊이가 얕다.
   하루는 영수증, 한 주는 이번 주 한 장(weekly.js), 한 달 사진은 이달의 카드(monthcard.js),
   백일 · 돌은 recap.js 가 맡는다. 비어 있던 건 '한 달 동안 몸과 하루가 어떻게 자랐나' 였다.
     · 자란 만큼 — 그 달 마지막으로 잰 키 · 몸무게, 그 전에 마지막으로 잰 값과의 차이, 지금까지 잰 몸무게의 선
     · 처음 해낸 일 — 그 달에 도장 찍은 도감. 큰 동작(발달 지도 여섯 가지)은 몇 개월 며칠에 했는지
     · 처음 먹어 본 재료 — 이유식 큐레이터 달력(tosil_food_calendar)의 재료 테스트 중 그 달에 처음 먹인 것
       (한꺼번에 적은 '이미 먹여 본 재료(past)' 는 빼고, 사흘 내리 먹인 건 하나로. 반응이 있었던 재료는 앱 안에만 · 사진엔 안 넣는다)
     · 하루가 이렇게 바뀌었어요 — 가족 장부(carelog.js)의 하루 잠 · 새벽(0~5시) 돌봄 · 맘마, 지난달을 옆에
     · N월엔 — 다가온 큰 동작(WHO 기준 · 발달 지도와 같은 말) · 영유아 검진 기간이 열리거나 끝나는 달 · 집 안전 (앱 안에서만)
   발달 지도 맨 위에 그 달 줄 하나 → [한 장으로 보기] → [사진으로 저장 · 가족에게 보내기] 1080×1350
                                                    [짝꿍 폰에도 알리기] (?go=grow&m=2026-12 로 그 달이 열린다)
   ⚠️ 견주지 않는다 (weekly · recap 과 같은 원칙). 백분위 · 또래 평균 · '잘 자라요' 같은 말이 없다. 우리 집 숫자만.
   ⚠️ 하루 숫자는 그 달에 기록한 날이 7일 넘을 때만. 지난달도 7일 넘어야 옆에 둔다 ('기록한 N일 기준').
   ⚠️ 이번 달은 어제까지만 센다 (오늘은 아직 바뀌는 중).
   ⚠️ 제목 나이는 '9개월 되는 달' (태어난 날 · 이달의 카드와 같은 말). 큰 동작을 한 나이는 교정 나이 (발달 지도와 같다).
   ⚠️ 달 초(5일까지)에는 지난달 한 장을 먼저 보여 준다 — 이번 달은 아직 비어 있다.
   저장: tosil_growmonth (아기마다 · script.js BABY_SPECIFIC_KEYS) = { sent: { '2026-12': 1 }, home: '2026-11' }
         home — 홈 '이달의 배냇함' 카드에서 자람 줄을 본 달 (빌드 303 · monthgift.js 가 homeInfo · setHomeDone 을 부른다)
   index.html: develop.js 다음 (발달 지도 함수들 · window.Develop.api 를 쓴다)
   ============================================================ */
(function () {
    'use strict';
    if (window.GrowMonth) return;
    var KEY = 'tosil_growmonth', SHEET = 'gm-sheet', DAY = 86400000, MIN_DAYS = 7;
    var PAPER = '#FFFDF9', LINE = '#EFE7DC', INK = '#3B322C', SUB = '#8A7F76', MUTE = '#B5AAA0', TINT = '#F5EFE6', GOLD = '#B98A2E';
    var SERIF = "'Gowun Batang', 'Noto Serif KR', 'Noto Serif CJK KR', serif";

    /* 짝꿍 알림으로 들어왔으면 그 달을 연다. ⚠️ script.js 가 DOMContentLoaded 에서 주소의 ?go= 를 지운다.
       이 파일이 읽히는 순간(그보다 먼저) 적어 둔다 */
    var GO = null;
    try {
        var q = new URLSearchParams(location.search);
        if (q.get('go') === 'grow') GO = /^\d{4}-\d{2}$/.test(q.get('m') || '') ? q.get('m') : '';
    } catch (e) {}

    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function day0(d) { var t = new Date(d); t.setHours(0, 0, 0, 0); return t; }
    function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function fromKey(k) { var p = String(k).split('-'); return new Date(+p[0], +p[1] - 1, +(p[2] || 1)); }
    function addDays(d, n) { var t = new Date(d); t.setDate(t.getDate() + n); return day0(t); }
    function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
    function num(v) { v = Number(v); return isFinite(v) && v > 0 ? v : 0; }
    function toast(m) { if (typeof window.showToast === 'function') window.showToast(m); }
    function babyName() { return String(get('tosil_babyName') || '').trim() || '우리 아기'; }
    function nameJ(j) { try { if (typeof window.babyCall === 'function') return window.babyCall(j); } catch (e) {} return babyName() + j; }
    function api() { return (window.Develop && window.Develop.api) || null; }
    function monKey(y, m) { return y + '-' + pad(m); }
    function parseMon(k) { var p = String(k).split('-'); return { y: +p[0], m: +p[1] }; }
    function shiftMon(t, n) { var d = new Date(t.y, t.m - 1 + n, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; }
    function sameMon(a, b) { return a.y === b.y && a.m === b.m; }
    function nowMon() { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; }
    /* 13.2 → '13.2' · 8.90 → '8.9' · 0.25 → '0.25' */
    function fmt(v, dp) { return String(Number(Number(v).toFixed(dp))); }
    function signed(v, dp, unit) {
        var r = Number(Number(v).toFixed(dp));
        if (!r) return '그대로';
        return (r > 0 ? '+' : '−') + fmt(Math.abs(r), dp) + unit;
    }
    function hm(min) {
        var h = Math.floor(min / 60), m = Math.round(min - h * 60);
        if (m === 60) { h++; m = 0; }
        return h + '시간' + (m ? ' ' + m + '분' : '');
    }

    /* ---------- 나이 ---------- */
    function birth() {
        var A = api(); if (A) return A.birth();
        var s = get('tosil_startDate'); return s ? day0(fromKey(s)) : null;
    }
    /* 이달의 카드(monthcard.js)와 같은 말 — 달마다 꼭 한 번 오는 'N개월 되는 날' */
    function ageLabel(y, m) {
        var b = birth(); if (!b) return '';
        var n = (y - b.getFullYear()) * 12 + (m - 1 - b.getMonth());
        if (n < 0) return '';
        if (n === 0) return '태어난 달';
        return (n === 12 ? '돌' : n === 24 ? '두 돌' : n === 36 ? '세 돌' : n + '개월') + ' 되는 달';
    }
    /* 이른둥이 · 두 돌 전이면 그 달 끝(이번 달은 오늘)의 교정 나이도 */
    function corrLabel(y, m) {
        var A = api(); if (!A || !A.corrected()) return '';
        var s = A.devStart(); if (!s) return '';
        var end = new Date(y, m, 0), today = day0(new Date()), at = end > today ? today : end;
        var n = A.monthsBetween(s, at);
        return n >= 0 ? '교정 ' + n + '개월' : '';
    }
    function bornBy(t) {
        var b = birth(); if (!b) return false;
        return new Date(t.y, t.m, 0) >= b;               // 그 달 마지막 날까지 태어났나
    }

    /* ---------- 그 달에 뭐가 있었나 ---------- */
    function growthRecs() {
        var g = null; try { g = window.GrowthSync ? window.GrowthSync.read() : null; } catch (e) {}
        var list = (g && Array.isArray(g.records)) ? g.records : getJSON('tosil_growth_records', []);
        return (Array.isArray(list) ? list : []).filter(function (r) {
            return r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) && (num(r.height) || num(r.weight) || num(r.head));
        }).slice().sort(function (a, b) { return a.date > b.date ? 1 : (a.date < b.date ? -1 : 0); });
    }
    function lastWith(list, f) { for (var i = list.length - 1; i >= 0; i--) if (num(list[i][f])) return list[i]; return null; }

    function growOf(y, m) {
        var recs = growthRecs(), from = keyOf(new Date(y, m - 1, 1)), to = keyOf(new Date(y, m, 0));
        var inM = recs.filter(function (r) { return r.date >= from && r.date <= to; });
        var before = recs.filter(function (r) { return r.date < from; });
        function one(f, dp) {
            var a = lastWith(inM, f); if (!a) return null;
            var b = lastWith(before, f);
            if (!b) {                                       // 그 달 앞에 잰 게 없으면 그 달 첫 기록과 (새로 쓰기 시작한 집)
                var firstIn = inM.filter(function (r) { return num(r[f]); })[0];
                if (firstIn && firstIn.date < a.date) b = firstIn;
            }
            return { v: num(a[f]), date: a.date, d: b ? num(a[f]) - num(b[f]) : null, since: b ? b.date : null, dp: dp };
        }
        var h = one('height', 1), w = one('weight', 2), c = one('head', 1);   // 머리둘레 (빌드 302)
        /* 몸무게 선 — 그 달 끝까지 잰 것 (날짜 · 값) */
        var line = recs.filter(function (r) { return r.date <= to && num(r.weight); }).map(function (r) { return [r.date, num(r.weight)]; });
        return (h || w || c) ? { h: h, w: w, c: c, line: line } : { h: null, w: null, c: null, line: line, none: true };
    }

    function firstsOf(y, m) {
        var A = api(), S = A ? A.stamps() : {}, list = null, out = [];
        try { if (typeof MILESTONE_DATA !== 'undefined' && MILESTONE_DATA) list = MILESTONE_DATA; } catch (e) {}
        list = list || window.MILESTONE_DATA || [];
        var moves = {};
        (A ? A.MOVES : []).forEach(function (mv) { moves[mv.id] = mv; });
        var start = A ? A.devStart() : null;
        Object.keys(S).forEach(function (id) {
            var d = S[id] && S[id].date;
            if (!d || d.getFullYear() !== y || d.getMonth() + 1 !== m) return;
            var it = list.filter(function (x) { return x.id === id; })[0];
            if (!it) return;
            out.push({ id: id, title: it.title, date: d, move: !!moves[id],
                       age: (moves[id] && start && A && d >= start) ? (A.corrected() ? '교정 ' : '') + A.ageText(start, d) : '' });
        });
        out.sort(function (a, b) { return a.date - b.date; });
        return out;
    }

    /* 이유식 달력 — 재료 테스트만 ({ingredient, status:'pass'|'fail', past?}). 식단({type:'meal', menu})은 빼고 */
    function foodsOf(y, m) {
        var raw = getJSON('tosil_food_calendar', {}), first = {}, past = {}, fail = {};
        if (!raw || typeof raw !== 'object') return { fresh: [], fail: [] };
        var mk = monKey(y, m);
        Object.keys(raw).sort().forEach(function (k) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !Array.isArray(raw[k])) return;
            raw[k].forEach(function (r) {
                if (!r || !r.ingredient || r.menu || r.type === 'meal') return;
                var n = String(r.ingredient).trim(), id = n.replace(/\s+/g, '');
                if (!id) return;
                if (r.past) { past[id] = 1; return; }                 // 앱을 쓰기 전에 이미 먹여 본 것
                if (!first[id]) first[id] = { name: n, key: k };
                if (r.status === 'fail' && k.slice(0, 7) === mk) fail[id] = n;
            });
        });
        var fresh = Object.keys(first).filter(function (id) { return !past[id] && first[id].key.slice(0, 7) === mk; })
            .map(function (id) { return { name: first[id].name, key: first[id].key, fail: !!fail[id] }; })
            .sort(function (a, b) { return a.key > b.key ? 1 : (a.key < b.key ? -1 : 0); });
        return { fresh: fresh, fail: Object.keys(fail).map(function (id) { return fail[id]; }) };
    }

    function rhythmOf(y, m) {
        if (!window.CareLog || typeof window.CareLog.sum !== 'function') return null;
        var ms = new Date(y, m - 1, 1), me = new Date(y, m, 0), today = day0(new Date());
        var upto = me >= today ? addDays(today, -1) : me;              // 이번 달은 어제까지
        var pm = new Date(y, m - 2, 1), pe = new Date(y, m - 1, 0);
        var a = upto >= ms ? window.CareLog.sum(keyOf(ms), keyOf(upto)) : { days: 0 };
        var p = window.CareLog.sum(keyOf(pm), keyOf(pe));
        function per(o) {
            if (!o || o.days < MIN_DAYS) return null;
            return { days: o.days, feed: o.feed / o.days, dawn: o.dawn / o.days,
                     sleep: o.sleepDays >= MIN_DAYS ? o.sleep / o.sleepDays : null };
        }
        return { days: a.days || 0, now: per(a), prev: per(p), pm: pm.getMonth() + 1 };
    }

    function gather(y, m) {
        var t = { y: y, m: m };
        return {
            y: y, m: m, key: monKey(y, m), isNow: sameMon(t, nowMon()),
            age: ageLabel(y, m), corr: corrLabel(y, m),
            grow: growOf(y, m), firsts: firstsOf(y, m), foods: foodsOf(y, m), rh: rhythmOf(y, m)
        };
    }
    function hasAny(g) { return !!((g.grow && !g.grow.none) || g.firsts.length || g.foods.fresh.length || g.foods.fail.length || (g.rh && g.rh.now)); }
    function okFoods(g) { return g.foods.fresh.filter(function (f) { return !f.fail; }); }

    /* 이번 달이 아직 비었거나 달 초(5일까지)면 지난달 한 장을 먼저 — 지난달도 비었으면 이번 달 (빈 칸 안내) */
    function pickMonth() {
        var n = nowMon(), p = shiftMon(n, -1);
        var early = new Date().getDate() <= 5;
        if ((early || !hasAny(gather(n.y, n.m))) && bornBy(p) && hasAny(gather(p.y, p.m))) return p;
        return n;
    }

    /* ---------- 숫자 → 말 ---------- */
    function growTiles(g) {
        var out = [];
        [['키', g.grow.h, 'cm'], ['몸무게', g.grow.w, 'kg'], ['머리둘레', g.grow.c, 'cm']].forEach(function (x) {
            var o = x[1];
            if (!o) return;
            var since = o.since ? md(fromKey(o.since)) + '보다 ' + signed(o.d, o.dp, x[2]) : '처음 잰 기록';
            out.push({ label: x[0], value: fmt(o.v, o.dp) + x[2], diff: o.since ? signed(o.d, o.dp, x[2]) : '', since: since, when: md(fromKey(o.date)) });
        });
        return out;
    }
    function rhythmTiles(g) {
        var r = g.rh; if (!r || !r.now) return [];
        var p = r.prev, pm = r.pm + '월', out = [];
        if (r.now.sleep != null) out.push({ label: '하루 잠', value: hm(r.now.sleep), was: p && p.sleep != null ? pm + ' ' + hm(p.sleep) : '' });
        out.push({ label: '새벽 돌봄', value: '하루 ' + fmt(r.now.dawn, 1) + '번', was: p ? pm + ' ' + fmt(p.dawn, 1) + '번' : '', note: '0~5시' });
        out.push({ label: '맘마', value: '하루 ' + fmt(r.now.feed, 1) + '번', was: p ? pm + ' ' + fmt(p.feed, 1) + '번' : '' });
        return out;
    }
    function entryBits(g) {
        var b = [];
        if (g.grow.h && g.grow.h.since) b.push('키 ' + signed(g.grow.h.d, 1, 'cm'));
        else if (g.grow.h) b.push('키 ' + fmt(g.grow.h.v, 1) + 'cm');
        if (g.grow.w && g.grow.w.since) b.push('몸무게 ' + signed(g.grow.w.d, 2, 'kg'));
        else if (g.grow.w) b.push('몸무게 ' + fmt(g.grow.w.v, 2) + 'kg');
        if (g.grow.c && g.grow.c.since) b.push('머리둘레 ' + signed(g.grow.c.d, 1, 'cm'));
        else if (g.grow.c) b.push('머리둘레 ' + fmt(g.grow.c.v, 1) + 'cm');
        if (g.firsts.length) b.push('처음 해낸 일 ' + g.firsts.length + '가지');
        if (g.foods.fresh.length) b.push('새 재료 ' + g.foods.fresh.length + '가지');
        if (g.rh && g.rh.now && g.rh.now.sleep != null) b.push('하루 잠 ' + hm(g.rh.now.sleep));
        return b;
    }

    /* ---------- 홈 '이달의 배냇함' 카드의 자람 줄 (빌드 303 · monthgift.js) ----------
       withFirsts — 사진 카드가 없을 때만 '처음 해낸 일' 도 (있으면 사진 카드 줄에 이미 있다). 셋까지 (한 줄) */
    function homeDone(y, m) { return state().home === monKey(y, m); }
    function setHomeDone(y, m) { var s = state(); s.home = monKey(y, m); set(KEY, JSON.stringify(s)); }
    function homeInfo(y, m, withFirsts) {
        if (homeDone(y, m) || !bornBy({ y: y, m: m })) return null;
        var g = gather(y, m);
        if (!hasAny(g)) return null;
        var b = entryBits(g).concat([]);
        if (!withFirsts) b = b.filter(function (x) { return x.indexOf('처음 해낸 일') !== 0; });
        if (!b.length) return null;
        return { key: g.key, m: m, title: nameJ('의') + ' ' + m + '월', bits: b.slice(0, 3) };
    }

    /* 지금까지 잰 몸무게 — 앱 안 작은 선 (견주지 않는다: 또래 곡선 없이 우리 아기 값만) */
    function lineSVG(line, w, h, color) {
        if (!line || line.length < 3) return '';
        var t0 = fromKey(line[0][0]).getTime(), t1 = fromKey(line[line.length - 1][0]).getTime();
        if (t1 - t0 < 20 * DAY) return '';
        var vs = line.map(function (p) { return p[1]; }), lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
        if (hi - lo < 0.05) return '';
        var px = 6, py = 8;
        var pts = line.map(function (p) {
            var x = px + (fromKey(p[0]).getTime() - t0) / (t1 - t0) * (w - px * 2);
            var y = h - py - (p[1] - lo) / (hi - lo) * (h - py * 2);
            return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
        });
        var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
        var last = pts[pts.length - 1];
        return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" aria-hidden="true" style="display:block;overflow:visible;">' +
            '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' +
            '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.6" fill="' + color + '"/></svg>';
    }

    /* ---------- 다음 달엔 (앱 안에서만 · 사진엔 넣지 않는다) ----------
       보고 있는 달의 다음 달이 이번 달이거나 다음 달일 때만 (지난 일을 '다음 달엔' 으로 말하지 않는다).
       놀이는 넣지 않는다 — 발달 지도 아래 '이맘때 해 주면 좋은 것' 에 이미 있다 */
    function nextHTML(g) {
        var A = api(); if (!A) return '';
        var now = nowMon(), nx = shiftMon({ y: g.y, m: g.m }, 1);
        var nIdx = nx.y * 12 + nx.m, cIdx = now.y * 12 + now.m;
        if (nIdx < cIdx || nIdx > cIdx + 1) return '';
        var today = day0(new Date()), start = A.devStart(), S = A.stamps();
        var ageM = (start && today >= start) ? (today - start) / DAY / 30.4375 : null;
        var rows = [];
        /* 다음 큰 동작 — 막대가 한 달 반 안으로 다가왔을 때만 (두 달 아기에게 '혼자 앉기' 를 말하지 않는다) */
        var id = A.nextOf(ageM, S), mv = id && A.MOVES.filter(function (x) { return x.id === id; })[0];
        if (mv && ageM != null && ageM + 1.5 >= mv.from) rows.push('<div class="gm-next"><b>다음 큰 동작 · ' + esc(mv.name) + '</b>' +
            '<span>건강한 아기 100명 중 98명이 ' + esc(A.monthWord(mv.from)) + ' ~ ' + esc(A.monthWord(mv.to)) + ' 사이에 처음 해요.</span>' +
            '<em>WHO 기준 — ' + esc(mv.how) + '</em></div>');
        /* 영유아 검진 — 그 달에 기간이 열리거나 끝나면 (플레이 앱은 발달 지도처럼 뺀다) */
        var b = A.birth();
        if (b && !A.lite()) {
            var ms = new Date(nx.y, nx.m - 1, 1), me = new Date(nx.y, nx.m, 0);
            A.ROUNDS.some(function (r) {
                var w = A.roundWindow(r, b);
                if (w[1] < today) return false;
                var opens = w[0] >= ms && w[0] <= me, ends = w[1] >= ms && w[1] <= me && w[0] < ms;
                if (!opens && !ends) return false;
                rows.push('<div class="gm-next"><b>' + r.n + '차 영유아 검진 ' + (opens ? '기간이 열려요' : '기간이 끝나요') + '</b>' +
                    '<span>' + (opens ? md(w[0]) + '부터 ' + md(w[1]) + '까지' : md(w[1]) + '까지') + (r.d ? '쯤' : '') + ' · 기간이 지나면 그 차수는 무료로 못 받아요.</span>' +
                    '<button type="button" class="gm-link" onclick="window.GrowMonth.toCard(\'dv-checkup\')">검진 자세히 ›</button></div>');
                return true;
            });
        }
        /* 집 안전 — 지금 단계 것만 보여 주고, 여기서 바로 체크한다 (빌드 302).
           ⚠️ 빌드 301 은 지난 단계에서 남은 것까지 세어 '외 7가지' 로 보였다 — 숫자만 쌓이고 할 일이 안 보였다.
           지금 단계를 다 했으면 다음 단계 것. 둘 다 했으면 줄이 없다. 지난 단계에서 남은 건 발달 지도 '다른 시기 것도 보기' 에.
           체크는 발달 지도 '이제 집에서 챙길 것' 과 같은 저장 (Develop.safe) */
        var cur = A.safeStage(ageM, S), done = A.safeDone();
        function left(st) { return A.SAFE.filter(function (x) { return x.st === st && done.indexOf(x.id) < 0; }).length; }
        var st = left(cur) ? cur : (left(cur + 1) ? cur + 1 : -1);
        if (st >= 0) {
            var items = A.SAFE.filter(function (x) { return x.st === st; });
            rows.push('<div class="gm-next" id="gm-safe-box"><b>집에서 ' + (st === cur ? '지금 챙길 것' : '곧 챙길 것') + ' · ' + esc(A.SAFE_NAME[st] || '') + ' 시기</b>' +
                items.map(function (x) { return safeRow(x, done); }).join('') +
                '<div class="gm-safe-n" id="gm-safe-n">' + safeCount(items, done) + '</div>' +
                '<button type="button" class="gm-link" onclick="window.GrowMonth.toCard(\'dv-safe\')">다른 시기 것도 보기 ›</button></div>');
        }
        if (!rows.length) return '';
        return '<div class="gm-sec"><div class="gm-sec-h">' + nx.m + '월엔</div>' + rows.join('') + '</div>';
    }

    function safeRow(x, done) {
        var on = done.indexOf(x.id) > -1;
        return '<button type="button" class="gm-safe' + (on ? ' on' : '') + '" data-id="' + x.id + '" aria-pressed="' + on + '" ' +
            'onclick="window.GrowMonth.safe(\'' + x.id + '\')"><i></i><span>' + esc(x.t) + (x.d ? '<em>' + esc(x.d) + '</em>' : '') + '</span></button>';
    }
    function safeCount(items, done) {
        var n = items.filter(function (x) { return done.indexOf(x.id) > -1; }).length;
        return n ? items.length + '개 중 ' + n + '개 해 뒀어요' : '';          // 발달 지도와 같은 말 · 0개일 땐 비운다
    }
    /* 여기서 누른 체크 — 발달 지도 카드도 Develop.safe 가 같이 바꾼다 */
    function safe(id) {
        if (!window.Develop || typeof window.Develop.safe !== 'function') return;
        window.Develop.safe(id);
        var A = api(), done = A ? A.safeDone() : [];
        var rowsEl = document.querySelectorAll('#gm-sheet .gm-safe'), items = [];
        [].forEach.call(rowsEl, function (b) {
            var bid = b.getAttribute('data-id'), on = done.indexOf(bid) > -1;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            items.push({ id: bid });
        });
        var c = document.getElementById('gm-safe-n');
        if (c) c.textContent = safeCount(items, done);
    }

    /* ---------- 모양 ---------- */
    function css() {
        if (document.getElementById('gm-css')) return;
        var s = document.createElement('style');
        s.id = 'gm-css';
        /* ⚠️ 이 <style> 엔 밤 규칙을 쓰지 않는다 — theme.js 가 밤 짝을 붙여 준다 (빌드 298). 발달 지도 안 줄은 색 변수로 */
        s.textContent =
            '#dv-root .gm-entry{padding:18px 20px;}' +
            '#dv-root .gm-top{display:flex;align-items:center;gap:8px;}' +
            '#dv-root .gm-label{font-size:12px;font-weight:900;color:var(--text-sub);letter-spacing:0.5px;}' +
            '#dv-root .gm-t{font-family:' + SERIF + ';font-size:19px;font-weight:700;color:var(--text-m);margin-top:6px;letter-spacing:-0.4px;}' +
            '#dv-root .gm-t span{font-family:inherit;font-size:13px;color:#B98A2E;margin-left:6px;}' +
            '#dv-root .gm-bits{font-size:13px;font-weight:700;color:var(--text-s);margin-top:6px;line-height:1.55;word-break:keep-all;}' +
            '#dv-root .gm-bits span{white-space:nowrap;}' +
            '#dv-root .gm-empty{font-size:12.5px;font-weight:600;color:var(--text-s);margin-top:6px;line-height:1.6;word-break:keep-all;}' +
            '#dv-root .gm-open{display:block;width:100%;margin-top:12px;padding:13px;border:none;border-radius:13px;background:var(--btn-main,#4A413C);color:#FFFFFF;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit;}' +
            '#' + SHEET + '{position:fixed;top:0;right:0;bottom:0;left:0;z-index:100002;background:rgba(43,36,30,0.45);display:flex;align-items:flex-end;justify-content:center;}' +
            '#' + SHEET + ' .gm-box{width:100%;max-width:480px;max-height:92vh;overflow-y:auto;background:' + PAPER + ';border-radius:24px 24px 0 0;' +
                'padding:12px 22px calc(24px + env(safe-area-inset-bottom, 0px));box-sizing:border-box;color:' + INK + ';}' +
            '#' + SHEET + ' .gm-grab{width:36px;height:4px;border-radius:4px;background:#E5DDD2;margin:0 auto 14px;}' +
            '#' + SHEET + ' .gm-nav span{display:flex;align-items:center;gap:6px;}' +
            '#' + SHEET + ' .gm-nav .gm-x{width:34px;height:34px;margin-right:-8px;font-size:17px;line-height:34px;color:' + SUB + ';padding:0;}' +
            '#' + SHEET + ' .gm-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;}' +
            '#' + SHEET + ' .gm-nav button{border:none;background:none;padding:6px 2px;font-size:13px;font-weight:800;color:' + SUB + ';cursor:pointer;font-family:inherit;}' +
            '#' + SHEET + ' .gm-nav button[disabled]{visibility:hidden;}' +
            '#' + SHEET + ' .gm-title{font-family:' + SERIF + ';font-size:23px;font-weight:700;letter-spacing:-0.5px;}' +
            '#' + SHEET + ' .gm-sub{font-size:12.5px;font-weight:700;color:' + GOLD + ';margin-top:4px;}' +
            '#' + SHEET + ' .gm-sec{margin-top:22px;}' +
            '#' + SHEET + ' .gm-sec-h{font-size:12px;font-weight:800;color:' + SUB + ';margin-bottom:8px;}' +
            '#' + SHEET + ' .gm-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;}' +
            '#' + SHEET + ' .gm-grid.three{grid-template-columns:repeat(3,1fr);}' +
            '#' + SHEET + ' .gm-tile{background:#FFFFFF;border:1px solid ' + LINE + ';border-radius:14px;padding:12px;min-width:0;}' +
            '#' + SHEET + ' .gm-tile b{display:block;font-size:11.5px;font-weight:800;color:' + SUB + ';}' +
            '#' + SHEET + ' .gm-tile strong{display:block;font-size:19px;font-weight:900;margin-top:4px;letter-spacing:-0.5px;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-grid.three .gm-tile strong{font-size:15.5px;}' +
            '#' + SHEET + ' .gm-tile i{display:block;font-style:normal;font-size:11.5px;font-weight:700;color:' + GOLD + ';margin-top:5px;line-height:1.45;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-tile em{display:block;font-style:normal;font-size:11px;font-weight:600;color:' + SUB + ';margin-top:3px;line-height:1.45;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-line{margin-top:10px;padding:10px 12px 8px;background:#FFFFFF;border:1px solid ' + LINE + ';border-radius:14px;}' +
            '#' + SHEET + ' .gm-line-h{display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:' + SUB + ';margin-bottom:6px;}' +
            '#' + SHEET + ' .gm-line-h b{font-weight:800;color:' + INK + ';}' +
            '#' + SHEET + ' .gm-line-f{display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:' + SUB + ';margin-top:6px;}' +
            '#' + SHEET + ' .gm-foods{font-family:' + SERIF + ';font-size:16px;font-weight:700;line-height:1.7;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-foods span{white-space:nowrap;}' +
            '#' + SHEET + ' .gm-first{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:10px 0;border-top:1px solid ' + LINE + ';' +
                'font-family:' + SERIF + ';font-size:16px;font-weight:700;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-first span{font-family:inherit;font-size:12px;font-weight:700;color:' + SUB + ';flex-shrink:0;text-align:right;}' +
            '#' + SHEET + ' .gm-first small{display:block;font-size:11px;color:' + GOLD + ';margin-top:2px;}' +
            '#' + SHEET + ' .gm-note{font-size:12px;font-weight:600;color:' + SUB + ';line-height:1.6;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-foot{font-size:11px;font-weight:600;color:' + SUB + ';margin-top:8px;}' +
            '#' + SHEET + ' .gm-next{padding:11px 0;border-top:1px solid ' + LINE + ';}' +
            '#' + SHEET + ' .gm-safe{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;border:none;border-bottom:1px solid ' + LINE + ';background:none;padding:11px 0;cursor:pointer;font-family:inherit;color:' + INK + ';}' +
            '#' + SHEET + ' .gm-safe:last-of-type{border-bottom:none;}' +
            '#' + SHEET + ' .gm-safe i{position:relative;flex:0 0 20px;height:20px;margin-top:1px;border-radius:50%;border:2px solid #D8CFC4;box-sizing:border-box;}' +
            '#' + SHEET + ' .gm-safe.on i{background:' + GOLD + ';border-color:' + GOLD + ';}' +
            '#' + SHEET + ' .gm-safe.on i:after{content:"";position:absolute;left:5px;top:1.5px;width:5px;height:9px;border:solid #FFFFFF;border-width:0 2px 2px 0;transform:rotate(45deg);}' +
            '#' + SHEET + ' .gm-safe span{font-size:13.5px;font-weight:800;line-height:1.45;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-safe em{display:block;font-style:normal;font-size:12px;font-weight:600;color:' + SUB + ';line-height:1.5;margin-top:2px;}' +
            '#' + SHEET + ' .gm-safe.on span{color:' + SUB + ';}' +
            '#' + SHEET + ' .gm-safe-n{font-size:12px;font-weight:800;color:#8A6A2A;margin-top:8px;}' +
            '#' + SHEET + ' .gm-safe-n:empty{display:none;}' +
            '#' + SHEET + ' .gm-next b{display:block;font-size:14px;font-weight:800;}' +
            '#' + SHEET + ' .gm-next span{display:block;font-size:12.5px;font-weight:600;color:' + SUB + ';line-height:1.6;margin-top:3px;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-next em{display:block;font-style:normal;font-size:12px;font-weight:600;color:' + SUB + ';line-height:1.55;margin-top:4px;word-break:keep-all;}' +
            '#' + SHEET + ' .gm-senior .gm-link{display:none;}' +
            '#' + SHEET + ' .gm-link{border:none;background:none;padding:6px 0 0;font-size:12.5px;font-weight:800;color:' + GOLD + ';cursor:pointer;font-family:inherit;}' +
            '#' + SHEET + ' .gm-btn{margin-top:10px;text-align:center;padding:15px;border-radius:14px;font-size:14.5px;font-weight:700;cursor:pointer;}' +
            '#' + SHEET + ' .gm-btn.dark{margin-top:24px;background:' + INK + ';color:#FFFDF9;}' +
            '#' + SHEET + ' .gm-btn.light{background:#FFFFFF;border:1px solid ' + LINE + ';color:' + INK + ';}' +
            '#' + SHEET + ' .gm-btn.done{background:' + TINT + ';color:' + SUB + ';cursor:default;}';
        document.head.appendChild(s);
    }

    /* ---------- 발달 지도 맨 위 줄 (develop.js render 가 부른다) ---------- */
    function entryHTML() {
        css();
        var t = pickMonth();
        if (!bornBy(t)) return '';
        var g = gather(t.y, t.m), has = hasAny(g), bits = entryBits(g).slice(0, 4);
        return '<div class="box-main gr-card gm-entry" id="gm-entry">' +
            '<div class="gm-top"><span class="gm-label">이달의 자람</span></div>' +
            '<div class="gm-t">' + esc(nameJ('의')) + ' ' + g.m + '월' + (g.age ? '<span>' + esc(g.age) + '</span>' : '') + '</div>' +
            (has
                ? (bits.length ? '<div class="gm-bits">' + bits.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join(' · ') + '</div>' : '') +
                  '<button type="button" class="gm-open" onclick="window.GrowMonth.open(\'' + g.key + '\')">한 장으로 보기</button>'
                : '<div class="gm-empty">이번 달에 키 · 몸무게를 재거나 도감에 도장을 찍으면, 한 달 동안 자란 걸 한 장으로 모아 드려요.</div>') +
        '</div>';
    }

    /* ---------- 한 장 (앱 안) ---------- */
    var OPEN = null;
    function closeSheet() { var w = document.getElementById(SHEET); if (w) w.remove(); OPEN = null; }
    function state() { var s = getJSON(KEY, {}); return (s && typeof s === 'object') ? s : {}; }
    /* 돌봄 도우미(할머니 · 시터) 화면은 아래 메뉴가 없다 (grandhome.js) — 다른 화면으로 데려가는 줄은 감추고, '짝꿍' 알림도 없다 */
    function senior() { return get('user_role') === 'senior'; }
    /* weekly.js canTell 과 같은 규칙 — 가족방이 있고, 보기만 하는 가족(viewer)이 아닐 때 */
    function canTell() {
        var c = get('family_sync_code');
        return !!(c && c.indexOf('unlinked') < 0 && get('tosil_role_locked') !== 'viewer') && !senior();
    }

    function open(k) {
        css();
        var t = k && /^\d{4}-\d{2}$/.test(k) ? parseMon(k) : pickMonth();
        var now = nowMon();
        if (t.y * 12 + t.m > now.y * 12 + now.m) t = now;
        var g = gather(t.y, t.m);
        OPEN = g;
        var prev = shiftMon(t, -1), next = shiftMon(t, 1);
        var canPrev = bornBy(prev), canNext = (next.y * 12 + next.m) <= (now.y * 12 + now.m);

        var gt = growTiles(g), rt = rhythmTiles(g);
        var oneDay = gt.length > 0 && gt.every(function (x) { return x.when === gt[0].when; });
        var grow = gt.length
            ? '<div class="gm-grid' + (gt.length > 2 ? ' three' : '') + '">' + gt.map(function (x) {
                  return '<div class="gm-tile"><b>' + esc(x.label) + (oneDay ? '' : ' · ' + esc(x.when)) + '</b><strong>' + esc(x.value) + '</strong><i>' + esc(x.since) + '</i></div>';
              }).join('') + '</div>' +
              (function () {
                  var svg = lineSVG(g.grow.line, 300, 64, GOLD);
                  if (!svg) return '';
                  var l = g.grow.line;
                  return '<div class="gm-line"><div class="gm-line-h"><span>지금까지 잰 몸무게</span><span><b>' +
                      esc(fmt(l[0][1], 2)) + 'kg → ' + esc(fmt(l[l.length - 1][1], 2)) + 'kg</b></span></div>' + svg +
                      '<div class="gm-line-f"><span>' + esc(md(fromKey(l[0][0]))) + '</span><span>' + esc(md(fromKey(l[l.length - 1][0]))) + '</span></div></div>';
              })()
            : '<div class="gm-note">' + (g.isNow ? '이번 달엔' : g.m + '월엔') + ' 잰 기록이 없어요.</div>' +
              '<button type="button" class="gm-link" onclick="window.GrowMonth.toSize()">키 · 몸무게 적으러 가기 ›</button>';

        var firsts = g.firsts.length
            ? g.firsts.map(function (f) {
                  return '<div class="gm-first"><div>' + esc(f.title) + (f.age ? '<small>' + esc(f.age) + '에</small>' : '') + '</div><span>' + esc(md(f.date)) + '</span></div>';
              }).join('')
            : '<div class="gm-note">' + (g.isNow ? '이번 달엔' : g.m + '월엔') + ' 도장 찍은 게 없어요.</div>' +
              '<button type="button" class="gm-link" onclick="window.GrowMonth.toDogam()">첫 순간 도감 열기 ›</button>';

        /* 처음 먹어 본 재료 — 이유식 큐레이터에 적은 게 있을 때만 (안 먹는 시기엔 칸이 없다) */
        var foods = '';
        if (g.foods.fresh.length || g.foods.fail.length) {
            var ok = okFoods(g);
            foods = '<div class="gm-sec"><div class="gm-sec-h">처음 먹어 본 재료' + (g.foods.fresh.length ? ' · ' + g.foods.fresh.length + '가지' : '') + '</div>' +
                (ok.length ? '<div class="gm-foods">' + ok.map(function (f) { return '<span>' + esc(f.name) + '</span>'; }).join(' · ') + '</div>' : '') +
                (g.foods.fail.length ? '<div class="gm-note" style="margin-top:6px;">반응이 있었던 재료 · ' + esc(g.foods.fail.join(' · ')) + ' (사진엔 넣지 않아요)</div>' : '') +
            '</div>';
        }

        var r = g.rh, rhythm;
        if (rt.length) rhythm = '<div class="gm-grid three">' + rt.map(function (x) {
                return '<div class="gm-tile"><b>' + esc(x.label) + (x.note ? ' · ' + esc(x.note) : '') + '</b><strong>' + esc(x.value) + '</strong>' +
                    (x.was ? '<em>' + esc(x.was) + '</em>' : '') + '</div>';
            }).join('') + '</div>' +
            '<div class="gm-foot">기록한 ' + r.now.days + '일 기준' + (r.prev ? ' · ' + r.pm + '월은 ' + r.prev.days + '일' : '') + (g.isNow ? ' · 어제까지' : '') + '</div>';
        else rhythm = '<div class="gm-note">' + (r ? '맘마 · 잠을 기록한 날이 ' + MIN_DAYS + '일 모이면 보여 드려요' + (r.days ? ' (지금 ' + r.days + '일)' : '') + '.' : '기록을 모으는 중이에요.') + '</div>';

        var sent = !!(state().sent || {})[g.key];
        closeSheet();
        OPEN = g;
        var w = document.createElement('div');
        w.id = SHEET;
        w.onclick = function (e) { if (e.target === w) closeSheet(); };
        w.innerHTML = '<div class="gm-box' + (senior() ? ' gm-senior' : '') + '" role="dialog" aria-label="' + esc(nameJ('의') + ' ' + g.m + '월 자람') + '"><div class="gm-grab"></div>' +
            '<div class="gm-nav">' +
                '<button type="button"' + (canPrev ? '' : ' disabled') + ' onclick="window.GrowMonth.open(\'' + monKey(prev.y, prev.m) + '\')">‹ ' + prev.m + '월</button>' +
                '<span><button type="button"' + (canNext ? '' : ' disabled') + ' onclick="window.GrowMonth.open(\'' + monKey(next.y, next.m) + '\')">' + next.m + '월 ›</button>' +
                '<button type="button" class="gm-x" aria-label="닫기" onclick="window.GrowMonth.close()">✕</button></span>' +
            '</div>' +
            '<div class="gm-title">' + esc(nameJ('의')) + ' ' + g.m + '월</div>' +
            '<div class="gm-sub">' + esc([g.y + '년', g.age, g.corr].filter(Boolean).join(' · ')) + '</div>' +
            '<div class="gm-sec"><div class="gm-sec-h">자란 만큼' + (oneDay ? ' · ' + esc(gt[0].when) + '에 잰 값' : '') + '</div>' + grow + '</div>' +
            '<div class="gm-sec"><div class="gm-sec-h">처음 해낸 일</div>' + firsts + '</div>' +
            foods +
            '<div class="gm-sec"><div class="gm-sec-h">' + (r && r.now && r.prev ? '하루가 이렇게 바뀌었어요' : '하루 평균') + '</div>' + rhythm + '</div>' +
            nextHTML(g) +
            (hasAny(g) ? '<div class="gm-btn dark" onclick="window.GrowMonth.bake()">사진으로 저장 · 가족에게 보내기</div>' : '') +
            (hasAny(g) && canTell() ? (sent ? '<div class="gm-btn done">짝꿍 폰에 알렸어요</div>'
                                            : '<div class="gm-btn light" id="gm-tell" onclick="window.GrowMonth.tell()">짝꿍 폰에도 알리기</div>') : '') +
        '</div>';
        document.body.appendChild(w);
        if (hasAny(g) && canTell() && !sent && typeof window.familyHasPartner === 'function') {
            window.familyHasPartner().then(function (has) { if (has === false) inviteInstead(document.getElementById('gm-tell')); });
        }
    }

    function inviteInstead(b) {
        if (!b) return;
        b.textContent = '짝꿍을 초대하면 이 한 장이 짝꿍 폰에도 가요';
        b.onclick = function () {
            closeSheet();
            var nm = document.getElementById('invite-baby-name');
            if (nm) nm.innerText = babyName();
            var sh = document.getElementById('invite-bottom-sheet');
            if (sh) sh.style.display = 'flex';
        };
    }

    /* 성장 안 다른 칸으로 — remember: 사람이 눌렀으면 그 칸을 기억 (Develop.tab), 알림으로 들어온 건 보여 주기만 (show)
       ⚠️ switchTab('toolbox') 는 30ms 뒤에 '마지막에 쓴 도구' 를 한 번 더 연다 (script.js). 성장이 다시 열리면서
          발달 지도가 키 · 몸무게 칸으로 돌아갔다 → 툴박스를 연 다음, 그 뒤에 성장과 칸을 연다.
          이미 성장 화면 안이면 (발달 지도에서 연 한 장) 칸만 바꾼다 */
    function inGrowth() {
        var tb = document.getElementById('tab-toolbox'), pn = document.getElementById('panel-growth');
        return !!(tb && pn && tb.classList.contains('active') && pn.style.display !== 'none' && pn.offsetParent);
    }
    function goGrowth(t, remember, after) {
        closeSheet();
        function pick() {
            try {
                var A = api();
                if (remember && window.Develop) window.Develop.tab(t);
                else if (A) A.show(t);
            } catch (e) {}
            if (after) setTimeout(after, 250);
        }
        if (inGrowth()) return pick();
        try { if (typeof window.switchTab === 'function') window.switchTab('toolbox', document.getElementById('nav-toolbox')); } catch (e) {}
        setTimeout(function () {
            try { if (typeof window.switchTool === 'function') window.switchTool('growth'); } catch (e) {}
            pick();
        }, 150);
    }
    function toSize() { goGrowth('size', true); }
    function toDogam() { closeSheet(); if (typeof window.openMilestoneModal === 'function') window.openMilestoneModal(); }
    function toCard(id) {
        goGrowth('dev', true, function () {
            var el = document.getElementById(id);
            if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    /* ---------- 사진 한 장 (1080×1350) ---------- */
    function toDataUrl(url, ratio) {
        return new Promise(function (resolve) {
            if (!url) return resolve(null);
            var img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function () {
                try {
                    var W = img.naturalWidth, H = img.naturalHeight, sw = W, sh = W / ratio;
                    if (sh > H) { sh = H; sw = H * ratio; }
                    var c = document.createElement('canvas');
                    c.width = Math.min(Math.round(sw), 1000); c.height = Math.round(c.width / ratio);
                    c.getContext('2d').drawImage(img, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
                    resolve(c.toDataURL('image/jpeg', 0.88));
                } catch (e) { resolve(null); }
            };
            img.onerror = function () { resolve(null); };
            img.src = url;
        });
    }
    async function photoOf(g, ratio) {
        if (typeof window.photoDays !== 'function' || typeof window.getDayPhotos !== 'function') return null;
        var days = window.photoDays().filter(function (k) { return String(k).slice(0, 7) === g.key; }).sort();
        for (var i = days.length - 1; i >= 0; i--) {                     // 그 달 끝 쪽 사진부터
            var ps = window.getDayPhotos(days[i]) || [];
            for (var j = 0; j < ps.length; j++) {
                var p = ps[j], d = null;
                if (typeof window.getCachedPhotoData === 'function') {
                    try { var c = await window.getCachedPhotoData(p.id); if (c) d = await toDataUrl(c, ratio); } catch (e) {}
                }
                if (!d) d = await toDataUrl(p.url, ratio);
                if (d) return d;
            }
        }
        return null;
    }

    /* 1080×1350 한 장. 사진은 제목 옆 정사각 (아기 사진은 대개 세로라 가로 띠로 자르면 얼굴이 잘린다).
       lv — 넘치면 한 단계씩 줄인다 (판에 깔아 보고 높이를 재서). 내용보다 사진을 먼저 줄인다:
            1 사진 작게 · 2 처음 해낸 일 셋 · 칸 사이 좁게 · 3 재료 한 줄 · 4 처음 해낸 일 둘 · 5 재료 빼기
       처음 해낸 일이 넘치면 큰 동작(혼자 앉기 · 잡고 서기 …)부터 남긴다 — 순서는 날짜대로 */
    function imageHTML(g, photo, lv) {
        lv = lv || 0;
        var gt = growTiles(g), rt = rhythmTiles(g), ok = okFoods(g);
        var firstN = lv >= 4 ? 2 : (lv >= 2 ? 3 : 4), foodN = lv >= 3 ? 5 : 10, ps = lv >= 1 ? 216 : 268;
        var shown = g.firsts.slice().sort(function (a, b) { return (b.move - a.move) || (a.date - b.date); }).slice(0, firstN)
            .sort(function (a, b) { return a.date - b.date; });
        function head(t) { return '<div style="font-size:20px;font-weight:800;color:' + SUB + ';margin-bottom:14px;">' + esc(t) + '</div>'; }
        var gap = 'margin-top:' + (lv >= 2 ? 32 : 40) + 'px;';
        var g3 = gt.length > 2;
        var grow = gt.length ? '<div style="' + gap + '">' + head('자란 만큼') + '<div style="display:flex;gap:' + (g3 ? 14 : 16) + 'px;">' + gt.map(function (x) {
                return '<div style="flex:1;background:#FFFFFF;border:1px solid ' + LINE + ';border-radius:24px;padding:' + (g3 ? '22px 22px' : '24px 28px') + ';min-width:0;">' +
                    '<div style="font-size:21px;font-weight:700;color:' + SUB + ';">' + esc(x.label) + '</div>' +
                    '<div style="font-family:' + SERIF + ';font-size:' + (g3 ? 42 : 50) + 'px;font-weight:700;color:' + INK + ';margin-top:6px;letter-spacing:-1.5px;">' + esc(x.value) + '</div>' +
                    '<div style="font-size:' + (g3 ? 18 : 20) + 'px;font-weight:700;color:' + GOLD + ';margin-top:6px;word-break:keep-all;">' + esc(x.since) + '</div></div>';
            }).join('') + '</div></div>' : '';
        var firsts = g.firsts.length ? '<div style="' + gap + '">' + head('처음 해낸 일') +
            shown.map(function (f) {
                return '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:20px;padding:13px 0;border-top:1px solid ' + LINE + ';">' +
                    '<span style="font-family:' + SERIF + ';font-size:31px;font-weight:700;color:' + INK + ';">' + esc(f.title) + '</span>' +
                    '<span style="font-size:20px;font-weight:700;color:' + SUB + ';white-space:nowrap;">' + esc(md(f.date)) + (f.age ? ' · ' + esc(f.age) : '') + '</span></div>';
            }).join('') +
            (g.firsts.length > firstN ? '<div style="font-size:19px;font-weight:700;color:' + SUB + ';padding-top:8px;">그 밖에 ' + (g.firsts.length - firstN) + '가지 더</div>' : '') +
            '</div>' : '';
        var foods = (ok.length && lv < 5) ? '<div style="' + gap + '">' + head('처음 먹어 본 재료 · ' + ok.length + '가지') +
            '<div style="font-family:' + SERIF + ';font-size:30px;font-weight:700;color:' + INK + ';line-height:1.55;word-break:keep-all;">' +
            ok.slice(0, foodN).map(function (f) { return '<span style="white-space:nowrap;">' + esc(f.name) + '</span>'; }).join(' · ') +
            (ok.length > foodN ? ' <span style="font-family:\'Pretendard\',sans-serif;font-size:20px;color:' + SUB + ';">외 ' + (ok.length - foodN) + '가지</span>' : '') +
            '</div></div>' : '';
        var rhythm = rt.length ? '<div style="' + gap + '">' + head('하루 평균') +
            '<div style="display:flex;gap:14px;">' + rt.map(function (x) {
                return '<div style="flex:1;background:#FFFFFF;border:1px solid ' + LINE + ';border-radius:22px;padding:22px 22px;min-width:0;">' +
                    '<div style="font-size:19px;font-weight:700;color:' + SUB + ';">' + esc(x.label) + (x.note ? ' · ' + esc(x.note) : '') + '</div>' +
                    '<div style="font-size:31px;font-weight:900;color:' + INK + ';margin-top:8px;letter-spacing:-1px;">' + esc(x.value) + '</div>' +
                    (x.was ? '<div style="font-size:19px;font-weight:700;color:' + SUB + ';margin-top:6px;">' + esc(x.was) + '</div>' : '') + '</div>';
            }).join('') + '</div></div>' : '';
        return '<div style="width:1080px;height:1350px;background:' + PAPER + ';padding:76px 76px 62px;box-sizing:border-box;color:' + INK + ';display:flex;flex-direction:column;">' +
            '<div style="display:flex;align-items:flex-end;gap:36px;">' +
                '<div style="flex:1;min-width:0;padding-bottom:4px;">' +
                    '<div style="font-size:21px;font-weight:800;color:' + GOLD + ';letter-spacing:2px;">이달의 자람</div>' +
                    '<div style="font-family:' + SERIF + ';font-size:62px;font-weight:700;letter-spacing:-2px;margin-top:16px;line-height:1.2;word-break:keep-all;">' + esc(nameJ('의')) + ' ' + g.m + '월</div>' +
                    '<div style="font-size:23px;font-weight:700;color:' + GOLD + ';margin-top:12px;">' + esc([g.y + '년', g.age, g.corr].filter(Boolean).join(' · ')) + '</div>' +
                '</div>' +
                (photo ? '<div style="width:' + ps + 'px;height:' + ps + 'px;flex-shrink:0;border-radius:28px;overflow:hidden;background:' + TINT + ';">' +
                    '<img src="' + photo + '" style="width:100%;height:100%;object-fit:cover;display:block;"></div>' : '') +
            '</div>' +
            grow + firsts + foods + rhythm +
            '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:auto;padding-top:26px;">' +
                '<div style="font-size:18px;font-weight:600;color:' + MUTE + ';">' + (rt.length ? '하루 숫자는 기록한 ' + g.rh.now.days + '일 기준' : '') + '</div>' +
                '<div style="font-family:' + SERIF + ';font-size:25px;font-weight:700;color:' + SUB + ';">배냇함</div></div>' +
        '</div>';
    }
    /* 넘치는지 — 1350 칸 안에 다 들어갔나 (판 높이는 고정이라 넘치면 scrollHeight 가 커진다) */
    function fits(stage) { var p = stage.firstChild; return !p || p.scrollHeight <= p.clientHeight + 1; }

    async function bake() {
        var g = OPEN; if (!g) return;
        if (typeof html2canvas === 'undefined') return toast('이미지 도구를 불러오지 못했어요');
        toast('한 장으로 굽고 있어요…');
        var photo = await photoOf(g, 1);
        var stage = document.createElement('div');
        stage.style.cssText = "position:fixed;top:0;left:0;width:1080px;height:1350px;font-family:'Pretendard',sans-serif;z-index:-9999;pointer-events:none;";
        document.body.appendChild(stage);
        for (var lv = 0; lv <= 5; lv++) {
            stage.innerHTML = imageHTML(g, photo, lv);
            if (fits(stage)) break;
        }
        var name = babyName() + '_' + g.key + '_자람.png';
        setTimeout(function () {
            html2canvas(stage, { scale: 1, backgroundColor: PAPER, useCORS: true, logging: false }).then(function (canvas) {
                var fallback = function () {
                    var a = document.createElement('a');
                    a.download = name; a.href = canvas.toDataURL('image/png');
                    document.body.appendChild(a); a.click(); document.body.removeChild(a);
                    toast('사진으로 저장했어요');
                };
                if (!canvas.toBlob) { fallback(); stage.remove(); return; }
                canvas.toBlob(function (blob) {
                    try {
                        if (!blob) return fallback();
                        var file = new File([blob], name, { type: 'image/png' });
                        if (navigator.canShare && navigator.canShare({ files: [file] })) {
                            navigator.share({ files: [file], title: nameJ('의') + ' ' + g.m + '월' }).catch(function () {});
                        } else fallback();
                    } finally { stage.remove(); }
                }, 'image/png');
            }).catch(function (e) {
                console.error('[이달의 자람] 굽기 실패', e);
                stage.remove();
                toast('저장 중 문제가 생겼어요');
            });
        }, 380);
    }

    /* ---------- 짝꿍 폰에 알리기 (weekly.js 와 같은 길 · 결과 읽기는 window.familyPushResult) ---------- */
    function tell() {
        var g = OPEN; if (!g) return;
        var code = get('family_sync_code');
        if (!canTell() || !window.functions || typeof window.httpsCallable !== 'function') return toast('가족 연결을 하면 짝꿍 폰에도 보낼 수 있어요');
        var btn = document.getElementById('gm-tell');
        if (btn) { btn.style.opacity = '0.5'; btn.onclick = null; }
        var who = (typeof window.myRoleWord === 'function') ? window.myRoleWord() : (get('user_role') === 'dad' ? '아빠' : '엄마');
        var fn = window.httpsCallable(window.functions, 'sendFamilyPush');
        fn({
            syncCode: code,
            excludeUid: (typeof window.myUid === 'function') ? window.myUid() : null,
            excludeToken: (typeof window.myPushToken === 'function') ? window.myPushToken() : null,
            title: '💌 ' + nameJ('의') + ' ' + g.m + '월이 왔어요',
            body: who + '가 ' + g.m + '월에 자란 만큼을 한 장으로 정리했어요',
            link: 'index.html?go=grow&m=' + g.key,
            skipRoles: ['viewer']
        }).then(function (r) {
            var how = typeof window.familyPushResult === 'function' ? window.familyPushResult(r) : 'sent';
            if (how === 'sent') {
                var s = state(); s.sent = s.sent || {}; s.sent[g.key] = 1; set(KEY, JSON.stringify(s));
                if (btn) { btn.className = 'gm-btn done'; btn.textContent = '짝꿍 폰에 알렸어요'; btn.style.opacity = ''; btn.onclick = null; }
                return toast('짝꿍 폰에 알렸어요');
            }
            if (btn) { btn.style.opacity = ''; btn.onclick = tell; }
            if (how === 'nopartner') { inviteInstead(btn); return toast('짝꿍이 아직 가족방에 없어요'); }
            if (how === 'notoken') {
                if (btn) btn.textContent = '짝꿍 폰 알림이 꺼져 있어요 · 다시 알리기';
                return toast('짝꿍 폰 알림이 꺼져 있어요. 사진으로 저장해서 보내 볼까요');
            }
            toast('알림을 못 보냈어요. 잠시 뒤에 다시 눌러 주세요');
        }).catch(function (e) {
            console.warn('[이달의 자람] 알림 실패', e);
            if (btn) { btn.style.opacity = ''; btn.onclick = tell; }
            toast('알림을 못 보냈어요. 잠시 뒤에 다시 눌러 주세요');
        });
    }

    window.GrowMonth = { entryHTML: entryHTML, open: open, close: closeSheet, bake: bake, tell: tell,
                         toSize: toSize, toDogam: toDogam, toCard: toCard, safe: safe, gather: gather, imageHTML: imageHTML,
                         homeInfo: homeInfo, setHomeDone: setHomeDone };

    /* 짝꿍 알림으로 들어왔으면 — 성장 · 발달 지도를 열고 그 달 한 장 */
    function boot() {
        if (GO === null) return;
        setTimeout(function () {
            if (senior()) return open(GO || '');                 // 도우미 화면은 그 자리에서 (툴박스로 가면 돌아올 메뉴가 없다)
            goGrowth('dev', false, function () { open(GO || ''); });
        }, 1600);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
