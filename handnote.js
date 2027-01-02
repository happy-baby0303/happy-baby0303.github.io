/* ============================================================
   배냇함 — 넘겨줄 말 (handnote.js) · 빌드 348

   교대할 때 기록에 안 남는 것 — 유산균을 먹였는지, 낮잠이 짧았는지, 곧 먹을 때인지 — 는 입으로 전했다.
   나가면서 바쁘거나, 막 들어온 짝꿍이 정신없으면 그대로 빠졌다. 기록판(맘마 · 기저귀 · 잠)은 짝꿍 폰에도 뜨지만
   '그래서 다음에 뭘 해야 하는지' 는 기록판에 없다.
   이제 '밖에 있어요' 카드(duty.js)에서 한 번 눌러 남기면, 아기 곁에 있는 짝꿍 폰 홈 맨 위에 뜬다.
     · 앱이 아는 것부터 고를 수 있게 — 다음 맘마 때 · 다시 졸릴 때 · 오늘 응가 아직 · 낮잠이 짧았음 · 루틴 아직
       (전부 남기는 그 시각으로 적는다. 짝꿍이 한 시간 뒤에 봐도 맞는 말이어야 해서 '지금쯤' 을 쓰지 않는다)
     · 더 적을 말은 한 줄
   받은 사람이 '확인했어요' 를 누르면 남긴 사람 카드가 '봤어요' 로 바뀐다. 12시간 지나면 내린다.
   저장은 바통 기록(kind 'note', status 'note' → 'seen') — baton.js 가 합치고 묘비를 단다.
   status 가 'requested' 가 아니라서 부탁 칸(받은 부탁 · 툴박스 목록 · 요약 · 대시보드)에는 섞이지 않는다.

   빌드 350 — 할머니 · 시터 선생님 화면에도 맨 위에 크게. 길은 전달사항 문서(parentNotice_가족코드/status)의 handoff 칸
   (도우미 폰이 원래 늘 읽는 문서다). 도우미가 '확인했어요' 를 누르면 handoffSeen → 남긴 사람 카드에 '할머니가 봤어요'.

   index.html 에서 duty.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__handNote) return;
    window.__handNote = true;

    var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    var INK = '#4A413C', SUB = '#8A7F76', PURPLE = 'rgb(127, 119, 221)';
    var TTL = 12 * HOUR;
    var picked = [];
    var NOTICE_KEY = 'tosil_parent_handoff', SEEN_KEY = 'tosil_parent_handoff_seen';   // 350: 도우미 화면 길

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function list(k) { try { var v = JSON.parse(get(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function recs() { return list('tosil_tracker_records'); }
    function myUid() { return (typeof window.myUid === 'function') ? window.myUid() : (get('firebase_uid') || ''); }
    function myWord() { return (typeof window.myRoleWord === 'function') ? window.myRoleWord() : (get('user_role') === 'dad' ? '아빠' : '엄마'); }
    function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    function day0(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
    function when(t) {
        var d = day0(t), today = day0(Date.now());
        if (d === today) return hm(t);
        if (d === today - DAY) return '어제 ' + hm(t);
        var x = new Date(t); return (x.getMonth() + 1) + '.' + x.getDate() + ' ' + hm(t);
    }
    function born(r) { var m = /(\d{12,})/.exec(String((r && r.id) || '')); return m ? Number(m[1]) : 0; }
    // '2시간 반' · '3시간' · '40분' (alarminfo.js 와 같은 말)
    function soft(m) {
        m = Math.max(0, Math.round(Number(m) / 10) * 10);
        var h = Math.floor(m / 60), r = m % 60;
        return h ? h + '시간' + (r ? (r === 30 ? ' 반' : ' ' + r + '분') : '') : r + '분';
    }
    function median(a) {
        var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
        return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
    }
    function helper() { return get('user_role') === 'senior'; }
    function whoAmI() { return helper() ? (String(get('tosil_helper_label') || '').trim() || '도우미') : myWord(); }
    function readJSON(k) { try { return JSON.parse(get(k)); } catch (e) { return null; } }
    // '할머니가' · '시터 선생님이'
    function iGa(w) { w = String(w || ''); var c = w.charCodeAt(w.length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? '이' : '가'); }
    function noticeRef() {
        var c = get('family_sync_code');
        if (!c || !window.db || typeof window.doc !== 'function') return null;
        return window.doc(window.db, 'parentNotice_' + c + (window.currentBabySuffix || ''), 'status');
    }
    /* 350: 할머니 · 시터 화면은 전달사항 문서로 받는다 — 고정 글(notice)은 건드리지 않고 handoff 칸만 (merge) */
    function toHelpers(items, at) {
        var h = { items: items.slice(0, 8), at: at, byRole: myWord() };
        try { localStorage.setItem(NOTICE_KEY, JSON.stringify(h)); } catch (e) {}
        var ref = noticeRef();
        if (ref && typeof window.setDoc === 'function') {
            Promise.resolve().then(function () { return window.setDoc(ref, { handoff: h }, { merge: true }); })
                .catch(function (e) { console.warn('[넘겨줄 말] 도우미 칸 올리기 실패', e); });
        }
    }

    /* ---------- 앱이 아는 것 ---------- */

    /* 다음 맘마 — 마지막으로 먹은 때 + 그 시간대의 요즘 간격 (빌드 356 · alarminfo.js feedGapAt · 이유식 포함).
       밤에도 짐작한다 (밤 간격으로). feedGapAt 이 없으면 예전처럼 낮 간격 · 밤으로 넘어가면 안 짐작.
       자는 중이면 '먹을 때가 지났어요' 를 안 띄운다 — 자는 아기는 깨우지 않는다 (밤 교대 차례인 사람이 괜히 깨지 않게) */
    function feedNext(now) {
        now = now || Date.now();
        var last = 0;
        recs().forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (r && r.type === 'feed' && t <= now + 5 * MIN && t > last) last = t;
        });
        if (!last || now - last > 12 * HOUR) return null;
        var p = (typeof window.feedGapAt === 'function') ? window.feedGapAt(last, now) : null;
        var gap = p ? p.gap : ((typeof window.usualCareGap === 'function') ? window.usualCareGap('feed') : null);
        if (!gap) return null;
        var at = Math.round((last + gap * MIN) / (5 * MIN)) * 5 * MIN, h = new Date(at).getHours();
        if (!p && at > now && (h < 6 || h >= 22)) return null;
        if (at <= now && get('tosil_sleep_start')) return null;
        return { at: at, gap: gap, soft: soft(gap), why: p ? p.why : '', late: at <= now, last: last };
    }
    window.feedNextGuess = function (now) { try { return feedNext(now); } catch (e) { return null; } };

    function feedChip() {
        var f = feedNext();
        if (!f) return null;
        var every = '요즘 ' + (f.why ? f.why + ' ' : '') + f.soft + '마다';   // 356: '요즘 밤엔 3시간 반마다'
        return f.late ? '맘마 먹을 때가 지났어요 (' + every + ')' : '맘마는 ' + hm(f.at) + '쯤 먹을 때예요 (' + every + ')';
    }

    /* 다시 졸릴 때 (sleepwindow.js) — '지금쯤' 대신 그 시각으로 */
    function sleepyChip() {
        var g = (typeof window.sleepyGuess === 'function') ? window.sleepyGuess() : null;
        if (!g || !g.at) return null;
        if (g.state === 'late') return '평소보다 오래 깨어 있어요 (' + hm(g.wake) + '에 깼어요)';
        return hm(g.at) + (g.night ? '쯤 밤잠 들 때예요' : '쯤 졸려할 거예요');
    }

    /* 오늘 응가 — 10시가 지났는데 오늘 대변 기록이 없고, 마지막이 나흘 안일 때만 (더 오래면 기록이 빠진 것일 수 있다) */
    function poopChip(now) {
        now = now || Date.now();
        if (new Date(now).getHours() < 10) return null;
        var last = 0;
        recs().forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (r && r.type === 'diaper' && /대변/.test(String(r.subType || '')) && t <= now + 5 * MIN && t > last) last = t;
        });
        if (!last || last >= day0(now) || now - last > 4 * DAY) return null;
        return '오늘 응가 아직이에요 (마지막 ' + when(last) + ')';
    }

    /* 낮잠 — 오후 3시가 지났는데 오늘 낮잠이 지난 7일 중간값의 70%도 안 될 때 (자는 중이면 아직 모른다) */
    function napChip(now) {
        now = now || Date.now();
        if (new Date(now).getHours() < 15 || window._activeSleepStart) return null;
        var byDay = {};
        recs().forEach(function (r) {
            if (!r || r.type !== 'sleep' || r.subType === '밤잠') return;
            var st = Number(r.timestamp), m = r.endTs ? Math.round((Number(r.endTs) - st) / MIN) : Number(r.amount) || 0;
            var h = new Date(st).getHours();
            if (!(m > 0) || m > 5 * 60 || h < 6 || h >= 20) return;
            var k = day0(st);
            byDay[k] = (byDay[k] || 0) + m;
        });
        var today = day0(now), t = byDay[today] || 0, past = [];
        for (var i = 1; i <= 7; i++) { var v = byDay[day0(today - i * DAY + 12 * HOUR)]; if (v) past.push(v); }
        if (past.length < 3) return null;
        var med = median(past);
        if (med < 60 || t >= med * 0.7) return null;
        return '오늘 낮잠이 짧았어요 (' + (t ? soft(t) : '거의 못 잤어요') + ' · 평소 ' + soft(med) + ')';
    }

    /* 매일 챙기기(유산균 · 비타민D · 손톱 …) — 오늘 하나라도 누른 집만. 안 쓰는 집에 '아직' 칩은 소음이다 */
    function routineChips() {
        var today = (typeof window.getSafeDateStr === 'function') ? window.getSafeDateStr() : '';
        if (!today || get('tosil_routine_date') !== today) return [];
        var data = {}, names = [];
        try { data = JSON.parse(get('tosil_routine_data')) || {}; names = JSON.parse(get('tosil_routine_names')) || []; } catch (e) { return []; }
        var keys = ['probiotics', 'vitaminD', 'nail'];
        if (!keys.some(function (k) { return data[k]; })) return [];
        return keys.map(function (k, i) { return (!data[k] && names[i]) ? String(names[i]).slice(0, 12) + ' 아직이에요' : null; }).filter(Boolean);
    }

    function candidates() {
        var out = [];
        [feedChip, sleepyChip, poopChip, napChip].forEach(function (f) { try { var c = f(); if (c) out.push(c); } catch (e) {} });
        try { out = out.concat(routineChips()); } catch (e) {}
        return out;
    }
    window.handNoteCandidates = candidates;

    /* ---------- 남기는 창 ---------- */
    function rowHTML(t) {
        var on = picked.indexOf(t) > -1;
        return '<div class="hn-row" data-t="' + esc(t) + '" onclick="window.__hnToggle(this)" style="display:flex; align-items:center; gap:12px; ' +
            'padding:13px 14px; border-radius:14px; cursor:pointer; margin-bottom:8px; ' +
            'border:1px solid ' + (on ? PURPLE : 'var(--border)') + ' !important; background:' + (on ? 'rgb(242, 240, 252)' : 'var(--bg-card)') + ' !important;">' +
            '<span style="width:20px; height:20px; border-radius:50%; flex-shrink:0; box-sizing:border-box; ' +
                (on ? 'background:' + PURPLE + '; border:none;' : 'border:2px solid var(--border);') + ' display:flex; align-items:center; justify-content:center;">' +
                (on ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#FFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') +
            '</span>' +
            '<span style="flex:1; min-width:0; font-size:14.5px; font-weight:700; line-height:1.45; color:' + (on ? PURPLE : 'var(--text-m)') + ' !important; word-break:keep-all;">' + esc(t) + '</span>' +
        '</div>';
    }
    function paintSend() {
        var b = document.getElementById('hn-send');
        if (!b) return;
        var txt = ((document.getElementById('hn-text') || {}).value || '').trim();
        b.style.setProperty('opacity', (picked.length || txt) ? '1' : '0.45', 'important');
    }
    function paintRows() {
        var box = document.getElementById('hn-rows');
        if (box) box.innerHTML = (box.__list || []).map(rowHTML).join('');
        paintSend();
    }
    window.__hnToggle = function (el) {
        var t = el && el.getAttribute('data-t');
        if (!t) return;
        var i = picked.indexOf(t);
        if (i > -1) picked.splice(i, 1); else picked.push(t);
        paintRows();
    };
    window.__hnPaintSend = paintSend;

    function closeSheet() { var s = document.getElementById('hn-sheet'); if (s) s.remove(); }

    window.openHandNote = function () {
        closeSheet();
        picked = [];
        var cands = candidates();
        var w = document.createElement('div');
        w.id = 'hn-sheet';
        w.setAttribute('style', 'position:fixed; top:0; right:0; bottom:0; left:0; inset:0; z-index:100006; background:rgba(43,36,30,0.5); ' +
            'display:flex; align-items:flex-end; justify-content:center;');
        w.onclick = function (e) { if (e.target === w) closeSheet(); };
        w.innerHTML =
            '<div style="width:100%; max-width:480px; max-height:88vh; overflow-y:auto; background:var(--bg-card); border-radius:24px 24px 0 0; ' +
                'padding:22px 20px calc(22px + env(safe-area-inset-bottom, 0px)); box-sizing:border-box;">' +
                '<div style="font-size:18px; font-weight:900; color:' + INK + '; letter-spacing:-0.4px;">넘겨줄 말</div>' +
                '<div style="font-size:13px; font-weight:600; color:' + SUB + '; margin:5px 0 16px; line-height:1.55;">짝꿍 폰 맨 위에 떠요. 할머니 · 시터 선생님 화면에도 크게 보여요</div>' +
                (cands.length ? '<div id="hn-rows"></div>' : '') +
                '<input id="hn-text" type="text" maxlength="80" enterkeyhint="done" placeholder="더 적을 말 (예: 8시에 목욕시켜 줘)" oninput="window.__hnPaintSend()" ' +
                    'style="width:100%; box-sizing:border-box; border:1px solid var(--border); border-radius:12px; padding:14px; margin-top:' + (cands.length ? '4' : '0') + 'px; ' +
                    'font-size:14.5px; font-weight:700; background:var(--bg-sub); color:var(--text-m); outline:none; font-family:inherit;">' +
                '<div style="display:flex; gap:8px; margin-top:14px;">' +
                    '<button type="button" onclick="document.getElementById(\'hn-sheet\').remove()" style="padding:15px 18px; border-radius:14px; border:1px solid var(--border); ' +
                        'background:var(--bg-card); color:' + SUB + '; font-size:14.5px; font-weight:800; cursor:pointer; font-family:inherit;">닫기</button>' +
                    '<button type="button" id="hn-send" onclick="window.saveHandNote()" style="flex:1; padding:15px; border-radius:14px; border:none; ' +
                        'background:' + INK + '; color:#FFF; font-size:15px; font-weight:800; cursor:pointer; font-family:inherit;">남기기</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(w);
        var box = document.getElementById('hn-rows');
        if (box) box.__list = cands;
        paintRows();
    };

    function push(items) {
        var c = get('family_sync_code');
        if (!c || !window.functions || typeof window.httpsCallable !== 'function') return;
        window.httpsCallable(window.functions, 'sendFamilyPush')({
            syncCode: c, excludeUid: myUid(),
            excludeToken: (typeof window.myPushToken === 'function') ? window.myPushToken() : '',
            title: '\uD83D\uDCDD ' + myWord() + '가 남긴 말이 있어요',
            body: items.join(' · ').slice(0, 60),
            link: 'index.html',
            skipRoles: ['viewer']
        }).catch(function (e) { console.warn('[넘겨줄 말] 알림 실패', e); });
    }

    function refresh() {
        try { if (typeof window.refreshDuty === 'function') window.refreshDuty(); } catch (e) {}
        try { if (typeof window.renderHomeBatonList === 'function') window.renderHomeBatonList(); } catch (e) {}
    }

    window.saveHandNote = async function () {
        var txt = ((document.getElementById('hn-text') || {}).value || '').trim().slice(0, 80);
        var items = picked.slice();
        if (txt) items.push(txt);
        if (!items.length) { toast('남길 말을 골라 주세요'); return; }
        if (typeof window.saveBatonToFirebase !== 'function') return;
        var me = myUid(), now = Date.now();
        /* 내가 남긴 앞의 말은 새 말로 바꾼다 — 짝꿍 폰 맨 위에 말이 쌓이면 어느 게 지금 말인지 모른다 */
        var all = list('tosil_baton_records').filter(function (r) { return !(r && r.kind === 'note' && r.by === me); });
        all.unshift({ id: 'baton_' + now, kind: 'note', status: 'note', text: '남긴 말 — ' + items.join(' · ').slice(0, 120), items: items,
                      reward: '없음', time: hm(now), by: me, byRole: myWord() });
        closeSheet();
        picked = [];
        await window.saveBatonToFirebase(all);
        toHelpers(items, now);   // 350
        toast('남겼어요. 짝꿍 폰 맨 위에 떠요');
        push(items);
        refresh();
    };

    /* 받은 쪽 — 확인하면 남긴 사람 카드에 '봤어요' (알림은 안 보낸다 · 남긴 사람이 카드에서 본다) */
    window.seenHandNote = async function (id) {
        var hit = false;
        var all = list('tosil_baton_records').map(function (r) {
            if (r && r.id === id && r.kind === 'note' && r.status === 'note') { hit = true; return Object.assign({}, r, { status: 'seen', seenAt: Date.now(), seenRole: whoAmI() }); }
            return r;
        });
        if (!hit || typeof window.saveBatonToFirebase !== 'function') return;
        await window.saveBatonToFirebase(all);
        refresh();
    };

    function itemsOf(r) {
        return (Array.isArray(r.items) && r.items.length) ? r.items : [String(r.text || '').replace(/^남긴 말 — /, '')];
    }
    window.handNoteFresh = function (r) { return !!r && r.kind === 'note' && Date.now() - born(r) < TTL; };

    /* ---------- 받은 쪽 홈 맨 위 (script.js renderHomeBatonList 가 부른다) ---------- */
    window.handNoteCardsHTML = function (records, me) {
        return (records || []).filter(function (r) {
            return window.handNoteFresh(r) && r.status === 'note' && r.by && r.by !== me;
        }).map(function (r) {
            var who = (r.byRole === '아빠' || r.byRole === '엄마') ? r.byRole + '가 ' : '짝꿍이 ';
            var sid = /^[\w-]+$/.test(String(r.id || '')) ? r.id : '';
            return '<div class="hn-card" style="background:var(--bg-card); border:1px solid var(--border) !important; border-radius:20px; ' +
                    'padding:18px 18px 16px; margin-bottom:12px; box-shadow:0 4px 16px rgba(120,100,80,0.06);">' +
                '<div style="font-size:12px; font-weight:700; color:rgb(163, 149, 138) !important; margin-bottom:10px; letter-spacing:-0.2px;">' +
                    who + '<b style="color:' + PURPLE + ' !important;">' + esc(when(born(r))) + '</b>에 남긴 말</div>' +
                itemsOf(r).map(function (t) {
                    return '<div style="display:flex; gap:8px; font-size:15.5px; font-weight:800; color:var(--text-m); line-height:1.5; ' +
                        'letter-spacing:-0.3px; word-break:keep-all; margin-bottom:4px;"><span style="color:rgb(163, 149, 138);">·</span><span>' + esc(t) + '</span></div>';
                }).join('') +
                '<button onclick="window.seenHandNote(\'' + sid + '\')" style="width:100%; margin-top:12px; padding:14px; border-radius:14px; border:none; ' +
                    'background:' + INK + ' !important; color:#FFF !important; font-size:14px; font-weight:800; cursor:pointer; font-family:inherit;">확인했어요</button>' +
            '</div>';
        }).join('');
    };

    /* ---------- 남긴 쪽 — '밖에 있어요' 카드 안 한 줄 (duty.js awayHTML 이 부른다) ---------- */
    window.handNoteAwayHTML = function () {
        var me = myUid();
        if (!me || get('user_role') === 'senior') return '';
        var mine = list('tosil_baton_records').filter(function (r) { return window.handNoteFresh(r) && r.by === me; })[0];
        var box = 'display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:10px; padding:12px 14px; ' +
                  'border-radius:13px; border:1px dashed var(--border); cursor:pointer;';
        if (!mine) {
            return '<div id="hn-away" onclick="window.openHandNote()" style="' + box + '">' +
                '<span style="font-size:14px; font-weight:800; color:' + INK + ';">넘겨줄 말 남기기</span>' +
                '<span style="font-size:12.5px; font-weight:700; color:' + SUB + '; white-space:nowrap;">짝꿍 폰 맨 위에 떠요 ›</span></div>';
        }
        /* 350: 짝꿍이 봤는지(바통 기록) · 할머니 · 시터가 봤는지(전달사항 문서 handoffSeen — 이 말보다 뒤에 누른 것만) */
        var hs = readJSON(SEEN_KEY), hSeen = hs && (hs.of ? Number(hs.of) === born(mine) : Number(hs.at) >= born(mine)) ? hs : null;   // of = 어느 말을 봤는지 (폰끼리 시계가 몇 초 달라도 맞게)
        var names = [], seenAt = 0;
        if (mine.status === 'seen') { names.push(mine.seenRole || '짝꿍'); seenAt = Number(mine.seenAt) || 0; }
        if (hSeen) { names.push(hSeen.role || '도우미'); seenAt = Math.max(seenAt, Number(hSeen.at) || 0); }
        var seen = names.length > 0;
        var items = itemsOf(mine), cnt = items.length > 1 ? ' ' + items.length + '개' : '';   // 개수는 윗줄에 — 아랫줄은 길면 잘린다
        return '<div id="hn-away" onclick="window.openHandNote()" style="' + box.replace('dashed', 'solid') + '">' +
            '<span style="flex:1; min-width:0;">' +
                '<span style="display:block; font-size:12.5px; font-weight:800; color:' + (seen ? PURPLE : SUB) + ';">' +
                    '남긴 말' + cnt + ' · ' + (seen ? esc(iGa(names.join(' · '))) + ' 봤어요 ' + esc(when(seenAt)) : '아직 안 봤어요') + '</span>' +
                '<span style="display:block; margin-top:3px; font-size:14px; font-weight:800; color:' + INK + '; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' +
                    esc(items[0] || '') + '</span>' +
            '</span>' +
            '<span style="font-size:12.5px; font-weight:700; color:' + SUB + '; white-space:nowrap;">다시 남기기 ›</span></div>';
    };

    /* ---------- 350: 할머니 · 시터 화면 ---------- */
    /* 전달사항 문서가 오면 (script.js startParentNoticeRealtimeSync 가 부른다) */
    window.handNoteFromNotice = function (data) {
        if (!data) return;
        try {
            if (data.handoff && data.handoff.at) localStorage.setItem(NOTICE_KEY, JSON.stringify(data.handoff));
            if (data.handoffSeen && data.handoffSeen.at) localStorage.setItem(SEEN_KEY, JSON.stringify(data.handoffSeen));
        } catch (e) {}
        try { if (helper() && typeof window.updateSeniorBriefing === 'function') window.updateSeniorBriefing(); } catch (e) {}
        try { if (!helper() && /^(away|rest)$/.test(get('tosil_where') || '') && typeof window.refreshDuty === 'function') window.refreshDuty(); } catch (e) {}   // 351: 쉬는 중도
    };

    /* 도우미 화면 맨 위 (paintHandNoteHelper · script.js updateSeniorBriefing 끝에서) — 어르신 눈에 맞춰 크게. 확인한 뒤에도 12시간은 남긴다
       (봐 주시는 동안 '15시쯤 재워 주세요' 를 다시 보실 수 있게) */
    window.handNoteHelperHTML = function () {
        if (!helper()) return '';
        var h = readJSON(NOTICE_KEY);
        if (!h || !h.at || Date.now() - Number(h.at) > TTL || !Array.isArray(h.items) || !h.items.length) return '';
        var s = readJSON(SEEN_KEY), seen = !!(s && (s.of ? Number(s.of) === Number(h.at) : Number(s.at) >= Number(h.at)));
        var who = (h.byRole === '아빠' || h.byRole === '엄마') ? h.byRole + '가 ' : '';
        return '<div id="hn-helper" style="background:var(--bg-card); border:2px solid ' + (seen ? 'var(--border)' : PURPLE) + ' !important; ' +
                'border-radius:24px; padding:20px 20px 18px; margin-bottom:16px; box-shadow:0 4px 12px rgba(0,0,0,0.04);">' +
            '<div style="font-size:13px; font-weight:800; color:#B98A2E; margin-bottom:10px;">' + esc(who) + esc(when(Number(h.at))) + '에 남긴 말</div>' +
            h.items.map(function (t) {
                return '<div style="display:flex; gap:8px; font-size:18px; font-weight:800; color:var(--text-m); line-height:1.5; margin-bottom:6px; ' +
                    'letter-spacing:-0.4px; word-break:keep-all;"><span style="color:#B98A2E;">·</span><span>' + esc(t) + '</span></div>';
            }).join('') +
            (seen ? '<div style="margin-top:10px; font-size:14px; font-weight:800; color:' + SUB + ';">확인했어요 · ' + esc(hm(Number(s.at))) + '</div>'
                  : '<button onclick="window.seenHandNoteHelper()" style="width:100%; margin-top:12px; padding:16px; border-radius:14px; border:none; ' +
                        'background:' + INK + ' !important; color:#FFF !important; font-size:16px; font-weight:800; cursor:pointer; font-family:inherit;">확인했어요</button>') +
        '</div>';
    };

    /* 도우미 화면 맨 위 칸 — 할머니 화면은 사진 칸(grandhome.js)이 맨 위에 들어오니, 그보다 위로 (늘 첫째로 옮긴다) */
    window.paintHandNoteHelper = function () {
        var block = document.querySelector('.show-on-senior-block');
        var html = window.handNoteHelperHTML(), w = document.getElementById('hn-helper-wrap');
        if (!block || !html) { if (w) w.remove(); return; }
        if (!w) { w = document.createElement('div'); w.id = 'hn-helper-wrap'; }
        if (block.firstChild !== w) block.insertBefore(w, block.firstChild);
        if (w.innerHTML !== html) w.innerHTML = html;
    };

    window.seenHandNoteHelper = function () {
        var h = readJSON(NOTICE_KEY);
        var s = { at: Date.now(), role: whoAmI(), of: h ? Number(h.at) || 0 : 0 };   // of — 이 말을 봤다 (남긴 사람 카드가 맞춰 본다)
        try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch (e) {}
        var ref = noticeRef();
        if (ref && typeof window.setDoc === 'function') {
            Promise.resolve().then(function () { return window.setDoc(ref, { handoffSeen: s }, { merge: true }); })
                .catch(function (e) { console.warn('[넘겨줄 말] 확인 올리기 실패', e); });
        }
        try { if (typeof window.updateSeniorBriefing === 'function') window.updateSeniorBriefing(); } catch (e) {}
    };

    setTimeout(refresh, 0);
})();
