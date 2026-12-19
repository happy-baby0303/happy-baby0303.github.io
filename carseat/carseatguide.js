/* ============================================================
   배냇함 — 카시트 안전 (carseatguide.js)

   이 화면은 다른 큐레이터와 성격이 다르다.
   젖병은 잘못 고르면 아기가 안 먹는다. 카시트는 아기가 다친다.

   코드를 열어보니 제품 정보는 잘 모아뒀는데,
   정작 카시트 안전에서 제일 중요한 것 세 가지가 없었다.

     1. 언제까지 뒤를 보고 앉혀야 하는가
        — 회전형을 일곱 개나 파는데 '언제 돌리나' 가 없다.
          부모는 아기가 답답해 보이는 순간 돌린다.

     2. ADAC 점수는 낮을수록 좋다
        — 어디에도 안 적혀 있어서 2.1을 1.7보다 좋게 읽는다.

     3. 사고는 카시트를 잘못 골라서가 아니라 잘못 매서 커진다
        — 겨울 외투, 헐거운 하네스, 잘못된 각도.
          이건 어떤 제품을 사도 똑같이 위험하다.

   제품을 파는 것보다 이 셋이 먼저다.
   그래서 셋을 목록 위로 올린다.

   ⚠️ 여기 적힌 것은 일반적인 안전 지침이다.
      최종 기준은 늘 '내 카시트 설명서' 와 '내 차 설명서' 다.
      화면에도 그렇게 적었다.

   index.html 에서 app.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var BLUE = "#7F77DD";
    var GRAY = "#A3958A";
    var DARK = "#4A413C";
    var RED  = "#E32636";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    /* 이름 + 조사 — '서준는 지금 8개월' 이 화면에 찍히고 있었다 */
    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = localStorage.getItem("tosil_babyName") || "우리 아기";
        var ch = n.charCodeAt(n.length - 1);
        var jong = (ch >= 0xAC00 && ch <= 0xD7A3) && ((ch - 0xAC00) % 28 !== 0);
        return n + (jong ? "이" : "") + (j || "");
    }

    /* ⚠️ 이 큐레이터도 복사할 때마다 브라우저 기본 창(alert)을 띄웠다.
          화면 아래 짧은 안내로 바꾼다 (다른 큐레이터 넷과 같은 방식).
          carseatguide.js 가 app.js 바로 다음이라 이 폴더 전체에 적용된다. */
    window.carseatToast = function (msg) {
        var old = document.getElementById("carseat-toast");
        if (old) old.remove();
        var t = document.createElement("div");
        t.id = "carseat-toast";
        t.setAttribute("style",
            "position:fixed; left:50%; bottom:calc(96px + env(safe-area-inset-bottom, 0px)); " +
            "transform:translateX(-50%); z-index:100080; width:max-content; max-width:86%; " +
            "background:rgba(74, 65, 60,0.93); color:#FFFFFF; padding:13px 17px; border-radius:14px; " +
            "font-size:13px; font-weight:700; line-height:1.55; text-align:center; word-break:keep-all; " +
            "white-space:pre-line; box-shadow:0 8px 22px rgba(0,0,0,0.18); transition:opacity .25s;");
        t.textContent = String(msg == null ? "" : msg);
        document.body.appendChild(t);
        var ms = Math.min(5200, 2200 + String(msg || "").length * 35);
        setTimeout(function () { t.style.opacity = "0"; }, ms);
        setTimeout(function () { if (t.parentNode) t.remove(); }, ms + 300);
    };
    window.alert = function (msg) { window.carseatToast(msg); };

    /* 다크모드에서 연한 배경만 어두워지고 글씨는 그대로라 안 보였다.
       글씨 색을 변수로 빼서 다크일 때만 밝게 바꾼다. */
    (function darkVars() {
        if (document.getElementById("cg-vars")) return;
        var st = document.createElement("style");
        st.id = "cg-vars";
        st.textContent =
            ":root{--cg-blue:#6A61CE;--cg-gold:#8A6D00;--cg-red:#C62828;--cg-green:#1F6F52;}" +
            "body.dark-mode{--cg-blue:#7EB6FF;--cg-gold:#E8C766;--cg-red:#FF8A8A;--cg-green:#7FD8B0;}";
        (document.head || document.documentElement).appendChild(st);
    })();

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

    function monthsOld() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3) return null;
        var b = new Date(p[0], p[1] - 1, p[2]), t = new Date();
        var m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
        if (t.getDate() < b.getDate()) m--;
        return m < 0 ? 0 : m;
    }

    function setSel(id, v) { var el = document.getElementById(id); if (el) el.value = v; }
    function run() { if (typeof window.runCarseatEngine === "function") window.runCarseatEngine(); }

    /* ==========================================================
       1. 뒤보기 — 이 화면에서 제일 중요한 칸
       ----------------------------------------------------------
       i-Size(UN R129)는 15개월 미만의 앞보기를 금지한다 (싸이벡스 · 맥시코시 규정 안내).
       280: 미국소아과학회(AAP) 2018 — '2살까지' 라는 나이 기준을 빼고 '카시트가 허용하는 키 · 몸무게 한계까지 뒤보기'.
            뒤보기는 충돌 때 등 전체로 힘을 받아 목 · 척추 부상 위험을 줄인다. 다리가 닿는 건 돌릴 이유가 아니다 (뒤보기 다리 부상은 아주 드물다).
            예전 글의 '목뼈가 머리 무게를 못 버텨서 목에 힘이 그대로 가요' · 24개월에 '돌리셔도 돼요' 는 근거와 달랐다.
       ---------------------------------------------------------- */

    function facingCard() {
        var m = monthsOld();

        var head, body, tone;
        if (m === null) {
            head = "카시트 한계까지 뒤를 보게";
            body = "i-Size(R129) 카시트는 <b>15개월 전에는 앞보기를 할 수 없게</b> 정해져 있어요. " +
                   "미국소아과학회는 그 뒤에도 <b>카시트가 허용하는 키 · 몸무게 한계까지</b> 뒤보기로 두라고 권해요.";
            tone = "--cg-blue";
        } else if (m < 15) {
            head = esc(nm("는")) + " 지금 " + m + "개월, 뒤보기로 두세요";
            body = "i-Size(R129) 카시트는 15개월 전에는 앞보기를 할 수 없게 정해져 있어요. 15개월까지 <b>" + (15 - m) + "개월</b> 남았어요. " +
                   "뒤보기는 충돌 때 <b>등 전체로 힘을 받아서</b> 목과 척추를 다칠 위험을 줄여 줘요.";
            tone = "--cg-red";
        } else if (m < 24) {
            head = esc(nm("는")) + " 지금 " + m + "개월, 한계까지는 뒤보기로";
            body = "15개월이 지났어도 미국소아과학회는 <b>카시트가 허용하는 키 · 몸무게 한계까지</b> 뒤보기로 두라고 권해요. " +
                   "다리가 접혀도 괜찮아요. 아이는 몸이 유연해서 편한 자세를 찾고, 뒤보기에서 다리를 다치는 일은 아주 드물어요.";
            tone = "--cg-gold";
        } else {
            head = esc(nm("는")) + " 지금 " + m + "개월, 한계를 넘으면 앞보기로";
            body = "카시트에 적힌 <b>뒤보기 키 · 몸무게 한계</b>를 넘었으면 앞보기로 바꾸세요. 아직 안 넘었으면 뒤보기로 두는 게 더 안전해요. " +
                   "앞보기로 바꾸면 어깨끈을 <b>어깨와 같거나 조금 위</b>로 다시 맞추세요.";
            tone = "--cg-green";
        }

        return '<div class="matrix-panel" style="margin-bottom:20px; border:2px solid var(' + tone + ');">' +
            '<div class="matrix-header" style="color:var(' + tone + ');">뒤보기 · 앞보기</div>' +
            '<div style="font-size:15.5px; font-weight:900; color:' + DARK + '; ' +
                'margin:-14px 0 10px; line-height:1.45; word-break:keep-all;">' + head + '</div>' +
            '<div style="font-size:13.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' + body + '</div>' +
            '<div style="margin-top:14px; background:#FBF8F3; border:1px solid #EDE6DE; border-radius:12px; ' +
                'padding:14px 15px; font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
                '미국소아과학회는 2018년에 2살이라는 나이 기준을 빼고, <b>카시트 한계까지 뒤보기</b>로 권고를 바꿨어요.</div>' +
        '</div>';
    }

    /* ==========================================================
       2. 태우기 전 3분 점검
       ----------------------------------------------------------
       사고 피해는 제품을 잘못 골라서보다 잘못 매서 커진다.
       특히 겨울 외투는 매년 같은 사고를 만든다.
       ---------------------------------------------------------- */

    /* 280: 출처 — 미국소아과학회(겨울 외투 · 신생아 각도 · 카시트와 같이 오지 않은 용품) ·
            미국 도로교통안전국(NHTSA: 집어 보기 · 가슴 클립 겨드랑이 · 어깨끈 높이 · 벨트가 지나는 곳에서 1인치).
            예전의 '겨울마다 같은 사고가 나요' · '대부분 그냥 써요' 는 근거가 없었다. '어깨보다 아래' 는 '같거나 조금 아래' 가 맞다 */
    var CHECK = [
        { icon: "🧥", t: "두꺼운 외투는 벗기고 태우세요",
          d: "두꺼운 외투는 충돌 때 눌려 납작해지면서 <b>하네스를 헐겁게 만들 수 있어요.</b> " +
             "벗겨서 태우고, 다 채운 뒤에 <b>담요나 외투를 위에 덮어</b> 주세요.",
          tone: "--cg-red" },
        { icon: "🤏", t: "하네스는 손가락으로 집히면 안 돼요",
          d: "쇄골 높이에서 하네스 끈을 세로로 집어 보세요. <b>손가락 사이에 끈이 접혀 잡히면 헐거운 거예요.</b> " +
             "집히지 않을 때까지 조이세요.",
          tone: "--cg-blue" },
        { icon: "📍", t: "가슴 클립은 겨드랑이 높이로",
          d: "가슴 클립이 있는 카시트라면 <b>겨드랑이 높이</b>에 두세요. 배 쪽으로 내려가 있으면 어깨끈이 제자리를 벗어날 수 있어요.",
          tone: "--cg-blue" },
        { icon: "↕️", t: "어깨끈 높이는 방향에 따라 달라요",
          d: "<b>뒤보기는 어깨와 같거나 조금 아래</b>, <b>앞보기는 어깨와 같거나 조금 위</b>에서 끈이 나와야 해요. " +
             "아이가 자라면 다시 맞춰 주세요.",
          tone: "--cg-blue" },
        { icon: "📐", t: "신생아는 각도 표시를 맞추세요",
          d: "너무 세우면 고개가 앞으로 떨어져 <b>숨길이 좁아질 수 있어요.</b> " +
             "카시트나 베이스의 각도 표시를 설명서대로 맞추세요.",
          tone: "--cg-red" },
        /* 카드마다 '보호매트·거울 꼭 미리 세팅하세요(100% 파손)' 상자와 구매 링크가 붙어 있었다.
           카시트 밑 매트는 고정을 헐겁게 할 수 있고, 단단한 거울은 급정거 때 날아온다. 그래서 반대로 말한다. */
        { icon: "🪞", t: "매트·거울은 설명서가 허락한 것만",
          d: "카시트와 같이 오지 않은 용품은 그 카시트와 함께 충돌 시험을 거치지 않았어요. 밑에 까는 매트는 고정을 헐겁게 할 수 있고, " +
             "단단한 거울은 급정거 때 날아올 수 있어요. <b>카시트 설명서에 써도 된다고 나온 것만</b> 쓰세요." },
        { icon: "🪑", t: "흔들리면 다시 다세요",
          d: "벨트나 ISOFIX가 지나는 자리를 잡고 흔들었을 때 <b>좌우나 앞뒤로 2.5cm 넘게 움직이면</b> 헐거운 거예요. " +
             "잠김 표시창이 있는 제품은 양쪽 다 잠겼다고 나오는지 보세요.",
          tone: "--cg-blue" }
    ];

    function checkCard() {
        /* 겨울(11 ~ 2월)엔 첫 줄 '두꺼운 외투는 벗기고' 가 곧 겨울 안내다 — 이 카드는 무료 · PLUS 모두 '쓰면서 챙길 것' 맨 위에 있다.
           봤다고 적어 두면 홈 '오늘 챙길 것' · 알림의 겨울 패딩 줄이 내려간다 (homefix.js · nextstep.js).
           ⚠️ 예전엔 PLUS 의 '우리 카시트' 카드만 적어서, 무료로 쓰는 집은 겨울 내내 홈에 같은 줄이 남았다 */
        try {
            var mo = new Date().getMonth() + 1, yr = new Date().getFullYear();
            if (mo >= 11 || mo <= 2) localStorage.setItem("tosil_carseat_winter_seen", mo >= 11 ? yr + "-" + (yr + 1) : (yr - 1) + "-" + yr);
        } catch (e) {}
        var rows = CHECK.map(function (c) {
            return '<div style="padding:14px 0; border-bottom:1px solid #F6F2EC;">' +
                '<div style="font-size:14px; font-weight:900; color:var(' + c.tone + '); margin-bottom:6px;">' +
                    c.icon + ' ' + c.t + '</div>' +
                '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.75; ' +
                    'word-break:keep-all;">' + c.d + '</div>' +
            '</div>';
        }).join("");

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">태우기 전 3분 점검</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 6px; line-height:1.6; word-break:keep-all;">' +
                '미국 도로교통안전국 조사에서 카시트 · 부스터의 <b><span style="white-space:nowrap;">46%가</span> 잘못 달리거나 잘못 매여</b> 있었어요</div>' +
            rows +
            '<div style="margin-top:14px; font-size:12px; font-weight:600; color:' + GRAY + '; ' +
                'line-height:1.7; word-break:keep-all;">' +
                '여기 적은 건 일반적인 지침이에요. 최종 기준은 늘 <b>내 카시트 설명서</b>와 <b>내 차 설명서</b>예요.<br>' +
                '확인한 곳 · 미국소아과학회(AAP) · 미국 도로교통안전국(NHTSA)</div>' +
        '</div>';
    }

    /* ==========================================================
       3. ADAC 점수 읽는 법 — 이게 없어서 거꾸로 읽힌다
       ---------------------------------------------------------- */

    function adacCard() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">ADAC 점수, 낮을수록 좋아요</div>' +
            '<div style="font-size:13px; font-weight:600; color:#7A6F68; ' +
                'margin:-16px 0 16px; line-height:1.7; word-break:keep-all;">' +
                '독일 자동차협회(ADAC)가 <b>충돌 시험 · 쓰기 편한지 · 몸에 맞는지 · 유해물질</b>을 함께 보고 매기는 점수예요. ' +
                '<b>숫자가 낮을수록 좋아요.</b> ' +
                '2.1보다 1.7이 더 좋은 거예요.</div>' +

            '<div style="display:flex; gap:4px; margin-bottom:10px;">' +
                ['0.6~1.5|매우 좋음|#1F9D6B','1.6~2.5|좋음|#7F77DD','2.6~3.5|보통|#E0A72E',
                 '3.6~4.5|아쉬움|#E07B39','4.6~5.5|미흡|#E32636'].map(function (s) {
                    var p = s.split("|");
                    return '<div style="flex:1; text-align:center; padding:9px 2px; border-radius:9px; ' +
                        'background:' + p[2] + '18; border:1px solid ' + p[2] + '44;">' +
                        '<div style="font-size:10.5px; font-weight:900; color:' + p[2] + ';">' + p[0] + '</div>' +
                        '<div style="font-size:10px; font-weight:700; color:#7A6F68; margin-top:2px;">' + p[1] + '</div>' +
                    '</div>';
                 }).join("") +
            '</div>' +

            '<div style="background:#FBF8F3; border:1px solid #EDE6DE; border-radius:12px; padding:14px 15px; ' +
                'font-size:12.5px; font-weight:600; color:#7A6F68; line-height:1.75; word-break:keep-all;">' +
                /* 280: ADAC 는 제품을 시중에서 직접 사서 시험한다 — '미참여' 는 제조사가 빠진 것처럼 읽혔다 */
                'ADAC는 독일에서 파는 카시트를 <b>직접 사서</b> 시험해요. <b>시험 결과 없음</b>은 시험 대상이 아니었다는 뜻이지, 나쁘다는 뜻이 아니에요. ' +
                '이 목록의 국내 브랜드는 ADAC 결과를 찾지 못했어요. 대신 <b>KC 인증</b>과 <b>i-Size(UN R129)</b> 표시를 보세요.</div>' +
            '<div style="margin-top:10px; font-size:11px; font-weight:700; color:' + GRAY + ';">확인한 곳 · ADAC 카시트 시험 방법 안내 (2026년 12월)</div>' +
        '</div>';
    }

    /* ==========================================================
       4. 상황으로 묻기 — 스펙 네 개를 초보는 못 고른다
       ---------------------------------------------------------- */

    var CASES = [
        { id: "birth", icon: "🤰", label: "출산 전이에요",
          set: { "filter-age": "newborn" },
          tip: "도로교통법상 <b>6세 미만은 카시트를 단 뒤 안전띠를 매야</b> 해요. 퇴원하는 날부터예요. " +
               "그래서 출산 전에 사서 <b>차에 미리 달아 두는</b> 게 좋아요. 신생아는 각도를 맞춰야 해서 다는 데 시간이 걸리기도 해요." },

        { id: "turn", icon: "🔄", label: "이제 돌려도 되나요",
          set: {},
          /* ⚠️ '위의 뒤보기·앞보기 칸' 이라고 했는데 그 칸은 '쓰면서 챙길 것' 탭에 있다. 위에는 없다. */
          tip: "<span onclick=\"window.switchCarseatTab && window.switchCarseatTab('use')\" " +
               "style=\"text-decoration:underline; cursor:pointer;\"><b>쓰면서 챙길 것</b> 탭의 <b>뒤보기·앞보기</b></span> 칸을 봐주세요. 나이보다 <b>카시트에 적힌 키·몸무게 한계</b>가 기준이에요. " +
               "다리가 접히는 건 돌릴 이유가 안 돼요." },

        /* 280: '카니발·3열에 달아요' 였다. 카니발 바닥에 수납함이 있다는 자료를 못 찾았다 — 수납함은 차마다 다르다.
                수납함 뚜껑 위에 지지대를 세우지 말라는 건 차 · 카시트 설명서(푸조 · 실버크로스 · 클렉)와 CHOP 연구에 나온다 */
        { id: "carnival", icon: "🚐", label: "바닥에 수납함이 있어요",
          set: { "filter-install": "isofix_tether" },
          tip: "수납함 <b>뚜껑 위에는 지지대(레그)를 세우지 마세요.</b> 큰 충돌 때 뚜껑이 부서질 수 있다고 차 · 카시트 설명서에 나와요. " +
               "지지대 없이 <b>탑테더(끈)</b>로 고정하는 카시트를 고르거나, 차 설명서에 수납함을 채워 쓰는 방법이 있는지 보세요." },

        { id: "old", icon: "🔗", label: "ISOFIX가 없어요",   // ⚠️ 💺 · 🚗 · 🚐 세 칸이 모두 같은 자동차 그림이었다 — 연결 고리 · 자 · 차로 나눈다 (빌드 232)
          set: { "filter-install": "belt" },
          tip: "안전벨트로 고정하는 제품을 고르세요. 설명서의 <b>벨트 경로를 그대로</b> 따라가고, " +
               "다 매고 나서 벨트가 지나는 자리를 잡고 흔들어 <b>2.5cm 넘게 움직이지 않는지</b> 보세요." },

        { id: "small", icon: "📏", label: "차가 작아요",
          set: { "filter-car": "compact" },
          tip: "뒤보기 카시트는 앞좌석 공간을 차지해요. <b>그렇다고 앞보기로 일찍 돌리지는 마세요.</b> " +
               "우리 차에 맞는지는 차종마다 달라서, 살 때 <b>매장에서 우리 차에 달아 보거나</b> 제조사 차종 호환 목록을 확인하세요." },

        { id: "second", icon: "👵", label: "할머니 차에도 달아요",
          set: {},
          tip: "6세 미만은 <b>어느 차에 타든</b> 카시트를 써야 해요(도로교통법). 옮겨 달 때마다 설명서대로 다시 달고 흔들어 확인하세요. " +
               "자주 타는 차라면 그 차에 하나를 두는 편이 편해요." }
    ];

    var picked = null;

    window.pickCarseatCase = function (id) {
        var c = null;
        for (var i = 0; i < CASES.length; i++) if (CASES[i].id === id) c = CASES[i];
        if (!c) return;

        if (picked === id) { picked = null; paint(); return; }

        if (Object.keys(c.set).length) {
            if (typeof window.resetFilters === "function") window.resetFilters();
            if (typeof window.applyGlobalBabyProfile === "function") {
                try { window.applyGlobalBabyProfile(); } catch (e) {}
            }
            Object.keys(c.set).forEach(function (k) { setSel(k, c.set[k]); });
        }

        picked = id;
        paint();
        if (Object.keys(c.set).length) {
            run();
            var r = document.getElementById("carseat-result-area");
            if (r) setTimeout(function () {
                try { r.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
            }, 150);
        }
    };

    /* 아기가 이미 태어났으면 '출산 전이에요' 는 내 얘기가 아니다 (생일이 미래면 그대로 둔다) */
    function isBorn() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return false;
        var p = String(s).split("-").map(Number);
        if (p.length !== 3 || !p[0]) return false;
        return new Date(p[0], p[1] - 1, p[2]).getTime() <= Date.now();
    }

    function casesHTML() {
        var list = CASES.filter(function (c) { return !(c.id === "birth" && isBorn()); });
        var chips = list.map(function (c, i) {
            var on = (picked === c.id);
            /* ⚠️ 세 칸이면 '구형차라 / ISOFIX가 / 없어요' 처럼 세 줄로 쪼개졌다. 두 칸, 홀수면 마지막 칸이 한 줄을 다 쓴다. */
            var wide = (list.length % 2 === 1 && i === list.length - 1);
            return '<div onclick="window.pickCarseatCase(\'' + c.id + '\')" ' +
                'style="padding:14px 10px; border-radius:14px; cursor:pointer; text-align:center; ' +
                'font-size:12.5px; font-weight:800; line-height:1.4; word-break:keep-all; text-wrap:balance; ' +
                (wide ? 'grid-column:1 / -1; ' : '') +
                (on ? 'background:' + BLUE + '; color:#FFFFFF; border:1px solid ' + BLUE + ';'
                    : 'background:#FBF8F3; color:#7A6F68; border:1px solid #EDE6DE;') + '">' +
                '<div style="font-size:19px; margin-bottom:5px;">' + c.icon + '</div>' + esc(c.label) + '</div>';
        }).join("");

        var tip = "";
        for (var i = 0; i < CASES.length; i++) {
            if (CASES[i].id === picked) {
                tip = '<div style="margin-top:14px; background:#F0EEFB; border:1px solid #DDD9F5; ' +
                      'border-radius:14px; padding:15px 16px; font-size:13.5px; font-weight:600; ' +
                      'color:var(--cg-blue); line-height:1.75; word-break:keep-all;">' +
                      CASES[i].icon + ' ' + CASES[i].tip + '</div>';
            }
        }

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">어떤 상황이신가요?</div>' +
            '<div style="font-size:13px; font-weight:600; color:' + GRAY + '; ' +
                'margin:-16px 0 18px; line-height:1.6; word-break:keep-all;">' +
                '장착 방식이나 인증 이름은 배냇함이 볼게요. 지금 상황만 눌러 주세요</div>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:9px;">' + chips + '</div>' +
            tip +
        '</div>';
    }

    /* ==========================================================
       5. 중고 · 유효기간 — 당근에서 사기 전에
       ---------------------------------------------------------- */

    function usedCard() {
        return '<div class="matrix-panel" style="margin-bottom:20px;">' +
            '<div class="matrix-header">중고로 사기 전에</div>' +
            '<div style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:14px; ' +
                'padding:15px 16px; margin:-10px 0 12px; font-size:13.5px; font-weight:700; ' +
                'color:var(--cg-red); line-height:1.75; word-break:keep-all;">' +
                '<b>중간 이상 사고를 겪은 카시트는 겉이 멀쩡해도 바꾸라고</b> 미국 도로교통안전국이 안내해요. ' +
                '가벼운 사고 기준은 \'사고가 났다면\' 카드에 다섯 가지로 있고, 더 엄격하게 정한 제조사도 있어요.</div>' +

            '<div style="font-size:13px; font-weight:600; color:#7A6F68; line-height:1.8; word-break:keep-all;">' +
                '· 제조사가 정한 <b>사용 기한</b>이 있어요(보통 <b>제조일부터 6~10년</b>). ' +
                '카시트 라벨에 제조일이나 기한이 적혀 있어요.<br><br>' +
                '· 설명서와 <b>부품이 다 있는지</b> 보세요. 빠진 부품은 그 제조사 정품으로만 채우세요.<br><br>' +
                '· 판매자가 사고 여부를 모른다고 하면 <b>사지 않는 게 맞아요.</b>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       6. 아직 이른 카시트에 표시 달기
       ----------------------------------------------------------
       필터의 '토들러/회전형' 은 신생아~5세라고 적혀 있는데,
       거기 묶인 제품 중에는 9개월·12개월·15개월부터인 것이 섞여 있다.
       3개월 아기 부모가 그 필터를 고르면 15개월용이 100점으로 나온다.

       bodySpec 에 "15개월~" 처럼 적혀 있으니 그걸 읽어서,
       지금 아기에게 아직 이른 제품에는 카드 위에 줄을 하나 붙인다.
       목록에서 지우지는 않는다 — 미리 사두는 분도 있어서다.
       ---------------------------------------------------------- */

    function minMonthsOf(item) {
        var m = String(item && item.bodySpec || "").match(/(\d+)\s*개월/);
        return m ? Number(m[1]) : null;
    }

    function markTooEarly() {
        var m = monthsOld();
        if (m === null) return;

        var list = [];
        try { if (typeof carseatData !== "undefined" && carseatData) list = carseatData; } catch (e) {}
        list = list || window.carseatData || [];

        list.forEach(function (item) {
            var need = minMonthsOf(item);
            var card = document.getElementById("card-" + item.id);
            if (!card) return;

            var old = card.querySelector(".cg-early");
            if (old) old.parentNode.removeChild(old);
            if (need === null || m >= need) return;

            var d = document.createElement("div");
            d.className = "cg-early";
            d.style.cssText =
                "background:#FFF2F2; border:1px solid #FCA5A5; border-radius:12px; " +
                "padding:13px 15px; margin-bottom:16px; font-size:13px; font-weight:700; " +
                "color:var(--cg-red); line-height:1.7; word-break:keep-all;";
            d.innerHTML = "⚠️ 이 제품은 <b>" + need + "개월부터</b>예요. " +
                          esc(nm("는")) + " 지금 " + m + "개월이라 아직 일러요. " +
                          "미리 사두시는 거라면 괜찮지만, <b>지금 태우면 안 돼요.</b>";
            card.insertBefore(d, card.firstChild);
        });
    }

    /* ---------- 자리 잡기 ----------
       index.html 은 한 줄도 안 고친다.
       필터 패널 앞에 다섯 칸을 끼우고, 기존 필터는 접어둔다. -------- */

    var HOST = "carseat-guide";

    /* ⚠️ 다섯 장을 한 상자에 담고 있었다. 그래서 전부 '고르기' 탭에 있었다.

          그런데 성격이 갈린다.

              고르기   어떤 상황인가요 · ADAC 점수 · 중고로 사기 전에
                       → 아직 안 산 사람이 고를 때 보는 것

              쓰면서   뒤보기·앞보기 · 태우기 전 3분 점검
                       → 이미 산 사람이 매번 보는 것
                       특히 3분 점검은 태우기 직전에 여는 화면이다.
                       고르기 탭에 두면 살 때 한 번 보고 다시 안 본다.

          상자를 둘로 나눈다. carseattabs.js 는 한 줄도 안 고친다 —
          '고르기 목록에 없으면 쓰면서로 간다' 는 규칙이 이미 있다. */

    var HOST_USE = "carseat-guide-use";

    function paint() {
        var host = document.getElementById(HOST);
        if (host) host.innerHTML = casesHTML() + adacCard() + usedCard();

        var hostUse = document.getElementById(HOST_USE);
        if (hostUse) hostUse.innerHTML = facingCard() + checkCard();
    }

    function mountUse() {
        var ex = document.getElementById(HOST_USE);
        if (ex) { if (!ex.firstChild) paint(); return; }          // index.html 에 박아 둔 자리
        var pane = document.getElementById("view-carseat-use");
        if (!pane) return;
        var box = document.createElement("div");
        box.id = HOST_USE;
        /* 맨 위에 둔다. 태우기 직전에 여는 화면이라 찾지 않아도 보여야 한다. */
        pane.insertBefore(box, pane.firstChild);
        paint();
    }

    function mount() {
        /* index.html 에 박아 둔 자리(#carseat-guide)가 있으면 그 자리에 그린다.
           ⚠️ 예전엔 0.2초 뒤에 조건 카드 앞에 새로 끼워 넣어서, 느린 폰에서 그 아래가 통째로 1,000px 넘게 밀려 내려갔다 */
        var ex = document.getElementById(HOST);
        if (ex && ex.getAttribute("data-on")) return;

        var panel = document.getElementById("carseat-cond") || document.querySelector(".matrix-panel");
        if (!panel || !panel.parentNode) return;

        var box = ex;
        if (!box) {
            box = document.createElement("div");
            box.id = HOST;
            panel.parentNode.insertBefore(box, panel);
        }
        box.setAttribute("data-on", "1");

        var head = panel.querySelector(".matrix-header");
        /* index.html 이 처음부터 접어 둔 판(#carseat-cond.cg-folded) — 펴고 접기만 단다 */
        if (panel.id === "carseat-cond") {
            if (head && typeof head.onclick !== "function") head.onclick = function () {
                var folded = !panel.classList.contains("cg-folded");
                panel.classList.toggle("cg-folded", folded);
                var mk = document.getElementById("cg-fold");
                if (mk) mk.textContent = folded ? "펼치기 ▾" : "접기 ▴";
            };
        }
        // (옛 화면) 기존 조건 네 개는 '직접 고를 분' 용으로 접어둔다
        else if (head && !head.getAttribute("data-folded")) {
            head.setAttribute("data-folded", "1");
            head.style.cursor = "pointer";
            head.innerHTML = '직접 조건 고르기 <span id="cg-fold" style="margin-left:auto; ' +
                             'font-size:13px; font-weight:800; color:' + GRAY + ';">펼치기 ▾</span>';
            var grid = panel.querySelector(".matrix-grid");
            if (grid) {
                grid.style.display = "none";

                /* ⚠️ 접었는데도 카드가 컸다.
                      .matrix-panel 이 padding 28px 24px 이고
                      .matrix-header 가 margin-bottom 24px 다.
                      내용을 숨겨도 28 + 글자 + 24 + 28 = 80px 넘게 남는다.
                      한 줄짜리 접힘 막대인데 카드 하나만큼 자리를 먹었다.
                      접혀 있을 때만 여백을 줄인다. */
                var slim = function (folded) {
                    panel.style.padding = folded ? "16px 20px" : "";
                    panel.style.marginBottom = folded ? "12px" : "";
                    head.style.marginBottom = folded ? "0" : "";
                };
                slim(true);
                head.setAttribute("data-slim", "1");
                head.onclick = function () {
                    var on = (grid.style.display === "none");
                    slim(!on);
                    grid.style.display = on ? "grid" : "none";
                    var mk = document.getElementById("cg-fold");
                    if (mk) mk.textContent = on ? "접기 ▴" : "펼치기 ▾";
                };
            }
        }

        paint();
    }

    /* ---------- 시작 ---------- */

    function boot() {
        mount(); mountUse();        // 타이머 없이 — 탭 정리(carseattabs)가 첫 정리를 하기 전에 그려져 있어야 한다 (예전 0.2초)
        markTooEarly();             // 결과 카드 맨 위 '아직 일러요' 도 보여 주기 전에 (예전 1.2초 뒤 — 카드가 그만큼 밀렸다)
        setTimeout(function () { mount(); mountUse(); }, 900);
        setTimeout(function () { mount(); mountUse(); }, 2200);
        /* 탭을 옮기면 '쓰면서' 칸이 그때 만들어지기도 한다 */
        setInterval(function () { if (!document.hidden) mountUse(); }, 3000);
        setTimeout(markTooEarly, 1200);

        // 결과가 다시 그려질 때마다 표시도 다시 붙인다
        ["runCarseatEngine", "renderFavorites", "toggleCarseatOthers"].forEach(function (n) {
            var orig = window[n];
            if (typeof orig !== "function" || orig.__cg) return;
            var w = function () {
                var out = orig.apply(this, arguments);
                setTimeout(markTooEarly, 60);
                return out;
            };
            w.__cg = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.carseatGuideDebug = function () {
        var m = monthsOld();
        console.log("개월수:", m === null ? "생년월일 없음" : m + "개월");
        console.log("뒤보기 안내:", m === null ? "일반 안내"
            : m < 15 ? "🔴 반드시 뒤보기 (" + (15 - m) + "개월 남음)"
            : m < 24 ? "🟡 더 두는 게 나음"
            : "🟢 돌려도 됨 (키·몸무게 확인)");
        console.log("고른 상황:", picked || "없음");
        console.log("붙었나:", !!document.getElementById(HOST));
        var list = [];
        try { if (typeof carseatData !== "undefined") list = carseatData; } catch (e) {}
        console.log("─ 최소 개월수가 적힌 제품 ─");
        (list || []).forEach(function (it) {
            var need = minMonthsOf(it);
            if (need === null) return;
            console.log("   " + it.name + " : " + need + "개월부터" +
                (m !== null && m < need ? "  ⚠️ 지금은 이름" : "  ✅"));
        });
    };
})();