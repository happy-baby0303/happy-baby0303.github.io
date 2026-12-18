/* ============================================================
   배냇함 — 큐레이터 기록을 가족과 같이 (curatorstate.js) · 빌드 260

   큐레이터에 적은 우리 집 기록이 적은 폰에만 있었다.
     아빠가 새벽에 냉동 모유를 한 팩 해동     → 엄마 폰 홈은 그 팩이 그대로 냉동실
     엄마가 젖꼭지를 갈았다고 적음            → 아빠 폰 홈 · 알림은 계속 '젖꼭지 볼 때가 됐어요'
     엄마가 '우리 집 장난감' 에 담아 둠         → 아빠 폰 선물 목록에 이미 있는 장난감이 또
     장보기 목록에서 '샀어요' 를 눌러도         → 짝꿍 폰 목록엔 그대로
   찜(curatorfavs.js) · 냉장고(fridgesync.js)와 같은 사정 — 큐레이터에는 파이어베이스가 없어서 본 앱이 맞춘다.

   합치는 방법 — 지난번에 맞춘 모습(밑그림)을 적어 두고 세 쪽을 견준다
     이 폰만 바뀌었으면 이 폰 것, 짝꿍만 바뀌었으면 짝꿍 것.
     둘 다 바뀌었으면 칸마다 한 번 더 같은 방법으로:
       목록 (장난감 번호 · 산 재료)       → 양쪽에서 담은 건 담고, 뺀 건 뺀다
       이름표 붙은 목록 (모유 팩)         → 팩마다. 팩 수(n)는 양쪽에서 늘리고 줄인 만큼
       날짜 (젖꼭지 간 날)                → 더 늦은 날
       그 밖                             → 이 폰 (나중에 맞춘 쪽)
     통째로만 맞는 것 — 이번 주 놀이(7일 짜임)는 더 새로 짠 쪽, 오늘 한 놀이는 더 늦은 날 (같은 날이면 합친다).
     한쪽이 지우고 한쪽이 고쳤으면 고친 쪽을 남긴다 — 지운 게 되살아나는 편이 적은 걸 잃는 것보다 낫다.

   ⚠️ 서버에는 바뀐 칸만 적는다 (merge). 문서를 통째로 덮으면, 짝꿍이 같은 때 다른 칸을 고친 게
      옛 값으로 돌아가고 그걸 '짝꿍이 되돌렸다' 로 읽어서 이 폰 기록까지 잃는다.
   ⚠️ 아이를 바꾸는 사이(0.4초 뒤 새로 고침)에 첫째 서버 값이 둘째 기록에 섞이지 않게,
      듣고 있는 아이와 지금 아이가 다르면 아무것도 하지 않는다.

   어디에
     집 물건 (유모차 · 차 트렁크)  settings_{가족코드}/curator_home        — 아이를 바꿔도 같은 유모차
     아이마다 (나머지)             settings_{가족코드}{아기 꼬리표}/curator_state
     { v: 1, at, keys: { 키: 저장된 글자 그대로 | null (지움) } }
   할머니 · 시터 선생님 폰(도우미)은 빠진다.
   index.html 에서 curatorfavs.js 다음에 한 줄.
   ============================================================ */
