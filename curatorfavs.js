/* ============================================================
   배냇함 — 큐레이터 찜을 가족과 같이 (curatorfavs.js) · 빌드 259

   큐레이터 다섯(젖병 · 유모차 · 카시트 · 이유식 · 장난감)의 '찜' 과 '찜한 놀이' 는 폰마다 따로였다.
       아내가 젖병 세 개를 찜해 둠 → 남편이 큐레이터를 열면 빈 목록
   ⚠️ shared/favsync.js 가 가족과 맞추려고 만들어져 있었지만, 큐레이터 페이지에는 파이어베이스가 없어서
      한 번도 돌지 않았다 (이유식 달력 · 냉장고와 같은 사정). 본 앱이 켜질 때 · 큐레이터에서 돌아왔을 때 맞춘다.

   합치는 방법 — 찜 하나하나마다 늦게 고친 쪽 (냉장고 fridgesync.js 와 같은 셈)
     큐레이터는 찜 목록을 배열 그대로 고친다 (favBottles = ["…", "…"]).
     그래서 지난번에 맞춘 모습과 지금 배열을 견줘서 '담았다 · 뺐다' 를 알아낸다.
     뺀 것도 '뺐다'(on:false)로 남긴다 — 안 그러면 짝꿍 폰에 남은 게 다시 들어온다.
     ⚠️ favsync.js 는 합집합(담은 쪽이 이긴다)으로 짰었는데, 그러면 뺀 찜이 짝꿍 폰에서 계속 되살아난다.
        냉장고처럼 마지막에 고친 쪽을 따른다.
     뺀 지 90일 지난 표시는 지운다.

   ⚠️ 장난감 찜만 번호(숫자 74)로 적힌다 (toy/app.js 가 parseInt). 서버 칸 이름은 글자("74")라서
      이 폰 배열로 돌려놓을 때 다시 숫자로 — 글자로 넣으면 장난감 화면이 찜을 못 알아본다 (74 ≠ "74").

   서버: settings_{가족코드}/curator_favs  { v: 2, bottle: { 이름: { at, on } }, stroller, carseat, food, toy, play, at }
   (아기마다가 아니라 집에 한 벌 — 찜은 '살 물건' 이라서. favsync.js 와 같은 판단)
   할머니 · 시터 선생님 폰(도우미)은 빠진다 — 찜은 부모 둘이 살 물건 목록이라, 도우미가 찜한 게 섞이면 안 된다.
   index.html 에서 fridgesync.js 다음에 한 줄.
   ============================================================ */
