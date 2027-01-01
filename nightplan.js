/* ============================================================
   배냇함 — 밤 교대 (nightplan.js · 빌드 355)

   밤을 나눠서 보는 집이 많다 — '3시까지 아빠, 그 뒤 엄마'.
   빌드 351 '쉬는 중' 으로 알림을 한쪽 폰으로 몰 수는 있었는데, 자기 전에 손으로 바꾸고
   새벽에 또 바꿔야 했다. 새벽 3시에 폰을 켜서 바꾸는 사람은 없다. 그래서 둘 다 깨거나, 둘 다 못 들었다.

   이제 한 번 정해 두면 매일 밤 그대로
     밤 9시 ~ 새벽 2시 아빠 · 새벽 2시 ~ 아침 7시 엄마   (누가 먼저 · 바꾸는 시각 · 시작 · 끝)
     → 그 시간엔 맘마 · 기저귀 · 졸릴 때 알림이 차례인 사람 폰으로만 간다 (서버 careTargets · planOffRole)
     → 두 폰 홈 '아기랑 있어요' 스위치 밑 한 줄
          저녁 6시 ~ 시작 전   오늘 밤 · 새벽 2시까지 아빠, 그 뒤 엄마
          먼저 보는 동안        지금 아빠 차례 · 새벽 2시부터 내 차례   (아빠 폰: 지금 내 차례 · 새벽 2시부터 엄마 차례)
          나중에 보는 동안      지금 내 차례 · 아침 7시까지
          낮                    (없음 — 홈을 길게 하지 않는다)
     → 정하거나 끄면 짝꿍 폰에 알림
   정하지 않은 집은 저녁 7시 ~ 새벽 1시에 스위치 밑 한 줄로 권한다 (351 '먼저 자는 사람은 쉬는 중으로…' 자리).
   닫으면 두 주 동안 안 권한다. 그 사이엔 '쉬는 중' 카드의 한 줄로 찾아올 수 있다.

   저장
     duty_<가족코드>/status  .plan · .who   — 두 폰이 같이 본다 (duty.js 가 듣는 문서 · 'baenaet:duty' 로 넘겨받는다)
     reminders/<가족코드>    .plan · .who   — 서버가 알림 보낼 폰을 고를 때 본다
     plan = { on, first: 'mom'|'dad', second, from, split, to (자정부터 분 · 폰 시각 = 한국 시각), by, at }
     who  = { uid: 'mom'|'dad' } — 폰마다 제 역할을 한 번 적는다. 서버는 역할로 폰을 가른다 (한 사람이 폰 두 대여도 된다)
     reminders 쪽은 duty 쪽을 따라 적는다 — 둘 중 하나가 실패해도 다음에 연 폰이 맞춘다
   ⚠️ 짝꿍 폰이 이 버전으로 한 번도 안 열렸으면 서버가 그 폰의 역할을 모른다 — 그 폰엔 알림이 그대로 간다. 줄에 그렇게 적는다.
   ⚠️ 혼자 쓰는 집 · 할머니 · 시터 폰에는 없다 (duty.js 스위치가 안 뜬다 · 역할이 엄마 · 아빠가 아니다).
   index.html 에서 duty.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__nightPlanOn) return;
    window.__nightPlanOn = true;

    var INK = '#4A413C', SUB = '#8A7F76', PURPLE = '#7F77DD', DEEP = '#5B53B8';
    var K = { plan: 'tosil_nightplan', who: 'tosil_nightplan_who', mirror: 'tosil_nightplan_mirror',
              reg: 'tosil_nightplan_reg', nope: 'tosil_nightplan_nope' };
    var DAY = 86400000;
    var FROMS = [20, 21, 22, 23], SPLITS = [0, 1, 2, 3, 4], TOS = [6, 7, 8];

    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    function json(k) { try { var v = JSON.parse(get(k) || 'null'); return (v && typeof v === 'object') ? v : null; } catch (e) { return null; } }
    function toast(m) { if (typeof window.showToast === 'function') window.showToast(m); }
    function role() { var r = get('user_role'); return (r === 'mom' || r === 'dad') ? r : ''; }
    function other(r) { return r === 'mom' ? 'dad' : 'mom'; }
    function word(r) { return r === 'dad' ? '아빠' : '엄마'; }
    function code() { return get('family_sync_code'); }
    function myUid() { return (window.auth && window.auth.currentUser && window.auth.currentUser.uid) || get('firebase_uid'); }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    function inSpan(m, a, b) { return a <= b ? (m >= a && m < b) : (m >= a || m < b); }
    function isMin(x) { return typeof x === 'number' && x % 1 === 0 && x >= 0 && x < 1440; }

    /* 서버 planOffRole 과 같은 셈 — 이상한 계획은 없는 것으로 */
    function valid(p) {
        if (!p || p.on !== true) return false;
        if ((p.first !== 'mom' && p.first !== 'dad') || p.second !== other(p.first)) return false;
        return isMin(p.from) && isMin(p.split) && isMin(p.to) && p.from !== p.to && p.split !== p.from && inSpan(p.split, p.from, p.to);
    }
    function plan() { var p = json(K.plan); return valid(p) ? p : null; }
    /* 지금 누구 차례인가 — 'first' | 'second' | null (계획 밖) */
    function phase(p, m) {
        if (!p) return null;
        if (inSpan(m, p.from, p.split)) return 'first';
        if (inSpan(m, p.split, p.to)) return 'second';
        return null;
    }
    window.nightPlanNow = function () {
        var p = plan(), ph = phase(p, nowMin());
        if (!ph) return null;
        return { on: ph === 'first' ? p.first : p.second, off: ph === 'first' ? p.second : p.first, until: ph === 'first' ? p.split : p.to };
    };
    function registered(r) {
        var w = json(K.who) || {};
        return Object.keys(w).some(function (u) { return w[u] === r; });
    }

    /* '밤 9시' · '자정' · '새벽 2시' · '아침 7시' */
    function tword(min) {
        var h = Math.floor(min / 60), mi = min % 60, t;
        if (h === 0 && !mi) return '자정';
        if (h < 6) t = '새벽 ' + (h || 12) + '시';
        else if (h < 12) t = '아침 ' + h + '시';
        else if (h === 12) t = '낮 12시';
        else if (h < 18) t = '오후 ' + (h - 12) + '시';
        else if (h < 21) t = '저녁 ' + (h - 12) + '시';
        else t = '밤 ' + (h - 12) + '시';
        return t + (mi ? ' ' + mi + '분' : '');
    }
    function summary(p) {
        return tword(p.from) + ' ~ ' + tword(p.split) + ' ' + word(p.first) + ', ' + tword(p.split) + ' ~ ' + tword(p.to) + ' ' + word(p.second);
    }

    /* ---------- 스위치 밑 한 줄 (duty.js segHTML 이 부른다) ---------- */
    function css() {
        if (document.getElementById('np-css')) return;
        var s = document.createElement('style');
        s.id = 'np-css';
        s.textContent =
            /* ⚠️ 351 힌트(12px 두 줄 · 36px) 자리만 쓴다 — 빌드 345 '지금 꿈이가 첫 화면 안에'. 단추 대신 글자 단추 (검은 단추가 줄을 55px 로 키웠다) */
            '.np-line{display:flex;align-items:center;gap:8px;margin:-6px 0 14px;padding:5px 10px 5px 12px;border-radius:12px;' +
                'background:var(--bg-card);border:1px solid var(--border);box-sizing:border-box;}' +
            '.np-line.np-now{border-color:rgba(127,119,221,0.45);background:rgb(247,246,253);}' +
            '.np-txt{flex:1;min-width:0;}' +
            '.np-t{font-size:12.5px;font-weight:800;color:' + INK + ';line-height:1.45;word-break:keep-all;}' +
            '.np-now .np-t{color:' + DEEP + ';}' +
            '.np-s{font-size:11.5px;font-weight:700;color:' + SUB + ';line-height:1.45;margin-top:1px;word-break:keep-all;}' +
            '.np-go{flex-shrink:0;font-size:12.5px;font-weight:900;color:' + DEEP + ';cursor:pointer;white-space:nowrap;padding:2px 0;}' +
            '.np-edit{flex-shrink:0;font-size:12px;font-weight:800;color:' + SUB + ';cursor:pointer;white-space:nowrap;padding:2px 0;}' +
            '.np-x{flex-shrink:0;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;color:#B5A99E;cursor:pointer;}' +
            /* 창 */
            '.np-lab{font-size:13px;font-weight:800;color:' + SUB + ';margin:18px 0 8px;}' +
            '.np-row{display:grid;gap:6px;}' +
            '.np-chip{text-align:center;padding:12px 0;border-radius:12px;border:1px solid var(--border);background:var(--bg-card);' +
                'font-size:14px;font-weight:800;color:' + INK + ';cursor:pointer;white-space:nowrap;}' +
            '.np-chip.on{border-color:' + PURPLE + ';background:rgb(242,240,252);color:' + DEEP + ';}' +
            '.np-bar{display:flex;height:10px;border-radius:5px;overflow:hidden;margin:20px 0 10px;}' +
            '.np-bar i{display:block;height:100%;}' +
            '.np-plan{font-size:13.5px;font-weight:700;color:' + INK + ';line-height:1.9;}' +
            '.np-plan b{display:inline-block;min-width:34px;font-weight:900;}' +
            '.np-dot{display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:7px;vertical-align:1px;}';
        document.head.appendChild(s);
    }

    /* ⚠️ 한 줄로 (빌드 345 — '지금 꿈이' 가 첫 화면 안에 끝나야 한다 · 351 힌트 두 줄 자리만 쓴다).
          '알림은 아빠 폰으로만' 줄을 따로 달았더니 밤에 기록 단추가 탭바 밑으로 17px 밀렸다. '지금 아빠 차례' 가 그 말이다 */
    function lineHTML(p, ph, me) {
        var t, s = '', now = !!ph;
        if (!ph) {
            t = '오늘 밤 · ' + tword(p.split) + '까지 ' + word(p.first) + ', 그 뒤 ' + word(p.second);
        } else {
            var on = ph === 'first' ? p.first : p.second, off = other(on);
            if (ph === 'first') t = on === me ? '지금 내 차례 · ' + tword(p.split) + '부터 ' + word(off) + ' 차례'
                                              : '지금 ' + word(on) + ' 차례 · ' + tword(p.split) + '부터 내 차례';
            else t = on === me ? '지금 내 차례 · ' + tword(p.to) + '까지' : '지금 ' + word(on) + ' 차례 · ' + tword(p.to) + '까지';
        }
        /* 짝꿍 폰이 아직 이 버전으로 안 열렸다 — 서버가 그 폰의 역할을 모른다 */
        if (!registered(other(me))) s = word(other(me)) + ' 폰에서 배냇함을 한 번 열어야 알림이 나뉘어요';
        return '<div class="np-line' + (now ? ' np-now' : '') + '" id="np-line">' +
            '<div class="np-txt"><div class="np-t">' + t + '</div>' + (s ? '<div class="np-s">' + s + '</div>' : '') + '</div>' +
            '<div class="np-edit" onclick="window.openNightPlan()">바꾸기 ›</div></div>';
    }
    function promptHTML() {
        return '<div class="np-line" id="np-line">' +
            '<div class="np-txt"><div class="np-t">밤 교대를 정해 두면 알림이 나뉘어요</div></div>' +
            '<div class="np-go" onclick="window.openNightPlan()">정하기 ›</div>' +
            '<div class="np-x" role="button" aria-label="닫기" onclick="window.__npNope()">×</div></div>';
    }
    function nope() { var t = Number(get(K.nope) || 0); return t > 0 && Date.now() - t < 14 * DAY; }

    window.nightPlanLine = function () {
        try {
            var me = role();
            if (helper() || !me) return '';
            css();
            var p = plan(), m = nowMin();
            if (p) {
                var ph = phase(p, m);
                if (!ph && !inSpan(m, 18 * 60, p.from)) return '';     // 낮 — 홈을 길게 하지 않는다
                return lineHTML(p, ph, me);
            }
            if (nope() || !inSpan(m, 19 * 60, 60)) return '';
            return promptHTML();
        } catch (e) { return ''; }
    };
    /* '쉬는 중' 카드 — 계획이 없으면 거기서도 찾아올 수 있게 */
    window.nightPlanRestLink = function () {
        if (helper() || !role() || plan()) return '';
        return ' <span onclick="window.openNightPlan()" style="color:' + DEEP + ';font-weight:800;cursor:pointer;white-space:nowrap;">매일 밤이면 교대 정하기 ›</span>';
    };
    window.__npNope = function () { set(K.nope, String(Date.now())); refresh(); };
    function refresh() { if (typeof window.refreshDuty === 'function') { try { window.refreshDuty(); } catch (e) {} } }

    /* ---------- 정하는 창 ---------- */
    var draft = null;
    function sheet(inner) {
        var w = document.getElementById('np-sheet');
        if (!w) {
            w = document.createElement('div');
            w.id = 'np-sheet';
            w.setAttribute('style', 'position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100006;background:rgba(43,36,30,0.5);' +
                'display:flex;align-items:flex-end;justify-content:center;');
            w.onclick = function (e) { if (e.target === w) closeSheet(); };
            document.body.appendChild(w);
        }
        w.innerHTML = '<div style="width:100%;max-width:480px;max-height:calc(100dvh - 40px);overflow-y:auto;background:var(--bg-card);' +
            'border-radius:24px 24px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom,0px));box-sizing:border-box;">' + inner + '</div>';
    }
    function closeSheet() { var s = document.getElementById('np-sheet'); if (s) s.remove(); }
    function chips(list, cur, key, label, cols) {
        return '<div class="np-row" style="grid-template-columns:repeat(' + cols + ',1fr);">' + list.map(function (v) {
            return '<div class="np-chip' + (v === cur ? ' on' : '') + '" onclick="window.__npPick(\'' + key + '\',' + (typeof v === 'number' ? v : '\'' + v + '\'') + ')">' + label(v) + '</div>';
        }).join('') + '</div>';
    }
    function draw() {
        var d = draft, p = { on: true, first: d.first, second: other(d.first), from: d.from, split: d.split, to: d.to };
        var d1 = (d.split - d.from + 1440) % 1440, d2 = (d.to - d.split + 1440) % 1440;
        var had = !!plan();
        sheet(
            '<div style="font-size:19px;font-weight:900;color:' + INK + ';">밤 교대</div>' +
            '<div style="font-size:13px;font-weight:600;color:' + SUB + ';margin-top:6px;line-height:1.6;word-break:keep-all;">' +
                '정해 두면 매일 밤 그 시간엔 맘마 · 기저귀 알림이 차례인 사람 폰으로만 가요. 두 폰 홈에도 지금 누구 차례인지 떠요.</div>' +
            '<div class="np-lab">먼저 보는 사람</div>' +
            chips(['mom', 'dad'], d.first, 'first', word, 2) +
            '<div class="np-lab">바꾸는 시각 · 새벽</div>' +
            chips(SPLITS.map(function (h) { return h * 60; }), d.split, 'split', function (v) { return v ? (v / 60) + '시' : '자정'; }, 5) +
            '<div class="np-lab">시작 · 저녁</div>' +
            chips(FROMS.map(function (h) { return h * 60; }), d.from, 'from', function (v) { return (v / 60 - 12) + '시'; }, 4) +
            '<div class="np-lab">끝 · 아침</div>' +
            chips(TOS.map(function (h) { return h * 60; }), d.to, 'to', function (v) { return (v / 60) + '시'; }, 3) +
            '<div class="np-bar"><i style="flex:' + d1 + ';background:' + PURPLE + ';"></i><i style="flex:' + d2 + ';background:#E3BE6A;"></i></div>' +
            '<div class="np-plan" id="np-preview">' +
                '<div><span class="np-dot" style="background:' + PURPLE + ';"></span><b>' + word(p.first) + '</b> ' + tword(p.from) + ' ~ ' + tword(p.split) + '</div>' +
                '<div><span class="np-dot" style="background:#E3BE6A;"></span><b>' + word(p.second) + '</b> ' + tword(p.split) + ' ~ ' + tword(p.to) + '</div>' +
            '</div>' +
            '<div onclick="window.__npSave()" style="margin-top:20px;text-align:center;padding:16px;border-radius:14px;background:' + INK + ';color:#FFF;' +
                'font-size:15.5px;font-weight:900;cursor:pointer;">' + (had ? '이대로 바꾸기' : '이대로 정하기') + '</div>' +
            (had ? '<div onclick="window.__npStop()" style="text-align:center;padding:14px 0 4px;font-size:13.5px;font-weight:800;color:' + SUB + ';cursor:pointer;">밤 교대 그만하기</div>'
                 : '<div style="text-align:center;padding:12px 0 0;font-size:12px;font-weight:700;color:#A3958A;">' + word(other(role())) + ' 폰에도 알려 드려요</div>')
        );
    }
    window.openNightPlan = function () {
        var me = role();
        if (!me) { toast('엄마 · 아빠 폰에서 정할 수 있어요'); return; }
        var p = plan();
        draft = p ? { first: p.first, from: p.from, split: p.split, to: p.to }
                  : { first: me, from: 21 * 60, split: 2 * 60, to: 7 * 60 };
        css();
        draw();
    };
    window.__npPick = function (k, v) { if (!draft) return; draft[k] = v; draw(); };

    /* ---------- 적기 ---------- */
    function canWrite() { return !!(code() && window.db && typeof window.setDoc === 'function' && typeof window.doc === 'function'); }
    function whoMine() { var w = {}, u = myUid(), r = role(); if (u && r) w[u] = r; return w; }
    function regStamp() { return [code(), myUid(), role()].join('|'); }
    function writePlan(p) {
        if (!canWrite()) return Promise.resolve(false);
        var c = code(), body = { plan: p, who: whoMine() };
        return Promise.all([
            window.setDoc(window.doc(window.db, 'duty_' + c, 'status'), body, { merge: true }),
            window.setDoc(window.doc(window.db, 'reminders', c), body, { merge: true })
        ]).then(function () {
            set(K.plan, JSON.stringify(p)); set(K.mirror, String(p.at)); set(K.reg, regStamp());
            var w = json(K.who) || {}, mine = whoMine(); Object.keys(mine).forEach(function (u) { w[u] = mine[u]; }); set(K.who, JSON.stringify(w));
            return true;
        }, function (e) { console.warn('[밤 교대] 저장 실패', e); return false; });
    }
    function notify(title, body) {
        var c = code();
        if (!c || !window.functions || typeof window.httpsCallable !== 'function') return Promise.resolve(false);
        return window.httpsCallable(window.functions, 'sendFamilyPush')({
            syncCode: c, excludeUid: myUid(),
            excludeToken: (typeof window.myPushToken === 'function') ? window.myPushToken() : '',
            title: title, body: body, link: 'index.html'
        }).then(function () { return true; }, function (e) { console.warn('[밤 교대] 알림 실패', e); return false; });
    }
    window.__npSave = function () {
        if (!draft) return;
        var me = role();
        var p = { on: true, first: draft.first, second: other(draft.first), from: draft.from, split: draft.split, to: draft.to, by: myUid(), at: Date.now() };
        if (!valid(p)) { toast('시각을 다시 골라 주세요'); return; }
        var had = !!plan();
        return writePlan(p).then(function (ok) {
            if (!ok) { toast('지금은 저장하지 못했어요. 연결을 확인해 주세요'); return; }
            closeSheet(); refresh();
            return notify('🌙 ' + word(me) + '가 밤 교대를 ' + (had ? '바꿨어요' : '정했어요'),
                          summary(p) + '. 그 시간엔 맘마 · 기저귀 알림이 차례인 사람 폰으로만 가요').then(function (sent) {
                toast('밤 교대를 ' + (had ? '바꿨어요' : '정했어요') + (sent ? '. ' + word(other(me)) + ' 폰에도 알렸어요' : ''));
            });
        });
    };
    window.__npStop = function () {
        var cur = plan(), me = role();
        if (!cur) { closeSheet(); return; }
        var p = { on: false, first: cur.first, second: cur.second, from: cur.from, split: cur.split, to: cur.to, by: myUid(), at: Date.now() };
        return writePlan(p).then(function (ok) {
            if (!ok) { toast('지금은 끄지 못했어요. 연결을 확인해 주세요'); return; }
            set(K.nope, String(Date.now()));          // 방금 껐는데 그날 저녁 '정해 두세요' 가 또 뜨지 않게
            closeSheet(); refresh();
            return notify('🌙 ' + word(me) + '가 밤 교대를 껐어요', '이제 맘마 · 기저귀 알림이 두 폰에 다 가요').then(function () {
                toast('밤 교대를 껐어요. 이제 알림이 두 폰에 다 가요');
            });
        });
    };

    /* ---------- 폰마다 제 역할 · 서버 쪽 맞추기 ---------- */
    function register(tries) {
        var c = code(), u = myUid(), r = role();
        if (!c || !u || !r || helper() || get(K.reg) === regStamp()) return;
        if (!canWrite() || !(window.auth && window.auth.currentUser)) {
            if ((tries || 0) < 10) setTimeout(function () { register((tries || 0) + 1); }, 3000);
            return;
        }
        var body = { who: whoMine() };
        Promise.all([
            window.setDoc(window.doc(window.db, 'reminders', c), body, { merge: true }),
            window.setDoc(window.doc(window.db, 'duty_' + c, 'status'), body, { merge: true })
        ]).then(function () { set(K.reg, regStamp()); }, function (e) { console.warn('[밤 교대] 역할 적기 실패', e); });
    }
    /* 두 폰이 같이 보는 문서에 계획이 있는데 서버 쪽(reminders)에 아직 안 적혔으면 적는다 (어느 폰이든 · 같은 값이라 겹쳐도 된다) */
    function mirror(p) {
        if (!p || !p.at || String(p.at) === get(K.mirror) || !canWrite() || !(window.auth && window.auth.currentUser)) return;
        window.setDoc(window.doc(window.db, 'reminders', code()), { plan: p }, { merge: true })
            .then(function () { set(K.mirror, String(p.at)); }, function () {});
    }
    window.addEventListener('baenaet:duty', function (ev) {
        var d = (ev && ev.detail) || {}, changed = false;
        if (d.plan && typeof d.plan === 'object') {
            var s = JSON.stringify(d.plan);
            if (s !== get(K.plan)) { set(K.plan, s); changed = true; }
            mirror(d.plan);
        }
        if (d.who && typeof d.who === 'object') {
            var w = JSON.stringify(d.who);
            if (w !== get(K.who)) { set(K.who, w); changed = true; }
        }
        if (changed) refresh();
    });

    /* 시각이 바뀌면 줄도 (저녁 → 밤 → 새벽 · 아기랑 있어요 상태는 duty.js 가 1분마다 다시 그리지 않는다) */
    var last = null;
    function tick() {
        var html = window.nightPlanLine();
        if (last !== null && html !== last) refresh();
        last = html;
    }
    function boot() {
        setTimeout(function () { register(0); }, 5000);
        setTimeout(tick, 2000);
        setInterval(function () { if (!document.hidden) tick(); }, 60000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
