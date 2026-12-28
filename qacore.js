/* ============================================================
   배냇함 — 우리의 문답 공용 (qacore.js)

   문답 화면(diary.html)과 홈 카드(diary.js)가 같은 일을 따로 하고 있었다.
     누가 답했는지 읽기 · 저장 · 짝꿍에게 알리기 · 코인
   홈에서 바로 쓰게 하려면 저장하는 곳이 두 군데가 된다.
   두 군데면 언젠가 어긋난다. 그래서 여기 하나로 모은다.
   두 화면은 '어디에 그릴지' 만 정한다 (QA.setHost).

   저장 모양 — 예전 그대로에 칸 두 개를 더했다
     day_N_data = { husbandAns, wifeAns, date,
                    husbandAt, wifeAt,       ← 새 칸: 각자 처음 답한 때 (ISO)
                    sp, cq, cqBy,            ← 특별한 날 이름 · 고른 질문과 고른 사람 (data.js 가 읽는다)
                    sq, sqBy,                ← 코인으로 바꾼 질문 번호(swapDB)와 바꾼 사람
                    husbandNote, wifeNote }  ← 서로의 답이 열린 뒤 짝꿍 답에 남긴 한마디 (쓴 사람 쪽 칸)
     서버: diary_가족코드/day_N  (칸마다 merge — 둘이 동시에 써도 안 지운다)

   ⚠️ 내 답을 먼저 써야 짝꿍 답이 보인다. 먼저 보면 따라 쓰게 된다.
   ⚠️ 재촉은 하루 한 번만. 그 이상은 부부 사이를 상하게 한다.
   ⚠️ 부부 둘만의 알림이다. 할머니 · 시터 선생님에게는 안 보낸다 (skipRoles).

   index.html: data.js 다음, diary.js 앞
   diary.html: data.js 다음
   ============================================================ */