(function () {
    'use strict';
    if (window.__curatorFavs) return;
    window.__curatorFavs = true;

    var KEYS = { bottle: 'favBottles', stroller: 'favStrollers', carseat: 'favCarseats', food: 'favFoods', toy: 'favToys', play: 'favPlays' };
    var NUM = { toy: true };                             // 번호(숫자)로 적히는 찜
    var SLUGS = Object.keys(KEYS);
    var META = 'tosil_favsync_meta', DOC = 'curator_favs';
    var KEEP = 90 * 86400000;

    function code() { var c = localStorage.getItem('family_sync_code'); return c && c.indexOf('unlinked') === -1 ? c : ''; }
    function signedIn() { return !!(window.auth && window.auth.currentUser); }
    function helper() { return localStorage.getItem('tosil_role_locked') === 'viewer'; }
    function ref() {
        var c = code();
        if (!c || !window.db || typeof window.doc !== 'function') return null;
        return window.doc(window.db, 'settings_' + c, DOC);
    }

    /* 찜 이름표 — 서버 칸 이름이 되니 글자로. 번호 찜은 숫자만 받는다 */
    function name(slug, x) {
        if (NUM[slug]) { var n = Number(x); return (x !== '' && x !== null && isFinite(n) && n > 0 && Math.floor(n) === n) ? String(n) : ''; }
        return (typeof x === 'string' && x && x.length <= 120) ? x : '';
    }
    function arr(slug) {
        var out = [];
        try {
            var v = JSON.parse(localStorage.getItem(KEYS[slug]));
            (Array.isArray(v) ? v : []).forEach(function (x) { var k = name(slug, x); if (k && out.indexOf(k) < 0) out.push(k); });
        } catch (e) {}
        return out;
    }
    var writing = false;
    function setArr(slug, list) {                        // 큐레이터가 적던 모양 그대로 (장난감은 숫자)
        var v = NUM[slug] ? list.map(Number) : list;
        writing = true; try { localStorage.setItem(KEYS[slug], JSON.stringify(v)); } catch (e) {} writing = false;
    }
    function readMeta() { try { var v = JSON.parse(localStorage.getItem(META)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
    function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} }

    function tidy(map, slug) {
        var out = {}, now = Date.now();
        if (Array.isArray(map)) {                       // 예전 favsync.js 모양 (배열) — 담긴 걸로 본다
            map.forEach(function (n) { var k = name(slug, n); if (k) out[k] = { at: 0, on: true }; });
            return out;
        }
        Object.keys(map && typeof map === 'object' ? map : {}).forEach(function (k) {
            var v = map[k];
            if (!name(slug, k) || name(slug, k) !== k || !v || typeof v !== 'object') return;
            var at = Number(v.at) || 0;
            if (!v.on && now - at > KEEP) return;
            out[k] = { at: at, on: !!v.on };
        });
        return out;
    }
    function merge(a, b) {                               // 찜마다 늦게 고친 쪽 · 같으면 이 폰(a)
        var out = {};
        Object.keys(a).forEach(function (k) { out[k] = a[k]; });
        Object.keys(b).forEach(function (k) { if (!out[k] || b[k].at > out[k].at) out[k] = b[k]; });
        return out;
    }
    function sig(map) { return JSON.stringify(Object.keys(map).sort().map(function (k) { return [k, map[k].at, map[k].on]; })); }

    /* 이 폰의 찜 — 지난번 맞춘 모습(meta)과 지금 배열을 견줘 담았다 · 뺐다를 적는다.
       처음(meta 없음)에는 지금 배열을 아주 옛날(at 1)에 담은 걸로 둔다 — 짝꿍이 그 뒤에 뺐으면 뺀 쪽이 이긴다 */
    function local() {
        var meta = readMeta(), first = !meta, now = Date.now(), out = {};
        meta = meta || {};
        SLUGS.forEach(function (s) {
            var m = tidy(meta[s], s), cur = arr(s), has = {};
            cur.forEach(function (n) {
                has[n] = 1;
                if (!m[n] || !m[n].on) m[n] = { at: first ? 1 : now, on: true };
            });
            Object.keys(m).forEach(function (n) { if (m[n].on && !has[n]) m[n] = { at: now, on: false }; });
            out[s] = m;
        });
        return out;
    }
    /* 합친 모습을 배열로 — 지금 순서는 그대로, 새로 들어온 건 끝에 */
    function writeBack(all) {
        SLUGS.forEach(function (s) {
            var m = all[s] || {}, cur = arr(s);
            var next = cur.filter(function (n) { return m[n] && m[n].on; });
            Object.keys(m).forEach(function (n) { if (m[n].on && next.indexOf(n) < 0) next.push(n); });
            if (JSON.stringify(next) !== JSON.stringify(cur)) setArr(s, next);
        });
        saveMeta(all);
    }

    var remote = null;                                   // 서버에서 마지막으로 본 모습 (아직이면 null)
    async function push(all) {
        var r = ref();
        if (!r || typeof window.setDoc !== 'function' || !signedIn() || helper()) return;
        var body = { v: 2, at: Date.now() };
        SLUGS.forEach(function (s) { body[s] = all[s] || {}; });
        try { await window.setDoc(r, body); remote = all; }
        catch (e) { console.warn('[찜] 올리기 실패', e); }
    }
    function settle() {
        if (remote === null || helper()) return;
        var mine = local(), all = {}, changedRemote = false;
        SLUGS.forEach(function (s) {
            all[s] = merge(mine[s], remote[s] || {});
            if (sig(all[s]) !== sig(remote[s] || {})) changedRemote = true;
        });
        writeBack(all);
        if (changedRemote) push(all);
    }
    function fromSnap(data) {
        var out = {};
        SLUGS.forEach(function (s) { out[s] = tidy(data && data[s], s); });
        return out;
    }

    var unsub = null, liveCode = '';
    function listen() {
        var r = ref();
        if (!r || typeof window.onSnapshot !== 'function' || !signedIn()) return false;
        if (unsub && liveCode === code()) return true;
        if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
        liveCode = code();
        remote = null;
        var u = window.onSnapshot(r, function (snap) {
            remote = fromSnap(snap.exists() ? snap.data() : null);
            settle();
        }, function (e) { console.warn('[찜] 실시간 연동 에러', e); unsub = null; liveCode = ''; });
        unsub = (typeof window.addLiveListener === 'function') ? window.addLiveListener(u) : u;
        return true;
    }

    /* 큐레이터에서 찜하고 돌아오면 — 다시 열리면 처음부터, 뒤로 가기로 그대로 살아나면 여기서 */
    var soon = null;
    function settleSoon() { clearTimeout(soon); soon = setTimeout(settle, 800); }
    window.addEventListener('pageshow', settleSoon);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') settleSoon(); });
    (function hook() {
        var proto = window.Storage && window.Storage.prototype;
        if (!proto || proto.__curatorFavsHooked) return;
        var orig = proto.setItem, keys = SLUGS.map(function (s) { return KEYS[s]; });
        proto.setItem = function (k, v) {
            var out = orig.apply(this, arguments);
            if (!writing && this === window.localStorage && keys.indexOf(k) > -1) settleSoon();
            return out;
        };
        proto.__curatorFavsHooked = true;
    })();

    /* ---------- 시작 ---------- */
    function start() {
        if (!code() || !signedIn() || !window.db || helper()) return false;
        return listen();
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
        if (f.__curatorFavs) return;
        var w = function () { var o = f.apply(this, arguments); setTimeout(start, 300); return o; };
        w.__curatorFavs = true;
        Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; });
        window.initRealtimeSync = w;
    })();

    window.curatorFavsDebug = function () {
        console.log('가족 코드:', code() || '없음', '· 실시간 연동:', unsub ? '켜짐' : '꺼짐');
        SLUGS.forEach(function (s) { console.log(s, '이 폰:', arr(s).join(', ') || '없음'); });
        console.log('서버:', remote === null ? '아직 못 봄' : SLUGS.map(function (s) { return s + ' ' + Object.keys(remote[s] || {}).filter(function (k) { return remote[s][k].on; }).length; }).join(' · '));
    };
})();
