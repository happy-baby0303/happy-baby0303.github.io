/* ============================================================
   배냇함 — 우리 집 냉장고 같이 쓰기 (fridgesync.js) · 빌드 256

   이유식 레시피 탭의 '우리 집 냉장고'(food/fridge.js · tosil_fridge)는 폰마다 따로 있다.
   장은 한 사람이 보고 이유식은 다른 사람이 만들 때가 많다.
   아빠가 장 보고 담은 재료가 엄마 폰 냉장고에 없으면 쓸 데가 없다.

   큐레이터 페이지에는 파이어베이스가 없다 (foodcalsync.js 와 같은 사정).
   본 앱이 켜질 때 · 큐레이터에서 돌아와 화면이 다시 보일 때 맞춘다.

   합치는 방법 — 재료마다 고친 시각(at)이 늦은 쪽을 남긴다.
     뺀 재료도 '뺐다'(on:false)로 남겨서, 짝꿍 폰에 남아 있던 게 되살아나지 않게 한다.
     뺀 지 60일 지난 표시는 지운다.

   서버: settings_{가족코드}/curator_fridge  { items: { 이름: { at, on } }, at }
     아기마다가 아니라 집에 하나 — 유모차처럼 '집 물건' 이다 (babyswitch.js 의 아기별 열쇠에 넣지 않는다)
   index.html 에서 foodcalsync.js 다음에 한 줄.
   ============================================================ */
(function () {
    'use strict';
    if (window.__fridgeSync) return;
    window.__fridgeSync = true;

    var KEY = 'tosil_fridge', DOC = 'curator_fridge';
    var KEEP = 60 * 86400000;

    function code() { var c = localStorage.getItem('family_sync_code'); return c && c.indexOf('unlinked') === -1 ? c : ''; }
    function signedIn() { return !!(window.auth && window.auth.currentUser); }
    function ref() {
        var c = code();
        if (!c || !window.db || typeof window.doc !== 'function') return null;
        return window.doc(window.db, 'settings_' + c, DOC);
    }

    function tidy(items) {
        var out = {}, now = Date.now();
        Object.keys(items && typeof items === 'object' ? items : {}).forEach(function (k) {
            var v = items[k];
            if (!k || !v || typeof v !== 'object') return;
            var at = Number(v.at) || 0;
            if (!v.on && now - at > KEEP) return;          // 오래전에 뺀 표시
            out[k] = { at: at, on: !!v.on };
        });
        return out;
    }
    var writing = false;
    function read() { try { var v = JSON.parse(localStorage.getItem(KEY)); return tidy(v && v.items); } catch (e) { return {}; } }
    function write(items) {
        writing = true;
        try { localStorage.setItem(KEY, JSON.stringify({ items: items })); } catch (e) {}
        writing = false;
    }
    // 재료마다 늦게 고친 쪽. 시각이 같으면 이 폰 것
    function merge(local, remote) {
        var out = {};
        Object.keys(local).forEach(function (k) { out[k] = local[k]; });
        Object.keys(remote).forEach(function (k) { if (!out[k] || remote[k].at > out[k].at) out[k] = remote[k]; });
        return out;
    }
    function sig(items) { return JSON.stringify(Object.keys(items).sort().map(function (k) { return [k, items[k].at, items[k].on]; })); }

    var remote = null;          // 서버에서 마지막으로 본 모습 (아직 못 봤으면 null)
    async function push(items) {
        var r = ref();
        if (!r || typeof window.setDoc !== 'function' || !signedIn()) return;
        try {
            await window.setDoc(r, { items: items, at: Date.now() });
            remote = items;
        } catch (e) { console.warn('[냉장고] 올리기 실패', e); }
    }
    /* 이 폰 것과 서버 것을 합쳐 양쪽에 둔다 */
    function settle() {
        if (remote === null) return;
        var local = read(), merged = merge(local, remote);
        if (sig(merged) !== sig(local)) write(merged);
        if (sig(merged) !== sig(remote)) push(merged);
    }
    window.fridgeApplyRemote = function (data) { remote = tidy(data && data.items); settle(); };   // 점검용

    var unsub = null, liveCode = '';
    function listen() {
        var r = ref();
        if (!r || typeof window.onSnapshot !== 'function' || !signedIn()) return false;
        if (unsub && liveCode === code()) return true;
        if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
        liveCode = code();
        remote = null;
        var u = window.onSnapshot(r, function (snap) {
            remote = snap.exists() ? tidy((snap.data() || {}).items) : {};
            settle();
        }, function (e) { console.warn('[냉장고] 실시간 연동 에러', e); unsub = null; liveCode = ''; });
        unsub = (typeof window.addLiveListener === 'function') ? window.addLiveListener(u) : u;
        return true;
    }

    /* 큐레이터에서 냉장고를 고치고 돌아오면 — 페이지가 다시 열리면 처음부터, 뒤로 가기로 그대로 살아나면 여기서 */
    var soon = null;
    function settleSoon() { clearTimeout(soon); soon = setTimeout(settle, 800); }
    window.addEventListener('pageshow', settleSoon);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') settleSoon(); });
    (function hook() {
        var proto = window.Storage && window.Storage.prototype;
        if (!proto || proto.__fridgeHooked) return;
        var orig = proto.setItem;
        proto.setItem = function (k, v) {
            var out = orig.apply(this, arguments);
            if (!writing && this === window.localStorage && k === KEY) settleSoon();
            return out;
        };
        proto.__fridgeHooked = true;
    })();

    /* ---------- 시작: 로그인 · 가족 코드가 잡히면 ---------- */
    function start() {
        if (!code() || !signedIn() || !window.db) return false;
        return listen();
    }
    var tries = 0;
    (function wait() {
        if (start()) return;
        if (++tries < 30) setTimeout(wait, 2000);
    })();
    // 가족에 새로 들어오거나 다시 로그인하면 본 앱이 initRealtimeSync 를 부른다. 그때 같이 다시 건다
    var initTries = 0;
    (function hookInit() {
        var f = window.initRealtimeSync;
        if (typeof f !== 'function') { if (++initTries < 30) setTimeout(hookInit, 1500); return; }
        if (f.__fridge) return;
        var w = function () { var o = f.apply(this, arguments); setTimeout(start, 300); return o; };
        w.__fridge = true;
        Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; });
        window.initRealtimeSync = w;
    })();

    window.fridgeSyncDebug = function () {
        var l = read();
        console.log('가족 코드:', code() || '없음', '· 실시간 연동:', unsub ? '켜짐' : '꺼짐');
        console.log('이 폰 냉장고:', Object.keys(l).filter(function (k) { return l[k].on; }).join(', ') || '비었음');
        console.log('서버:', remote === null ? '아직 못 봄' : (Object.keys(remote).filter(function (k) { return remote[k].on; }).join(', ') || '비었음'));
    };
})();
