/* ============================================================
   배냇함 — 한 달의 문답 (qamonth.js · 빌드 314)

   사진은 이달의 카드(monthcard.js), 자람은 이달의 자람(growmonth.js), 한 주는 이번 주 한 장(weekly.js)이 정리한다.
   배냇함이 남들과 다른 하나 — 둘 다 답해야 열리는 문답 — 만 한 달 정리가 없었다.
   문답 화면에선 하루씩 넘겨야 해서, 한 달 동안 둘이 무슨 얘기를 나눴는지 한눈에 볼 길이 없었다.

     홈        새 달 1~7일, 지난달에 같이 쓴 쪽이 있으면 '11월, 둘이 문답 9쪽을 같이 썼어요' (문답 카드 바로 아래)
     한 달     그 달에 둘 다 쓴 쪽을 차례로 — 질문 · 엄마 답 · 아빠 답 · 서로 남긴 한마디.  ‹ 지난달 · 다음 달 ›
     한 장     고른 두 쪽(처음엔 한마디 · 특별한 날 · 길게 쓴 쪽 순)을 1080×1350 한 장으로
               '답은 가리고 질문만' — 가족 단톡방 · 인스타처럼 밖에 보낼 땐 그 달에 나눈 질문만 싣는다
     문답 화면 책장 탭의 '달마다 다시 읽기' 로 언제든

   ⚠️ 견주지 않는다 — 엄마 몇 쪽 · 아빠 몇 쪽, 누가 먼저 같은 숫자가 없다 (weekly · recap 과 같은 원칙).
   ⚠️ 한 사람만 쓴 쪽은 안 넣는다 (먼저 보면 따라 쓰게 된다 — 문답의 약속).
   ⚠️ 그 달 = 둘 다 답해서 열린 날 (늦게 쓴 사람이 답한 때). 그 시각을 모르면 처음 답한 날.
   ⚠️ 할머니 · 시터 선생님 폰엔 없다 (부부가 쓴 글이다).
   index.html · diary.html 에서 qacore.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.QAMonth) return;

    var KEY = 'tosil_qa_month', CARD = 'home-qa-month', SHEET = 'qa-month-sheet';
    var PAPER = '#FFFDF9', LINE = '#EFE7DC', INK = '#3B322C', SUB = '#8A7F76', MUTE = '#B5AAA0', TINT = '#F5EFE6', GOLD = '#B98A2E', BOX = '#FFFAF1';
    var SERIF = "'Gowun Batang', 'Noto Serif KR', 'Noto Serif CJK KR', serif";
    var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';

    function Q() { return window.QA || null; }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function monKey(y, m) { return y + '-' + pad(m); }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function babyName() { return String(get('tosil_babyName') || '').trim() || '우리 아기'; }
    function nameJ(j) { try { if (typeof window.babyCall === 'function') return window.babyCall(j); } catch (e) {} return babyName() + j; }
    function state() { var s = getJSON(KEY, {}); return (s && typeof s === 'object') ? s : {}; }
    function setState(fn) { var s = state(); fn(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

    /* ---------- 그 달의 쪽 ---------- */
    /* 쪽이 열린 때 — 늦게 쓴 사람이 답한 때. 모르면 처음 답한 날 */
    function openedAt(d) {
        var a = Date.parse(d.husbandAt || ''), b = Date.parse(d.wifeAt || '');
        var t = Math.max(isNaN(a) ? 0 : a, isNaN(b) ? 0 : b);
        if (!t) { t = Date.parse(d.date || ''); if (isNaN(t)) t = 0; }
        return t;
    }
    function tagOf(day) {
        var c = typeof window.diaryCustomOf === 'function' ? window.diaryCustomOf(day) : null;
        if (c) return c.by === 'husband' ? '아빠의 질문' : (c.by === 'wife' ? '엄마의 질문' : '고른 질문');
        var sp = typeof window.diarySpecialOf === 'function' ? window.diarySpecialOf(day) : '';
        return sp ? (typeof window.diarySpecialName === 'function' ? window.diarySpecialName(sp) : sp) : '';
    }
    var memo = null;
    function allPages() {      // 둘 다 쓴 쪽 { day, at, key } — 열린 차례로 (이번 차례 동안만 기억)
        if (memo) return memo;
        var A = Q(), out = [];
        if (!A) return out;
        A.scan().done.forEach(function (day) {
            var t = openedAt(A.read(day));
            if (!t) return;
            var d = new Date(t);
            out.push({ day: day, at: t, key: monKey(d.getFullYear(), d.getMonth() + 1) });
        });
        out.sort(function (x, y) { return x.at - y.at || x.day - y.day; });
        memo = out; setTimeout(function () { memo = null; }, 0);
        return out;
    }
    function months() {
        var seen = {}, list = [];
        allPages().forEach(function (p) { if (!seen[p.key]) { seen[p.key] = 1; list.push(p.key); } });
        return list;
    }
    function gather(key) {
        var A = Q(), far = null;
        var pages = allPages().filter(function (p) { return p.key === key; }).map(function (p) {
            var d = A.read(p.day), pg = A.pageOf ? A.pageOf(p.day) : null;
            if (pg && (!far || pg.n > far.n)) far = pg;
            return { day: p.day, at: p.at, q: A.question(p.day) || '', tag: tagOf(p.day),
                     wife: String(d.wifeAns || ''), husband: String(d.husbandAns || ''),
                     hNote: String(d.husbandNote || ''), wNote: String(d.wifeNote || '') };   // 한마디는 쓴 사람 칸 — 아빠가 쓴 건 엄마 답 아래
        });
        return { key: key, y: +key.slice(0, 4), m: +key.slice(5, 7), pages: pages, book: far };
    }
    /* 처음 고르는 두 쪽 — 한마디를 주고받은 쪽, 특별한 날(백일 · 생후 N개월 · 처음 해낸 날 …), 그다음 길게 쓴 쪽 */
    function defaultPicks(g) {
        var score = function (p) { return ((p.hNote || p.wNote) ? 1e6 : 0) + (p.tag ? 5e5 : 0) + p.wife.length + p.husband.length; };
        return g.pages.slice().sort(function (a, b) { return score(b) - score(a) || a.at - b.at; })
            .slice(0, 2).sort(function (a, b) { return a.at - b.at; }).map(function (p) { return p.day; });
    }
    function monWord(key, base) {
        var y = +key.slice(0, 4), m = +key.slice(5, 7);
        return (base && +base.slice(0, 4) !== y ? y + '년 ' : '') + m + '월';
    }
    function md(t) { var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
    function cut(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }

    /* ---------- 홈 카드 (새 달 1~7일) ---------- */
    function homeG() {
        if (helper() || !Q() || !Q().myKey()) return null;
        var now = new Date();
        if (now.getDate() > 7) return null;
        var p = new Date(now.getFullYear(), now.getMonth() - 1, 1), key = monKey(p.getFullYear(), p.getMonth() + 1);
        if ((state().hide || {})[key]) return null;
        var g = gather(key);
        return g.pages.length ? g : null;
    }
    function css() {
        if (document.getElementById('qa-month-css')) return;
        var s = document.createElement('style');
        s.id = 'qa-month-css';
        s.textContent =
            '#' + CARD + '{background:var(--bg-card,' + PAPER + ');border:1px solid var(--border,' + LINE + ');border-radius:20px;padding:18px 18px 16px;margin-bottom:16px;}' +
            '#' + CARD + ' .qm-top{display:flex;align-items:center;}' +
            '#' + CARD + ' .qm-h{font-size:12.5px;font-weight:800;color:' + GOLD + ';}' +
            '#' + CARD + ' .qm-x{margin-left:auto;width:28px;height:28px;margin:-6px -6px -6px auto;display:flex;align-items:center;justify-content:center;font-size:17px;color:' + MUTE + ';cursor:pointer;}' +
            '#' + CARD + ' .qm-line{font-family:' + SERIF + ';font-size:18px;font-weight:700;color:var(--text-m,' + INK + ');line-height:1.45;margin-top:8px;word-break:keep-all;letter-spacing:-0.3px;}' +
            '#' + CARD + ' .qm-q{font-size:13px;font-weight:600;color:var(--text-sub,' + SUB + ');line-height:1.6;margin-top:6px;word-break:keep-all;}' +
            '#' + CARD + ' .qm-go{margin-top:14px;text-align:center;padding:14px;border-radius:14px;background:' + INK + ';color:#FFFDF9;font-size:14.5px;font-weight:700;cursor:pointer;}' +
            'body.dark-mode #' + CARD + ' .qm-go{background:#FBF8F3;color:#1E2024;}' +
            '#' + SHEET + '{position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100003;background:rgba(43,36,30,0.45);display:flex;align-items:flex-end;justify-content:center;}' +
            '#' + SHEET + ' .qm-box{width:100%;max-width:480px;max-height:92vh;overflow-y:auto;background:' + PAPER + ';border-radius:24px 24px 0 0;' +
                'padding:12px 22px calc(24px + env(safe-area-inset-bottom, 0px));box-sizing:border-box;color:' + INK + ';}' +
            '#' + SHEET + ' .qm-grab{width:36px;height:4px;border-radius:4px;background:#E5DDD2;margin:0 auto 14px;}' +
            '#' + SHEET + ' .qm-nav{display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:' + SUB + ';min-height:20px;}' +
            '#' + SHEET + ' .qm-nav span{cursor:pointer;padding:2px 0;}' +
            '#' + SHEET + ' .qm-title{font-family:' + SERIF + ';font-size:23px;font-weight:700;letter-spacing:-0.4px;margin-top:6px;}' +
            '#' + SHEET + ' .qm-sub{font-size:12.5px;font-weight:700;color:' + GOLD + ';margin-top:5px;}' +
            '#' + SHEET + ' .qm-page{border-top:1px solid ' + LINE + ';padding:18px 0 16px;}' +
            '#' + SHEET + ' .qm-page:first-of-type{margin-top:16px;}' +
            '#' + SHEET + ' .qm-meta{font-size:12px;font-weight:700;color:' + SUB + ';}' +
            '#' + SHEET + ' .qm-meta b{color:' + GOLD + ';font-weight:800;}' +
            '#' + SHEET + ' .qm-pq{font-family:' + SERIF + ';font-size:17px;font-weight:700;line-height:1.55;margin-top:6px;word-break:keep-all;}' +
            '#' + SHEET + ' .qm-ans{margin-top:10px;padding:12px 14px;background:' + BOX + ';border:1px solid ' + LINE + ';border-radius:14px;}' +
            '#' + SHEET + ' .qm-who{font-size:11.5px;font-weight:800;color:' + SUB + ';}' +
            '#' + SHEET + ' .qm-txt{font-size:14px;font-weight:500;line-height:1.75;margin-top:4px;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;}' +
            '#' + SHEET + ' .qm-note{font-size:12.5px;font-weight:600;color:' + SUB + ';line-height:1.6;margin-top:8px;padding-top:8px;border-top:1px dashed #E3D9CC;word-break:keep-all;}' +
            '#' + SHEET + ' .qm-pick{display:inline-flex;align-items:center;gap:7px;margin-top:12px;font-size:12.5px;font-weight:700;color:' + SUB + ';cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
            '#' + SHEET + ' .qm-pick i{width:18px;height:18px;border-radius:6px;border:1.5px solid #CBBBA6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:11px;color:#FFF;}' +
            '#' + SHEET + ' .qm-pick.on{color:' + INK + ';}' +
            '#' + SHEET + ' .qm-pick.on i{background:' + INK + ';border-color:' + INK + ';}' +
            '#' + SHEET + ' .qm-foot{position:sticky;bottom:calc(-24px - env(safe-area-inset-bottom, 0px));background:' + PAPER + ';margin:4px -22px 0;padding:12px 22px calc(18px + env(safe-area-inset-bottom, 0px));border-top:1px solid ' + LINE + ';}' +
            '#' + SHEET + ' .qm-only{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:' + SUB + ';cursor:pointer;}' +
            '#' + SHEET + ' .qm-only i{width:34px;height:20px;border-radius:999px;background:#E6DCCF;position:relative;flex-shrink:0;}' +
            '#' + SHEET + ' .qm-only i:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#FFF;transition:left .15s;}' +
            '#' + SHEET + ' .qm-only.on{color:' + INK + ';}' +
            '#' + SHEET + ' .qm-only.on i{background:' + INK + ';}' +
            '#' + SHEET + ' .qm-only.on i:after{left:16px;}' +
            '#' + SHEET + ' .qm-hint{font-size:11.5px;font-weight:600;color:' + MUTE + ';margin-top:6px;line-height:1.5;}' +
            '#' + SHEET + ' .qm-bake{margin-top:12px;text-align:center;padding:15px;border-radius:14px;background:' + INK + ';color:#FFFDF9;font-size:14.5px;font-weight:700;cursor:pointer;}';
        document.head.appendChild(s);
    }
    function cardHTML(g) {
        var lead = g.pages.filter(function (p) { return p.day === defaultPicks(g)[0]; })[0] || g.pages[0];
        return '<div class="qm-top"><span class="qm-h">우리의 문답 · ' + g.m + '월</span>' +
                '<span class="qm-x" onclick="window.__qaMonthHide(\'' + g.key + '\')" aria-label="닫기">×</span></div>' +
            '<div class="qm-line">' + g.m + '월, 둘이 문답 ' + g.pages.length + '쪽을 같이 썼어요</div>' +
            '<div class="qm-q">「' + esc(cut(lead.q, 44)) + '」' + (g.pages.length > 1 ? ' 외 ' + (g.pages.length - 1) + '개' : '') + '</div>' +
            '<div class="qm-go" onclick="window.QAMonth.open(\'' + g.key + '\')">한 달 다시 읽기</div>';
    }
    function homePaint() {
        try {
            var host = document.getElementById('tab-home'), el = document.getElementById(CARD);
            var g = host ? homeG() : null;
            if (!g) { if (el) el.remove(); return; }
            css();
            if (!el) {
                el = document.createElement('div');
                el.id = CARD;
                el.className = 'hide-on-senior';
                var qa = document.getElementById('home-qa-card');
                if (qa && qa.parentNode === host) host.insertBefore(el, qa.nextSibling); else host.appendChild(el);
                if (typeof window.relayoutHome === 'function') setTimeout(window.relayoutHome, 30);
            }
            var html = cardHTML(g);
            if (el.innerHTML !== html) el.innerHTML = html;
        } catch (e) { console.warn('[한 달의 문답]', e); }
    }
    window.__qaMonthHide = function (key) {
        setState(function (s) { s.hide = s.hide || {}; s.hide[key] = 1; });
        var el = document.getElementById(CARD); if (el) el.remove();
        toast("문답 화면 '달마다 다시 읽기'에서 언제든 볼 수 있어요");
    };

    /* ---------- 한 달 (창) ---------- */
    var OPEN = null;
    function closeSheet() { var w = document.getElementById(SHEET); if (w) w.remove(); OPEN = null; }
    function open(key) {
        if (helper() || !Q()) return;
        var list = months();
        if (!list.length) return toast('둘 다 답한 쪽이 생기면 달마다 모아 볼 수 있어요');
        if (!key || list.indexOf(key) < 0) key = list[list.length - 1];
        var g = gather(key), s = state();
        var days = g.pages.map(function (p) { return p.day; });
        var picks = ((s.pick && s.pick[key]) || defaultPicks(g)).filter(function (d) { return days.indexOf(d) > -1; }).slice(0, 2);
        if (!picks.length) picks = defaultPicks(g);
        g.picks = picks; g.qOnly = !!s.qOnly;
        OPEN = g;
        render();
    }
    function render() {
        var g = OPEN; if (!g) return;
        css();
        var list = months(), i = list.indexOf(g.key), prev = list[i - 1], next = list[i + 1];
        var nav = '<div class="qm-nav">' +
            (prev ? '<span onclick="window.QAMonth.open(\'' + prev + '\')">‹ ' + monWord(prev, g.key) + '</span>' : '<span></span>') +
            (next ? '<span onclick="window.QAMonth.open(\'' + next + '\')">' + monWord(next, g.key) + ' ›</span>' : '<span></span>') + '</div>';
        var sub = '같이 쓴 ' + g.pages.length + '쪽' + (g.book ? ' · 「' + g.book.title + '」 ' + g.book.page + '쪽까지' : '');
        var rows = g.pages.map(function (p) {
            var on = g.picks.indexOf(p.day) > -1;
            var ans = function (who, text, note, noteWho) {
                return '<div class="qm-ans"><div class="qm-who">' + who + '</div><div class="qm-txt user-text">' + esc(text) + '</div>' +
                    (note ? '<div class="qm-note">' + noteWho + '의 한마디 · ' + esc(note) + '</div>' : '') + '</div>';
            };
            return '<div class="qm-page">' +
                '<div class="qm-meta">' + md(p.at) + (p.tag ? ' · <b>' + esc(p.tag) + '</b>' : '') + '</div>' +
                '<div class="qm-pq">' + esc(p.q) + '</div>' +
                ans('엄마', p.wife, p.hNote, '아빠') + ans('아빠', p.husband, p.wNote, '엄마') +
                '<div class="qm-pick' + (on ? ' on' : '') + '" onclick="window.__qaMonthPick(' + p.day + ')"><i>' + (on ? '✓' : '') + '</i>한 장에 넣기</div>' +
            '</div>';
        }).join('');
        var html = '<div class="qm-box"><div class="qm-grab"></div>' + nav +
            '<div class="qm-title">' + esc(monWord(g.key)) + '의 문답</div><div class="qm-sub">' + esc(sub) + '</div>' + rows +
            '<div class="qm-foot">' +
                '<div class="qm-only' + (g.qOnly ? ' on' : '') + '" onclick="window.__qaMonthOnly()"><i></i>답은 가리고 질문만 싣기</div>' +
                '<div class="qm-hint">' + (g.qOnly ? '가족 단톡방 · 인스타처럼 밖에 보낼 때 — 그 달에 나눈 질문만 한 장에 담아요'
                                               : '고른 ' + g.picks.length + '쪽의 질문과 두 사람 답을 한 장에 담아요') + '</div>' +
                '<div class="qm-bake" onclick="window.QAMonth.bake()">한 장으로 저장 · 보내기</div>' +
            '</div></div>';
        var w = document.getElementById(SHEET), keep = 0;
        if (w) { var b0 = w.querySelector('.qm-box'); keep = b0 ? b0.scrollTop : 0; }
        else {
            w = document.createElement('div');
            w.id = SHEET;
            w.onclick = function (e) { if (e.target === w) closeSheet(); };
            document.body.appendChild(w);
        }
        w.innerHTML = html;
        var b = w.querySelector('.qm-box'); if (b && keep) b.scrollTop = keep;
    }
    window.__qaMonthPick = function (day) {
        var g = OPEN; if (!g) return;
        var i = g.picks.indexOf(day);
        if (i > -1) {
            if (g.picks.length === 1) return toast('한 쪽은 넣어야 해요');
            g.picks.splice(i, 1);
        } else {
            if (g.picks.length >= 2) return toast('한 장엔 두 쪽까지 담겨요. 하나를 먼저 빼 주세요');
            g.picks.push(day);
            g.picks.sort(function (a, b) {
                var pa = g.pages.filter(function (p) { return p.day === a; })[0], pb = g.pages.filter(function (p) { return p.day === b; })[0];
                return (pa ? pa.at : 0) - (pb ? pb.at : 0);
            });
        }
        setState(function (s) { s.pick = s.pick || {}; s.pick[g.key] = g.picks.slice(); });
        render();
    };
    window.__qaMonthOnly = function () {
        var g = OPEN; if (!g) return;
        g.qOnly = !g.qOnly;
        setState(function (s) { s.qOnly = g.qOnly; });
        render();
    };

    /* ---------- 한 장 (1080×1350) ---------- */
    var LV = [   // 넘치면 한 단계씩 줄인다 — 질문 · 답 글자 크기, 답 글자 수
        { q: 40, a: 29, n: 170, qo: 34 }, { q: 37, a: 27, n: 140, qo: 31 }, { q: 34, a: 25, n: 115, qo: 29 },
        { q: 32, a: 24, n: 90, qo: 27 }, { q: 30, a: 23, n: 70, qo: 25 }, { q: 28, a: 22, n: 52, qo: 23 }
    ];
    function imageHTML(g, lv) {
        var L = LV[Math.min(lv, LV.length - 1)], body;
        var head = '<div style="font-size:24px;font-weight:800;color:' + GOLD + ';letter-spacing:0.5px;">우리의 문답</div>' +
            '<div style="font-family:' + SERIF + ';font-size:58px;font-weight:700;color:' + INK + ';letter-spacing:-1.5px;line-height:1.25;margin-top:14px;">' +
                esc(nameJ('네')) + ' ' + g.m + '월</div>' +
            '<div style="font-size:26px;font-weight:700;color:' + SUB + ';margin-top:14px;">엄마 아빠가 같이 쓴 ' + g.pages.length + '쪽</div>';
        if (g.qOnly) {
            var max = Math.max(4, 9 - lv), shown = g.pages.slice(0, max);
            body = shown.map(function (p) {
                return '<div style="display:flex;gap:22px;padding:' + (20 - lv) + 'px 0;border-top:2px solid ' + LINE + ';">' +
                    '<div style="flex-shrink:0;width:118px;font-size:21px;font-weight:800;color:' + MUTE + ';padding-top:6px;">' + md(p.at) + '</div>' +
                    '<div style="font-family:' + SERIF + ';font-size:' + L.qo + 'px;font-weight:700;color:' + INK + ';line-height:1.5;word-break:keep-all;">' + esc(cut(p.q, 60)) + '</div></div>';
            }).join('') + (g.pages.length > max ? '<div style="font-size:22px;font-weight:700;color:' + MUTE + ';padding-top:14px;border-top:2px solid ' + LINE + ';">질문 ' + (g.pages.length - max) + '개 더</div>' : '');
        } else {
            var picks = g.pages.filter(function (p) { return g.picks.indexOf(p.day) > -1; });
            body = picks.map(function (p, i) {
                var col = function (who, text) {
                    return '<div style="flex:1;min-width:0;background:' + BOX + ';border:2px solid ' + LINE + ';border-radius:26px;padding:26px 28px;">' +
                        '<div style="font-size:21px;font-weight:800;color:' + SUB + ';">' + who + '</div>' +
                        '<div style="font-size:' + L.a + 'px;font-weight:500;color:' + INK + ';line-height:1.7;margin-top:10px;word-break:keep-all;overflow-wrap:anywhere;">' + esc(cut(text, L.n)) + '</div></div>';
                };
                return '<div style="' + (i ? 'margin-top:44px;' : '') + '">' +
                    '<div style="font-size:21px;font-weight:800;color:' + MUTE + ';">' + md(p.at) + (p.tag ? ' · <span style="color:' + GOLD + ';">' + esc(p.tag) + '</span>' : '') + '</div>' +
                    '<div style="font-family:' + SERIF + ';font-size:' + L.q + 'px;font-weight:700;color:' + INK + ';line-height:1.45;margin-top:10px;word-break:keep-all;letter-spacing:-0.5px;">' + esc(cut(p.q, 70)) + '</div>' +
                    '<div style="display:flex;gap:18px;margin-top:20px;">' + col('엄마', p.wife) + col('아빠', p.husband) + '</div></div>';
            }).join('');
        }
        return '<div style="width:1080px;height:1350px;box-sizing:border-box;padding:84px 80px 70px;background:' + PAPER + ';display:flex;flex-direction:column;overflow:hidden;">' +
            head + '<div style="flex:1;min-height:0;margin-top:' + (g.qOnly ? 44 : 50) + 'px;overflow:hidden;">' + body + '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-end;padding-top:26px;">' +
                '<div style="font-size:20px;font-weight:600;color:' + MUTE + ';">둘 다 답해야 열리는 우리의 문답</div>' +
                '<div style="font-family:' + SERIF + ';font-size:28px;font-weight:700;color:' + SUB + ';">배냇함</div></div>' +
        '</div>';
    }
    /* 넘치는지 — 본문 칸 안에 다 들어갔나 */
    function fits(stage) {
        var box = stage.firstChild && stage.firstChild.children[stage.firstChild.children.length - 2];
        return !box || box.scrollHeight <= box.clientHeight + 1;
    }
    function need2c() {
        if (typeof html2canvas !== 'undefined') return Promise.resolve(true);
        return new Promise(function (res) {
            var done = false, fin = function (v) { if (!done) { done = true; res(v); } };
            var s = document.createElement('script');
            s.src = H2C; s.async = true;
            s.onload = function () { fin(typeof html2canvas !== 'undefined'); };
            s.onerror = function () { fin(false); };
            document.head.appendChild(s);
            setTimeout(function () { fin(typeof html2canvas !== 'undefined'); }, 9000);
        });
    }
    function stageFor(g) {
        var stage = document.createElement('div');
        stage.style.cssText = "position:fixed;top:0;left:0;width:1080px;height:1350px;font-family:'Pretendard',-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;z-index:-9999;pointer-events:none;";
        document.body.appendChild(stage);
        for (var lv = 0; lv < LV.length; lv++) {
            stage.innerHTML = imageHTML(g, lv);
            if (fits(stage)) break;
        }
        return stage;
    }
    function bake() {
        var g = OPEN; if (!g) return;
        toast('한 장으로 굽고 있어요…');
        need2c().then(function (ok) {
            if (!ok) return toast('이미지 도구를 불러오지 못했어요. 인터넷을 확인해 주세요');
            var stage = stageFor(g), name = babyName() + '_' + g.key + '_문답.png';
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
                                navigator.share({ files: [file], title: nameJ('네') + ' ' + g.m + '월의 문답' }).catch(function () {});
                            } else fallback();
                        } finally { stage.remove(); }
                    }, 'image/png');
                }).catch(function (e) {
                    console.error('[한 달의 문답] 굽기 실패', e);
                    stage.remove();
                    toast('저장 중 문제가 생겼어요');
                });
            }, 380);
        });
    }

    window.QAMonth = { open: open, close: closeSheet, bake: bake, months: months, gather: gather, defaultPicks: defaultPicks,
                       homePaint: homePaint, imageHTML: imageHTML, stageFor: stageFor, _openedAt: openedAt };
    window.refreshQaMonth = homePaint;

    function boot() {
        if (!document.getElementById('tab-home')) return;      // 문답 화면(diary.html)엔 홈 카드가 없다
        setTimeout(homePaint, 2600);
        setTimeout(homePaint, 7000);                           // 문답을 서버에서 받아온 뒤
        document.addEventListener('visibilitychange', function () { if (!document.hidden) homePaint(); });
        window.addEventListener('diary:saved', function () { setTimeout(homePaint, 300); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
