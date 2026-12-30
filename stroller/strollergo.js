/* ============================================================
   배냇함 PLUS — 오늘 어디 가세요 (strollergo.js)

   유모차 PLUS 가 약했던 이유를 짚어봤다.

       카시트 얹히나    한 번 보면 끝
       우리 차에 들어가나  차 바꿀 때만
       무게 계산        한 번 보면 끝

   전부 '한 번 보고 끝나는 것' 이었다.
   한 달에 한 번도 안 여는 걸 월 구독으로 파는 셈이다.

   부모가 유모차 때문에 매번 고민하는 순간은 딱 하나다.

       "오늘 가져갈까, 아기띠로 갈까"

   그게 목적지마다 다르다. 백화점은 되는데 지하철은 아니고,
   공원은 좋은데 좁은 식당은 밖에 세워야 한다.
   그걸 판단하려면 내 유모차의 무게·폭·접는 방식·노면을 다 알아야 하는데,
   그건 살 때 한 번 보고 잊는다.

   ⚠️ 새 데이터를 안 만든다.
      width · weight · folding · foldedDims · fact.wheel (275: road · flight · trunk · joint 는 출처가 없어 데이터에서 뺐다)
      전부 data.js 에 이미 있다. 그런데 '고르기' 탭에서만 쓰였다.
      살 때 쓰고 버리던 걸 매번 나갈 때 쓰게 한다.

   ⚠️ "가져가세요 / 두고 가세요" 로 단정하지 않는다.
      그 집 사정(엘리베이터, 동행, 아기 컨디션)은 우리가 모른다.
      무엇이 걸리는지만 짚고 고르는 건 부모가 한다.

   ⚠️ 아기띠를 권하는 기준은 무게 하나로만 하지 않는다.
      10kg 유모차라도 엘리베이터가 있으면 괜찮다.
      '계단을 만나면' 이라는 조건을 붙여서 말한다.

   index.html 에서 strollertrunk.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var ID   = "stroller-go";
    var KEY  = "tosil_stroller_go";       // 마지막으로 고른 목적지
    var GRAY = "#A3958A", DARK = "#4A413C";
    var GREEN = "#1F9D6B", GOLD = "#8A6D00", RED = "#C62828";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = localStorage.getItem("tosil_babyName") || "우리 아기";
        var c = n.charCodeAt(n.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        return n + (jong ? "이" : "") + (j || "");
    }

    function isPlus() {
        try { if (typeof window.isPremiumUser === "function") return !!window.isPremiumUser(); } catch (e) {}
        if (!localStorage.getItem("firebase_uid")) return false;
        return localStorage.getItem("tosil_is_founder") === "true"
            || localStorage.getItem("tosil_plan_cache") === "premium"
            || localStorage.getItem("tosil_is_master") === "true";
    }

    function strollers() {
        try { if (typeof strollerData !== "undefined" && strollerData) return strollerData; } catch (e) {}
        return window.strollerData || [];
    }

    function mine() {
        var o = {};
        try { o = JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) {}
        var n = o.name || o.name2 || "";
        if (!n) return null;
        return strollers().filter(function (s) { return s.name === n; })[0] || null;
    }

    /* 335: 두 대 (strollerown 의 name · name2). '우리 유모차' 안의 '오늘은 뭘 갖고 나갈까' 를 여기로 합쳤다 —
            같은 화면에 목적지 칩이 두 벌(백화점 · 마트 / 마트 · 쇼핑 …) 있었고, 이 칸은 늘 첫 번째 유모차로만 짚었다 */
    function fleet() {
        var o = {};
        try { o = JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) {}
        var out = [];
        [o.name, o.name2].forEach(function (n) {
            if (!n) return;
            var s = strollers().filter(function (x) { return x.name === n; })[0];
            if (s && out.indexOf(s) < 0) out.push(s);
        });
        return out;
    }

    function monthsOld() {
        /* 이른둥이는 교정 나이로 — 예정일부터 센다 (shared/babyage.js) */
        var s = window.BabyAge ? window.BabyAge.key() : localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3) return null;
        var b = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        var m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
        if (t.getDate() < b.getDate()) m--;
        return m < 0 ? 0 : m;
    }

    /* ---------- 목적지 ---------- */

    var PLACES = [
        { id: "mall",   icon: "🏬", name: "백화점 · 마트", when: "백화점 · 마트 갈 때" },
        { id: "metro",  icon: "🚇", name: "지하철 · 버스", when: "지하철 · 버스 탈 때" },
        { id: "park",   icon: "🌳", name: "공원 · 산책",   when: "공원 · 산책 갈 때" },
        { id: "eat",    icon: "🍽️", name: "식당 · 카페",   when: "식당 · 카페 갈 때" },
        { id: "car",    icon: "🚗", name: "차로 이동",     when: "차 타고 갈 때" },      // 335: '차로 이동 갈 때' 였다
        { id: "trip",   icon: "✈️", name: "여행 · 비행기", when: "여행 갈 때" }
    ];

    // 받침에 맞는 '로/으로' (웨건으로 · 그램플러스로)
    function ro(w) {
        var t = String(w || "").trim(), ch = t.charCodeAt(t.length - 1);
        if (!(ch >= 0xAC00 && ch <= 0xD7A3)) return "로";
        var jong = (ch - 0xAC00) % 28;
        return (jong === 0 || jong === 8) ? "로" : "으로";     // 받침 없음 · ㄹ 받침이면 '로'
    }

    // 받침에 맞는 조사 — 제품 이름이 숫자 · 영문으로 끝나도 (폭스 5 → 는 · 요요5 → 는 · 에어2 → 는)
    function pp(w, pair) {
        var s = String(w || "").trim(), c = s.charCodeAt(s.length - 1), jong;
        if (c >= 0xAC00 && c <= 0xD7A3) jong = (c - 0xAC00) % 28 !== 0;
        else if (/[0-9]$/.test(s)) jong = /[013678]$/.test(s);
        else if (/[a-z]$/i.test(s)) jong = /[lmnr]$/i.test(s);
        else jong = false;
        var p = pair.split("/");
        return jong ? p[0] : p[1];
    }

    function place() { return localStorage.getItem(KEY) || "mall"; }

    window.setStrollerGo = function (id) {
        try { localStorage.setItem(KEY, id); } catch (e) {}
        paint();
    };

    /* ---------- 판단 ----------
       ⚠️ 여기가 이 파일의 전부다. 새로 계산하는 게 아니라
          이미 있는 값을 목적지에 맞게 꺼내 읽어준다. -------- */

    function num(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }
    function month() { return new Date().getMonth() + 1; }
    function hot() { var m = month(); return m >= 5 && m <= 9; }
    function cold() { var m = month(); return m >= 11 || m <= 3; }
    /* 레인커버 칸(strollerown rainHTML)과 같은 말 — 비닐 안은 공기가 잘 안 통한다 */
    var COVER = "씌웠다면 건물 · 지하철 안에서는 <b>걷어 주세요.</b> 비닐 안은 공기가 잘 안 통하고 금방 더워져요.";

    /* ---------- 두 대 중 고르기 (335 — strollerown '오늘은 뭘 갖고 나갈까' 에서 옮겼다) ----------
       판단은 숫자로만 — 무게 · 접은 크기 · 잰 트렁크 · 바구니 용량 · 제조사가 밝힌 바퀴 · 등받이.
       고른 쪽의 약점도 같이 말한다. 안 그러면 광고가 된다. */
    function kgOf(s) { return num(s && s.specs && s.specs.weight) || 0; }
    function volOf(s) { var d = s && s.foldedDims; return (Array.isArray(d) && d.length === 3) ? d[0] * d[1] * d[2] / 1000 : null; }
    function basketKg(s) { var m = String((s && s.fact && s.fact.basket) || "").match(/([\d.]+)\s*kg/); return m ? Number(m[1]) : null; }
    function seatDeg(s) { var m = String((s && s.fact && s.fact.seat) || "").match(/등받이[^·]*?(\d{2,3})\s*도/); return m ? Number(m[1]) : null; }
    function hasSusp(s) { return /서스펜션/.test(String((s && s.fact && s.fact.wheel) || "")); }
    function rearCm(s) { var m = String((s && s.fact && s.fact.wheel) || "").match(/뒤\s*([\d.]+)\s*cm/); return m ? Number(m[1]) : null; }
    function r1(x) { return Math.round(x * 10) / 10; }
    var TYPE_RANK = { "디럭스": 3, "쌍둥이": 3, "웨건": 3, "절충형": 2, "휴대용": 1 };
    var WHY2 = {
        mall:  "장 본 짐은 아래 바구니에 실어요. <b>바구니가 큰 쪽</b>, 같으면 가벼운 쪽이에요.",
        metro: "계단에서는 접어서 들어야 해요. <b>가벼운 쪽</b>이 덜 힘들어요.",
        park:  "오래 태우고 다니니 <b>바퀴 · 서스펜션</b>을 봐요.",
        eat:   "자리 옆에 접어 둬요. <b>작게 접히는 쪽</b>이 덜 차지해요.",
        car:   "트렁크에 넣고 빼야 해요. <b>트렁크에 맞는 쪽</b>이 나아요.",
        trip:  "공항 · 택시에서는 <b>작게 접히는 쪽</b>이 다루기 쉬워요."
    };
    function choose(f, where) {
        var a = f[0], b = f[1], p = a, q = b, reason = "", weak = "";
        var flip = function () { p = b; q = a; };
        var ka = kgOf(a), kb = kgOf(b), qn = function () { return esc(q.name); };
        var smaller = function (x, y) {            // x 가 더 작게 접히나 (모르면 뒤로)
            var vx = volOf(x), vy = volOf(y);
            if (vx === null) return false;
            if (vy === null) return true;
            return vx < vy || (vx === vy && kgOf(x) < kgOf(y));
        };
        var heavier = function () {
            return kgOf(p) > kgOf(q) ? "다만 " + qn() + "보다 <b>" + r1(kgOf(p) - kgOf(q)) + "kg 무거워요.</b> 계단이 있으면 " + qn() + " 쪽이 몸이 편해요." : "";
        };

        if (where === "metro") {
            if (kb < ka || (kb === ka && smaller(b, a))) flip();
            reason = kgOf(p) === kgOf(q) ? "둘 다 " + kgOf(p) + "kg이에요"
                   : kgOf(p) + "kg · " + qn() + "보다 " + r1(kgOf(q) - kgOf(p)) + "kg 가벼워요";
            var pd = seatDeg(p), qd = seatDeg(q);
            if (pd && qd && pd < qd)
                weak = "다만 등받이가 <b>" + pd + "도까지</b>라 " + qn() + "(" + qd + "도)보다 덜 눕혀져요. 낮잠 시간이면 " + qn() + " 쪽이 나아요.";

        } else if (where === "car" && typeof window.myTrunk === "function" && window.myTrunk() && typeof window.trunkFit === "function") {
            /* 잰 트렁크가 있으면 들어가는 쪽 (data.js trunkFit — 고르기 탭 · 우리 차에 들어가나와 같은 계산) */
            var T = window.myTrunk(), RK = { ok: 2, tight: 1, no: 0 }, WORD = { ok: "들어갈 것 같아요", tight: "빠듯해요", no: "넣기 어려워요" };
            var fit = function (s) { return window.trunkFit(s.foldedDims, T); };
            var fa = fit(a), fb = fit(b), ra = fa ? RK[fa.kind] : -1, rb = fb ? RK[fb.kind] : -1;
            if (rb > ra || (rb === ra && smaller(b, a))) flip();
            var fp = fit(p), fq = fit(q);
            if (!fp) reason = "접은 크기 자료가 없어요";
            else if (fq && fq.kind === fp.kind) reason = "둘 다 잰 트렁크에 " + WORD[fp.kind] + " · 작게 접히는 쪽으로";
            else reason = "잰 트렁크에 " + WORD[fp.kind] + (fq ? " · " + qn() + pp(q.name, "은/는") + " " + WORD[fq.kind] : "");
            if (fp && fp.kind === "no") weak = "둘 다 잰 트렁크에 넣기 어려워요. 아래 <b>우리 차에 들어가나</b>에서 어디가 얼마나 모자라는지 보세요.";
            else weak = heavier();

        } else if (where === "eat" || where === "car") {
            if (smaller(b, a)) flip();
            var vp = volOf(p), vq = volOf(q);
            reason = (vp !== null && vq !== null)
                ? p.foldedDims.join("\u00d7") + "cm · " + qn() + "보다 부피가 " + Math.round((1 - vp / vq) * 100) + "% 작아요"
                : (vp !== null ? p.foldedDims.join("\u00d7") + "cm · " + qn() + pp(q.name, "은/는") + " 접은 크기 자료가 없어요" : "접은 크기 자료가 없어요");
            weak = heavier();

        } else if (where === "trip") {
            var ca = window.strollerCabin ? window.strollerCabin(a) : { known: false }, cb = window.strollerCabin ? window.strollerCabin(b) : { known: false };
            if (cb.known && (!ca.known || cb.sum < ca.sum || (cb.sum === ca.sum && kb < ka))) flip();
            var cp = p === a ? ca : cb, cq = p === a ? cb : ca;
            reason = !cp.known ? "접은 크기 자료가 없어요"
                : "접은 세 변 합 " + cp.sum + "cm" + (cq.known && cq.sum > cp.sum ? " · " + qn() + "(" + cq.sum + "cm)보다 작아요" : "");

        } else if (where === "mall") {
            var ba = basketKg(a), bb = basketKg(b), bOk = ba !== null && bb !== null && ba !== bb;
            if (bOk ? bb > ba : (kb < ka)) flip();
            var bp = basketKg(p), bq = basketKg(q);
            reason = bOk ? "바구니 " + bp + "kg까지 · " + qn() + pp(q.name, "은/는") + " " + bq + "kg"
                   : (bp !== null && bp === bq ? "바구니는 둘 다 " + bp + "kg까지라 가벼운 쪽으로 · " + kgOf(p) + "kg"
                                               : "바구니 용량은 견줄 자료가 없어 가벼운 쪽으로 · " + kgOf(p) + "kg");
            if (bOk) weak = heavier();

        } else {   // park — 제조사가 밝힌 서스펜션 → 뒷바퀴 크기 → 종류 → 무게
            /* ⚠️ 예전엔 '무거운 쪽이 대개 서스펜션이 좋다' 며 무거운 쪽을 골랐다 */
            var sa = hasSusp(a), sb = hasSusp(b), wa = rearCm(a), wb = rearCm(b), ta = TYPE_RANK[a.type] || 0, tb = TYPE_RANK[b.type] || 0, by;
            if (sa !== sb) { if (sb) flip(); by = "susp"; }
            else if (wa && wb && wa !== wb) { if (wb > wa) flip(); by = "wheel"; }
            else if (ta !== tb) { if (tb > ta) flip(); by = "type"; }
            else by = "same";                       // 견줄 게 없으면 바꾸지 않는다 (예전엔 무거운 쪽)
            reason = by === "susp" ? "서스펜션이 있어요 · " + qn() + pp(q.name, "은/는") + " 서스펜션 자료가 없어요"
                   : by === "wheel" ? "뒷바퀴 " + rearCm(p) + "cm · " + qn() + "(" + rearCm(q) + "cm)보다 커요"
                   : by === "type" ? (sa ? "둘 다 서스펜션이 있어 " : "") + esc(p.type) + " 쪽으로"
                   : "바퀴 · 서스펜션 자료로는 견주기 어려워요";
            weak = by === "same" ? "" : heavier();
        }
        return { pick: p, other: q, reason: reason, weak: weak };
    }
    function chooseHTML(c, where) {
        return '<div style="margin-top:12px; background:#FFFFFF; border:1.5px solid #DDD9F5; border-radius:14px; padding:14px 15px;">' +
            '<div style="font-size:11.5px; font-weight:800; color:#7F77DD;">두 대 중 가져갈 것</div>' +
            '<div style="margin-top:4px; font-size:16px; font-weight:900; color:' + DARK + '; word-break:keep-all;">' + esc(c.pick.name) + '</div>' +
            '<div style="margin-top:3px; font-size:12.5px; font-weight:800; color:#7F77DD; line-height:1.6; word-break:keep-all;">' + c.reason + '</div>' +
            '<div style="margin-top:8px; font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' + WHY2[where] + '</div>' +
            (c.weak ? '<div style="margin-top:9px; padding-top:9px; border-top:1px solid #F6F2EC; font-size:12px; font-weight:600; color:' + GOLD + '; ' +
                      'line-height:1.7; word-break:keep-all;">' + c.weak + '</div>' : '') +
        '</div>';
    }

    function lines(st, where, skip) {
        var out = [];
        skip = skip || {};                       // 335: 두 대 고르기 상자에 이미 있는 줄 (공원 바퀴 · 차 트렁크)
        var w   = num(st.specs && st.specs.weight);
        var wd  = num(st.width);
        var fd  = Array.isArray(st.foldedDims) ? st.foldedDims : null;
        var fold = String(st.specs && st.specs.folding || "");
        var hardFold = /분리|불가|번거/.test(fold);

        var add = function (tone, t, d) { out.push({ tone: tone, t: t, d: d }); };

        if (where === "mall") {
            /* 276: '주말 백화점 엘리베이터는 유모차로 두세 번 보내는 게 보통' 은 근거가 없어 뺐다.
                    폭 60cm 를 넘으면 '좁은 통로는 지나기 어려워요' 라던 선도 근거가 없었다 — 폭은 숫자로만.
                    대신 제조사가 밝힌 바구니 용량. 손잡이에 짐을 걸면 안 되는 건 유모차 안전 기준(EN 1888)의 경고 문구다 */
            var basket = st.fact && st.fact.basket;
            if (basket) add(GRAY, "바구니 " + basket,
                "장 본 건 <b>아래 바구니</b>에 넣으세요. 손잡이에 걸면 유모차가 뒤로 넘어갈 수 있어요.");
            if (wd !== null) add(GRAY, "폭 " + wd + "cm", "펼쳤을 때 너비예요.");
            if (cold()) add(GRAY, "방풍커버", COVER);

        } else if (where === "metro") {
            /* 276: '계단을 만나면 혼자 못 들어요' 는 단정이었다 — 드는 무게만 말한다.
                    '일반 개찰구(약 55cm)' 는 근거가 없었다 — 일반 개찰구 폭을 밝힌 공식 자료가 없다.
                    법: 교통약자법 시행규칙 [별표 1] 개찰구 통과 유효폭 0.8m 이상 · 법 제2조 영유아를 동반한 사람은 교통약자.
                    버스: 저상버스는 경사판이 있어 유모차를 펼친 채 탄다 (서울시 안내) */
            if (w !== null) {
                add(w >= 10 ? RED : w >= 7 ? GOLD : GREEN,
                    w + "kg",
                    "계단에서는 아기를 안고 <b>" + w + "kg을 같이 들어야</b> 해요. " +
                    (w >= 10 ? "엘리베이터 위치를 미리 보고 가세요. 환승이 있으면 <b>아기띠가 나을 수 있어요.</b>"
                     : w >= 7 ? "엘리베이터 위치를 미리 보고 가세요."
                     : "목록에서 가벼운 편이에요."));
            }
            if (wd !== null) {
                add(wd < 80 ? GREEN : GOLD, "개찰구",
                    "아기와 함께면 <b>교통약자용 넓은 개찰구</b>를 쓸 수 있어요(교통약자법). 법 기준 폭이 80cm 이상이라 " +
                    (wd < 80 ? "너비 " + wd + "cm인 이 유모차도 지나가요." : "너비 " + wd + "cm면 빠듯할 수 있어요. 역무원에게 물어보세요."));
            }
            add(GRAY, "버스",
                "<b>저상버스</b>는 경사판이 있어 유모차를 펼친 채 탈 수 있어요(서울시 안내). 계단이 있는 버스는 접어서 들고 타야 해요." +
                (hardFold ? " 이 유모차는 <b>" + esc(fold) + "</b>라 버스 안에서 접기는 번거로워요." : ""));
            if (cold()) add(GRAY, "방풍커버", COVER);

        } else if (where === "park") {
            /* 275: '노면' 줄은 출처 없는 말(road)이었다. 제조사가 밝힌 바퀴 · 서스펜션만 적는다 */
            var wheel = st.fact && st.fact.wheel;
            if (wheel && !skip.wheel) add(GRAY, "바퀴", esc(wheel));
            /* 335: 낮잠 — '우리 유모차' 의 한 대 안내에 있던 것. 제조사가 밝힌 등받이 각도 */
            var deg = seatDeg(st);
            if (deg) add(GRAY, "낮잠", "등받이가 <b>" + deg + "도까지</b> 눕혀져요. 잠들면 끝까지 눕히고 자주 들여다보세요.");
            else if (st.type === "휴대용") add(GRAY, "낮잠", "등받이가 얼마나 눕는지 <b>설명서</b>에서 봐 두세요. 잠들면 끝까지 눕히고 자주 들여다보세요.");
            /* 335: '담요로 덮으면 안쪽 온도가 빠르게 올라가요' 는 질병관리청 폭염 행동요령이다 — 한겨울에도 떴다. 더운 달(5~9월)에만 */
            if (hot()) add(GRAY, "더운 날",
                "그늘이 없는 구간에서는 <b>차양을 펴고</b> 다니세요. " +
                "유모차를 담요로 덮어 가리면 안쪽 온도가 빠르게 올라가요(질병관리청).");
            add(GRAY, "브레이크",
                "경사진 산책로에서 손을 뗄 때는 <b>발로 브레이크를 확인</b>하세요.");

        } else if (where === "eat") {
            if (fd) {
                /* 276: 세 변 합 190cm 를 넘으면 '밖에 세워 두셔야' 라던 선은 근거가 없었다. 제조사가 밝힌 '접으면 혼자 서요' 로 */
                var fold2 = String(st.fact && st.fact.fold || "");
                var stand = /혼자 못 서요/.test(fold2) ? -1 : /혼자 서요/.test(fold2) ? 1 : 0;
                add(GRAY, "접으면 " + fd.join(" × ") + "cm",
                    stand > 0 ? "접으면 <b>혼자 서요.</b> 자리 옆에 세워 두기 좋아요."
                    : stand < 0 ? "접으면 <b>혼자 못 서요.</b> 눕혀 둘 자리가 있는지 물어보세요."
                    : "자리 옆에 둘 수 있는지 들어가기 전에 물어보세요.");
            }
            if (hardFold) add(GOLD, "접기", esc(fold) + " · 자리에서 접기는 번거로워요.");
            var m = monthsOld();
            if (m !== null && m >= 6)
                add(GRAY, "아기 의자",
                    esc(nm("가")) + " " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이면 <b>하이체어가 있는지</b> 미리 물어보는 게 편해요.");

        } else if (where === "car") {
            /* 335: 트렁크를 이미 쟀는데도 '트렁크를 재서 넣으면 계산해 드려요' 였다 */
            var T = (typeof window.myTrunk === "function") ? window.myTrunk() : null;
            var tf = (T && typeof window.trunkFit === "function") ? window.trunkFit(st.foldedDims, T) : null;
            if (tf) { if (!skip.trunk) add(tf.kind === "ok" ? GREEN : tf.kind === "tight" ? GOLD : RED, "트렁크",
                "잰 트렁크에 <b>" + (tf.kind === "ok" ? "들어갈 것 같아요" : tf.kind === "tight" ? "빠듯해요" : "넣기 어려워요") + ".</b> " +
                "어디가 얼마나 남는지는 아래 <b>우리 차에 들어가나</b>에서 봐요."); }
            else if (!T && typeof window.refreshStrollerTrunk === "function")
                add(GRAY, "트렁크", "아래 <b>우리 차에 들어가나</b>에 트렁크를 재서 넣으면 들어가는지 계산해 드려요.");
            if (hardFold) add(GOLD, "접기", esc(fold) + " · 주차장에서 아기 안고 하기엔 손이 많이 가요.");
            if (typeof window.strollerMatchDebug === "function")
                add(GRAY, "카시트", "카시트가 얹히면 <b>잠든 아기를 안 깨우고</b> 옮길 수 있어요.");

        } else if (where === "trip") {
            /* 276: '기내 반입 대부분 돼요 / 안 돼요' 는 손으로 매긴 ⭕ · ❌ 였다 → 접은 크기로 (data.js strollerCabin).
                    '유모차는 화물칸에서 제일 잘 망가지는 물건' · '가벼운 휴대용을 따로 쓰는 집도 많아요' 는 근거가 없어 뺐다.
                    대신 항공사가 밝힌 것 — 탑승구까지 밀고 가서 맡긴다 · 유아 동반이면 유모차 1개는 무료 · 액세서리는 떼어 둔다 (2026년 12월) */
            var c = window.strollerCabin ? window.strollerCabin(st) : { known: false };
            if (c.known) {
                add(c.ok ? GREEN : GOLD,
                    c.ok ? "기내 기준 안 · 세 변 합 " + c.sum + "cm"
                         : "기내 기준보다 " + (c.over <= 20 ? c.over + "cm " : "") + "커요 · 세 변 합 " + c.sum + "cm",
                    c.ok ? "국내 항공사 기내 기준은 접은 세 변 합 <b>115cm</b>예요. 아시아나는 이 크기면 들고 탈 수 있고, " +
                           "대한항공 · 제주항공은 <b>일자형으로 접히는 것</b>만 받아요. 기내 자리가 없으면 탑승구에서 맡겨요."
                         : "국내 항공사 기내 기준은 접은 세 변 합 <b>115cm</b>예요. 넘으면 <b>탑승구까지 밀고 가서</b> 맡기면 돼요.");
            } else {
                add(GRAY, "접은 크기 자료 없음",
                    "국내 항공사 기내 기준은 접은 세 변 합 <b>115cm</b>예요. 설명서에 적힌 접은 크기를 더해 보세요.");
            }
            add(GRAY, "맡길 때",
                "아기와 함께면 유모차 1개는 <b>무료로</b> 부쳐요. 컵홀더 같은 <b>액세서리는 떼어 두세요.</b> " +
                "국제선은 도착 탑승구에서, 국내선은 짐 찾는 곳에서 돌려받아요(대한항공 안내).");
        }

        return out;
    }

    /* ---------- 화면 ---------- */

    /* ⚠️ 칩 길이가 제각각이라 줄이 2-1-2-1 로 들쭉날쭉했다 (폰에서 특히).
          여섯 개뿐이라 가로 스와이프로 숨기는 것보다 한눈에 다 보이는 쪽이 낫다.
          반반씩 고정하고, 아이콘 자리를 맞춰 글자 시작점을 같게 한다. */
    function chips(cur) {
        return '<div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-top:12px;">' +
            PLACES.map(function (p) {
                var on = (p.id === cur);
                return '<div onclick="window.setStrollerGo(\'' + p.id + '\')" ' +
                    'style="display:flex; align-items:center; gap:7px; padding:12px 12px; ' +
                    'border-radius:12px; cursor:pointer; font-size:12.5px; font-weight:800; ' +
                    'line-height:1.35; word-break:keep-all; box-sizing:border-box; ' +
                    (on ? 'background:' + DARK + '; color:#FFFFFF; border:1px solid ' + DARK + ';'
                        : 'background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                    '<span style="flex-shrink:0; width:18px; text-align:center;">' + p.icon + '</span>' +
                    '<span style="flex:1; min-width:0;">' + esc(p.name) + '</span></div>';
            }).join("") +
        '</div>';
    }

    /* ⚠️ 왼쪽 라벨이 78px 을 먹어서 폰에서는 설명이 세 줄로 접혔다.
          라벨을 위로 올리면 설명이 한 줄 폭을 다 쓴다. */
    function rowHTML(r) {
        return '<div style="padding:12px 0; border-bottom:1px solid #F6F2EC;">' +
            '<div style="font-size:11.5px; font-weight:900; color:' + r.tone + '; ' +
                'letter-spacing:0.2px; margin-bottom:4px;">' + esc(r.t) + '</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' + r.d + '</div>' +
        '</div>';
    }

    function html() {
        var st = mine();
        if (!st) return "";

        var cur = place();
        var plus = isPlus();
        var two = fleet();
        var pick = (two.length >= 2 && plus) ? choose(two, cur) : null;
        if (pick) st = pick.pick;                  // 걸리는 것도 고른 유모차로 짚는다
        var rows = lines(st, cur, pick ? { wheel: cur === "park", trunk: cur === "car" } : null);
        var show = plus ? rows : rows.slice(0, 1);

        var here = PLACES.filter(function (p) { return p.id === cur; })[0] || PLACES[0];

        /* ⚠️ 이 칸만 흰 상자가 없어서 혼자 맨바닥에 떠 있었다.
              유모차 큐레이터의 다른 칸(우리 유모차 · 트렁크 · 중고 · 최대 체중)은 전부
              .matrix-panel 흰 상자다. 여기도 같은 모양으로 맞춘다. */
        return '<div id="' + ID + '" class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header" data-plus-head>오늘 어디 가세요</div>' +

            '<div style="font-size:12.5px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 0; line-height:1.75; word-break:keep-all;">' +
                (pick
                    ? '<b>두 대 중</b> 어느 쪽이 나은지 숫자로 견주고, ' + esc(here.when) + ' 걸리는 것들을 짚어 드릴게요.</div>'
                    : '<b>' + esc(st.name) + '</b>' + ro(st.name) + ' ' + esc(here.when) + ' 걸리는 것들이에요.<br>' +
                      '가져갈지 말지는 직접 정하시고, 배냇함은 뭐가 걸리는지만 짚어 드릴게요.</div>') +

            chips(cur) +
            (pick ? chooseHTML(pick, cur) : '') +

            (show.length
                ? '<div style="margin-top:12px;">' + show.map(rowHTML).join("") + '</div>'
                : '<div style="margin-top:14px; font-size:12.5px; font-weight:700; color:' + GREEN + ';">' +
                  '특별히 걸리는 게 없어요.</div>') +

            (!plus && rows.length > 1
                ? '<div style="margin-top:13px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
                      'border-radius:13px; padding:15px;">' +
                      '<div style="font-size:13px; font-weight:900; color:' + GOLD + ';">' +
                          '나머지 ' + (rows.length - 1) + '가지와 목적지 여섯 곳은 PLUS에서</div>' +
                      '<div style="margin-top:5px; font-size:12px; font-weight:600; color:' + GOLD + '; ' +
                          'line-height:1.75; word-break:keep-all;">' +
                          '가서 계단 앞에 서고 나면 늦어요. ' +
                          '<b>나가기 전에 3초</b>면 돼요.</div>' +
                  '</div>'
                : '') +
        '</div>';
    }

    function paint() {
        var old = document.getElementById(ID);
        var h = html();
        if (!h) { if (old) old.remove(); return; }

        var box = document.createElement("div");
        box.innerHTML = h;
        if (old) { old.parentNode.replaceChild(box.firstChild, old); }
        else {
            var pane = document.getElementById("view-stroller-use");
            if (!pane) return;
            pane.insertBefore(box.firstChild, pane.firstChild);   // 맨 위. 나가기 전에 보는 것이다
        }
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
    }

    window.refreshStrollerGo = paint;

    function boot() {
        paint();                    // 타이머 없이 — index.html 에 박아 둔 자리에 바로 (예전 0.9초 뒤에 따로 붙어서 순서가 붙는 때에 따라 바뀌었다)
        setTimeout(paint, 2300);
        ["pickMyStroller", "closeStrollerSheet", "switchStrollerTab"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__go) return;
            var w = function () { var o = f.apply(this, arguments); setTimeout(paint, 100); return o; };
            w.__go = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.strollerGoDebug = function () {
        var st = mine();
        if (!st) return console.log("유모차를 아직 안 고르셨습니다");
        console.log("내 유모차:", st.name);
        PLACES.forEach(function (p) {
            var r = lines(st, p.id);
            console.log("  " + p.icon + " " + p.name.padEnd(12) + r.length + "가지");
            r.forEach(function (x) { console.log("       " + x.t); });
        });
    };
})();