(function () {
    'use strict';
    if (window.__curatorState) return;
    window.__curatorState = true;

    var SCOPES = {
        home: {
            doc: 'curator_home', base: 'tosil_curhome_base', baby: false,
            keys: ['tosil_stroller_own', 'tosil_stroller_car', 'tosil_trunk_depth', 'tosil_trunk_width', 'tosil_trunk_height', 'tosil_stroller_limit']
        },
        baby: {
            doc: 'curator_state', base: 'tosil_curstate_base', baby: true,
            keys: ['tosil_carseat_own', 'tosil_carseat_cry',
                   'tosil_bottle_gear', 'tosil_bottle_parts', 'tosil_nipple_changed', 'tosil_bottle_cup',
                   'tosil_milk_stock', 'tosil_bottle_refuse', 'tosil_paci_tried', 'tosil_paci_symptom',
                   'tosil_my_toys', 'tosil_play_log', 'tosil_play_likes', 'tosil_playweek', 'tosil_playnow_done', 'tosil_bathtoy_washed',
                   'tosil_shop_bought', 'tosil_meal_size', 'tosil_food_yield', 'tosil_food_tool', 'tosil_passed_asked']
        }
    };
    /* 통째로만 맞는 것 — 둘 다 바뀌었을 때 고르는 법 */
    var WHOLE = { tosil_playweek: 'at', tosil_playnow_done: 'day' };

    function suffix() { return window.currentBabySuffix || ''; }
    function code() { var c = localStorage.getItem('family_sync_code'); return c && c.indexOf('unlinked') === -1 ? c : ''; }
    function signedIn() { return !!(window.auth && window.auth.currentUser); }
    function helper() { return localStorage.getItem('tosil_role_locked') === 'viewer'; }
    function sfxOf(name) { return SCOPES[name].baby ? suffix() : ''; }
    function ref(name) {
        var c = code();
        if (!c || !window.db || typeof window.doc !== 'function') return null;
        return window.doc(window.db, 'settings_' + c + sfxOf(name), SCOPES[name].doc);
    }

    /* ---------- 이 폰 ---------- */
    var writing = false;
    function get(k) { try { var v = localStorage.getItem(k); return v === null ? undefined : v; } catch (e) { return undefined; } }   // 아이 꼬리표는 본 앱(script.js)이 붙인다
    function put(k, v) {
        writing = true;
        try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
        writing = false;
    }
    /* 밑그림에는 어느 가족 것인지 적어 둔다 — 다른 가족방으로 옮기면 처음 맞추는 것으로 (옛 가족 밑그림으로 견주면
       새 가족에 없는 기록을 '짝꿍이 지웠다' 로 읽어서 이 폰 기록을 지운다) */
    function baseKey(name) { return SCOPES[name].base + sfxOf(name); }
    function readBase(name) {
        try {
            var v = JSON.parse(localStorage.getItem(baseKey(name)));
            return (v && v.c === code() && v.k && typeof v.k === 'object') ? v.k : null;
        } catch (e) { return null; }
    }
    function saveBase(name, o) { try { localStorage.setItem(baseKey(name), JSON.stringify({ c: code(), k: o })); } catch (e) {} }

    /* ---------- 합치기 ---------- */
    function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
    function isDay(x) { return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x); }
    function prim(x) { return x === null || typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean'; }
    function hasId(x) { return isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number'); }
    function canon(x) {                                   // 열쇠 순서는 따지지 않는다 (서버가 순서를 바꿔 돌려준다)
        if (Array.isArray(x)) return x.map(canon);
        if (isObj(x)) { var o = {}; Object.keys(x).sort().forEach(function (k) { o[k] = canon(x[k]); }); return o; }
        return x;
    }
    function same(a, b) { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)); }
    function parse(s) { if (s === undefined) return undefined; try { return JSON.parse(s); } catch (e) { return s; } }   // 날짜 · 이름은 글자 그대로

    function sets(b, l, r) {                              // 담은 건 담고, 뺀 건 뺀다
        var key = function (x) { return typeof x + ':' + String(x); };
        var B = {}, R = {}, seen = {}, out = [];
        b.forEach(function (x) { B[key(x)] = 1; });
        r.forEach(function (x) { R[key(x)] = 1; });
        l.forEach(function (x) { var k = key(x); if (seen[k] || (B[k] && !R[k])) return; seen[k] = 1; out.push(x); });
        r.forEach(function (x) { var k = key(x); if (seen[k] || B[k]) return; seen[k] = 1; out.push(x); });
        return out;
    }
    function byId(b, l, r) {                              // 이름표마다
        var map = function (a) { var m = {}; a.forEach(function (x) { m[String(x.id)] = x; }); return m; };
        var B = map(b), R = map(r), seen = {}, out = [];
        l.forEach(function (x) {
            var id = String(x.id);
            if (seen[id]) return; seen[id] = 1;
            if (B[id] && !R[id]) { if (!same(x, B[id])) out.push(x); return; }   // 짝꿍이 뺐다 — 이 폰이 고쳤으면 남긴다
            out.push(R[id] ? merge3(B[id], x, R[id]) : x);
        });
        r.forEach(function (x) {
            var id = String(x.id);
            if (seen[id]) return; seen[id] = 1;
            if (!B[id] || !same(x, B[id])) out.push(x);   // 짝꿍이 새로 담았거나, 이 폰이 뺐는데 짝꿍이 고쳤다
        });
        return out;
    }
    function count(b, l, r) {                             // 팩 수 — 양쪽에서 늘리고 줄인 만큼
        var o = typeof b === 'number' ? b : 0;
        return Math.max(0, o + (l - o) + (r - o));
    }
    function merge3(b, l, r) {
        if (same(l, r)) return l;
        if (same(l, b)) return r;                         // 짝꿍만 바뀌었다
        if (same(r, b)) return l;                         // 이 폰만 바뀌었다
        if (l === undefined) return r;                    // 지운 쪽과 고친 쪽 → 고친 쪽
        if (r === undefined) return l;
        if (isObj(l) && isObj(r)) {
            var bo = isObj(b) ? b : {}, out = {};
            /* 다른 물건이면(카시트를 바꿨다) 칸을 섞지 않는다 — 바꾼 쪽을 통째로. 키 한계가 다른 카시트 것과 섞이면 안 된다 */
            if (l.id !== undefined && r.id !== undefined && String(l.id) !== String(r.id)) {
                if (String(l.id) === String(bo.id)) return r;          // 짝꿍만 바꿨다
                if (String(r.id) === String(bo.id)) return l;          // 이 폰만 바꿨다
                var lHas = l.id !== '' && l.id !== null, rHas = r.id !== '' && r.id !== null;
                if (lHas !== rHas) return lHas ? l : r;                 // 처음 맞출 때 — 빈 쪽이 적어 둔 쪽을 지우지 않게
                return l;
            }
            Object.keys(l).concat(Object.keys(r).filter(function (k) { return !Object.prototype.hasOwnProperty.call(l, k); }))
                .forEach(function (k) {
                    var v = (k === 'n' && typeof l[k] === 'number' && typeof r[k] === 'number') ? count(bo[k], l[k], r[k]) : merge3(bo[k], l[k], r[k]);
                    if (v !== undefined) out[k] = v;
                });
            return out;
        }
        if (Array.isArray(l) && Array.isArray(r)) {
            var ba = Array.isArray(b) ? b : [], both = l.concat(r);
            if (both.every(hasId)) return byId(ba.filter(hasId), l, r);
            if (both.every(prim)) return sets(ba.filter(prim), l, r);
            return l;
        }
        if (isDay(l) && isDay(r)) return l > r ? l : r;  // 날짜는 더 늦은 날
        return l;
    }
    /* 저장된 글자끼리 — 밑그림 b, 이 폰 l, 짝꿍 r (없으면 undefined) */
    function mergeRaw(k, b, l, r) {
        if (l === r) return l;
        if (l === b) return r;
        if (r === b) return l;
        if (l === undefined) return r;
        if (r === undefined) return l;
        var L = parse(l), R = parse(r), how = WHOLE[k];
        if (how === 'at') return Number(R && R.at) > Number(L && L.at) ? r : l;
        if (how === 'day') {
            var ld = String((L && L.day) || ''), rd = String((R && R.day) || '');
            if (ld !== rd) return rd > ld ? r : l;
            var ids = sets([], (L && Array.isArray(L.ids)) ? L.ids : [], (R && Array.isArray(R.ids)) ? R.ids : []);
            return JSON.stringify({ day: ld, ids: ids });
        }
        var M = merge3(parse(b), L, R);
        if (same(M, L)) return l;
        if (same(M, R)) return r;
        return typeof M === 'string' ? M : JSON.stringify(M);
    }

    /* ---------- 맞추기 ---------- */
    var live = { home: null, baby: null };               // { unsub, key, sfx, remote }
    function settle(name) {
        var L = live[name];
        if (!L || !L.remote || helper()) return;
        if (SCOPES[name].baby && L.sfx !== suffix()) return;   // 아이를 바꾸는 중 — 새로 고침 뒤에 다시 듣는다
        var base = readBase(name), first = !base, out = {}, up = {}, wrote = false, needPush = false;
        base = base || {};
        SCOPES[name].keys.forEach(function (k) {
            var b = first ? undefined : (typeof base[k] === 'string' ? base[k] : undefined);
            var l = get(k), r = L.remote[k];
            var v = mergeRaw(k, b, l, r);
            if (v !== l) { put(k, v); wrote = true; }
            if (v !== r) { up[k] = v === undefined ? null : v; needPush = true; }
            if (v !== undefined) out[k] = v;
        });
        if (needPush) push(name, up);                    // 밑그림은 서버에서 다시 받을 때 맞춘다
        else saveBase(name, out);
        if (wrote) repaint();
    }
    async function push(name, up) {
        var r = ref(name);
        if (!r || typeof window.setDoc !== 'function' || !signedIn() || helper()) return;
        try { await window.setDoc(r, { v: 1, at: Date.now(), keys: up }, { merge: true }); }
        catch (e) { console.warn('[큐레이터 기록] 올리기 실패', e); }
    }
    var paintT = null;
    function repaint() {                                  // 홈 '오늘 챙길 것' · 바꿀 때 알림을 짝꿍 기록으로 다시
        clearTimeout(paintT);
        paintT = setTimeout(function () {
            try { if (typeof window.refreshHomeFix === 'function') window.refreshHomeFix(); } catch (e) {}
            try { if (typeof window.refreshNextStep === 'function') window.refreshNextStep(false); } catch (e) {}
        }, 300);
    }

    function fromSnap(name, data) {
        var keys = (data && isObj(data.keys)) ? data.keys : {}, out = {};
        SCOPES[name].keys.forEach(function (k) { out[k] = typeof keys[k] === 'string' ? keys[k] : undefined; });
        return out;
    }
    function listen(name) {
        var r = ref(name);
        if (!r || typeof window.onSnapshot !== 'function' || !signedIn()) return false;
        var key = code() + sfxOf(name), cur = live[name];
        if (cur && cur.unsub && cur.key === key) return true;
        if (cur && cur.unsub) { try { cur.unsub(); } catch (e) {} }
        var L = { unsub: null, key: key, sfx: sfxOf(name), remote: null };
        live[name] = L;
        var u = window.onSnapshot(r, function (snap) {
            if (live[name] !== L) return;
            L.remote = fromSnap(name, snap.exists() ? snap.data() : null);
            settle(name);
        }, function (e) { console.warn('[큐레이터 기록] 실시간 연동 에러', e); if (live[name] === L) live[name] = null; });
        L.unsub = (typeof window.addLiveListener === 'function') ? window.addLiveListener(u) : u;
        return true;
    }

    /* 큐레이터에서 적고 돌아오면 — 다시 열리면 처음부터, 뒤로 가기로 그대로 살아나면 여기서 */
    var soon = null;
    function settleSoon() { clearTimeout(soon); soon = setTimeout(function () { settle('home'); settle('baby'); }, 800); }
    window.addEventListener('pageshow', settleSoon);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') settleSoon(); });
    (function hook() {                                    // 본 앱 화면에서 바뀌는 것 (홈 카드 등)
        var proto = window.Storage && window.Storage.prototype;
        if (!proto || proto.__curatorStateHooked) return;
        var all = SCOPES.home.keys.concat(SCOPES.baby.keys);
        var orig = proto.setItem;
        proto.setItem = function (k, v) {
            var out = orig.apply(this, arguments);
            if (!writing && this === window.localStorage && all.indexOf(k) > -1) settleSoon();
            return out;
        };
        proto.__curatorStateHooked = true;
    })();

    /* ---------- 시작 ---------- */
    function start() {
        if (!code() || !signedIn() || !window.db || helper()) return false;
        var a = listen('home'), b = listen('baby');
        return a && b;
    }
    var tries = 0;
    (function wait() {
        if (start()) return;
        if (++tries < 30) setTimeout(wait, 2000);
    })();
    var initTries = 0;
    (function hookInit() {
        var f = window.initRealtimeSync;
        if (typeof f !== 'function') { if (++initTries < 30) setTimeout(hookInit, 1500); return; }
        if (f.__curatorState) return;
        var w = function () { var o = f.apply(this, arguments); setTimeout(start, 300); return o; };
        w.__curatorState = true;
        Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; });
        window.initRealtimeSync = w;
    })();

    window.curatorStateMerge = mergeRaw;                 // 점검용
    window.curatorStateDebug = function () {
        console.log('가족 코드:', code() || '없음', '· 아이 꼬리표:', suffix() || '(첫째)');
        ['home', 'baby'].forEach(function (n) {
            var L = live[n];
            console.log(n, '실시간:', L && L.unsub ? '켜짐' : '꺼짐', '· 서버:', L && L.remote ? Object.keys(L.remote).filter(function (k) { return L.remote[k] !== undefined; }).length + '칸' : '아직 못 봄');
        });
    };
})();
