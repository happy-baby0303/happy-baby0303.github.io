/* ============================================================
   배냇함 — 지금 여는지 (openhours.js)

   나들이 카드에 운영시간 글이 그대로만 있었다.
     "10:00~18:00 · 월요일 휴관"   "화~일 09:00 ~ 18:00 (월 휴관)"
   월요일 아침에 박물관을 골라 나가면 문이 닫혀 있다.
   지도 앱처럼 카드만 보고 알게 한다:
     오늘 쉬어요 · 18:00까지 열어요 · 곧 닫아요 · 10:00에 열어요 · 오늘은 문 닫았어요

   ⚠️ 자신 없으면 아무것도 안 붙인다.
      · 요일 말이 없는 글 (10:00~20:00 만, 백화점 영업시간 동일) — 쉬는 날을 모른다
      · '확인 요망 · 방문 전 확인 · 시즌 · 계절' 이 들어간 글
      · 시간이 없는 글 (연중무휴만, 매일 시즌별 상이)
   ⚠️ 공휴일 · 임시 휴관은 모른다. '운영시간은 바뀔 수 있어요' 안내는 그대로 둔다.
   철마다 다른 시각은 읽는다 (빌드 305): '11~2월은 17:00까지' · '11~2월은 1시간 일찍 닫아요' ·
      '3~10월 09:00~18:00' · '입장 마감 1시간 전' — 이달이 든 철의 시각으로 말한다.
   빌드 307: '(5~8월 토요일 21:00)' — 그 철 그 요일만 늦게 닫는다 · 자정에 닫는 곳은 '자정까지'.
   빌드 308: '마지막 월요일 휴무' — 그달 마지막 주만 · '3 · 6 · 9 · 12월 첫째 월요일 휴실' — 정해진 달에만 쉰다.
   빌드 309: '(마지막 수요일은 21:00까지)' — 그달 마지막 주 그 요일만 늦게 닫는다 (국립고궁박물관).

   window.placeHours(글)        → 읽은 결과 (못 읽으면 null)
   window.placeOpenNow(글, 때)  → { state, text } 또는 null
      state: open · soon · before · after · closed · always
   ============================================================ */
