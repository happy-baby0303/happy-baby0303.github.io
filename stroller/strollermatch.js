/* ============================================================
   배냇함 PLUS — 우리 카시트가 이 유모차에 얹히나 (strollermatch.js)

   '우리 유모차' PLUS 가 얇았다. 무게를 더해주고 끝났다.
   4,900원에 계산기 하나면 그건 못 판다.

   277: 예전엔 data.js 의 adapter { maxi: "전용 어댑터(7만) 필요", stokke: "직결 가능 ⭕" } 를 읽었다.
        손으로 적은 말이었다 — 값도 근거도 없었다. 제조사 어댑터 목록에서 확인한 seatfit 으로 바꿨다
        (data.js 맨 위 설명).

   ⚠️ 이게 왜 이 앱만 할 수 있는 자리인가.

      다른 앱은 "이 유모차는 어댑터가 필요합니다" 까지가 끝이다.
      배냇함은 카시트 큐레이터를 같이 갖고 있고,
      거기에 '우리 카시트' 가 이미 등록돼 있다.

      그래서 이렇게 말할 수 있다.
        "서준이 카시트(조이 아이스핀)는 이 유모차에 안 얹혀요.
         어댑터를 사도 안 됩니다."

   ⚠️ 트래블 시스템이 왜 중요한가.
      차에서 잠든 아기를 안 깨우고 유모차로 옮기는 일이다.
      이게 되는 집과 안 되는 집의 하루가 다르다.
      사고 나서 알면 늦는다.

   ⚠️ 없는 조합을 지어내지 않는다.
      data.js 에 적힌 것만 말하고, 모르면 모른다고 한다.
      "아마 될 거예요" 는 맞지 않는 어댑터를 사게 만든다.

   index.html 에서 strollerown.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var ID   = "stroller-match";
    var GRAY = "#A3958A", DARK = "#4A413C", GREEN = "#1F9D6B", GOLD = "#8A6D00", RED = "#C62828";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }


    // 받침에 맞는 조사만 돌려준다 — 제품 이름이 숫자·영문으로 끝나도 (Z2 → 를 · 폭스5 → 를 · 3 → 을)
    function pp(w, pair) {
        var s = String(w || "").trim(), c = s.charCodeAt(s.length - 1), jong;
        if (c >= 0xAC00 && c <= 0xD7A3) jong = (c - 0xAC00) % 28 !== 0;
        else if (/[0-9]$/.test(s)) jong = /[013678]$/.test(s);      // 영·일·삼·육·칠·팔
        else if (/[a-z]$/i.test(s)) jong = /[lmnr]$/i.test(s);       // 엘·엠·엔·알
        else jong = false;
        var p = pair.split("/");
        return jong ? p[0] : p[1];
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

    /* ---------- 내가 등록한 것들 ---------- */

    function myStroller() {
        var o = {};
        try { o = JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) {}
        var n = o.name || o.name2 || "";
        if (!n) return null;
        var hit = strollers().filter(function (s) { return s.name === n; })[0];
        return hit || { name: n };
    }

    /* 335: 두 대 — 예전엔 첫 번째만 봤다. 둘 다 판정해서 잘 맞는 쪽을 크게, 다른 쪽은 한 줄로 */
    function myStrollers() {
        var o = {};
        try { o = JSON.parse(localStorage.getItem("tosil_stroller_own")) || {}; } catch (e) {}
        var out = [];
        [o.name, o.name2].forEach(function (n) {
            if (!n || out.some(function (x) { return x.name === n; })) return;
            out.push(strollers().filter(function (s) { return s.name === n; })[0] || { name: n });
        });
        return out;
    }
    var RANK = { direct: 0, included: 1, adapter: 2, eu: 3, brand: 4, unknown: 5, brandno: 6, notlisted: 7, none: 8 };
    var SHORT = { direct: "어댑터 없이 얹혀요", included: "들어 있는 어댑터로 얹혀요", adapter: "어댑터를 사면 얹혀요",
                  eu: "유럽판 어댑터로 얹혀요", brand: "모델을 확인하세요", unknown: "자료가 없어요",
                  brandno: "확인한 목록에 없어요", notlisted: "어댑터 목록에 없어요", none: "못 얹어요" };

    /* 카시트 큐레이터가 적어둔 것. 브랜드만 봐도 충분하다. */
    function mySeatRaw() {
        try { return JSON.parse(localStorage.getItem("tosil_carseat_own")) || {}; } catch (e) { return {}; }
    }
    /* 277: 목록에서 고른 카시트(id)가 먼저 — 카시트 탭(carseatown seatTitle)과 같은 순서.
            ⚠️ 예전엔 '목록에 없나요' 칸에 전에 적어 둔 이름이 있으면 그걸 먼저 읽었다.
               클라우드 T 를 골라 둬도 그 이름으로 판정해서, 화면의 카시트 이름과 판정이 서로 달랐다.
            ⚠️ title 이 아직 안 적혔으면 'cs12' 같은 번호가 그대로 화면에 나왔다 */
    var SEAT_TITLE = { cs06: "에어보스 신생아 다기능 인펜트 카시트", cs12: "싸이벡스 클라우드 T 아이사이즈", cs14: "스토케 이지고 모듈러 X1 by 비세이프" };
    function mySeatName() {
        var o = mySeatRaw();
        if (o.id) return o.title || SEAT_TITLE[o.id] || o.name || "고르신 카시트";
        return o.name || "";
    }

    /* ⚠️ 유모차에 얹히는 건 '바구니형(인펀트) 카시트' 뿐이다.
          아이스핀 360 · 듀얼픽스 · 브이가드 같은 회전형 · 일체형 · 주니어 카시트는 차에 고정하는 물건이라
          어떤 어댑터를 사도 유모차에 못 얹는다. 그런데 예전 판정은 브랜드만 보고 '맥시코시 계열' 로 쳐서
          "어댑터가 있으면 얹힙니다" · "얹힙니다 · 어댑터 없이" 라고 했다. 7~10만원짜리 어댑터를 잘못 사게 만드는,
          이 카드가 막으려던 바로 그 실수다.
          카시트 큐레이터 목록 기준 바구니형: cs06 에어보스 인펀트 · cs12 싸이벡스 클라우드 T · cs14 스토케 이지고 모듈러 */
    var CARRIER_IDS = ["cs06", "cs12", "cs14"];
    var FIXED_IDS = ["cs01", "cs02", "cs03", "cs04", "cs05", "cs07", "cs08", "cs09", "cs10", "cs11", "cs13"];
    function seatKind() {
        var o = mySeatRaw(), id = String(o.id || ""), n = String(o.name || o.title || "");
        if (CARRIER_IDS.indexOf(id) > -1) return "carrier";
        if (FIXED_IDS.indexOf(id) > -1) return "fixed";
        if (/바구니|인펀트|infant|클라우드|cloud|이지고|izi\s*go|페블|pebble|카브리오|cabrio|아이레벨|i-?level|아이스냅|i-?snug|캐리어/i.test(n)) return "carrier";
        if (/360|회전|올인원|올에이지|주니어|토들러|베르사픽스|듀얼픽스|브이가드|솔루션|코어|프라임|이지캐리|블리바|아이스핀|아크/i.test(n)) return "fixed";
        return null;
    }

    /* ---------- 판정 (277) ----------
       ⚠️ 예전엔 브랜드만 보고 '맥시코시 계열' · '스토케' 두 갈래로 나눴다.
          같은 브랜드라도 모델마다 다르다 — 부가부 폭스 5 목록엔 클라우드 T 가 있고, 어파베이비 미국판 어댑터 목록엔 없다.
          카시트 탭의 바구니 카시트(클라우드 T · 이지고 모듈러 X1)는 목록에 이름이 있는지로 보고,
          직접 적은 카시트는 이름에 그 둘이 들어 있으면 같게, 아니면 브랜드가 목록에 있는지까지만 본다. -------- */

    var SEAT_BRANDS = [
        ["부가부", /부가부|bugaboo|터틀|turtle|오터|otter/i],
        ["스토케", /스토케|stokke/i],
        ["비세이프", /비세이프|besafe|be\s*safe|이지\s*고|izi\s*go/i],
        ["맥시코시", /맥시\s*코시|maxi[\s-]*cosi|페블|pebble|카브리오|cabrio|코랄|coral/i],
        ["싸이벡스", /싸이벡스|사이벡스|cybex|클라우드|cloud|아톤|에이톤|aton/i],
        ["뉴나", /뉴나|nuna|피파|pipa/i],
        ["브라이텍스", /브라이텍스|britax|뢰머|r(o|ö|oe)mer|베이비\s*세이프|baby[\s-]*safe/i],
        ["조이", /조이|joie|아이\s*레벨|i-?level|아이\s*젬|i-?gemm|아이\s*스냅|i-?snug/i],
        ["툴레", /툴레|thule|메이플|maple/i],
        ["키디", /키디|kiddy/i],
        ["악스키드", /악스키드|axkid/i],
        ["클렉", /클렉|clek|리잉|liing/i],
        ["어파베이비", /어파\s*베이비|uppababy|메사|mesa|아리아|aria/i],
        ["오이스터", /오이스터|oyster/i],
        ["아비오넛", /아비오넛|avionaut/i],
        ["마운틴버기", /마운틴\s*버기|mountain\s*buggy/i],
        ["페그페레고", /페그\s*페레고|peg\s*perego/i],
        ["레카로", /레카로|recaro/i],
        ["해밀턴", /해밀턴|hamilton|제노|zeno/i],
        ["베이비조거", /베이비\s*조거|baby\s*jogger|시티\s*고|city\s*go/i],
        ["그라코", /그라코|graco/i],
        ["에그", /에그|\begg\b/i],
        ["에어보스", /에어보스|airboss/i],
        ["리안", /리안|ryan/i],
        ["다이치", /다이치|daiichi/i],
        ["순성", /순성|soonsung/i],
        ["폴레드", /폴레드|polred/i],
        ["치코", /치코|chicco/i]
    ];
    function seatBrand(name) {
        var n = String(name || "");
        for (var i = 0; i < SEAT_BRANDS.length; i++) if (SEAT_BRANDS[i][1].test(n)) return SEAT_BRANDS[i][0];
        return null;
    }
    /* 카시트 탭의 바구니 카시트 둘 — 직접 적은 이름에 들어 있어도 같은 카시트로 본다 */
    function seatModel() {
        var id = String(mySeatRaw().id || ""), n = mySeatName();
        if (id === "cs12" || id === "cs14") return id;
        if (id) return null;
        if (/클라우드\s*t(\s|$|아이)|cloud\s*t(\s|$|-?i)/i.test(n)) return "cs12";
        if (/(이지\s*고|izi\s*go)\s*(모듈러|modular)\s*x1/i.test(n)) return "cs14";
        return null;
    }

    function verdict(st, seat) {
        var f = st && st.seatfit;
        if (!f) return null;                                  // 목록에 없는 유모차 (직접 적은 이름)
        if (!seat) return { kind: "noseat", f: f };
        if (seatKind() === "fixed") return { kind: "fixed", f: f };
        if (f.how === "none") return { kind: "none", f: f };
        if (f.how === "unknown") return { kind: "unknown", f: f };
        var m = seatModel(), v = m ? f[m] : null;
        if (v === "direct") return { kind: "direct", f: f };
        if (v === "y") return { kind: f.how === "included" ? "included" : (f.how === "adapter" ? "adapter" : "direct"), f: f };
        if (v === "eu") return { kind: "eu", f: f };
        if (v === "n") return { kind: "notlisted", f: f };
        /* 목록에서 이름을 확인 못 한 것은 브랜드까지만 — '맞아요' 라고 하지 않는다 */
        var b = m === "cs14" ? "비세이프" : (m === "cs12" ? "싸이벡스" : seatBrand(seat));
        if (!b) return { kind: "unknown", f: f };
        return { kind: (f.fits || []).indexOf(b) > -1 ? "brand" : "brandno", f: f, b: b };
    }

    /* ---------- 화면 ---------- */

    function html() {
        var mine = myStrollers();
        if (!mine.length) return "";              // 유모차를 아직 안 고르셨으면 안 띄운다

        var seat = mySeatName();
        var vs = mine.map(function (x) { return { st: x, v: verdict(x, seat) }; }).filter(function (x) { return !!x.v; });
        if (!vs.length) return "";                // 카시트 자료가 없는 제품 (직접 적은 이름)
        vs.sort(function (a, b) {
            var ra = RANK[a.v.kind], rb = RANK[b.v.kind];
            return (ra === undefined ? 9 : ra) - (rb === undefined ? 9 : rb);
        });
        var st = vs[0].st, v = vs[0].v, other = vs[1] || null;
        /* 다른 한 대는 한 줄 — 둘 다 같은 판정(차에 고정하는 카시트 · 카시트 안 고름)이면 줄이 필요 없다 */
        var otherLine = (other && seat && v.kind !== "fixed" && SHORT[other.v.kind])
            ? '<div style="margin-top:11px; padding-top:10px; border-top:1px solid rgba(74,65,60,0.08); font-size:12px; font-weight:700; ' +
              'color:#7A6F68; line-height:1.6; word-break:keep-all;"><b>' + esc(other.st.name) + '</b> · ' + SHORT[other.v.kind] + '</div>'
            : "";

        var plus = isPlus();
        var f = v.f;
        var who = "<b>" + esc(seat) + "</b>", sn = "<b>" + esc(st.name) + "</b>";
        var src = f.src ? '<br><span style="color:' + GRAY + ';">확인한 곳 · ' + esc(f.src) + ' (2026년 12월)</span>' : "";

        var head, body, tone, bg, bd;
        var OK = [GREEN, "#EAF7F1", "#A7DFC8"], MID = [GOLD, "#FFF9E6", "#FDE68A"], NO = [RED, "#FFF2F2", "#FCA5A5"], DIM = [GRAY, "#FBF8F3", "#EDE6DE"];
        var pal = DIM;

        if (v.kind === "noseat") {
            head = "카시트를 얹을 수 있나요";
            body = "카시트 탭에서 <b>우리 카시트</b>를 골라두시면, " +
                   "이 유모차에 <b>얹히는지</b> 알려드릴게요.<br>" +
                   "차에서 잠든 아기를 안 깨우고 옮길 수 있는지가 여기서 갈려요.";
        } else if (v.kind === "fixed") {
            head = "이 카시트는 안 얹혀요";   // 배지와 한 줄에 들어가게 짧게
            body = who + pp(seat, "은/는") + " 차에 고정해서 쓰는 카시트예요. " +
                   "유모차에 얹는 건 <b>신생아용 바구니 카시트</b>뿐이라, 어떤 어댑터를 사도 연결되지 않아요.<br>" +
                   "차에서 잠들면 아기를 안아서 옮기셔야 해요. 어댑터는 사지 마세요.";
        } else if (v.kind === "direct") {
            pal = OK; head = "어댑터 없이 얹혀요";
            body = who + pp(seat, "을/를") + " " + sn + "에 바로 꽂을 수 있어요.<br>" +
                   "<b>차에서 잠들었으면 카시트째 들어 올려</b> 유모차에 얹으세요. " +
                   "아기를 안 깨우고 옮기는 가장 쉬운 방법이에요." + src;
        } else if (v.kind === "included") {
            pal = OK; head = "들어 있는 어댑터로 얹혀요";
            body = sn + "에 들어 있는 카시트 어댑터로 " + who + pp(seat, "을/를") + " 얹을 수 있어요. " +
                   "제조사 목록에 있는 조합이에요.<br>" +
                   "<b>차에서 잠들었으면 카시트째 들어 올려</b> 유모차에 얹으세요." + src;
        } else if (v.kind === "adapter") {
            pal = MID; head = "어댑터를 사면 얹혀요";
            body = who + pp(seat, "은/는") + " " + sn + " 어댑터 목록에 있어요. " +
                   "<b>어댑터는 따로 사야 해요.</b><br>" +
                   "살 때 두 제품 모델명을 같이 대고 맞는 어댑터인지 확인하세요." + src;
        } else if (v.kind === "eu") {
            pal = MID; head = "유럽판 어댑터로 얹혀요";
            body = sn + " 어댑터는 나라마다 달라요. <b>유럽판</b> 목록엔 " + who + pp(seat, "이/가") + " 있고, " +
                   "미국판 목록엔 없어요.<br>" +
                   "어댑터를 살 때 유럽판인지 판매처에 확인하세요." + src;
        } else if (v.kind === "notlisted") {
            pal = NO; head = "어댑터 목록에 없어요";
            body = sn + " 제조사 목록에 " + who + pp(seat, "이/가") + " 없어요. " +
                   "제조사가 이 조합을 확인하지 않았다는 뜻이에요.<br>" +
                   "<b>어댑터를 사기 전에</b> 제조사에 꼭 물어보세요." + src;
        } else if (v.kind === "none") {
            pal = NO; head = "이 유모차엔 못 얹어요";
            body = sn + pp(st.name, "은/는") + " 카시트를 얹는 구조가 없어요.<br>" +
                   "차에서 잠들면 <b>아기를 안아서</b> 옮기셔야 해요." + src;
        } else if (v.kind === "brand") {
            pal = MID; head = "모델을 확인하세요";
            body = sn + " 목록에 <b>" + esc(v.b) + "</b> 카시트가 있어요. " +
                   "다만 모델마다 달라서, " + who + pp(seat, "이/가") + " 그 안에 있는지 모델명으로 확인하세요." + src;
        } else if (v.kind === "brandno") {
            head = "확인한 목록에 없어요";
            body = "배냇함이 확인한 " + sn + " 어댑터 목록에 <b>" + esc(v.b) + "</b> 카시트가 없어요.<br>" +
                   "사기 전에 제조사에 두 제품 모델명을 대고 물어보세요." + src;
        } else {
            head = "아직 자료가 없어요";
            body = sn + "의 카시트 호환 자료를 찾지 못했어요.<br>" +
                   "판매처에 두 제품 모델명을 대고 물어보시는 게 확실해요.";
        }
        tone = pal[0]; bg = pal[1]; bd = pal[2];

        /* 무료 유저에게는 판정을 가린다. 이게 PLUS 의 값어치다. */
        if (!plus && seat) {
            return '<div id="' + ID + '" class="matrix-panel" style="margin-bottom:14px;">' +
                '<div class="matrix-header" data-plus-head style="font-size:14.5px; font-weight:900; ' +
                    'color:' + DARK + ';">우리 카시트가 이 유모차에 얹히나</div>' +
                '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:' + GRAY + '; ' +
                    'line-height:1.75; word-break:keep-all;">' +
                    '<b>' + esc(seat) + '</b>' + pp(seat, "과/와") + ' <b>' + esc(st.name) + '</b>.<br>' +
                    '차에서 잠든 아기를 <b>안 깨우고 옮길 수 있는지</b>가 이 둘로 정해져요.' +
                '</div>' +
                '<div style="margin-top:13px; background:#FFF9E6; border:1px solid #F5E1A4; ' +
                    'border-radius:13px; padding:15px;">' +
                    '<div style="font-size:13px; font-weight:900; color:' + GOLD + ';">' +
                        '이 조합이 되는지 PLUS에서 알려드려요</div>' +
                    '<div style="margin-top:5px; font-size:12px; font-weight:600; color:' + GOLD + '; ' +
                        'line-height:1.75; word-break:keep-all;">' +
                        '어댑터가 필요한지, 제조사 목록에 있는 조합인지까지요.</div>' +
                '</div>' +
            '</div>';
        }

        return '<div id="' + ID + '" class="matrix-panel" style="background:' + bg + '; ' +
            'border:1px solid ' + bd + '; margin-bottom:14px;">' +
            '<div class="matrix-header" data-plus-head style="font-size:14.5px; font-weight:900; ' +
                'color:' + tone + ';">' + esc(head) + '</div>' +
            '<div style="margin-top:6px; font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.8; word-break:keep-all;">' + body + '</div>' +
            otherLine +
            (seat
                ? ''
                : '<div onclick="location.href=\'../carseat/index.html\'" ' +
                  'style="margin-top:12px; text-align:center; padding:13px; background:' + DARK + '; ' +
                  'color:#FFFFFF; border-radius:12px; font-size:13.5px; font-weight:900; cursor:pointer;">' +
                  '카시트 고르러 가기</div>') +
        '</div>';
    }


    /* ⚠️ 6초마다 카드를 통째로 다시 그렸다. 읽는 중에 카드가 깜빡이고,
          위 카드 높이가 바뀌면 화면이 들썩였다. 적어둔 값이 바뀌었을 때만 다시 그린다. */
    var lastSig = null;
    function sig() {
        return [localStorage.getItem("tosil_stroller_own"), localStorage.getItem("tosil_carseat_own"),
                localStorage.getItem("tosil_stroller_car"), localStorage.getItem("tosil_trunk_depth"),
                localStorage.getItem("tosil_plan_cache"), localStorage.getItem("tosil_is_founder"),
                localStorage.getItem("tosil_is_master"), localStorage.getItem("firebase_uid")].join("|");
    }
    function paintIfChanged() {
        if (document.hidden) return;
        if (sig() === lastSig && (document.getElementById(ID) || !myStroller())) return;
        paint();
    }

    function paint() {
        lastSig = sig();
        var old = document.getElementById(ID);
        var h = html();

        if (!h) { if (old) old.remove(); return; }

        var box = document.createElement("div");
        box.innerHTML = h;
        if (old) { old.parentNode.replaceChild(box.firstChild, old); }
        else {
            var pane = document.getElementById("view-stroller-use");
            if (!pane) return;
            /* '우리 유모차' 바로 밑. 같은 제품 얘기라 붙어 있어야 한다. */
            var own = document.getElementById("stroller-own");
            if (own && own.parentNode === pane) pane.insertBefore(box.firstChild, own.nextSibling);
            else pane.appendChild(box.firstChild);
        }
        try { if (typeof window.refreshPlusMark === "function") window.refreshPlusMark(); } catch (e) {}
    }

    window.refreshStrollerMatch = paint;

    function boot() {
        paint();                    // 타이머 없이 — index.html 에 박아 둔 자리에 바로 (예전 0.9초 뒤에 따로 붙어서 순서가 붙는 때에 따라 바뀌었다)
        setTimeout(paint, 2400);
        setInterval(paintIfChanged, 6000);

        ["pickMyStroller", "closeStrollerSheet", "switchStrollerTab"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__match) return;
            var w = function () { var o = f.apply(this, arguments); setTimeout(paint, 100); return o; };
            w.__match = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.strollerMatchDebug = function () {
        var st = myStroller(), seat = mySeatName();
        console.log("내 유모차:", st ? st.name : "안 고름");
        console.log("내 카시트:", seat || "안 고름");
        console.log("seatfit:", st && st.seatfit ? st.seatfit : "없음");
        console.log("카시트 모델:", seatModel() || "-", "· 브랜드:", seatBrand(seat) || "모름");
        console.log("판정:", verdict(st, seat));
        console.log("PLUS:", isPlus());
    };
})();