(function () {
    'use strict';
    if (window.QA) return;

    var MAX_DAY = 2000, PER_BOOK = 100;
    var K = {
        pending: 'tosil_diary_pending',     // 저장은 눌렀는데 서버가 아직 못 받은 날
        nudge:   'tosil_diary_nudge',       // 마지막으로 살짝 알린 날
        pushAt:  'tosil_diary_push_at',     // 마지막 '답 남겼어요' 알림 시각
        seen:    'tosil_qa_seen',           // 서로의 답이 열린 걸 본 날들
        seenOld: 'tosil_qa_seen_day',       // (옛 키 — 하나만 기억했다)
        draft:   'tosil_qa_draft',          // 쓰다 만 글
        coins:   'tosil_coins',
        partner: 'tosil_qa_partner'         // 가족방에 짝꿍이 있나 (10분 기억)
    };
    var TITLES = ['처음', '나란히', '깊어지는', '여전히', '오래'];

    /* 열 달의 문답(stage.js)과 같은 종이 · 같은 명조 */
    var T = {
        PAPER: '#FFFDF9', LINE: '#EFE7DC', INK: '#3B322C', SUB: '#8A7F76', MUTE: '#B5AAA0',
        TINT: '#F5EFE6', GOLD: '#B98A2E', BOX: '#FFFAF1', DASH: '#E3D9CC',
        SERIF: "'Gowun Batang', 'Noto Serif KR', 'Noto Serif CJK KR', serif"
    };

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }
    function today() {
        var t = new Date();
        return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
    }
    /* 「처음」이 · 「나란히」가 — 받침에 맞춰 */
    function ig(w) {
        var s = String(w || ''), c = s.charCodeAt(s.length - 1);
        return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? '이' : '가';
    }

    /* ---------- 누구인가 ----------
       ⚠️ 키가 둘이다. 앱 본체는 user_role(dad/mom), 문답은 tosil_userRole(husband/wife).
          본체 값이 있으면 그걸 따른다. 도우미(senior)는 문답을 쓰지 않는다. */
    function role() {
        var r = localStorage.getItem('user_role');
        if (r === 'dad') return 'husband';
        if (r === 'mom') return 'wife';
        if (r === 'senior') return '';
        var t = localStorage.getItem('tosil_userRole');
        return (t === 'husband' || t === 'wife') ? t : '';
    }
    function myKey() { var r = role(); return r ? (r === 'husband' ? 'husbandAns' : 'wifeAns') : ''; }
    function otherKey(k) { return k === 'husbandAns' ? 'wifeAns' : 'husbandAns'; }
    function atOf(k) { return k === 'husbandAns' ? 'husbandAt' : 'wifeAt'; }
    function noteOf(k) { return k === 'husbandAns' ? 'husbandNote' : 'wifeNote'; }      // 그 사람이 '쓴' 한마디
    function word(k) { return k === 'husbandAns' ? '아빠' : '엄마'; }
    function code() { return localStorage.getItem('family_sync_code') || ''; }

    /* ---------- 읽기 · 쓰기 ---------- */
    var memo = null;
    function bust() { memo = null; }
    function read(day) {
        try { return JSON.parse(localStorage.getItem('day_' + day + '_data')) || {}; } catch (e) { return {}; }
    }
    function write(day, d) {
        var before = null;
        if (d && d.sq) { try { before = JSON.parse(localStorage.getItem('day_' + day + '_data')) || {}; } catch (e) { before = {}; } }
        try { localStorage.setItem('day_' + day + '_data', JSON.stringify(d)); } catch (e) {}
        bust();
        /* 짝꿍이 아직 아무도 안 쓴 이 쪽의 질문을 바꿨다 — 옛 질문에 쓰던 글을 새 질문 밑에 두지 않는다 */
        if (before && !before.sq && (d.sqBy === 'husband' || d.sqBy === 'wife') && d.sqBy !== role() && !d.husbandAns && !d.wifeAns) {
            setDraft(day, '');
            var w = word(d.sqBy + 'Ans');
            toast(w + ig(w) + ' 질문을 바꿨어요');
            setTimeout(function () { rerender(day, { force: true }); }, 0);
        }
    }

    /* 한 번 훑어서 쓸 것을 다 센다 (2000칸이라 한 번만) */
    function scan() {
        if (memo) return memo;
        var mk = myKey(), done = [], alone = [], last = 0, firstMine = 0;
        for (var i = 1; i <= MAX_DAY; i++) {
            var raw = null;
            try { raw = localStorage.getItem('day_' + i + '_data'); } catch (e) {}
            if (!raw) { if (!firstMine) firstMine = i; continue; }
            var d;
            try { d = JSON.parse(raw) || {}; } catch (e) { d = {}; }
            if (d.husbandAns && d.wifeAns) done.push(i);
            else if (d.husbandAns || d.wifeAns) alone.push(i);
            if (d.husbandAns || d.wifeAns) last = i;
            if (!firstMine && (!mk || !d[mk])) firstMine = i;
        }
        memo = { done: done, alone: alone, last: last, firstMine: firstMine || 1 };
        setTimeout(bust, 0);    // 이번 차례 동안만 쓴다 (다른 곳이 저장할 수 있다)
        return memo;
    }

    function question(day) {
        if (typeof window.diaryQuestion === 'function') return window.diaryQuestion(day);
        return '';
    }
    function echoDay(day) {
        return (typeof window.diaryEchoDay === 'function') ? window.diaryEchoDay(day) : 0;
    }

    /* ---------- 책 ---------- */
    function bookTitle(vol) { return TITLES[vol - 1] || (vol + '권'); }
    function pageOf(day) {
        var p = scan().done, i = p.indexOf(Number(day));
        if (i < 0) return null;
        var n = i + 1, vol = Math.ceil(n / PER_BOOK);
        return { n: n, vol: vol, page: ((n - 1) % PER_BOOK) + 1, title: bookTitle(vol) };
    }
    function bookNow() {
        var n = scan().done.length, full = Math.floor(n / PER_BOOK);
        return { pages: n, full: full, vol: full + 1, inBook: n % PER_BOOK, title: bookTitle(full + 1) };
    }

    /* ---------- 아직 서버에 못 올린 날 ---------- */
    function pendingDays() {
        try { return (JSON.parse(localStorage.getItem(K.pending)) || []).map(Number).filter(Boolean); }
        catch (e) { return []; }
    }
    function isPending(day) { return pendingDays().indexOf(Number(day)) > -1; }
    function markPending(day, on) {
        var l = pendingDays().filter(function (d) { return d !== Number(day); });
        if (on) l.push(Number(day));
        try { localStorage.setItem(K.pending, JSON.stringify(l)); } catch (e) {}
    }

    /* 칸마다 비어 있지 않은 쪽을 쓴다. 둘 다 있으면 서버가 기준이다.
       단, 아직 못 올린 내 글은 이 폰이 맞다 (서버엔 옛 글이 있을 수 있다). */
    var FIELDS = ['husbandAns', 'wifeAns', 'husbandAt', 'wifeAt', 'date', 'sp', 'cq', 'cqBy', 'sq', 'sqBy', 'husbandNote', 'wifeNote', 'husbandNoteAt', 'wifeNoteAt'];   // sp = 특별한 날의 질문 · cq/cqBy = 고른 질문과 고른 사람 · sq/sqBy = 바꾼 질문과 바꾼 사람 (data.js)
    function mergeDay(day, local, server) {
        var out = Object.assign({}, local || {});
        var mk = isPending(day) ? myKey() : '';
        FIELDS.forEach(function (k) {
            if (mk && (k === mk || k === atOf(mk) || k === noteOf(mk) || k === noteOf(mk) + 'At') && out[k]) return;
            if (server && server[k]) out[k] = server[k];
        });
        return out;
    }

    /* ---------- 서버 ---------- */
    function authed() { return !!(window.auth && window.auth.currentUser); }
    function canWrite() { return !!(window.db && typeof window.doc === 'function' && typeof window.setDoc === 'function'); }
    function waitAuth(ms) {
        return new Promise(function (res) {
            var t0 = Date.now();
            (function tick() {
                if (authed()) return res(true);
                if (Date.now() - t0 > (ms || 3000)) return res(false);
                setTimeout(tick, 150);
            })();
        });
    }

    /* 짝꿍 답은 짝꿍 폰에서 서버로만 올라간다. 그 날 한 칸만 물어본다 */
    function pull(day) {
        var c = code();
        if (!c || !authed() || !window.db || typeof window.getDoc !== 'function') return Promise.resolve(false);
        try {
            return window.getDoc(window.doc(window.db, 'diary_' + c, 'day_' + day)).then(function (snap) {
                if (!snap || !snap.exists()) return false;
                var loc = read(day), m = mergeDay(day, loc, snap.data() || {});
                if (JSON.stringify(m) === JSON.stringify(loc)) return false;
                write(day, m);
                todaySoon(2500);        // 짝꿍 답이 왔다 — 오늘 질문 상태가 바뀌었을 수 있다 (빌드 318)
                return true;
            }).catch(function () { return false; });
        } catch (e) { return Promise.resolve(false); }
    }

    var flushing = false;
    function flush() {
        if (flushing) return Promise.resolve(0);
        var list = pendingDays(), c = code(), mk = myKey();
        if (!list.length || !c || !mk || !authed() || !canWrite()) return Promise.resolve(0);
        flushing = true;
        var n = 0;
        return list.reduce(function (p, day) {
            return p.then(function () {
                var d = read(day);
                if (!d[mk]) { markPending(day, false); return; }
                var up = {}; up[mk] = d[mk];
                if (d[atOf(mk)]) up[atOf(mk)] = d[atOf(mk)];
                if (d.date) up.date = d.date;
                if (d.sp) up.sp = d.sp;
                if (d.cq) { up.cq = d.cq; if (d.cqBy) up.cqBy = d.cqBy; }
                if (d.sq) { up.sq = d.sq; if (d.sqBy) up.sqBy = d.sqBy; }
                if (d[noteOf(mk)]) { up[noteOf(mk)] = d[noteOf(mk)]; if (d[noteOf(mk) + 'At']) up[noteOf(mk) + 'At'] = d[noteOf(mk) + 'At']; }
                return window.setDoc(window.doc(window.db, 'diary_' + c, 'day_' + day), up, { merge: true })
                    .then(function () { markPending(day, false); n++; })
                    .catch(function (e) { console.warn('[문답] 못 올린 답 다시 올리기 실패', day, e); });
            });
        }, Promise.resolve()).then(function () { flushing = false; return n; },
                                   function () { flushing = false; return n; });
    }
    window.addEventListener('online', function () { flush(); });

    /* ---------- 오늘 질문을 서버에 (빌드 318) ----------
       둘이 같이 받는 알림은 육퇴 알림 하나뿐이다 (functions bedtimeReminder). 그 알림이 '오늘 질문' 을 말하려면
       서버가 질문을 알아야 하는데, 질문 글은 앱(data.js)에만 있다. 그래서 가족 서버 문서(reminders/가족코드)의 qa 칸에 적어 둔다.
         qa = { day: 지금 둘이 쓸 쪽 (한 사람만 답한 첫 쪽 · 없으면 다음 새 쪽), q: 그 쪽 질문 (아기 이름이 들어간 그대로),
                w · h: 엄마 · 아빠가 그 쪽에 답했나, done: 마지막으로 서로의 답이 열린 날 (서울 날짜),
                any: 한 번이라도 답한 적 있나, at: 적은 때 }
       ⚠️ 두 폰이 같은 칸을 쓴다. 짝꿍 답을 아직 못 받은 폰이 '덜 된 상태' 로 덮지 않게 먼저 읽고 합친다
          (쪽은 큰 쪽 · 날짜는 늦은 날 · 같은 쪽이면 둘 중 하나라도 답했으면 답한 것).
       ⚠️ 이 칸만 따로 적는다 — 혹시 막혀도 육퇴 시각 · 사진 칸(remind.js)은 그대로 올라간다.
       ⚠️ 할머니 · 시터 폰은 적지 않는다 (문답을 못 읽는다). 하루 한 번은 다시 적는다 (서버는 2주 넘게 안 적힌 질문을 안 쓴다). */
    var TODAY_SIG = 'tosil_qa_today_sig';
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function kstKey(t) { var k = new Date(t + 9 * 3600000); return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate()); }
    function todayState() {
        if (!role()) return null;
        var st = scan(), done = '';
        st.done.forEach(function (day) {
            var d = read(day), t = Math.max(Date.parse(d.husbandAt || '') || 0, Date.parse(d.wifeAt || '') || 0);
            if (t) { var k = kstKey(t); if (k > done) done = k; }
        });
        var day = st.alone.length ? st.alone[0] : st.last + 1;
        var d = read(day), q = String(question(day) || '').replace(/\s+/g, ' ').trim();
        if (!q) return null;
        return { day: day, q: q.slice(0, 80), w: !!d.wifeAns, h: !!d.husbandAns, done: done, any: st.last > 0 };
    }
    function mergeToday(srv, me) {
        var out = { day: me.day, q: me.q, w: me.w, h: me.h, done: me.done, any: me.any };
        if (srv && typeof srv === 'object' && Number(srv.day) >= 1) {
            var sd = Number(srv.day);
            if (sd > me.day) { out.day = sd; out.q = String(srv.q || me.q); out.w = srv.w === true; out.h = srv.h === true; }
            else if (sd === me.day) { out.w = me.w || srv.w === true; out.h = me.h || srv.h === true; }
            if (String(srv.done || '') > out.done) out.done = String(srv.done);
            if (srv.any === true) out.any = true;
        }
        out.at = Date.now();
        return out;
    }
    var todayBusy = false, todayTimer = null;
    function todaySync() {
        var c = code(), me = todayState();
        if (!c || !me || !authed() || !canWrite() || typeof window.getDoc !== 'function') return Promise.resolve(false);
        var sig = JSON.stringify([c, me.day, me.q, me.w, me.h, me.done, me.any, today()]);
        if (todayBusy || localStorage.getItem(TODAY_SIG) === sig) return Promise.resolve(false);
        todayBusy = true;
        var ref = window.doc(window.db, 'reminders', c);
        return Promise.resolve().then(function () { return window.getDoc(ref); }).then(function (snap) {
            var srv = snap && snap.exists() ? (snap.data() || {}).qa : null;
            return window.setDoc(ref, { qa: mergeToday(srv, me) }, { merge: true }).then(function () {
                try { localStorage.setItem(TODAY_SIG, sig); } catch (e) {}
                return true;
            });
        }).catch(function (e) {
            console.warn('[문답] 오늘 질문을 서버에 못 적었어요', e && (e.code || e.message));
            return false;
        }).then(function (r) { todayBusy = false; return r; });
    }
    function todaySoon(ms) { clearTimeout(todayTimer); todayTimer = setTimeout(todaySync, ms || 2500); }
    window.addEventListener('diary:saved', function () { todaySoon(2000); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') todaySoon(4000); });
    setTimeout(todaySync, 7000);
    setTimeout(todaySync, 20000);           // 로그인이 늦게 붙는 폰

    /* ---------- 코인 ---------- */
    function coins() { return parseInt(localStorage.getItem(K.coins), 10) || 0; }
    function claimCoin(day) {
        var k = 'day_' + day + '_coin_claimed_' + role();
        if (localStorage.getItem(k)) return 0;
        try {
            localStorage.setItem(K.coins, String(coins() + 100));
            localStorage.setItem(k, 'true');
        } catch (e) { return 0; }
        try { window.dispatchEvent(new CustomEvent('qa:coins')); } catch (e) {}
        return 100;
    }

    /* ---------- 코인 · 책 꾸미기를 서버에도 (settings_{코드}/qa_book) ----------
       ⚠️ 코인과 산 표지 · 속지가 폰에만 있었다. 폰을 바꾸거나 앱을 다시 깔면 문답 답은 서버에서 다 돌아오는데
          코인은 0 이 되고 산 것도 사라졌다.
       ⚠️ 책은 부부가 같이 한 권인데 표지 · 속지를 폰마다 따로 골랐다 (엄마 폰은 미드나잇 블루, 아빠 폰은 크림).
       이렇게 한다
         · 코인은 사람마다 (자기가 답해서 모은 것) — coins_wife · coins_husband. 이 폰이 정한 값을 올린다.
           새 폰 · 다시 깐 앱처럼 처음 맞출 때만 서버 값을 받는다 (둘 다 있으면 큰 쪽).
           ⚠️ 처음 맞추기 전에는 올리지 않는다. 새 폰에서 먼저 하나 답해 100 이 된 걸 올리면 서버의 2,300 이 지워진다.
         · 표지 · 속지는 집에 한 벌 — 마지막에 고른 사람 것을 두 폰이 같이 쓴다. 산 것(owned)은 합친다 (누가 샀든 같이 쓴다).
       본 앱과 같은 자리(settings_{코드})라 서버 규칙을 새로 열 필요가 없다 (찜 · 수면 · 기기 목록도 여기 있다). */
    var BOOK = { theme: 'tosil_active_theme', page: 'tosil_active_page', owned: 'tosil_inventory', at: 'tosil_book_at', synced: 'tosil_qa_book_synced' };
    var bookServer = null, bookTimer = null, bookPulling = null;
    function bookRef() { var c = code(); return (c && canWrite()) ? window.doc(window.db, 'settings_' + c, 'qa_book') : null; }
    function ownedList() { try { var v = JSON.parse(localStorage.getItem(BOOK.owned)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function bookApply(v) {
        if (!v) return false;
        var changed = false, me = role();
        if (Array.isArray(v.owned)) {          // 산 것 — 합친다
            var list = ownedList(), seen = {}, add = false;
            list.forEach(function (x) { seen[x] = 1; });
            v.owned.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; list.push(x); add = true; } });
            if (add) { try { localStorage.setItem(BOOK.owned, JSON.stringify(list)); } catch (e) {} changed = true; }
        }
        var at = parseInt(localStorage.getItem(BOOK.at), 10) || 0;
        if (v.at && v.at > at) {               // 표지 · 속지 — 더 나중에 고른 쪽
            try {
                if (v.theme) localStorage.setItem(BOOK.theme, v.theme);
                if (v.page) localStorage.setItem(BOOK.page, v.page);
                localStorage.setItem(BOOK.at, String(v.at));
            } catch (e) {}
            changed = true;
        }
        if (me && !localStorage.getItem(BOOK.synced)) {    // 코인 — 처음 맞출 때만 서버 값을 받는다
            var s = v['coins_' + me];
            if (typeof s === 'number' && s > coins()) { try { localStorage.setItem(K.coins, String(s)); } catch (e) {} changed = true; }
        }
        if (changed) { try { window.dispatchEvent(new CustomEvent('qa:book')); window.dispatchEvent(new CustomEvent('qa:coins')); } catch (e) {} }
        return changed;
    }
    function bookPull() {
        if (bookPulling) return bookPulling;
        bookPulling = waitAuth(8000).then(function (ok) {
            var r = bookRef();
            if (!ok || !r || typeof window.getDoc !== 'function') return false;
            return window.getDoc(r).then(function (snap) {
                bookServer = (snap && snap.exists()) ? (snap.data() || {}) : {};
                var changed = bookApply(bookServer);
                if (role() && !localStorage.getItem(BOOK.synced)) {
                    try {
                        localStorage.setItem(BOOK.synced, '1');
                        /* 이 기능 전에 고른 표지 · 속지 — 서버에 아직 아무것도 없으면 지금 고른 것으로 올린다 */
                        if (!bookServer.at && !localStorage.getItem(BOOK.at) && (localStorage.getItem(BOOK.theme) || localStorage.getItem(BOOK.page)))
                            localStorage.setItem(BOOK.at, String(Date.now()));
                    } catch (e) {}
                    bookPushSoon();            // 이 폰에만 있던 코인 · 산 것을 처음으로 올린다
                }
                return changed;
            });
        }).then(function (x) { bookPulling = null; return x; }, function () { bookPulling = null; return false; });
        return bookPulling;
    }
    function bookPushSoon() { clearTimeout(bookTimer); bookTimer = setTimeout(bookPush, 700); }
    function bookPush() {
        var r = bookRef(), me = role();
        if (!r || !authed()) return;
        if (!localStorage.getItem(BOOK.synced)) { bookPull(); return; }     // 처음 맞추기 전엔 올리지 않는다
        var owned = ownedList(), seen = {};
        owned.forEach(function (x) { seen[x] = 1; });
        ((bookServer && bookServer.owned) || []).forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; owned.push(x); } });
        var body = { owned: owned };
        var at = parseInt(localStorage.getItem(BOOK.at), 10) || 0;
        if (at) { body.theme = localStorage.getItem(BOOK.theme) || 'theme_beige'; body.page = localStorage.getItem(BOOK.page) || 'page_plain'; body.at = at; }
        if (me) body['coins_' + me] = coins();
        try {
            window.setDoc(r, body, { merge: true }).then(function () { bookServer = Object.assign(bookServer || {}, body); }, function () {});
        } catch (e) {}
    }
    /* 표지나 속지를 고르면 부른다 (diary.html) — 이 순간을 '마지막에 고른 것' 으로 남긴다 */
    function bookChanged() { try { localStorage.setItem(BOOK.at, String(Date.now())); } catch (e) {} bookPushSoon(); }
    window.addEventListener('qa:coins', function () { if (localStorage.getItem(BOOK.synced)) bookPushSoon(); });
    setTimeout(function () { if (code()) bookPull(); }, 1500);

    /* ---------- 쓰다 만 글 ----------
       짝꿍 답이 도착하면 화면이 새로 그려진다. 쓰던 글이 같이 날아가면 안 된다. */
    function drafts() { try { return JSON.parse(localStorage.getItem(K.draft)) || {}; } catch (e) { return {}; } }
    function getDraft(day) { return drafts()[day] || ''; }
    function setDraft(day, t) {
        var d = drafts();
        if (t) d[day] = t; else delete d[day];
        try { localStorage.setItem(K.draft, JSON.stringify(d)); } catch (e) {}
    }

    /* ---------- 열린 걸 봤나 ---------- */
    function seenList() {
        var l = [];
        try { l = (JSON.parse(localStorage.getItem(K.seen)) || []).map(Number); } catch (e) {}
        return l;
    }
    /* 옛 키는 '마지막으로 열어 본 날' 하나만 기억했다. 그 날까지는 다 본 것으로 친다 */
    function isSeen(day) {
        day = Number(day);
        var old = Number(localStorage.getItem(K.seenOld) || 0);
        return (old && day <= old) || seenList().indexOf(day) > -1;
    }
    function markSeen(day) {
        var l = seenList();
        if (l.indexOf(Number(day)) > -1) return;
        l.push(Number(day));
        try { localStorage.setItem(K.seen, JSON.stringify(l.slice(-80))); } catch (e) {}
    }
    /* 방금 열린 날인가 — 안 봤고, 짝꿍 답이 일주일 안쪽이다.
       (업데이트 뒤 옛날 문답을 넘겨 볼 때마다 '열렸어요' 가 뜨면 안 된다) */
    function recentOpen(day) {
        var mk = myKey(), d = read(day);
        if (!mk || !(d.husbandAns && d.wifeAns) || isSeen(day)) return false;
        var t = Date.parse(d[atOf(otherKey(mk))] || d.date || '');
        return !isNaN(t) && Date.now() - t < 7 * 86400000;
    }

    /* ---------- 알림 ---------- */
    function myToken() {
        try { if (typeof window.myPushToken === 'function' && window.myPushToken()) return window.myPushToken(); } catch (e) {}
        return localStorage.getItem('fcm_token') || null;
    }
    function call(payload) {
        if (!code() || !window.functions || typeof window.httpsCallable !== 'function') return Promise.resolve({ notReady: true });
        payload.syncCode = code();
        payload.excludeToken = myToken();
        payload.skipRoles = ['viewer'];     // 할머니 · 시터 선생님에겐 안 간다 (서버가 이 칸을 읽는다)
        try {
            return window.httpsCallable(window.functions, 'sendFamilyPush')(payload)
                .then(function (r) { return (r && r.data) || {}; })
                .catch(function (e) { console.warn('[문답] 알림 실패', e); return { failed: true, error: String((e && e.message) || e) }; });
        } catch (e) { return Promise.resolve({ failed: true }); }
    }
    function pushAfter(day, complete) {
        /* 밀린 날을 몰아 쓰면 알림이 연달아 갔다. 10분에 한 통.
           단 '서로의 답이 열렸어요' 는 짝꿍이 기다리는 소식이라 2분이면 다시 보낸다. */
        var last = Number(localStorage.getItem(K.pushAt) || 0);
        if (Date.now() - last < (complete ? 2 : 10) * 60000) return;
        try { localStorage.setItem(K.pushAt, String(Date.now())); } catch (e) {}
        var me = word(myKey()), q = question(day);
        if (q.length > 46) q = q.slice(0, 45) + '…';
        call(complete
            ? { title: '💌 ' + me + '도 답했어요', body: '서로의 답이 열렸어요. 뭐라고 썼는지 볼까요?', link: 'diary.html?day=' + day }
            : { title: '📖 ' + me + '가 답을 남겼어요', body: (q ? '「' + q + '」 ' : '') + '내 답을 쓰면 서로 보여요', link: 'diary.html?day=' + day });
    }

    function nudge(day) {
        if (localStorage.getItem(K.nudge) === today()) { toast('오늘은 이미 알렸어요. 조금 기다려 볼까요'); return Promise.resolve('already'); }
        if (!code()) { toast('짝꿍과 연결하면 알릴 수 있어요'); return Promise.resolve('nocode'); }
        var me = word(myKey());
        return call({ title: '💌 오늘 질문, 같이 답해 줄래요?', body: me + '는 벌써 적어 뒀어요. 둘 다 쓰면 서로 보여요',
                      link: 'diary.html?day=' + day }).then(function (r) {
            var err = String(r.error || '');
            if (r.notReady) { toast('잠시 뒤 다시 눌러 주세요'); return 'notready'; }
            if (r.success === false && err.indexOf('가족이 없') > -1) {
                setPartner('no'); toast('짝꿍이 아직 가족방에 없어요'); return 'nopartner';
            }
            if (r.failed) { toast('보내지 못했어요. 잠시 뒤 다시 해 주세요'); return 'failed'; }
            try { localStorage.setItem(K.nudge, today()); } catch (e) {}
            if (r.success === false && err.indexOf('토큰') > -1) { toast('짝꿍 폰 알림이 꺼져 있어요. 직접 한마디 건네 볼까요'); return 'notoken'; }
            toast('살짝 알려 드렸어요');
            return 'sent';
        });
    }

    /* ---------- 가족방에 짝꿍이 있나 ----------
       ⚠️ 혼자 쓰는 방에서도 '살짝 알렸어요' 라고 했다. 알림은 아무 데도 안 갔다. */
    function partnerState() {
        try {
            var v = JSON.parse(sessionStorage.getItem(K.partner) || 'null');
            if (v && v.code === code() && Date.now() - v.at < 10 * 60000) return v.s;
        } catch (e) {}
        return '';
    }
    function setPartner(s) {
        try { sessionStorage.setItem(K.partner, JSON.stringify({ s: s, at: Date.now(), code: code() })); } catch (e) {}
    }
    function partnerWrote() {
        var mk = myKey(); if (!mk) return false;
        var yk = otherKey(mk), st = scan();
        return st.done.length > 0 || st.alone.some(function (d) { return !!read(d)[yk]; });
    }
    function checkPartner() {
        var c = code();
        if (!c) return Promise.resolve('');
        if (partnerWrote()) { setPartner('yes'); return Promise.resolve('yes'); }
        var cached = partnerState();
        if (cached) return Promise.resolve(cached);
        return waitAuth(3000).then(function () {
            if (!authed() || !window.db || typeof window.getDoc !== 'function') return '';
            return window.getDoc(window.doc(window.db, 'families', c)).then(function (snap) {
                var m = snap && snap.exists() ? (snap.data() || {}).members : null;
                if (!m) return '';
                var ids = Array.isArray(m) ? m : Object.keys(m).filter(function (u) { return m[u] !== 'viewer'; });
                var s = ids.length >= 2 ? 'yes' : 'no';
                setPartner(s);
                return s;
            }).catch(function () { return ''; });
        });
    }

    /* ---------- 저장 ---------- */
    function save(day, text) {
        day = Number(day);
        var mk = myKey();
        if (!mk) return Promise.reject(new Error('no-role'));
        var d = read(day);
        var wasComplete = !!(d.husbandAns && d.wifeAns);
        var editing = !!d[mk];
        /* 백일 · 생일 같은 날 새 쪽에 처음 답하면, 그 쪽이 그날의 질문이었다고 남긴다 (짝꿍 폰 · 책장 · 내보내기가 같은 질문을 본다) */
        var sp = (!d.sp && typeof window.diarySpecialOf === 'function') ? window.diarySpecialOf(day) : '';
        d[mk] = text;
        var up = {}; up[mk] = text;
        if (sp) { d.sp = sp; up.sp = sp; }
        /* 고른 질문은 답과 같이 올라간다 — 혼자 쓰다 나중에 짝꿍과 이어져도 같은 질문이 보인다 */
        if (d.cq) { up.cq = d.cq; if (d.cqBy) up.cqBy = d.cqBy; }
        if (!editing && !d[atOf(mk)]) { d[atOf(mk)] = new Date().toISOString(); up[atOf(mk)] = d[atOf(mk)]; }
        /* ⚠️ 고칠 때마다 date 를 오늘로 덮어써서 3일째 답을 40일째에 고치면
              배냇함 연대기에서 40일째로 옮겨갔다. date 는 '그 대화가 이뤄진 날' 이다. */
        if (!editing || !d.date) { d.date = new Date().toISOString(); up.date = d.date; }
        write(day, d);
        setDraft(day, '');
        var complete = !!(d.husbandAns && d.wifeAns);
        var coin = editing ? 0 : claimCoin(day);

        /* ⚠️ 서버가 '받았다' 고 할 때까지 기다리면 신호 약한 곳에서 버튼이 안 풀린다.
              내 폰엔 이미 저장됐다. 5초만 기다리고, 못 올린 날은 적어 뒀다가 다음에 올린다. */
        var c = code(), job;
        if (!c) job = Promise.resolve(false);
        else {
            markPending(day, true);
            job = waitAuth(2500).then(function () {
                if (!authed() || !canWrite()) return false;
                return window.setDoc(window.doc(window.db, 'diary_' + c, 'day_' + day), up, { merge: true })
                    .then(function () { markPending(day, false); return true; })
                    .catch(function (e) { console.warn('[문답] 서버 저장 실패 — 폰에는 남았어요', e); return false; });
            });
        }
        var slow = new Promise(function (r) { setTimeout(function () { r('slow'); }, 5000); });
        return Promise.race([job, slow]).then(function (ok) {
            try {
                window.dispatchEvent(new CustomEvent('diary:saved', { detail: {
                    day: day, role: role(), isEditing: editing, complete: complete } }));
            } catch (e) {}
            if (!editing && c) pushAfter(day, complete);
            return { day: day, complete: complete, wasComplete: wasComplete, editing: editing,
                     coin: coin, linked: !!c, queued: !!c && ok !== true };
        });
    }

    /* ---------- 한마디 ----------
       ⚠️ 서로의 답이 열리면 읽고 끝이었다. 짝꿍 답에 한 줄을 남긴다 (열린 뒤에만 · 60자 · 고칠 수 있다).
          내가 쓴 한마디는 내 쪽 칸(husbandNote/wifeNote)에 들어가고 짝꿍 답 아래에 보인다. */
    function say(day, text) {
        day = Number(day);
        var mk = myKey(), d = read(day);
        var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!mk || !(d.husbandAns && d.wifeAns)) return Promise.resolve({ ok: false, why: 'closed' });
        if (!t) return Promise.resolve({ ok: false, why: 'empty' });
        var nk = noteOf(mk), first = !d[nk], up = {};
        d[nk] = t; d[nk + 'At'] = new Date().toISOString();
        up[nk] = t; up[nk + 'At'] = d[nk + 'At'];
        write(day, d);
        var c = code();
        if (!c) return Promise.resolve({ ok: true, first: first });
        markPending(day, true);
        var job = waitAuth(2500).then(function () {
            if (!authed() || !canWrite()) return false;
            return window.setDoc(window.doc(window.db, 'diary_' + c, 'day_' + day), up, { merge: true })
                .then(function () { markPending(day, false); return true; }).catch(function () { return false; });
        });
        if (first) call({ title: '💬 ' + word(mk) + '가 한마디 남겼어요', body: '「' + (t.length > 40 ? t.slice(0, 39) + '…' : t) + '」', link: 'diary.html?day=' + day });
        return Promise.race([job, new Promise(function (r) { setTimeout(function () { r('slow'); }, 5000); })])
            .then(function (ok) { return { ok: true, first: first, queued: ok !== true }; });
    }
    var sayEdit = {};
    function sayPart(day, d, mk) {      // 짝꿍 답 아래: 내가 남긴 한마디 또는 쓰는 칸
        var nk = noteOf(mk), you = word(otherKey(mk));
        if (d[nk] && !sayEdit[day]) {
            return '<div class="qa-say"><span class="qa-say-w">' + word(mk) + '의 한마디</span>' + esc(d[nk]) +
                   '<button type="button" class="qa-say-e" onclick="QA.__sayEdit(' + day + ')">고치기</button></div>';
        }
        return '<div class="qa-sayf"><input type="text" class="qa-sayi" id="qa-say-in" maxlength="60" value="' + esc(sayEdit[day] ? d[nk] || '' : '') + '" ' +
               'placeholder="' + you + ' 답에 한마디 남기기" onkeydown="if(event.key===\'Enter\'){QA.__say(' + day + ')}">' +
               '<button type="button" class="qa-sayb" onclick="QA.__say(' + day + ')">남기기</button></div>';
    }
    function saidPart(d, k) {           // 내 답 아래: 짝꿍이 남긴 한마디
        var nk = noteOf(otherKey(k));
        return d[nk] ? '<div class="qa-say"><span class="qa-say-w">' + word(otherKey(k)) + '의 한마디</span>' + esc(d[nk]) + '</div>' : '';
    }

    /* ---------- 내가 고른 질문 ----------
       코인 300개로 '내가 묻고 싶은 질문' 을 아직 아무도 답하지 않은 첫 쪽에 넣는다.
       그 쪽에 cq(질문) · cqBy(husband/wife)가 남고, 질문은 data.js diaryCustomOf 가 읽는다.

       ⚠️ 짝꿍과 이어진 방은 서버에 먼저 놓는다. 이 폰만 보고 넣으면, 짝꿍이 방금 답한 쪽에 질문이 얹혀서
          '다른 질문에 쓴 답' 이 그 질문 아래에 붙는다. 연결이 안 될 땐 보내지 않고 코인도 그대로 둔다.
       ⚠️ 한 번에 하나만. 보낸 질문에 둘 다 답해야 다음 질문을 보낸다 — 연달아 보내면 차례 질문이 계속 밀린다.
       ⚠️ 보낸 뒤에는 못 고친다. 칸마다 '비어 있지 않은 쪽' 으로 합치는 방식이라(mergeDay) 지운 것은 짝꿍 폰으로 건너가지 못한다. */
    var ASK_PRICE = 300, ASK_MIN = 4, asking = false;
    function cleanQ(t) { return (typeof window.diaryCleanQuestion === 'function') ? window.diaryCleanQuestion(t) : ''; }
    function askOpenDay() {     // 내가 보낸 질문 가운데 아직 끝나지 않은 쪽 (혼자 쓰는 방은 내가 답하면 끝)
        var me = role(), mk = myKey(), linked = !!code();
        if (!me) return 0;
        for (var i = 1; i <= MAX_DAY; i++) {
            var raw = null;
            try { raw = localStorage.getItem('day_' + i + '_data'); } catch (e) {}
            if (!raw || raw.indexOf('"cq"') < 0) continue;
            var d; try { d = JSON.parse(raw) || {}; } catch (e) { continue; }
            if (!d.cq || d.cqBy !== me) continue;
            if (linked ? !(d.husbandAns && d.wifeAns) : !d[mk]) return i;
        }
        return 0;
    }
    function askState() {
        if (!role()) return { ok: false, why: 'norole', price: ASK_PRICE, coins: 0 };
        var open = askOpenDay(), c = coins();
        if (open) return { ok: false, why: 'open', day: open, price: ASK_PRICE, coins: c };
        if (c < ASK_PRICE) return { ok: false, why: 'short', price: ASK_PRICE, coins: c };
        return { ok: true, price: ASK_PRICE, coins: c };
    }
    function freeFrom(from) {   // 아무도 답하지 않았고 고른 질문도 없는 첫 쪽
        for (var i = Math.max(1, from); i <= MAX_DAY; i++) {
            var d = read(i);
            if (!d.husbandAns && !d.wifeAns && !d.cq) return i;
        }
        return 0;
    }
    function sendQuestion(text) {
        var q = cleanQ(text), me = role();
        if (!me) return Promise.resolve({ ok: false, why: 'norole' });
        if (q.length < ASK_MIN) return Promise.resolve({ ok: false, why: 'empty' });
        var st = askState();
        if (!st.ok) return Promise.resolve(st);
        if (asking) return Promise.resolve({ ok: false, why: 'busy' });
        var c = code();
        if (c && typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve({ ok: false, why: 'offline' });
        asking = true;

        function done(day) {
            var d = read(day); d.cq = q; d.cqBy = me; write(day, d);
            try { localStorage.setItem(K.coins, String(Math.max(0, coins() - ASK_PRICE))); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('qa:coins')); } catch (e) {}
            if (c) call({ title: '💌 ' + word(myKey()) + '가 물어보고 싶은 게 있대요', body: '「' + q + '」 둘 다 쓰면 서로 보여요',
                          link: 'diary.html?day=' + day });
            return { ok: true, day: day, question: q, price: ASK_PRICE, coins: coins() };
        }
        var job;
        if (!c) {
            var d0 = freeFrom(1);
            job = Promise.resolve(d0 ? done(d0) : { ok: false, why: 'nopage' });
        } else {
            var work = waitAuth(3000).then(function () {
                if (!authed() || !canWrite() || typeof window.getDoc !== 'function') throw new Error('offline');
                var tries = 0;
                function attempt(day) {
                    if (!day || ++tries > 8) throw new Error('nopage');
                    var ref = window.doc(window.db, 'diary_' + c, 'day_' + day);
                    return window.getDoc(ref).then(function (snap) {
                        var sv = (snap && snap.exists()) ? (snap.data() || {}) : {};
                        if (sv.husbandAns || sv.wifeAns || sv.cq) {        // 짝꿍이 먼저 쓴 쪽 — 받아 두고 다음 쪽으로
                            write(day, mergeDay(day, read(day), sv));
                            return attempt(freeFrom(day + 1));
                        }
                        return window.setDoc(ref, { cq: q, cqBy: me }, { merge: true })
                            .then(function () { return window.getDoc(ref); })
                            .then(function (s2) {
                                var v = (s2 && s2.exists()) ? (s2.data() || {}) : {};
                                if (v.cq !== q || v.cqBy !== me) {         // 같은 순간 짝꿍도 질문을 보냈다 — 그 쪽은 짝꿍 것, 내 질문은 다음 쪽
                                    write(day, mergeDay(day, read(day), v));
                                    return attempt(freeFrom(day + 1));
                                }
                                return done(day);
                            });
                    });
                }
                return attempt(freeFrom(1));
            });
            var late = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('offline')); }, 12000); });
            job = Promise.race([work, late]).then(null, function (e) {
                return { ok: false, why: (e && e.message === 'nopage') ? 'nopage' : 'offline' };
            });
        }
        return job.then(function (r) {
            asking = false;
            if (r && r.ok) rerender(r.day, { force: true });
            return r;
        }, function () { asking = false; return { ok: false, why: 'offline' }; });
    }

    /* ---------- 다른 질문으로 바꾸기 (코인을 쓰는 세 번째 자리) ----------
       아직 아무도 안 쓴 쪽의 질문이 마음에 안 들면 100코인으로 바꾼다. 새 질문은 data.js swapDB 에서 꺼낸다
       (100개 차례와 겹치지 않는 질문들 — 차례에서 꺼내 오면 며칠 뒤 같은 질문을 또 만난다).
       그 쪽에 sq(번호) · sqBy(바꾼 사람)가 남고 짝꿍 폰에도 같이 간다.
       ⚠️ 한 쪽에 한 번만. 마음에 드는 질문이 나올 때까지 돌리면 질문을 고르는 놀이가 된다.
       ⚠️ 누가 한 줄이라도 답한 쪽, 엄마 · 아빠가 고른 질문, 백일 같은 날의 질문은 못 바꾼다.
       ⚠️ 짝꿍과 이어진 방은 서버에 먼저 놓는다 (sendQuestion 과 같은 까닭 — 짝꿍이 방금 답한 쪽이면 그 답이 새 질문 밑에 붙는다).
          연결이 안 될 땐 바꾸지 않고 코인도 그대로 둔다. */
    var SWAP_PRICE = 100, swapping = false;
    function swapPool() { return window.swapDB || []; }
    function swapState(day) {
        day = Number(day);
        var c = coins(), base = { ok: false, price: SWAP_PRICE, coins: c, day: day };
        if (!role()) return Object.assign(base, { why: 'norole' });
        var d = read(day);
        if (d.husbandAns || d.wifeAns) return Object.assign(base, { why: 'answered' });
        if (d.cq) return Object.assign(base, { why: 'custom', by: d.cqBy || '' });
        if (d.sq) return Object.assign(base, { why: 'done' });
        var sp = (typeof window.diarySpecialOf === 'function') ? window.diarySpecialOf(day) : '';
        if (sp) return Object.assign(base, { why: 'special', label: spName(sp) });
        if (!swapPool().length) return Object.assign(base, { why: 'nopool' });
        if (c < SWAP_PRICE) return Object.assign(base, { why: 'short' });
        return Object.assign(base, { ok: true, why: '' });
    }
    function nextSwapId() {     // 가장 덜 꺼낸 것 가운데 앞의 것 (다 쓰면 처음부터 다시)
        var used = {};
        for (var i = 1; i <= MAX_DAY; i++) {
            var raw = null;
            try { raw = localStorage.getItem('day_' + i + '_data'); } catch (e) {}
            if (!raw || raw.indexOf('"sq"') < 0) continue;
            try { var d = JSON.parse(raw) || {}; if (d.sq) used[d.sq] = (used[d.sq] || 0) + 1; } catch (e) {}
        }
        var best = 0, bestN = Infinity;
        swapPool().forEach(function (q) { var n = used[q.id] || 0; if (n < bestN) { best = q.id; bestN = n; } });
        return best;
    }
    function swapQuestion(day) {
        day = Number(day);
        var st = swapState(day), me = role();
        if (!st.ok) return Promise.resolve(st);
        if (swapping) return Promise.resolve({ ok: false, why: 'busy' });
        var c = code();
        if (c && typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve({ ok: false, why: 'offline' });
        var id = nextSwapId();
        if (!id) return Promise.resolve({ ok: false, why: 'nopool' });
        swapping = true;

        function done() {
            var d = read(day); d.sq = id; d.sqBy = me; write(day, d);
            setDraft(day, '');      // 옛 질문에 쓰던 글은 새 질문 밑에 두지 않는다
            try { localStorage.setItem(K.coins, String(Math.max(0, coins() - SWAP_PRICE))); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('qa:coins')); } catch (e) {}
            return { ok: true, day: day, id: id, price: SWAP_PRICE, coins: coins() };
        }
        var job;
        if (!c) job = Promise.resolve(done());
        else {
            var work = waitAuth(3000).then(function () {
                if (!authed() || !canWrite() || typeof window.getDoc !== 'function') throw new Error('offline');
                var ref = window.doc(window.db, 'diary_' + c, 'day_' + day);
                return window.getDoc(ref).then(function (snap) {
                    var sv = (snap && snap.exists()) ? (snap.data() || {}) : {};
                    if (sv.husbandAns || sv.wifeAns || sv.cq || sv.sq) {    // 짝꿍이 방금 답했거나 바꿨다 — 받아 두고 그만
                        write(day, mergeDay(day, read(day), sv));
                        return { ok: false, why: (sv.husbandAns || sv.wifeAns) ? 'answered' : (sv.sq ? 'done' : 'custom'), by: sv.cqBy || '' };
                    }
                    return window.setDoc(ref, { sq: id, sqBy: me }, { merge: true })
                        .then(function () { return window.getDoc(ref); })
                        .then(function (s2) {
                            var v = (s2 && s2.exists()) ? (s2.data() || {}) : {};
                            if (v.sq !== id || v.sqBy !== me) {     // 같은 순간 짝꿍도 바꿨다 — 그 쪽은 짝꿍 것
                                write(day, mergeDay(day, read(day), v));
                                return { ok: false, why: 'done' };
                            }
                            return done();
                        });
                });
            });
            var late = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('offline')); }, 12000); });
            job = Promise.race([work, late]).then(null, function () { return { ok: false, why: 'offline' }; });
        }
        return job.then(function (r) {
            swapping = false;
            rerender(day, { force: true });
            return r;
        }, function () { swapping = false; return { ok: false, why: 'offline' }; });
    }
    function swapWhy(r) {
        var w = r && r.why;
        if (w === 'short') return '코인이 ' + (r.price - r.coins).toLocaleString('ko-KR') + '개 더 필요해요. 질문 하나에 답하면 100코인이에요';
        if (w === 'answered') return '누가 먼저 답한 질문은 바꿀 수 없어요';
        if (w === 'done') return '이 질문은 이미 한 번 바꿨어요';
        if (w === 'custom') return (r.by === 'husband' || r.by === 'wife' ? word(r.by + 'Ans') + ig(word(r.by + 'Ans')) : '엄마 · 아빠가') + ' 고른 질문은 바꿀 수 없어요';
        if (w === 'special') return (r.label ? r.label + ' 질문은' : '이 날의 질문은') + ' 그날만 오는 질문이라 바꿀 수 없어요';
        if (w === 'offline') return '연결이 안 돼서 바꾸지 못했어요. 코인은 그대로예요';
        if (w === 'norole') return '엄마 · 아빠만 바꿀 수 있어요';
        return '바꾸지 못했어요. 잠시 뒤 다시 해 주세요';
    }
    /* 문답 화면은 qaConfirm, 앱 본체(홈 창)는 showConfirm — 둘 다 우리 화면으로 묻는다 */
    function confirmBox(title, sub, ok, fn) {
        if (typeof window.qaConfirm === 'function') return window.qaConfirm(title, sub, ok, fn);
        if (typeof window.showConfirm === 'function') return window.showConfirm('<b>' + title + '</b>\n<span style="font-weight:600; font-size:13px; color:#8A7F76; line-height:1.6;">' + sub + '</span>', fn, '🔄', ok);
        fn();
    }

    /* ============================================================
       그리기 — 질문 아래 몸통 (홈 창과 문답 화면이 같이 쓴다)
       ============================================================ */
    var CSS = '' +
        '.qa-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;}' +
        '.qa-h{font-family:' + T.SERIF + ';font-size:17px;font-weight:700;color:' + T.INK + ';letter-spacing:-0.3px;}' +
        '.qa-meta{font-size:12px;font-weight:600;color:' + T.SUB + ';letter-spacing:-0.2px;}' +
        /* ⚠️ 질문이 두세 줄로 넘치면 마지막 줄에 '들어요?' · '생각 하나는?' 처럼 한 마디만 떨어졌다.
              줄 길이를 고르게 나눈다 (text-wrap:balance — 못 알아듣는 폰은 예전처럼 그린다) */
        '.qa-q{font-family:' + T.SERIF + ';font-size:19px;font-weight:700;color:' + T.INK + ';line-height:1.62;' +
            'word-break:keep-all;overflow-wrap:break-word;letter-spacing:-0.3px;text-wrap:balance;}' +
        '.qa-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px;}' +
        '.qa-pill{font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;line-height:1.3;' +
            'border:1px dashed ' + T.DASH + ';color:' + T.MUTE + ';}' +
        '.qa-pill.on{border:1px solid ' + T.TINT + ';background:' + T.TINT + ';color:' + T.INK + ';}' +
        '.qa-note{font-size:12.5px;font-weight:600;color:' + T.SUB + ';line-height:1.65;word-break:keep-all;margin:12px 0 10px;}' +
        '.qa-tag{display:inline-block;margin-top:12px;padding:6px 11px;border-radius:10px;background:' + T.TINT + ';' +
            'color:' + T.SUB + ';font-size:12px;font-weight:700;line-height:1.5;word-break:keep-all;}' +
        '.qa-area{display:block;width:100%;box-sizing:border-box;min-height:150px;margin:0;padding:15px 16px;' +
            'border:1px solid ' + T.LINE + ';border-radius:16px;background:#FFF;color:' + T.INK + ';' +
            'font-size:15.5px;font-weight:500;line-height:1.75;font-family:inherit;resize:none;outline:none;' +
            '-webkit-appearance:none;appearance:none;box-shadow:none;}' +
        '.qa-area::placeholder{color:#C4B9AE;}' +
        '.qa-area:focus{border-color:#CBBBA6;}' +
        '.qa-btn{display:block;width:100%;box-sizing:border-box;margin:14px 0 0;padding:15px;border-radius:14px;border:none;' +
            'font-family:inherit;font-size:15px;font-weight:700;letter-spacing:-0.2px;text-align:center;cursor:pointer;' +
            '-webkit-tap-highlight-color:transparent;}' +
        '.qa-btn.solid{background:' + T.INK + ';color:#FFFDF9;}' +
        '.qa-btn.line{background:' + T.PAPER + ';color:' + T.INK + ';border:1px solid ' + T.LINE + ';}' +
        '.qa-btn[disabled]{opacity:.55;cursor:default;}' +
        '.qa-box{margin-top:10px;padding:15px 16px 14px;border-radius:16px;background:' + T.BOX + ';border:1px solid ' + T.LINE + ';text-align:left;}' +
        '.qa-who{font-size:12px;font-weight:600;color:' + T.SUB + ';margin-bottom:7px;}' +
        '.qa-text{font-size:15px;font-weight:500;color:' + T.INK + ';line-height:1.75;white-space:pre-wrap;' +
            'word-break:keep-all;overflow-wrap:anywhere;}' +
        '.qa-box.wait{background:transparent;border:1px dashed ' + T.DASH + ';}' +
        '.qa-box.wait .qa-text{color:' + T.MUTE + ';}' +
        '.qa-chip{display:inline-block;margin-top:12px;padding:9px 14px;border-radius:999px;border:none;font-family:inherit;' +
            'font-size:13px;font-weight:700;cursor:pointer;background:' + T.INK + ';color:#FFFDF9;-webkit-tap-highlight-color:transparent;}' +
        '.qa-chip.done{background:' + T.TINT + ';color:' + T.MUTE + ';cursor:default;}' +
        '.qa-chip.kakao{background:#FEE500;color:#3B322C;}' +
        '.qa-echo{margin-top:12px;padding:16px 16px 4px;border-radius:16px;border:1px dashed ' + T.DASH + ';text-align:left;}' +
        '.qa-echo-h{font-size:12px;font-weight:700;color:' + T.GOLD + ';margin-bottom:10px;}' +
        '.qa-echo .qa-who{margin-bottom:4px;}' +
        '.qa-echo .qa-text{font-size:14.5px;margin-bottom:12px;}' +
        '.qa-gold{margin-top:16px;text-align:center;font-size:12.5px;font-weight:700;color:' + T.GOLD + ';line-height:1.6;word-break:keep-all;}' +
        '.qa-link{display:block;width:100%;margin:6px 0 0;padding:12px;background:none;border:none;font-family:inherit;' +
            'font-size:13.5px;font-weight:700;color:' + T.SUB + ';text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
        '.qa-link + .qa-btn{margin-top:2px;}' +
        '.qa-say{margin:6px 4px 0 14px;padding:9px 12px;border-left:2px solid ' + T.DASH + ';font-size:14px;font-weight:500;color:' + T.INK + ';line-height:1.6;word-break:keep-all;overflow-wrap:anywhere;text-align:left;}' +
        '.qa-say-w{display:block;font-size:11.5px;font-weight:700;color:' + T.GOLD + ';margin-bottom:2px;}' +
        '.qa-say-e{margin-left:8px;padding:0;border:none;background:none;font-family:inherit;font-size:12px;font-weight:700;color:' + T.SUB + ';text-decoration:underline;cursor:pointer;}' +
        '.qa-sayf{display:flex;gap:8px;margin:8px 0 0 14px;}' +
        '.qa-sayi{flex:1;min-width:0;box-sizing:border-box;padding:11px 13px;border:1px solid ' + T.LINE + ';border-radius:12px;background:#FFF;color:' + T.INK + ';font-family:inherit;font-size:14.5px;outline:none;-webkit-appearance:none;}' +
        '.qa-sayi::placeholder{color:#C4B9AE;}' +
        '.qa-sayb{flex-shrink:0;padding:0 15px;border-radius:12px;border:none;background:' + T.TINT + ';color:' + T.INK + ';font-family:inherit;font-size:13.5px;font-weight:700;cursor:pointer;}' +
        '.qa-reveal{animation:qaReveal 1.1s cubic-bezier(.2,.7,.2,1) both;}' +
        '@keyframes qaReveal{0%{filter:blur(9px);opacity:.35;transform:translateY(4px);}100%{filter:blur(0);opacity:1;transform:none;}}' +
        '@media (prefers-reduced-motion:reduce){.qa-reveal{animation:none;}}';

    function injectCSS() {
        if (document.getElementById('qa-core-css')) return;
        var s = document.createElement('style');
        s.id = 'qa-core-css';
        s.textContent = CSS;
        (document.head || document.documentElement).appendChild(s);
    }

    function pill(on, label) {
        return '<span class="qa-pill' + (on ? ' on' : '') + '">' + (on ? '✓ ' : '') + label + '</span>';
    }
    function fmtDate(iso) {
        var t = Date.parse(iso || '');
        if (isNaN(t)) return '';
        var d = new Date(t);
        return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    }
    /* 답한 때 — '12월 28일 밤 11시 40분' (빌드 314: 날짜만 있었다. 새벽 두 시에 쓴 답은 그 시각도 이야기다)
       책 · 내보내기의 날짜(fmtDate)는 그대로 둔다 */
    function fmtWhen(iso) {
        var t = Date.parse(iso || '');
        if (isNaN(t)) return '';
        var d = new Date(t), h = d.getHours(), m = d.getMinutes();
        var part = h < 6 ? '새벽' : h < 10 ? '아침' : h < 17 ? '낮' : h < 21 ? '저녁' : '밤';
        return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + part + ' ' + (h % 12 || 12) + '시' + (m ? ' ' + m + '분' : '');
    }
    function box(d, k, cls) {
        var when = fmtWhen(d[atOf(k)]);
        return '<div class="qa-box' + (cls ? ' ' + cls : '') + '">' +
            '<div class="qa-who">' + word(k) + (when ? ' · ' + when : '') + '</div>' +
            '<div class="qa-text user-text">' + esc(d[k]) + '</div></div>';
    }
    /* ⚠️ '1번째 질문' 은 틀린 말이다. 하나일 때만 '첫 번째' (홈 카드 · 책장 · 문답 화면이 같이 쓴다) */
    function nth(n) { return Number(n) === 1 ? '첫 번째' : n + '번째'; }
    /* 특별한 날의 질문이면 ' · 백일', 엄마나 아빠가 고른 질문이면 ' · 엄마의 질문' 같은 금빛 꼬리
       (홈 카드 · 문답 화면 · 책 쪽이 같이 쓴다) */
    /* '개월|9' · 'ms|…' 같은 이름표를 '생후 9개월' · '처음 해낸 날' 로 (data.js · 빌드 313) */
    function spName(l) { return (l && typeof window.diarySpecialName === 'function') ? window.diarySpecialName(l) : l; }
    function spTag(day) {
        var c = (typeof window.diaryCustomOf === 'function') ? window.diaryCustomOf(day) : null;
        var l = c ? (c.by ? word(c.by + 'Ans') + '의 질문' : '고른 질문')
                  : spName((typeof window.diarySpecialOf === 'function') ? window.diarySpecialOf(day) : '');
        return l ? ' · <span style="color:' + T.GOLD + '; font-weight:800;">' + esc(l) + '</span>' : '';
    }

    function echoHTML(before) {
        var p = read(before);
        if (!(p.husbandAns && p.wifeAns)) return '';
        return '<div class="qa-echo"><div class="qa-echo-h">' + nth(before) + ' 질문 · 같은 질문, 그때의 우리</div>' +
            '<div class="qa-who">엄마</div><div class="qa-text user-text">' + esc(p.wifeAns) + '</div>' +
            '<div class="qa-who">아빠</div><div class="qa-text user-text">' + esc(p.husbandAns) + '</div></div>';
    }
    function waitBox(day, yk) {
        var you = word(yk), h = '<div class="qa-box wait" id="qa-wait"><div class="qa-who">' + you + '</div>';
        var ps = partnerState() || (partnerWrote() ? 'yes' : '');
        if (!code()) {
            h += '<div class="qa-text">짝꿍과 연결하면 여기에 ' + you + '의 답이 와요</div>';
        } else if (ps === 'no') {
            /* 빌드 317 — 이 질문을 실은 카톡 초대장을 바로 연다 (설명 창을 한 번 더 거치지 않는다).
               받은 폰은 들어오자마자 이 질문이 열린다 (partnercard.js). '가족방' 은 앱 안에서만 쓰는 말이라 뺐다 */
            h += '<div class="qa-text">' + you + '는 아직 배냇함에 없어요. 이 질문을 실어 초대장을 보낼게요</div>' +
                 '<button type="button" class="qa-chip kakao" onclick="QA.__invite(' + Number(day) + ')">카톡으로 ' + you + ' 부르기</button>';
        } else {
            var done = localStorage.getItem(K.nudge) === today();
            h += '<div class="qa-text">' + you + '의 답을 기다려요</div>' +
                (done ? '<span class="qa-chip done">오늘은 살짝 알렸어요</span>'
                      : '<button type="button" class="qa-chip" onclick="QA.__nudge(' + day + ', this)">💌 ' + you + '에게 살짝 알리기</button>');
        }
        return h + '</div>';
    }

    var edit = {};
    function notePart(day, d, mk, editing) {
        var yk = otherKey(mk), n;
        if (editing) n = '고친 답은 바로 ' + word(yk) + '에게도 보여요.';
        else if (!code()) n = '짝꿍과 연결하면 서로의 답이 열려요. 지금 쓴 답은 이 폰에 먼저 남아요.';
        else if (d[yk]) n = word(yk) + '는 벌써 답했어요. 내 답을 쓰면 서로의 답이 열려요.';
        else n = '둘 다 쓰면 서로의 답이 열려요.';
        return '<div class="qa-note" id="qa-note">' + n + '</div>';
    }
    function pillsPart(d) {
        return '<div class="qa-pills" id="qa-pills">' + pill(!!d.wifeAns, '엄마') + pill(!!d.husbandAns, '아빠') + '</div>';
    }

    /* o.pills: 누가 답했는지 표시 (홈 창에선 뒤 카드에 이미 있어서 뺀다)
       o.reveal: 방금 열렸다 — 짝꿍 답이 흐림에서 또렷해진다 */
    function bodyHTML(day, o) {
        o = o || {};
        day = Number(day);
        var mk = myKey();
        if (!mk) return '';
        var yk = otherKey(mk), d = read(day), mine = d[mk], yours = d[yk];
        var editing = !!edit[day] && !!mine;
        var before = echoDay(day);
        var h = o.pills === false ? '' : pillsPart(d);

        if (!mine || editing) {
            if (before && !editing) h += '<div class="qa-tag">' + nth(before) + ' 질문과 같은 질문이에요 · 답을 쓰면 그때 우리가 보여요</div>';
            h += notePart(day, d, mk, editing);
            h += '<textarea class="qa-area" id="qa-area" maxlength="1000" placeholder="생각나는 대로 적어 주세요" ' +
                 'oninput="QA.__draft(' + day + ', this.value)">' + esc(getDraft(day) || (editing ? mine : '')) + '</textarea>';
            h += '<button type="button" class="qa-btn solid" id="qa-save" onclick="QA.__save(' + day + ')">' + (editing ? '고친 답 저장' : '저장') + '</button>';
            if (editing) h += '<button type="button" class="qa-link" onclick="QA.__cancel(' + day + ')">그만 고치기</button>';
            /* 코인이 있을 때만 — 쓸 수 없는 단추는 걸리적거리기만 한다 (어디에 쓰는지는 '책 꾸미기' 에 적혀 있다) */
            else if (swapState(day).ok) h += '<button type="button" class="qa-link" id="qa-swap" onclick="QA.__swap(' + day + ')">다른 질문으로 바꾸기 · ' + SWAP_PRICE + '코인</button>';
            return h;
        }

        if (yours) {
            /* 엄마 · 아빠 순서는 어디서나 같다 (책 · 미리보기 · 열 달의 문답) */
            /* 답 아래에 한마디 — 짝꿍 답 아래엔 내가 쓰는 칸, 내 답 아래엔 짝꿍이 남긴 말 */
            ['wifeAns', 'husbandAns'].forEach(function (k) {
                h += box(d, k, o.reveal && yk === k ? 'qa-reveal' : '') + (k === yk ? sayPart(day, d, mk) : saidPart(d, k));
            });
            if (before) h += echoHTML(before);
            var pg = pageOf(day);
            if (pg) h += '<div class="qa-gold">' + (o.reveal ? '💌 서로의 답이 열렸어요 · ' : '') +
                         '「' + pg.title + '」의 ' + pg.page + '쪽이 됐어요</div>';
            h += '<button type="button" class="qa-link" onclick="QA.__edit(' + day + ')">내 답 고치기</button>' +
                 '<button type="button" class="qa-btn line" onclick="QA.__next(' + day + ')">다음 질문 쓰기</button>';
            return h;
        }

        h += box(d, mk) + waitBox(day, yk);
        if (before) h += echoHTML(before);       // 내 답을 쓴 뒤에만 보인다 (먼저 보면 따라 쓰게 된다)
        h += '<button type="button" class="qa-link" onclick="QA.__edit(' + day + ')">내 답 고치기</button>' +
             '<button type="button" class="qa-btn line" onclick="QA.__next(' + day + ')">다음 질문 먼저 쓰기</button>';
        return h;
    }

    /* ---------- 누르기 ---------- */
    var host = null, saving = false;
    function rerender(day, o) { if (host && typeof host.render === 'function') host.render(Number(day), o || {}); }
    function focusArea() {
        setTimeout(function () {
            var a = document.getElementById('qa-area');
            if (!a) return;
            try { a.focus(); a.setSelectionRange(a.value.length, a.value.length); } catch (e) {}
        }, 60);
    }

    var QA = {
        __v: 1, T: T, K: K, MAX_DAY: MAX_DAY, PER_BOOK: PER_BOOK,
        css: injectCSS, esc: esc, ig: ig, fmtDate: fmtDate, today: today,
        role: role, myKey: myKey, otherKey: otherKey, atOf: atOf, word: word, linked: function () { return !!code(); },
        read: read, write: write, scan: scan, bust: bust, mergeDay: mergeDay,
        question: question, echoDay: echoDay, bookTitle: bookTitle, pageOf: pageOf, bookNow: bookNow, nth: nth, spTag: spTag,
        isPending: isPending, markPending: markPending, pull: pull, flush: flush, save: save,
        coins: coins, isSeen: isSeen, markSeen: markSeen, recentOpen: recentOpen,
        nudge: nudge, checkPartner: checkPartner, partnerState: partnerState,
        say: say, ASK_PRICE: ASK_PRICE, askState: askState, sendQuestion: sendQuestion, cleanQuestion: cleanQ,
        SWAP_PRICE: SWAP_PRICE, swapState: swapState, swapQuestion: swapQuestion, swapWhy: swapWhy,
        bookPull: bookPull, bookChanged: bookChanged, bookPush: bookPushSoon,
        todayState: todayState, mergeToday: mergeToday, todaySync: todaySync,
        bodyHTML: bodyHTML, pillsHTML: pillsPart,
        editing: function (day) { return !!edit[day]; },
        setHost: function (h) { host = h; }
    };

    QA.__draft = function (day, v) { setDraft(day, v); };
    QA.__swap = function (day) {
        day = Number(day);
        var st = swapState(day);
        if (!st.ok) { toast(swapWhy(st)); return; }
        var you = word(otherKey(myKey()));
        confirmBox('다른 질문으로 바꿀까요?',
            '지금 질문: 「' + esc(question(day)) + '」<br>' + SWAP_PRICE + '코인을 써요. 남는 코인은 ' + (st.coins - SWAP_PRICE).toLocaleString('ko-KR') + '개예요.' +
            (code() ? '<br>' + you + '에게도 바뀐 질문이 보여요.' : '') + '<br>한 질문은 한 번만 바꿀 수 있어요.',
            '바꾸기', function () {
                var b = document.getElementById('qa-swap');
                if (b) { b.disabled = true; b.textContent = '바꾸는 중…'; }
                swapQuestion(day).then(function (r) {
                    if (r && r.ok) { toast('질문을 바꿨어요 · 남은 코인 ' + r.coins.toLocaleString('ko-KR')); return; }
                    toast(swapWhy(r));
                });
            });
    };
    QA.__edit = function (day) { edit[day] = true; setDraft(day, ''); rerender(day, { force: true }); focusArea(); };
    QA.__cancel = function (day) { edit[day] = false; setDraft(day, ''); rerender(day, { force: true }); };
    QA.__next = function (day) {
        edit[day] = false;
        if (host && typeof host.next === 'function') host.next(Number(day) + 1);
    };
    QA.__sayEdit = function (day) { sayEdit[day] = true; rerender(day, { force: true }); setTimeout(function () { var i = document.getElementById('qa-say-in'); if (i) i.focus(); }, 60); };
    QA.__say = function (day) {
        var i = document.getElementById('qa-say-in'), t = ((i && i.value) || '').trim();
        if (!t) { toast('한 줄만 적어도 괜찮아요'); if (i) i.focus(); return; }
        say(day, t).then(function (r) {
            if (!r.ok) { toast('남기지 못했어요. 다시 해 주세요'); return; }
            sayEdit[day] = false; rerender(day, { force: true });
            toast(r.first ? '한마디를 남겼어요' : '고쳤어요');
        });
    };
    QA.__nudge = function (day, el) {
        if (el) { el.disabled = true; el.textContent = '보내는 중…'; }
        nudge(day).then(function () { rerender(day, { force: true }); });
    };
    QA.__invite = function (day) {
        /* 빌드 317 — 기다리는 칸에서 부르면 이 질문을 실은 카톡 초대장을 바로 연다 (홈 · script.js 가 있을 때) */
        if (day >= 1 && typeof window.sendKakaoInvite === 'function' && code()) {
            window.sendKakaoInvite('master', undefined, Number(day));
            setTimeout(function () { if (typeof window.refreshPartnerCard === 'function') window.refreshPartnerCard(); }, 600);
            return;
        }
        var sheet = document.getElementById('invite-bottom-sheet');
        if (sheet) {
            if (typeof window.closeQaSheet === 'function') window.closeQaSheet();
            var nm = document.getElementById('invite-baby-name');
            if (nm) nm.innerText = localStorage.getItem('tosil_babyName') || '우리 아기';
            sheet.style.display = 'flex';
            return;
        }
        location.href = 'index.html?go=invite';
    };
    QA.__save = function (day) {
        var ta = document.getElementById('qa-area'), t = ((ta && ta.value) || '').trim();
        if (!t) { toast('한 줄만 적어도 괜찮아요'); if (ta) ta.focus(); return; }
        if (saving) return;
        saving = true;
        var btn = document.getElementById('qa-save');
        var label = btn ? btn.textContent : '저장';
        if (btn) { btn.disabled = true; btn.textContent = '저장하는 중…'; }
        save(day, t).then(function (r) {
            saving = false;
            edit[day] = false;
            var opened = r.complete && !r.wasComplete;
            if (opened) markSeen(day);
            if (opened) window.__qaRevealAt = Date.now();   // 별점 창(review.js) — 짝꿍 답을 보고 창을 닫을 때 묻는다
            rerender(day, { reveal: opened, force: true, saved: r });
            if (r.editing) toast('고쳤어요');
            else if (opened) toast('서로의 답이 열렸어요' + (r.coin ? ' · 100코인이 쌓였어요' : ''));
            else toast(r.coin ? '남겼어요 · 100코인이 쌓였어요' : '남겼어요');
            if (r.queued) setTimeout(function () { toast('연결되면 짝꿍에게 바로 보낼게요'); }, 2800);
        }, function () {
            saving = false;
            if (btn) { btn.disabled = false; btn.textContent = label; }
            toast('저장하지 못했어요. 다시 눌러 주세요');
        });
    };

    window.QA = QA;
    injectCSS();

    /* 점검용 */
    window.qaDebug = function () {
        var st = scan();
        console.log('내 역할:', role() || '(없음)', '· 가족 코드:', code() || '(없음)');
        console.log('둘 다 쓴 날:', st.done.length, '· 한 사람만:', st.alone.length, '· 내가 안 쓴 첫 질문:', st.firstMine);
        console.log('못 올린 날:', pendingDays(), '· 코인:', coins(), '· 오늘 재촉:', localStorage.getItem(K.nudge) === today());
        console.log('짝꿍:', partnerState() || '모름');
        return st;
    };
})();