(function () {
    'use strict';

    var DAY = "일월화수목금토";            // Date.getDay() 순서
    var NTH = { "첫째": 1, "둘째": 2, "셋째": 3, "넷째": 4, "마지막": -1 };
    var NTH_NAME = { "1": "첫째", "2": "둘째", "3": "셋째", "4": "넷째", "-1": "마지막" };

    function dayIdx(ch) { return DAY.indexOf(ch); }
    function hhmm(min) {
        var h = Math.floor(min / 60) % 24, m = min % 60;
        return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
    }
    // ⚠️ 05:00~24:00 인 공원을 '00:00까지 열어요' 라고 했다 — 밤 12시에 닫는 건 '자정'
    function closeAt(min) { return min === 24 * 60 ? "자정" : hhmm(min); }

    // '금/주말' · '월,화' · '평일' · '화~일' · '토요일' 같은 말을 요일 번호로
    // ⚠️ '평일' · '토요일' 의 '일' 을 일요일로 읽었다 — 매일 · 평일 · 주말 · 요일 말을 먼저 보고 지운 뒤 요일 글자를 본다
    function daysOf(text) {
        var out = [];
        var t = String(text || "");
        if (t.indexOf("매일") > -1) return [0, 1, 2, 3, 4, 5, 6];
        if (t.indexOf("주말") > -1) out.push(6, 0);
        if (t.indexOf("평일") > -1) out.push(1, 2, 3, 4, 5);
        t = t.replace(/평일|주말|요일/g, "");
        var rg = t.match(/([월화수목금토일])\s*~\s*([월화수목금토일])/);
        if (rg) {
            for (var i = dayIdx(rg[1]); ; i = (i + 1) % 7) { out.push(i); if (i === dayIdx(rg[2])) break; }
            t = t.replace(rg[0], "");
        }
        t.replace(/[월화수목금토일]/g, function (c) { out.push(dayIdx(c)); return c; });
        return out;
    }

    var cache = {};

    // ⚠️ 철마다 닫는 시각이 달라서 같은 글도 달마다 읽은 결과가 다르다 — 글 + 달로 기억한다
    function parse(raw, month) {
        var s = String(raw || "").replace(/\s+/g, " ").trim();
        if (!s) return null;
        var m = month || (new Date().getMonth() + 1);
        var key = s + "|" + m;
        if (Object.prototype.hasOwnProperty.call(cache, key)) return cache[key];
        var r = read(s, m);
        cache[key] = r;
        return r;
    }

    // 11~2월 처럼 해를 넘는 철도 있다
    function inMonths(m, a, b) { return a <= b ? (m >= a && m <= b) : (m >= a || m <= b); }

    function read(s, month) {
        // 늘 열려 있는 곳 (공원 · 산책로). 괄호 안의 시설 시간은 따로라서 보지 않는다
        if (/상시\s*개방|24\s*시간/.test(s)) return { always: true };

        // 날마다 다르거나 확인이 필요한 곳은 모른다고 한다
        if (/확인|시즌|계절/.test(s)) return null;
        // ⚠️ 빌드 324 — '주간 10:00~17:30 · 야간 하절기 4~10월 19:30~21:00' 을 철 시각으로 읽어서
        //    12월 오전 11시에 '19:00에 열어요' 라고 했다 (낮에 여는 곳). 낮 · 밤이 따로인 곳은 모른다고 한다
        if (/야간/.test(s)) return null;

        var tm = s.match(/(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/);
        if (!tm) return null;
        var open = +tm[1] * 60 + +tm[2];
        var close = +tm[3] * 60 + +tm[4];
        if (close <= open) close += 24 * 60;

        var days = [false, false, false, false, false, false, false];
        var known = false;

        if (/매일|연중무휴/.test(s)) { days = [true, true, true, true, true, true, true]; known = true; }

        // '화~일' 처럼 여는 요일 범위
        // ⚠️ 빌드 324 — '화요일~일요일' 을 '일~일' (화요일의 '일' ~ 일요일) 로 읽어서 일요일만 여는 곳이 됐다 (화요일에 '오늘 쉬어요').
        //    '요일' 을 떼고 범위를 읽는다
        var rg = s.replace(/요일/g, "").match(/([월화수목금토일])\s*~\s*([월화수목금토일])/);
        if (rg) {
            days = [false, false, false, false, false, false, false];
            var a = dayIdx(rg[1]), b = dayIdx(rg[2]);
            for (var i = a; ; i = (i + 1) % 7) { days[i] = true; if (i === b) break; }
            known = true;
        }

        // '셋째 월요일 휴관' — 그달 셋째 월요일만 쉰다
        // ⚠️ '둘째·넷째 월요일 휴관' (국립 도서관들) 은 몇째가 둘이다. 앞의 '둘째' 를 못 읽어서
        //    둘째 월요일에도 '열어요' 라고 했다. 몇째를 여럿 적은 글도 읽는다
        // 빌드 308: '마지막 월요일 휴무' (순천만국가정원) — 그달 마지막 주 월요일만 쉰다
        //    '3 · 6 · 9 · 12월 첫째 월요일 휴실' (국립중앙박물관) — 정해진 달에만 쉰다.
        //    ⚠️ 달을 안 읽으면 1월 첫째 월요일에도 '오늘 쉬어요' 라고 한다
        //    ⚠️ '18:00 · 12월 첫째 …' 의 '00' 도 달 숫자로 붙는다 — 시각 바로 뒤의 첫 숫자는 뺀다
        var nthRe = /(?:((?:\d{1,2}\s*[·,\/]\s*)*\d{1,2})\s*월\s*)?((?:첫째|둘째|셋째|넷째|마지막)(?:\s*[·,\/]\s*(?:첫째|둘째|셋째|넷째|마지막))*)\s*(?:주\s*)?([월화수목금토일])\s*요일?\s*(휴관|휴무|휴실)/g;
        var nth = [];
        s.replace(nthRe, function (m0, ms, ns, d, w, off) {
            var months = null;
            if (ms) {
                months = ms.split(/\s*[·,\/]\s*/).map(Number);
                if (off > 0 && /[:\d]/.test(s.charAt(off - 1))) months.shift();
                if (!months.length) months = null;
            }
            ns.replace(/첫째|둘째|셋째|넷째|마지막/g, function (n) { nth.push({ n: NTH[n], d: dayIdx(d), m: months }); return n; });
            return m0;
        });
        // 빌드 309: '(마지막 수요일은 21:00까지)' — 그달 몇째 · 마지막 주 그 요일만 늦게 닫는다 (국립고궁박물관)
        //    ⚠️ 괄호 끝이 '까지)' 라서 아래 '(금/주말 20:30)' 규칙은 이 글을 안 읽는다 (안 읽게 만든 규칙이다).
        //       안 읽으면 매달 마지막 수요일 19:00 에 '오늘은 문 닫았어요' 라고 한다
        var nthLate = [];
        s.replace(/(첫째|둘째|셋째|넷째|마지막)\s*(?:주\s*)?([월화수목금토일])\s*요일?\s*(?:은|엔|에는)?\s*(\d{1,2}):(\d{2})\s*까지/g,
            function (m0, n, d, hh, mm) { nthLate.push({ n: NTH[n], d: dayIdx(d), c: +hh * 60 + +mm }); return m0; });
        // ⚠️ '월요일 · 공휴일 휴관' 의 '일 휴관' 을 일요일로 읽어서, 월요일은 연다고 · 일요일은 쉰다고 했다.
        //    공휴일은 따로 모르니 말만 지우고 앞의 요일을 읽는다 ('월요일 · 공휴일 휴관' → '월요일 휴관')
        var plain = s.replace(nthRe, "").replace(/\s*(?:[·,\/]|및)?\s*공휴일/g, "");

        // '월요일 휴관' · '(월 휴관)' · '(월,화 휴무)' — 매주 쉬는 날
        var shut = plain.match(/([월화수목금토일](?:\s*[,·\/]\s*[월화수목금토일])*)\s*(?:요일)?\s*(?:휴관|휴무)/);
        if (shut) {
            if (!known) { days = [true, true, true, true, true, true, true]; known = true; }
            daysOf(shut[1]).forEach(function (d) { days[d] = false; });
        }
        if (nth.length && !known) { days = [true, true, true, true, true, true, true]; known = true; }

        // 쉬는 날을 모르는 글은 '지금 열려 있어요' 라고 말하지 않는다
        if (!known) return null;

        // '(금/주말 20:30)' — 그날만 늦게 닫는다
        var late = {};
        // ⚠️ '(12~2월 17:00)' 의 '월' 을 월요일로 읽으면 안 된다 — 달 이야기는 아래 철 규칙이 읽는다
        //    '(5~8월 토요일 21:00)' 은 그 철에만 — 달은 떼고 요일만 읽는다 (국립해양박물관 여름 토요일)
        var lt = s.match(/\(([^()]*?)\s+(\d{1,2}):(\d{2})\)/);
        if (lt && /[월화수목금토일]|주말|평일/.test(lt[1])) {
            var lm = lt[1].match(/^(\d{1,2})\s*~\s*(\d{1,2})\s*월\s*(.*)$/);
            var ltDays = lm ? lm[3] : lt[1];
            var ltOk = lm ? (inMonths(month, +lm[1], +lm[2]) && /[월화수목금토일]|주말|평일/.test(lm[3]))
                          : !/\d\s*월/.test(lt[1]);
            if (ltOk) {
                var lc = +lt[2] * 60 + +lt[3];
                if (lc <= open) lc += 24 * 60;
                daysOf(ltDays).forEach(function (d) { late[d] = lc; });
            }
        }

        // '평일 13:00~19:00 · 주말 12:00~19:00' — 요일마다 여는 · 닫는 시각이 다르다 (아르티스 테마파크)
        // ⚠️ 첫 시간만 읽어서 토요일 12:30 에 '13:00에 열어요' 라고 했다.
        //    요일 말 바로 뒤에 시간이 둘 넘게 오면 요일마다 따로 읽는다. 넓은 말(매일 · 평일)을 먼저, 좁은 말(일)을 나중에 둔다.
        //    시간이 적힌 요일은 여는 날이다 ('화~금 … · 토,일 …' 에서 토 · 일을 쉰다고 했다). 쉬는 날(휴무 · 휴관)은 위 규칙 그대로.
        //    요일 말은 낱말 첫머리만 본다 — '공휴일 10:00' · '3~10월 09:00' 의 '일' · '월' 은 요일이 아니다
        var per = {};
        var segRe = /(매일|평일|주말|[월화수목금토일](?:요일)?(?:\s*[~,·\/]\s*[월화수목금토일](?:요일)?)*)(?:\s*(?:[·,\/]|및)\s*공휴일)?\s*(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/g;
        var segs = [], sg;
        while ((sg = segRe.exec(s))) {
            if (sg.index > 0 && !/[\s·,\/(]/.test(s.charAt(sg.index - 1))) continue;
            segs.push({ days: daysOf(sg[1]), o: +sg[2] * 60 + +sg[3], c: +sg[4] * 60 + +sg[5] });
        }
        if (segs.length >= 2) {
            var off = shut ? daysOf(shut[1]) : [];
            segs.sort(function (a, b) { return b.days.length - a.days.length; });
            segs.forEach(function (g) {
                var c = g.c <= g.o ? g.c + 24 * 60 : g.c;
                g.days.forEach(function (d) {
                    per[d] = { open: g.o, close: c };
                    if (off.indexOf(d) === -1) days[d] = true;
                });
            });
        }

        // '입장 마감 18:00' — 닫기 한 시간 전에 들어가는 문을 닫는 곳 (아르티스 테마파크)
        // ⚠️ 18:30 에도 '곧 닫아요 · 19:00' 라고 했다. 들어갈 수 없는 시간이다
        var le = s.match(/입장\s*마감\s*(\d{1,2}):(\d{2})/);
        var lastIn = le ? +le[1] * 60 + +le[2] : 0;
        // '입장 마감 1시간 전' — 철 · 요일마다 닫는 시각이 달라도 늘 닫기 한 시간 전 (서울식물원 · 서대문자연사박물관)
        var lr = s.match(/입장\s*마감\s*(?:은\s*)?(?:닫기\s*)?(\d+)\s*(시간|분)\s*전/);
        var lastInRel = lr ? +lr[1] * (lr[2] === "시간" ? 60 : 1) : 0;

        // 철마다 닫는 시각 — 이달이 든 철만 본다
        // ⚠️ 겨울에 한 시간 일찍 닫는 곳을 여름 시각으로 읽어서, 12월 16:30 에 '18:00까지 열어요' 라고 했다
        //    '3~10월 09:00~18:00' (철마다 여닫는 시각) · '11~2월은 17:00까지' · '11~2월은 1시간 일찍 닫아요'
        var full = /(\d{1,2})\s*~\s*(\d{1,2})\s*월\s*(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})/g, fm, segs = [];
        while ((fm = full.exec(s))) {
            segs.push({ a: +fm[1], b: +fm[2], at: fm.index });
            if (!inMonths(month, +fm[1], +fm[2])) continue;
            open = +fm[3] * 60 + +fm[4];
            close = +fm[5] * 60 + +fm[6];
            if (close <= open) close += 24 * 60;
        }
        // ⚠️ 빌드 324 — 철마다 입장 마감이 다른 곳 ('하절기 3~9월 … (입장 마감 17:30) 동절기 10~2월 … (입장 마감 16:30)') 에서
        //    첫 입장 마감만 읽어서 12월에 '입장은 17:30까지예요' 라고 했다 (그날은 16:30). 이달이 든 철의 글에서만 읽는다
        if (segs.length >= 2) {
            var seasonLast = null;
            for (var sg = 0; sg < segs.length; sg++) {
                if (!inMonths(month, segs[sg].a, segs[sg].b)) continue;
                var part = s.slice(segs[sg].at, sg + 1 < segs.length ? segs[sg + 1].at : s.length);
                var pl = part.match(/(?:입장|매표)\s*마감\s*(\d{1,2}):(\d{2})/);
                seasonLast = pl ? +pl[1] * 60 + +pl[2] : 0;
            }
            if (seasonLast !== null) lastIn = seasonLast;
        }
        var shiftRe = /(\d{1,2})\s*~\s*(\d{1,2})\s*월\s*(?:은|엔|에는)?\s*(?:(\d{1,2}):(\d{2})(?!\s*~)\s*(?:까지)?|(\d+)\s*시간\s*일찍\s*닫)/g, sm;
        while ((sm = shiftRe.exec(s))) {
            if (!inMonths(month, +sm[1], +sm[2])) continue;
            if (sm[3] != null) {
                var sc = +sm[3] * 60 + +sm[4];
                if (sc <= open) sc += 24 * 60;
                close = sc;
                Object.keys(per).forEach(function (d) { per[d].close = sc; });
            } else {
                var sh = +sm[5] * 60;
                close -= sh;
                Object.keys(per).forEach(function (d) { per[d].close -= sh; });
                Object.keys(late).forEach(function (d) { late[d] -= sh; });
            }
        }

        return { days: days, open: open, close: close, late: late, nth: nth, nthLate: nthLate, per: per, lastIn: lastIn, lastInRel: lastInRel };
    }

    function nowStatus(raw, when) {
        var d = when instanceof Date ? when : new Date();
        var h = parse(raw, d.getMonth() + 1);
        if (!h) return null;
        if (h.always) return { state: "always", text: "늘 열려 있어요" };

        var dow = d.getDay();
        var mins = d.getHours() * 60 + d.getMinutes();
        var weekOfMonth = Math.floor((d.getDate() - 1) / 7) + 1;
        // 이레 뒤가 다음 달이면 그달 마지막 그 요일이다
        var lastWeek = d.getDate() + 7 > new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        var month = d.getMonth() + 1;

        var shutBy = null;
        var shutToday = !h.days[dow] || h.nth.some(function (x) {
            if (x.m && x.m.indexOf(month) === -1) return false;
            if (x.d === dow && (x.n === weekOfMonth || (x.n === -1 && lastWeek))) { shutBy = x; return true; }
            return false;
        });
        // 몇째 · 마지막 주에만 쉬는 날은 왜 쉬는지 같이 말한다
        // ⚠️ 카드엔 '오늘 쉬어요 · 매일 09:00~20:00 · …' 까지만 보여서, 매일 연다는데 왜 쉬는지 알 수 없었다
        if (shutToday && shutBy) return { state: "closed", text: "오늘 쉬어요 (" + NTH_NAME[shutBy.n] + " " + DAY.charAt(shutBy.d) + "요일)" };
        if (shutToday) return { state: "closed", text: "오늘 쉬어요" };

        // 요일마다 시간이 다르면 그날 것 · '(금/주말 20:30)' 처럼 늦게 닫는 날은 그게 먼저
        var pd = h.per && h.per[dow];
        var open = pd ? pd.open : h.open;
        var close = h.late[dow] || (pd ? pd.close : h.close);
        // 몇째 · 마지막 주에만 늦게 닫는 날 (마지막 수요일 21:00)
        (h.nthLate || []).forEach(function (x) {
            if (x.d === dow && (x.n === weekOfMonth || (x.n === -1 && lastWeek)) && x.c > open) close = x.c;
        });
        if (mins < open) return { state: "before", text: hhmm(open) + "에 열어요" };
        if (mins >= close) return { state: "after", text: "오늘은 문 닫았어요" };
        // 입장 마감이 문 닫는 시각보다 이르면 들어갈 수 있는지가 먼저다
        var lastIn = h.lastIn || (h.lastInRel ? close - h.lastInRel : 0);
        if (lastIn && lastIn > open && lastIn < close) {
            if (mins >= lastIn) return { state: "after", text: "오늘 입장은 끝났어요" };
            if (lastIn - mins <= 60) return { state: "soon", text: "곧 입장 마감 · " + hhmm(lastIn) };
            return { state: "open", text: "입장은 " + hhmm(lastIn) + "까지예요" };
        }
        if (close - mins <= 60) return { state: "soon", text: "곧 닫아요 · " + closeAt(close) };
        return { state: "open", text: closeAt(close) + "까지 열어요" };
    }

    window.placeHours = parse;
    window.placeOpenNow = nowStatus;
})();
