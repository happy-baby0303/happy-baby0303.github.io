/* ============================================================
   배냇함 — 문답 책 파일 (qabook.js · 빌드 319)

   둘 다 답해야 열리는 문답이 100쪽 모이면 책 한 권이 된다 (책장 · bookshelf.js).
   그런데 그 책이 화면 안에만 있었다. 손에 쥘 수 있게, 인쇄할 수 있는 PDF 로 굽는다.

     한 권    다 찬 권(100쪽) 또는 쓰는 중인 권 — 둘 다 쓴 날만, 책장과 같은 자리에서 자른다
     순서     표지 → 여는 쪽 → 차례 → 문답 → 맺는 쪽(판권)
     판형     A5(148×210mm). 1184×1680 으로 짜고(1px = 0.125mm) 1.5배로 굽는다 → 약 300dpi
     여백     둘레 1.7cm 안팎 — 스프링 · 무선 제본을 해도 글이 먹히지 않게
     꾸밈     '책 꾸미기' 에서 고른 표지 색 · 속지 무늬 그대로 (짝꿍 폰과 같은 책)
     본문     답은 명조(고운바탕) — 종이책 본문 글꼴. 질문 위에 몇 번째 질문 · 날짜 · 그때 아기 개월 수
     긴 답    한 쪽에 안 들어가면 글자를 두 단계까지 줄이고, 그래도 넘치면 다음 쪽으로 '이어서' (글을 자르지 않는다)
     저장     앱 → 다운로드 › 배냇함 · 안드로이드 웹 → 다운로드 · 아이폰 → 공유 창 · 컴퓨터 → 내려받기 (native.js)

   ⚠️ 굽는 동안 '누른 손' 이 식는다 → 다 구운 뒤 '저장하기' 를 한 번 더 받는다 (포토북과 같은 이유).
   ⚠️ 굽는 무대는 화면에선 투명하게 두고, html2canvas 가 복사한 쪽에서만 보이게 한다 (onclone).
      포토북처럼 그냥 두면 어두운 창 뒤로 커다란 종이가 비쳤다.
   ⚠️ 종이 색 · 속지 무늬는 캔버스에 직접 그리고, html2canvas 는 투명한 바탕에 글만 그려 그 위에 얹는다 (drawDeco 설명).
   ⚠️ 할머니 · 시터 선생님 폰엔 없다 (부부가 쓴 글이다 · qamonth 와 같은 원칙).
   ⚠️ 견주지 않는다 — 엄마 몇 자 · 아빠 몇 자 같은 숫자가 없다.
   diary.html 에서 qacore.js · bookshelf.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.QABook) return;

    var PW = 1184, PH = 1680, SCALE = 1.5;          // 148×210mm 와 꼭 같은 비율 → 1776×2520 (약 305dpi)
    var A5W = 148, A5H = 210;
    var M = 136, TOP = 144, BOT = 192, FOLIO_B = 92; // 17mm · 18mm · 24mm · 쪽 번호 11.5mm
    var SLACK = 34;                                   // 짤 때만 남기는 틈 — 구울 때 글꼴이 조금 달라도 넘치지 않게
    var PER = 100;
    var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    var SERIF = "'Gowun Batang', 'Noto Serif KR', 'Noto Serif CJK KR', serif";
    var SANS = "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    var GOLD = '#B98A2E';
    var SHEET = 'qabook-sheet', STAGE = 'qabook-stage';
    /* 글자 크기 (px · 1px = 0.125mm). 31px ≈ 11pt — 종이책 본문 크기.
       짤 때는 0~2 단계만 쓴다. 3~4 는 구울 때 글꼴이 늦게 와서 넘칠 때만. */
    var LV = [
        { q: 46, a: 31, n: 25, g: 64, lh: 1.88 },
        { q: 43, a: 29, n: 24, g: 56, lh: 1.85 },
        { q: 40, a: 27, n: 22, g: 48, lh: 1.8 },
        { q: 38, a: 25, n: 21, g: 42, lh: 1.78 },
        { q: 36, a: 23, n: 20, g: 38, lh: 1.75 }
    ];
    var BASE = { id: 'theme_beige', name: '크림 화이트', bg: '#FCFBF8', borderLeft: '#EAE5DF', textTitle: '#4A413C', textSub: '#A39992', line: '#EAE5DF' };

    /* ---------- 작은 도구 ---------- */
    function A() { return window.QA || null; }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function helper() { return get('tosil_role_locked') === 'viewer' || get('user_role') === 'senior'; }
    function babyName() { return String(get('tosil_babyName') || '').trim() || '우리 아기'; }
    function nameJ(j) { try { if (typeof window.babyCall === 'function') return window.babyCall(j); } catch (e) {} return babyName() + j; }
    function rgba(hex, a) {
        var h = String(hex || '#000').replace('#', '');
        if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
        var n = parseInt(h, 16) || 0;
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    }
    function plain(name) { return String(name || '').replace(/\s*\(기본\)\s*$/, ''); }

    /* ---------- 책 꾸미기 (diary.html 의 표지 · 속지) ---------- */
    function theme() {
        try {
            if (typeof window.themeOf === 'function' && typeof window.activeTheme === 'function') return window.themeOf(window.activeTheme()) || BASE;
        } catch (e) {}
        return BASE;
    }
    function pageId() { try { return typeof window.activePage === 'function' ? window.activePage() : 'page_plain'; } catch (e) { return 'page_plain'; } }
    function pageName() {
        var id = pageId(), l = window.PAGE_DB || [];
        for (var i = 0; i < l.length; i++) if (l[i].id === id) return plain(l[i].name);
        return '무늬 없음';
    }
    /* 속지 무늬 — diary.html pageDeco 와 같은 자리 · 같은 색. 미리보기 쪽(340px)의 치수에 s 를 곱한다.
       ⚠️ CSS 그대로 html2canvas 에 넘기면 안 된다. 점 모눈은 점 하나만 찍히고(배경 되풀이를 못 그림),
          '위아래 두 줄' 은 calc() 를 못 읽어 굽기가 통째로 멈췄다. 그래서 종이 · 무늬는 여기서 캔버스에 직접 그리고
          html2canvas 는 투명한 바탕에 글만 그린 뒤 그 위에 얹는다.
       선 굵기는 0.7s (≈0.3mm) — 미리보기의 1px 을 그대로 키우면(0.43mm) 종이에선 굵어 보인다 */
    function drawDeco(ctx, t, pid, px) {
        var s = PW / 340, k = s * px, W = ctx.canvas.width, H = ctx.canvas.height, L = t.line, hl = Math.max(1, 0.7 * k);
        var bar = function (x, y, w, h, c) { ctx.fillStyle = c || L; ctx.fillRect(x, y, w, h); };
        ctx.save();
        if (pid === 'page_dots') {
            ctx.fillStyle = L;
            for (var y = 0; y <= H + 1; y += 16 * k) for (var x = 0; x <= W + 1; x += 16 * k) {
                ctx.beginPath(); ctx.arc(x, y, 1.3 * k, 0, Math.PI * 2); ctx.fill();
            }
        } else if (pid === 'page_rule') {
            [18, 22].forEach(function (o) { bar(24 * k, o * k, W - 48 * k, hl); bar(24 * k, H - o * k - hl, W - 48 * k, hl); });
        } else if (pid === 'page_frame') {
            [[12, L], [16, rgba(L, 0.7)]].forEach(function (f) {
                var o = f[0] * k;
                bar(o, o, W - 2 * o, hl, f[1]); bar(o, H - o - hl, W - 2 * o, hl, f[1]);
                bar(o, o, hl, H - 2 * o, f[1]); bar(W - o - hl, o, hl, H - 2 * o, f[1]);
            });
        } else if (pid === 'page_corner') {
            var o = 14 * k, a = 16 * k;
            bar(o, o, a, hl); bar(o, o, hl, a);                                   // 왼쪽 위
            bar(W - o - a, o, a, hl); bar(W - o - hl, o, hl, a);                  // 오른쪽 위
            bar(o, H - o - hl, a, hl); bar(o, H - o - a, hl, a);                  // 왼쪽 아래
            bar(W - o - a, H - o - hl, a, hl); bar(W - o - hl, H - o - a, hl, a); // 오른쪽 아래
        }
        ctx.restore();
    }

    /* ---------- 이름 (미리보기 표지와 같은 셈 · 카카오 닉네임) ---------- */
    function names() {
        var FAKE = '육아동지';
        var my = get('kakao_nickname') || '', role = get('tosil_userRole') || 'husband';
        var mom = get('family_wife_name') || '', dad = get('family_husband_name') || '';
        if (my === FAKE) my = '';
        if (mom === FAKE) mom = '';
        if (dad === FAKE) dad = '';
        if (role === 'wife' && my) mom = my;
        if (role === 'husband' && my) dad = my;
        return { mom: mom, dad: dad };
    }

    /* ---------- 권 — 책장과 같은 자리에서 자른다 (둘 다 쓴 날의 차례로 100쪽씩) ---------- */
    function title(v) { var a = A(); return a && a.bookTitle ? a.bookTitle(v) : v + '권'; }
    function volumes() {
        var a = A(), d = a ? a.scan().done.slice() : [], full = Math.floor(d.length / PER), out = [];
        for (var v = 1; v <= full; v++) out.push({ vol: v, days: d.slice((v - 1) * PER, v * PER), making: false });
        var rest = d.slice(full * PER);
        if (rest.length) out.push({ vol: full + 1, days: rest, making: true });
        return out;
    }
    function findVol(want) {
        var vs = volumes();
        if (!vs.length) return null;
        if (want === 'making') return vs[vs.length - 1].making ? vs[vs.length - 1] : null;
        for (var i = 0; i < vs.length; i++) if (vs[i].vol === Number(want)) return vs[i];
        /* 고르지 않았으면 다 찬 책 가운데 마지막 권 — 인쇄할 책은 대개 끝난 책이다. 없으면 쓰는 중인 책 */
        var fin = vs.filter(function (v) { return !v.making; });
        return fin.length ? fin[fin.length - 1] : vs[vs.length - 1];
    }

    /* ---------- 한 쪽의 재료 ---------- */
    function clean(s) {
        return String(s == null ? '' : s).replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
    }
    function openedAt(d) {
        var a = Date.parse(d.husbandAt || ''), b = Date.parse(d.wifeAt || '');
        return Math.max(isNaN(a) ? 0 : a, isNaN(b) ? 0 : b);
    }
    function tagOf(day) {      // 한 달의 문답과 같은 이름표
        var c = typeof window.diaryCustomOf === 'function' ? window.diaryCustomOf(day) : null;
        if (c) return c.by === 'husband' ? '아빠의 질문' : (c.by === 'wife' ? '엄마의 질문' : '고른 질문');
        var sp = typeof window.diarySpecialOf === 'function' ? window.diarySpecialOf(day) : '';
        return sp ? (typeof window.diarySpecialName === 'function' ? window.diarySpecialName(sp) : sp) : '';
    }
    function dayInfo(day) {
        var a = A(), d = (a && a.read(day)) || {};
        var t = Date.parse(d.date || '');
        if (isNaN(t)) t = openedAt(d);
        return {
            day: Number(day), d: d, q: clean(a ? a.question(day) : ''), tag: tagOf(day), dt: t ? new Date(t) : null,
            mom: clean(d.wifeAns), dad: clean(d.husbandAns),
            momNote: clean(d.husbandNote), dadNote: clean(d.wifeNote)    // 엄마 답 아래엔 아빠가 남긴 한마디, 아빠 답 아래엔 엄마가 남긴 한마디
        };
    }
    function nth(day) { var a = A(); return a && a.nth ? a.nth(day) : day + '번째'; }
    function dot(dt) { return dt ? dt.getFullYear() + '. ' + pad(dt.getMonth() + 1) + '. ' + pad(dt.getDate()) : ''; }
    function longDate(dt, year) { return (year ? dt.getFullYear() + '년 ' : '') + (dt.getMonth() + 1) + '월 ' + dt.getDate() + '일'; }

    /* 그때 아기 개월 수 — 기념일(anniversaries.js)과 같은 셈: N개월 되는 날 = 태어난 날 + N달 (말일이면 그달 마지막 날) */
    function birth() {
        var m = String(get('tosil_startDate') || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    }
    function plusMonths(d, n) {
        var y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate(), last = new Date(y, m + 1, 0).getDate();
        return new Date(y, m, Math.min(day, last));
    }
    function ageText(dt) {
        var b = birth();
        if (!b || !dt) return '';
        var a = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        if (a < b) return '';
        var n = (a.getFullYear() - b.getFullYear()) * 12 + (a.getMonth() - b.getMonth());
        if (n > 0 && plusMonths(b, n) > a) n--;
        return n >= 1 ? '생후 ' + n + '개월' : '';    // 한 달이 안 된 날은 적지 않는다 (날수는 세는 법이 여럿이라)
    }
    function dateAge(inf) {
        var a = ageText(inf.dt);
        if (a && a === inf.tag) a = '';               // '생후 9개월' 질문 쪽에 '생후 9개월' 이 두 번
        return [dot(inf.dt), a].filter(Boolean).join(' · ');
    }

    /* ---------- 쪽 판 ---------- */
    function interior(t, bare, head, body, folio, planning) {
        return '<div style="width:' + PW + 'px;height:' + PH + 'px;box-sizing:border-box;position:relative;overflow:hidden;' +
                'background:' + (bare ? 'transparent' : t.bg) + ';font-family:' + SANS + ';color:' + t.textTitle + ';">' +
            '<div style="position:absolute;left:' + M + 'px;right:' + M + 'px;top:' + TOP + 'px;bottom:' + BOT + 'px;display:flex;flex-direction:column;">' +
                head +
                '<div data-bx="1" style="flex:1;min-height:0;overflow:hidden;position:relative;">' + body +
                    (planning ? '<div style="height:' + SLACK + 'px;"></div>' : '') + '</div>' +
            '</div>' +
            (folio ? '<div style="position:absolute;left:0;right:0;bottom:' + FOLIO_B + 'px;text-align:center;font-size:21px;font-weight:600;' +
                     'letter-spacing:2px;color:' + t.textSub + ';">' + folio + '</div>' : '') +
        '</div>';
    }

    function coverHTML(t, b, bare) {
        var nm = function (role, n) { return n ? role + ' <span style="font-weight:700;">' + esc(n) + '</span>' : role; };
        var showVol = b.title !== b.vol + '권';
        return '<div style="width:' + PW + 'px;height:' + PH + 'px;box-sizing:border-box;position:relative;overflow:hidden;' +
                'background:' + (bare ? 'transparent' : t.bg) + ';font-family:' + SANS + ';color:' + t.textTitle + ';text-align:center;">' +
            '<div style="position:absolute;left:' + M + 'px;right:' + M + 'px;top:318px;">' +
                '<div style="font-size:25px;font-weight:600;letter-spacing:6px;color:' + t.textSub + ';">엄마 아빠가 같이 쓴 문답</div>' +
                '<div style="font-family:' + SERIF + ';font-size:140px;font-weight:700;letter-spacing:-4px;line-height:1.2;margin-top:62px;">「' + esc(b.title) + '」</div>' +
                (showVol ? '<div style="font-family:' + SERIF + ';font-size:36px;color:' + t.textSub + ';margin-top:28px;">' + b.vol + '권</div>' : '') +
                '<div style="width:68px;height:2px;background:' + rgba(t.textSub, 0.4) + ';margin:104px auto 94px;"></div>' +
                '<div style="font-family:' + SERIF + ';font-size:56px;font-weight:700;letter-spacing:-1px;line-height:1.3;">' + esc(b.baby) + '</div>' +
                (b.born ? '<div style="font-size:24px;font-weight:600;letter-spacing:2px;color:' + t.textSub + ';margin-top:20px;">' + b.born + '</div>' : '') +
                '<div style="font-size:28px;font-weight:500;line-height:1.8;margin-top:60px;word-break:keep-all;">' +
                    nm('엄마', b.mom) + '<span style="color:' + t.textSub + ';margin:0 16px;">·</span>' + nm('아빠', b.dad) + '</div>' +
            '</div>' +
            '<div style="position:absolute;left:0;right:0;bottom:116px;">' +
                '<div style="font-size:22px;font-weight:600;letter-spacing:1px;color:' + t.textSub + ';">' + b.span + '</div>' +
                '<div style="font-size:20px;font-weight:700;letter-spacing:7px;color:' + t.textSub + ';margin-top:20px;">배냇함</div>' +
            '</div>' +
        '</div>';
    }

    function openingHTML(t, bare, b) {
        return interior(t, bare, '',
            '<div style="height:100%;display:flex;flex-direction:column;justify-content:center;text-align:center;">' +
                '<div style="font-family:' + SERIF + ';font-size:40px;line-height:1.95;letter-spacing:-0.5px;">하루에 한 질문.<br>둘 다 답해야<br>서로의 답이 열렸어요.</div>' +
                '<div style="width:2px;height:86px;background:' + rgba(t.textSub, 0.4) + ';margin:76px auto;"></div>' +
                '<div style="font-size:26px;font-weight:600;line-height:1.95;color:' + t.textSub + ';word-break:keep-all;">' +
                    esc(b.spanLong) + '<br>엄마 아빠가 같이 답한 질문 ' + b.count + '개</div>' +
            '</div>', '', false);
    }

    function tocHTML(t, bare, rows, first, planning, tight) {
        var f = tight ? [25, 13, 21] : [27, 15, 23];       // 질문 글자 · 줄 위아래 · 달
        var body = (first
                ? '<div style="font-family:' + SERIF + ';font-size:54px;font-weight:700;letter-spacing:-1px;margin-bottom:56px;">차례</div>'
                : '<div style="font-size:22px;font-weight:600;letter-spacing:2px;color:' + t.textSub + ';margin-bottom:40px;">차례</div>') +
            rows.map(function (r, i) {
                if (r.k === 'm') {
                    return '<div style="font-size:' + f[2] + 'px;font-weight:700;letter-spacing:1px;color:' + t.textSub + ';margin:' + (i === 0 ? 0 : 44) + 'px 0 6px;">' +
                        esc(r.label) + (r.again ? '<span style="font-weight:600;"> · 이어서</span>' : '') + '</div>';
                }
                return '<div style="display:flex;align-items:baseline;gap:26px;padding:' + f[1] + 'px 0;border-bottom:1px solid ' + rgba(t.line, 0.9) + ';">' +
                    '<div style="flex:1;min-width:0;font-family:' + SERIF + ';font-size:' + f[0] + 'px;line-height:1.55;word-break:keep-all;overflow-wrap:break-word;">' + esc(r.q) +
                        (r.tag ? '<span style="font-family:' + SANS + ';font-size:' + (f[0] - 6) + 'px;font-weight:700;color:' + GOLD + ';margin-left:12px;white-space:nowrap;">' + esc(r.tag) + '</span>' : '') +
                    '</div>' +
                    '<div style="flex-shrink:0;width:72px;text-align:right;font-size:' + (f[0] - 4) + 'px;font-weight:600;color:' + t.textSub + ';">' + (r.page || '000') + '</div>' +
                '</div>';
            }).join('');
        return interior(t, bare, '', body, '', planning);
    }

    function qaHTML(t, bare, inf, lv, items, cont, folio, planning) {
        var L = LV[lv];
        var left = esc(nth(inf.day)) + ' 질문' + (cont ? ' · 이어서'
            : (inf.tag ? ' · <span style="color:' + GOLD + ';font-weight:700;">' + esc(inf.tag) + '</span>' : ''));
        var head = '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:28px;flex-shrink:0;font-size:22px;font-weight:600;' +
                   'color:' + t.textSub + ';padding-bottom:28px;border-bottom:2px solid ' + t.line + ';">' +
                   '<span>' + left + '</span><span style="flex-shrink:0;">' + esc(dateAge(inf)) + '</span></div>';
        var body = items.map(function (it, i) {
            if (it.k === 'q') {
                return '<div style="font-family:' + SERIF + ';font-size:' + L.q + 'px;font-weight:700;line-height:1.62;letter-spacing:-0.5px;' +
                       'word-break:keep-all;overflow-wrap:break-word;margin:' + Math.round(L.q * 1.3) + 'px 0 ' + Math.round(L.q * 1.32) + 'px;">' + esc(inf.q) + '</div>';
            }
            if (it.k === 'who') {
                return '<div style="display:flex;align-items:center;gap:14px;font-size:22px;font-weight:700;letter-spacing:3px;color:' + t.textSub + ';' +
                       'margin:' + (i === 0 || !it.gap ? 0 : L.g) + 'px 0 20px;">' +
                       '<span style="display:inline-block;width:36px;height:2px;background:' + t.textSub + ';opacity:.55;"></span>' +
                       it.who + (it.cont ? '<span style="font-weight:600;letter-spacing:1px;"> · 이어서</span>' : '') + '</div>';
            }
            if (it.k === 't') {
                return '<div style="font-family:' + SERIF + ';font-size:' + L.a + 'px;line-height:' + L.lh + ';white-space:pre-wrap;' +
                       'word-break:keep-all;overflow-wrap:break-word;">' + esc(it.s) + '</div>';
            }
            /* 한마디 — 서로의 답이 열린 뒤 짝꿍 답에 남긴 한 줄 */
            return '<div style="margin-top:' + (i === 0 ? 0 : 26) + 'px;padding:18px 24px;border-radius:16px;background:' + rgba(t.line, 0.5) + ';' +
                   'font-size:' + L.n + 'px;line-height:1.7;word-break:keep-all;overflow-wrap:break-word;">' +
                   '<span style="font-weight:700;color:' + t.textSub + ';margin-right:14px;">' + it.who + '의 한마디</span>' +
                   '<span style="font-family:' + SERIF + ';">' + esc(it.s) + '</span></div>';
        }).join('');
        return interior(t, bare, head, '<div style="padding-top:' + (cont ? 56 : 0) + 'px;">' + body + '</div>', folio, planning);
    }

    function endHTML(t, bare, b) {
        var row = function (k, v) {
            return '<div style="display:flex;gap:10px;"><span style="flex-shrink:0;width:124px;">' + k + '</span><span style="color:' + t.textTitle + ';word-break:keep-all;">' + v + '</span></div>';
        };
        var who = [b.mom ? '엄마 ' + esc(b.mom) : '엄마', b.dad ? '아빠 ' + esc(b.dad) : '아빠'].join(' · ');
        var headLine = b.making ? '다음 쪽은<br>아직 비어 있어요' : '「' + esc(b.title) + '」' + esc(b.ig) + '<br>여기까지예요';
        var sub = b.making ? '' : '이야기는 ' + (b.vol + 1) + '권 「' + esc(title(b.vol + 1)) + '」' + esc(b.igNext) + ' 이어져요.';
        var stats = '질문 ' + b.count + '개' + (b.notes ? ' · 서로 남긴 한마디 ' + b.notes + '번' : '');
        return interior(t, bare, '',
            '<div style="position:absolute;left:0;right:0;top:250px;text-align:center;">' +
                '<div style="font-family:' + SERIF + ';font-size:52px;font-weight:700;letter-spacing:-1.5px;line-height:1.5;">' + headLine + '</div>' +
                (sub ? '<div style="font-size:26px;font-weight:500;line-height:1.9;color:' + t.textSub + ';margin-top:40px;">' + sub + '</div>' : '') +
                '<div style="font-size:23px;font-weight:600;letter-spacing:.5px;color:' + t.textSub + ';margin-top:' + (sub ? 64 : 72) + 'px;">' + stats + '</div>' +
            '</div>' +
            /* 판권 — 종이책 맨 뒤의 그 쪽 */
            '<div style="position:absolute;left:0;right:0;bottom:0;border-top:2px solid ' + t.line + ';padding-top:32px;font-size:22px;font-weight:500;line-height:2.05;color:' + t.textSub + ';">' +
                '<div style="font-family:' + SERIF + ';font-size:27px;font-weight:700;color:' + t.textTitle + ';margin-bottom:12px;">우리의 문답 ' + b.vol + '권' +
                    (b.title !== b.vol + '권' ? ' 「' + esc(b.title) + '」' : '') + '</div>' +
                row('쓴 사람', who) +
                row('담은 날', esc(b.span)) +
                row('만든 날', esc(b.made)) +
                row('만든 곳', '배냇함') +
            '</div>', '', false);
    }

    /* 「처음」은 · 「나란히」는 · 「나란히」로 — 받침에 맞춘 조사 ('으로' 는 ㄹ 받침이면 '로') */
    function josa(word, a, b) {
        var c = String(word || '').replace(/[」\s]+$/, '').slice(-1).charCodeAt(0);
        if (!(c >= 0xAC00 && c <= 0xD7A3)) return b;
        var jong = (c - 0xAC00) % 28;
        if (a === '으로' && jong === 8) return b;
        return jong ? a : b;
    }

    /* ---------- 짜기 (무대에 올려 재 본다) ---------- */
    function makeStage() {
        var old = document.getElementById(STAGE);
        if (old && old.parentNode) old.parentNode.removeChild(old);
        var s = document.createElement('div');
        s.id = STAGE;
        s.setAttribute('aria-hidden', 'true');
        s.style.cssText = 'position:fixed;top:0;left:0;width:' + PW + 'px;height:' + PH + 'px;overflow:hidden;opacity:0;z-index:-9999;pointer-events:none;';
        document.body.appendChild(s);
        return s;
    }
    function overflows(st) {
        var bx = st.querySelector('[data-bx]');
        return !!bx && bx.scrollHeight > bx.clientHeight + 1;
    }
    function fits(st, html) { st.innerHTML = html; return !overflows(st); }

    function dayItems(inf) {
        var it = [{ k: 'q' }, { k: 'who', who: '엄마' }, { k: 't', who: '엄마', s: inf.mom }];
        if (inf.momNote) it.push({ k: 'n', who: '아빠', s: inf.momNote });
        it.push({ k: 'who', who: '아빠', gap: true }, { k: 't', who: '아빠', s: inf.dad });
        if (inf.dadNote) it.push({ k: 'n', who: '엄마', s: inf.dadNote });
        return it;
    }
    /* 이 쪽에 들어가는 만큼 — 들어가는 가장 긴 앞부분. 낱말 가운데서 자르지 않는다 */
    function cutText(test, cur, it, min) {
        var s = it.s, lo = 0, hi = s.length;
        while (hi - lo > 1) {
            var mid = (lo + hi) >> 1;
            if (test(cur.concat([{ k: 't', who: it.who, s: s.slice(0, mid) }]))) lo = mid; else hi = mid;
        }
        if (lo < min) return 0;
        var back = s.slice(0, lo), sp = Math.max(back.lastIndexOf(' '), back.lastIndexOf('\n'));
        if (sp > 0 && lo - sp < 16) lo = sp;
        return lo;
    }
    function planDay(st, t, inf) {
        var items = dayItems(inf);
        for (var lv = 0; lv < 3; lv++) {
            if (fits(st, qaHTML(t, false, inf, lv, items, false, '', true))) return [{ type: 'qa', inf: inf, lv: lv, items: items, cont: false }];
        }
        /* 가장 작은 글자로도 한 쪽에 안 들어간다 → 보통 크기로 다음 쪽에 이어서 */
        var out = [], cur = [], cont = false, queue = items.slice(), guard = 0;
        var test = function (list) { return fits(st, qaHTML(t, false, inf, 0, list, cont, '', true)); };
        while (queue.length && guard++ < 500) {
            var it = queue.shift();
            cur.push(it);
            if (test(cur)) continue;
            cur.pop();
            var split = false;
            if (it.k === 't') {
                var cut = cutText(test, cur, it, cur.length <= 1 ? 1 : 40);    // 쪽 끝에 한 줄만 남기지 않는다
                if (cut) {
                    var headTxt = it.s.slice(0, cut).replace(/\s+$/, ''), rest = it.s.slice(cut).replace(/^\s+/, '');
                    cur.push({ k: 't', who: it.who, s: headTxt });
                    if (rest) queue.unshift({ k: 'who', who: it.who, cont: true }, { k: 't', who: it.who, s: rest });
                    split = true;
                }
            }
            if (!split) {
                queue.unshift(it);
                if (cur.length && cur[cur.length - 1].k === 'who') queue.unshift(cur.pop());    // 이름표만 쪽 끝에 남지 않게
                if (!cur.length) cur.push(queue.shift());                                       // 빈 쪽에도 안 들어가는 건 없지만, 멈추지 않게
            }
            out.push({ type: 'qa', inf: inf, lv: 0, items: cur, cont: cont });
            cur = [];
            cont = true;
        }
        if (cur.length) out.push({ type: 'qa', inf: inf, lv: 0, items: cur, cont: cont });
        return out;
    }
    function planToc(st, t, infos) {
        var rows = [], last = '';
        infos.forEach(function (inf) {
            var mk = inf.dt ? inf.dt.getFullYear() + '년 ' + (inf.dt.getMonth() + 1) + '월' : '';
            if (mk && mk !== last) { rows.push({ k: 'm', label: mk }); last = mk; }
            rows.push({ k: 'e', day: inf.day, q: inf.q, tag: inf.tag, page: 0 });
        });
        var parts = [], cur = [], month = '', first = true, i = 0, guard = 0;
        while (i < rows.length && guard++ < 2000) {
            var r = rows[i];
            cur.push(r);
            if (fits(st, tocHTML(t, false, cur, first, true))) { if (r.k === 'm') month = r.label; i++; continue; }
            cur.pop();
            var real = cur.filter(function (x) { return !x.again; }).length, end = cur[cur.length - 1];
            var lone = end && end.k === 'm' && !end.again;
            if (lone && real > 1) { cur.pop(); i--; }                       // 달 이름이 쪽 끝에 혼자 남지 않게 — 첫 줄과 같이 넘긴다
            else if (!real || lone) { cur.push(r); if (r.k === 'm') month = r.label; i++; }   // 빈 쪽에도 안 들어가는 줄은 없지만, 멈추지 않게
            parts.push(cur);
            first = false;
            cur = [];
            if (rows[i] && rows[i].k === 'e' && month) cur.push({ k: 'm', label: month, again: true });   // 달이 이어지면 새 쪽에 달 이름을 다시
        }
        if (cur.filter(function (x) { return !x.again; }).length) parts.push(cur);
        return parts;
    }
    function bookInfo(v, infos) {
        var n = names(), first = infos[0] && infos[0].dt, last = infos.length && infos[infos.length - 1].dt;
        var b = birth(), notes = 0, now = new Date();
        infos.forEach(function (x) { if (x.momNote) notes++; if (x.dadNote) notes++; });
        var span = first ? (dot(first) + (last && dot(last) !== dot(first) ? ' — ' + dot(last) : '')) : '';
        var spanLong = !first ? '' : (last && dot(last) !== dot(first)
            ? longDate(first, true) + '부터 ' + longDate(last, last.getFullYear() !== first.getFullYear()) + '까지'
            : longDate(first, true));
        var tt = title(v.vol);
        return {
            vol: v.vol, title: tt, making: v.making, count: infos.length, notes: notes,
            baby: babyName(), born: b ? dot(b) : '', mom: n.mom, dad: n.dad,
            span: span, spanLong: spanLong, made: dot(now),
            ig: josa(tt, '은', '는'), igNext: josa(title(v.vol + 1), '으로', '로')
        };
    }
    /* 한 권을 쪽으로 — 표지 · 여는 쪽 · 차례 · 문답 · 맺는 쪽. 쪽 번호는 PDF 쪽 번호와 같다 (인쇄소와 같은 번호로 말하게) */
    function plan(st, t, v) {
        var infos = v.days.map(dayInfo);
        var body = [];
        infos.forEach(function (inf) { planDay(st, t, inf).forEach(function (p) { body.push(p); }); });
        var toc = planToc(st, t, infos);
        var start = 3 + toc.length, at = {};
        body.forEach(function (p, i) { p.folio = start + i; if (!p.cont) at[p.inf.day] = p.folio; });
        toc.forEach(function (rows) { rows.forEach(function (r) { if (r.k === 'e') r.page = at[r.day] || ''; }); });
        var pages = [{ type: 'cover' }, { type: 'open' }];
        toc.forEach(function (rows, i) { pages.push({ type: 'toc', rows: rows, first: i === 0 }); });
        body.forEach(function (p) { pages.push(p); });
        pages.push({ type: 'end' });
        return { pages: pages, book: bookInfo(v, infos), infos: infos, tocPages: toc.length };
    }
    function pageHTML(p, t, bare, b, lv) {
        if (p.type === 'cover') return coverHTML(t, b, bare);
        if (p.type === 'open') return openingHTML(t, bare, b);
        if (p.type === 'toc') return tocHTML(t, bare, p.rows, p.first, false, lv > 0);
        if (p.type === 'end') return endHTML(t, bare, b);
        return qaHTML(t, bare, p.inf, lv, p.items, p.cont, String(p.folio), false);
    }

    /* ---------- 굽기 ---------- */
    function need(src, ok) {
        if (ok()) return Promise.resolve(true);
        return new Promise(function (res) {
            var done = false, fin = function () { if (!done) { done = true; res(!!ok()); } };
            var s = document.createElement('script');
            s.src = src; s.async = true;
            s.onload = fin; s.onerror = fin;
            document.head.appendChild(s);
            setTimeout(fin, 15000);
        });
    }
    function haveH2C() { return typeof window.html2canvas === 'function'; }
    function havePDF() { return !!(window.jspdf && window.jspdf.jsPDF); }

    /* 글꼴을 먼저 받아 둔다 — 늦게 오면 잰 줄 수와 구운 줄 수가 달라진다 */
    function loadFonts(infos, b) {
        var F = document.fonts;
        if (!F || typeof F.load !== 'function') return Promise.resolve();
        var words = '엄마 아빠가 같이 쓴 문답 차례 이어서 번째 질문 생후 개월 여기까지예요 다음 쪽은 아직 비어 있어요 이야기는 권으로 이어져요 ' +
                    '서로 남긴 한마디 번 쓴 사람 담은 날 만든 날 만든 곳 배냇함 우리의 하루에 한 질문 둘 다 답해야 서로의 답이 열렸어요 ' +
                    '년월일부터까지 첫 ·「」—0123456789. ' + [b.title, b.baby, b.mom, b.dad, title(b.vol + 1)].join(' ');
        var text = words + infos.map(function (x) { return [x.q, x.tag, x.mom, x.dad, x.momNote, x.dadNote].join(' '); }).join(' ');
        var jobs = ['700 46px "Gowun Batang"', '400 31px "Gowun Batang"', '500 22px Pretendard', '600 22px Pretendard', '700 22px Pretendard']
            .map(function (f) { try { return F.load(f, text).catch(function () {}); } catch (e) { return Promise.resolve(); } });
        return Promise.race([Promise.all(jobs), wait(12000)]).then(function () {
            return Promise.race([F.ready, wait(3000)]);
        });
    }

    async function shoot(st, p, t, pid, b) {
        var max = p.type === 'qa' ? LV.length - 1 : (p.type === 'toc' ? 1 : 0), lv = p.type === 'qa' ? p.lv : 0;
        st.innerHTML = pageHTML(p, t, true, b, lv);
        while (lv < max && overflows(st)) { lv++; st.innerHTML = pageHTML(p, t, true, b, lv); }   // 글을 자르지 않는다
        await wait(30);
        var canvas = await window.html2canvas(st.firstChild, {
            scale: SCALE, backgroundColor: null, useCORS: true, logging: false,
            width: PW, height: PH, windowWidth: PW, windowHeight: PH, scrollX: 0, scrollY: 0,
            ignoreElements: function (el) { return el.parentNode === document.body && el.id !== STAGE; },
            onclone: function (doc) { var c = doc.getElementById(STAGE); if (c) c.style.opacity = '1'; }
        });
        var out = document.createElement('canvas');
        out.width = canvas.width; out.height = canvas.height;
        var ctx = out.getContext('2d');
        ctx.fillStyle = t.bg;
        ctx.fillRect(0, 0, out.width, out.height);
        if (p.type !== 'cover') drawDeco(ctx, t, pid, out.width / PW);     // 표지엔 무늬를 얹지 않는다 (책 꾸미기와 같은 규칙)
        ctx.drawImage(canvas, 0, 0);
        var jpg = out.toDataURL('image/jpeg', 0.86);
        try { canvas.width = 0; canvas.height = 0; out.width = 0; out.height = 0; } catch (e) {}   // 캔버스 메모리를 바로 돌려준다 (구형 폰)
        return jpg;
    }

    var job = null, last = null;
    async function bake(v, show) {
        var me = { cancel: false };
        job = me;
        var st = null, lock = null;
        show = show || function () {};
        try {
            show(0, 1, '도구를 불러오는 중이에요');
            var ok = await Promise.all([need(H2C, haveH2C), need(JSPDF, havePDF)]);
            if (!ok[0] || !ok[1]) return { ok: false, why: 'lib' };
            if (me.cancel) return { ok: false, why: 'cancel' };
            /* 굽는 동안 화면이 꺼지면 (특히 아이폰) 굽기가 멈춘다 — 될 때만 화면을 켜 둔다 */
            try {
                if (navigator.wakeLock && navigator.wakeLock.request) {
                    navigator.wakeLock.request('screen').then(function (l) { if (job === me) lock = l; else l.release(); }).catch(function () {});
                }
            } catch (e) {}
            var t = theme(), pid = pageId();
            st = makeStage();
            show(0, 1, '쪽을 짜는 중이에요');
            var infos0 = v.days.map(dayInfo);
            await loadFonts(infos0, bookInfo(v, infos0));
            if (me.cancel) return { ok: false, why: 'cancel' };
            var P = plan(st, t, v), pages = P.pages, b = P.book;
            var pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5', compress: true });
            var thumbs = [], keep = [0, 2, 2 + P.tocPages];      // 표지 · 차례 · 첫 문답 쪽
            for (var i = 0; i < pages.length; i++) {
                if (me.cancel) return { ok: false, why: 'cancel' };
                show(i, pages.length, (i + 1) + ' / ' + pages.length + '쪽 굽는 중');
                var jpg = await shoot(st, pages[i], t, pid, b);
                if (i > 0) pdf.addPage('a5', 'portrait');
                pdf.addImage(jpg, 'JPEG', 0, 0, A5W, A5H, undefined, 'FAST');
                if (keep.indexOf(i) > -1) thumbs.push(jpg);
                await wait(40);
            }
            show(pages.length, pages.length, '책으로 묶는 중이에요');
            await wait(30);
            var blob = pdf.output('blob');
            var tt = b.title !== b.vol + '권' ? ' ' + b.title : '';
            last = {
                ok: true, blob: blob, pages: pages.length, vol: b.vol, title: b.title, thumbs: thumbs,
                name: (nameJ('네') + ' 문답 ' + b.vol + '권' + tt + '.pdf').replace(/[\\/:*?"<>|]/g, ''),
                share: nameJ('네') + ' 문답 ' + b.vol + '권'
            };
            return last;
        } catch (e) {
            console.error('[문답 책] 굽기 실패', e);
            return { ok: false, why: 'fail' };
        } finally {
            if (st && st.parentNode) st.parentNode.removeChild(st);
            if (lock) { try { lock.release(); } catch (e) {} }
            if (job === me) job = null;
        }
    }

    /* ---------- 저장 — 폰에서는 공유 창에 태운다 (앱 · 안드로이드 웹은 native.js 가 먼저 폰에 저장) ---------- */
    function isPhone() {
        var ua = navigator.userAgent || '';
        return !!window.__NATIVE_APP__ || /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }
    function whereText() {
        var ua = navigator.userAgent || '';
        if (window.__NATIVE_APP__) return "휴대폰 '다운로드 › 배냇함' 폴더에 저장돼요";
        if (/Android/i.test(ua)) return "휴대폰 '다운로드' 폴더에 저장돼요";
        if (isPhone()) return "창이 뜨면 '파일에 저장'을 누르세요";
        return '내려받기 폴더에 저장돼요';
    }
    function download(r) {
        var url = URL.createObjectURL(r.blob), a = document.createElement('a');
        a.href = url; a.download = r.name; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        if (!window.__NATIVE_APP__) toast('책 파일을 내려받았어요');      // 앱은 native.js 가 '…에 저장했어요' 를 띄운다
    }
    function deliver(r) {
        if (!r || !r.blob) return Promise.resolve();
        var file = null;
        try { file = new File([r.blob], r.name, { type: 'application/pdf' }); } catch (e) { file = null; }
        if (file && isPhone() && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
            var can = false;
            try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
            if (can) {
                return navigator.share({ files: [file], title: r.share }).catch(function (e) {
                    if (e && e.name === 'AbortError') return;        // 사람이 닫은 건 실패가 아니다
                    download(r);
                });
            }
        }
        download(r);
        return Promise.resolve();
    }

    /* ---------- 창 ---------- */
    var CSS =
        '#' + SHEET + '{z-index:9400;}' +              /* 책장 펼친 책(9200) · 미리보기(9100) 위로 */
        '.qb{padding:2px 20px 22px;}' +
        '.qb-top{display:flex;gap:18px;align-items:center;}' +
        '.qb-cover{width:86px;height:122px;flex-shrink:0;border-radius:2px 6px 6px 2px;border-left:4px solid;box-sizing:border-box;' +
            'box-shadow:3px 8px 20px rgba(80,60,40,0.16);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:8px;}' +
        '.qb-cv-t{font-family:var(--serif);font-size:15px;font-weight:700;letter-spacing:-0.5px;line-height:1.3;word-break:keep-all;}' +
        '.qb-cv-n{font-family:var(--serif);font-size:10.5px;margin-top:5px;}' +
        '.qb-sum{min-width:0;}' +
        '.qb-sum-t{font-family:var(--serif);font-size:18px;font-weight:700;color:var(--ink);letter-spacing:-0.4px;}' +
        '.qb-sum-m{font-size:13px;font-weight:700;color:var(--sub);margin-top:6px;}' +
        '.qb-sum-s{font-size:12px;font-weight:600;color:var(--mute);margin-top:6px;line-height:1.55;word-break:keep-all;}' +
        '.qb-link{background:none;border:none;padding:0 0 0 4px;font:inherit;font-weight:700;color:var(--gold);cursor:pointer;text-decoration:underline;text-underline-offset:3px;}' +
        '.qb-vols{display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;}' +
        '.qb-vol{padding:9px 13px;border-radius:12px;border:1px solid var(--line);background:transparent;font:inherit;font-size:13px;font-weight:700;color:var(--sub);cursor:pointer;}' +
        '.qb-vol.on{background:var(--ink);border-color:var(--ink);color:var(--paper);}' +
        '.qb-info{list-style:none;margin:20px 0 0;padding:14px 0 0;border-top:1px solid var(--line);}' +
        '.qb-info li{position:relative;padding-left:13px;font-size:12.5px;font-weight:600;color:var(--sub);line-height:1.6;margin-bottom:6px;word-break:keep-all;}' +
        '.qb-info li::before{content:"";position:absolute;left:1px;top:9px;width:4px;height:4px;border-radius:50%;background:var(--mute);}' +
        '.qb-act{margin-top:10px;}' +
        '.qb-hint{font-size:12px;font-weight:600;color:var(--mute);text-align:center;margin-top:9px;line-height:1.5;word-break:keep-all;}' +
        '.qb-bar{height:6px;border-radius:3px;background:var(--tint);overflow:hidden;margin-top:18px;}' +
        '.qb-bar i{display:block;height:100%;width:0;background:var(--gold);transition:width .25s;}' +
        '.qb-state{font-size:13.5px;font-weight:700;color:var(--ink);text-align:center;margin-top:12px;}' +
        '.qb-stop{display:block;margin:10px auto 0;background:none;border:none;font:inherit;font-size:12.5px;font-weight:700;color:var(--sub);cursor:pointer;padding:6px 10px;}' +
        '.qb-thumbs{display:flex;gap:10px;justify-content:center;margin-top:16px;}' +
        '.qb-thumbs img{width:76px;height:108px;object-fit:cover;border-radius:2px 5px 5px 2px;box-shadow:2px 6px 16px rgba(80,60,40,0.16);display:block;}' +
        '.qb-done{font-size:14px;font-weight:800;color:var(--ink);text-align:center;margin-top:14px;}';
    function injectCSS() {
        if (document.getElementById('qabook-css')) return;
        var s = document.createElement('style');
        s.id = 'qabook-css';
        s.textContent = CSS;
        document.head.appendChild(s);
    }

    var cur = null, res = null;      // 고른 권 · 다 구운 책
    function sheetEl() { return document.getElementById(SHEET); }
    function close() {
        if (job) job.cancel = true;
        res = null; last = null;            // 다 구운 책(수 MB)을 붙들고 있지 않는다
        var w = sheetEl();
        if (!w) return;
        w.classList.remove('show');
        setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 260);
    }
    function sizeText(n) { return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

    function paint() {
        var w = sheetEl();
        if (!w || !cur) return;
        var t = theme(), vs = volumes();
        var tt = title(cur.vol), showVol = tt !== cur.vol + '권';
        var top =
            '<div class="qb-top">' +
                '<div class="qb-cover" style="background:' + t.bg + ';border-left-color:' + t.borderLeft + ';color:' + t.textTitle + ';">' +
                    '<div class="qb-cv-t">「' + esc(tt) + '」</div>' + (showVol ? '<div class="qb-cv-n" style="color:' + t.textSub + ';">' + cur.vol + '권</div>' : '') +
                '</div>' +
                '<div class="qb-sum">' +
                    '<div class="qb-sum-t">' + cur.vol + '권' + (showVol ? ' 「' + esc(tt) + '」' : '') + '</div>' +
                    '<div class="qb-sum-m">' + (cur.making ? '쓰는 중 · 지금까지 ' + cur.days.length + '쪽' : '다 찬 책 · ' + cur.days.length + '쪽') + '</div>' +
                    '<div class="qb-sum-s">표지 ' + esc(plain(t.name)) + ' · 속지 ' + esc(pageName()) +
                        (typeof window.openStoreModal === 'function' ? '<button type="button" class="qb-link" id="qb-deco">바꾸기</button>' : '') + '</div>' +
                '</div>' +
            '</div>';
        var pick = vs.length > 1 ? '<div class="qb-vols">' + vs.map(function (v) {
            return '<button type="button" class="qb-vol' + (v.vol === cur.vol ? ' on' : '') + '" data-v="' + v.vol + '">' +
                v.vol + '권' + (v.making ? ' · 쓰는 중' : '') + '</button>';
        }).join('') + '</div>' : '';
        var info =
            '<ul class="qb-info">' +
                '<li>A5(148×210mm) · 인쇄해도 또렷한 300dpi예요</li>' +
                '<li>표지 · 여는 쪽 · 차례 · 문답 · 맺는 쪽 순서로 담겨요</li>' +
                '<li>둘레 여백을 1.5cm 넘게 둬서 제본해도 글이 먹히지 않아요</li>' +
            '</ul>';
        w.querySelector('.qb').innerHTML = top + pick + info + '<div class="qb-act" id="qb-act"></div>';
        var d = w.querySelector('#qb-deco');
        if (d) d.onclick = function () { close(); setTimeout(function () { window.openStoreModal(); }, 280); };
        Array.prototype.forEach.call(w.querySelectorAll('.qb-vol'), function (b) {
            b.onclick = function () {
                if (job) return;
                var v = findVol(Number(b.getAttribute('data-v')));
                if (v) { cur = v; res = null; paint(); }
            };
        });
        act(res ? 'done' : 'idle');
    }
    function act(state, now, total, label) {
        var box = document.getElementById('qb-act');
        if (!box) return;
        if (state === 'idle') {
            box.innerHTML = '<button type="button" class="qa-btn solid" id="qb-go">PDF 만들기</button>' +
                '<div class="qb-hint">만드는 동안 이 화면을 켜 두세요</div>';
            box.querySelector('#qb-go').onclick = go;
        } else if (state === 'run') {
            var pct = total ? Math.min(100, Math.round(now / total * 100)) : 0;
            if (!box.querySelector('.qb-bar')) {
                box.innerHTML = '<div class="qb-bar"><i></i></div><div class="qb-state"></div>' +
                    '<div class="qb-hint">만드는 동안 이 화면을 켜 두세요</div>' +
                    '<button type="button" class="qb-stop" id="qb-stop">그만두기</button>';
                box.querySelector('#qb-stop').onclick = function () { if (job) job.cancel = true; };
            }
            box.querySelector('.qb-bar i').style.width = pct + '%';
            box.querySelector('.qb-state').textContent = label || '';
        } else if (state === 'done' && res) {
            box.innerHTML =
                (res.thumbs && res.thumbs.length ? '<div class="qb-thumbs">' + res.thumbs.map(function (u) { return '<img alt="" src="' + u + '">'; }).join('') + '</div>' : '') +
                '<div class="qb-done">' + res.pages + '쪽짜리 책 파일을 만들었어요</div>' +
                '<div class="qb-hint" style="margin-top:4px;">A5 · ' + sizeText(res.blob.size) + '</div>' +
                '<button type="button" class="qa-btn solid" id="qb-save">저장하기</button>' +
                '<div class="qb-hint">' + esc(whereText()) + '</div>';
            box.querySelector('#qb-save').onclick = function () { deliver(res); };
        }
    }
    function go() {
        if (job || !cur) return;
        var v = cur;
        act('run', 0, 1, '도구를 불러오는 중이에요');
        bake(v, function (now, total, label) { if (cur === v) act('run', now, total, label); }).then(function (r) {
            if (!sheetEl() || cur !== v) return;
            if (r.ok) { res = r; act('done'); return; }
            act('idle');
            if (r.why === 'lib') toast('PDF 도구를 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요');
            else if (r.why === 'fail') toast('만들다가 문제가 생겼어요. 다시 눌러 주세요');
        });
    }

    function open(want) {
        if (helper()) { toast('엄마 아빠 폰에서 받을 수 있어요'); return; }
        var v = findVol(want);
        if (!v) { toast('아직 둘 다 답한 쪽이 없어요. 둘 다 쓴 날이 한 쪽이 돼요'); return; }
        injectCSS();
        var old = sheetEl();
        if (old && old.parentNode) old.parentNode.removeChild(old);
        cur = v; res = null;
        var w = document.createElement('div');
        w.id = SHEET;
        w.className = 'sheet-wrap on';
        w.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="책 파일로 받기">' +
            '<div class="sheet-head"><div class="sheet-title">책 파일로 받기</div>' +
                '<button type="button" class="x" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
            '</div><div class="qb"></div></div>';
        w.addEventListener('click', function (e) { if (e.target === w) close(); });
        w.querySelector('.x').onclick = close;
        document.body.appendChild(w);
        paint();
        setTimeout(function () { w.classList.add('show'); }, 10);
        /* 짝꿍이 방금 표지를 바꿨을 수도 있다 — 책 꾸미기와 같이 열 때 한 번 받아 온다 */
        var a = A();
        if (a && a.bookPull) a.bookPull().then(function (changed) { if (changed && !job && !res) paint(); }).catch(function () {});
    }

    /* 문답 화면 책장 탭 — 할머니 · 시터 폰에선 줄을 숨긴다 */
    function boot() {
        var row = document.getElementById('row-pdf'), foot = document.getElementById('pv-pdf');
        if (helper()) { if (row) row.style.display = 'none'; if (foot) foot.style.display = 'none'; }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();

    window.QABook = {
        open: open, close: close, volumes: volumes, helper: helper, bake: bake, deliver: deliver,
        /* 시험용 — 쪽 짜기만 (굽지 않는다) */
        plan: function (want) {
            var v = findVol(want);
            if (!v) return null;
            var t = theme(), st = makeStage();
            try {
                var P = plan(st, t, v);
                P.html = function (i, lv, bare) { return pageHTML(P.pages[i], t, !!bare, P.book, lv == null ? (P.pages[i].lv || 0) : lv); };
                return P;
            } finally { if (st.parentNode) st.parentNode.removeChild(st); }
        },
        ageText: ageText, josa: josa, _last: function () { return last; }, _v: 1
    };
})();
