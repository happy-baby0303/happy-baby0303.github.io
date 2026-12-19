/* ============================================================
   배냇함 — 유모차 안전 (strollerguide.js)

   49종을 뒤져봤다. 트렁크 계산도, 숨은 비용도, A/S 정보도 다 있다.
   다섯 큐레이터 중에 제일 공들인 데이터다.

   그런데 이 낱말들이 데이터 전체에서 0번 나온다.

       브레이크 · 전복 · 끼임 · 안전벨트 · 손잡이

   제품마다 적을 게 아니라 한 곳에 모아 위에 둔다.

   279: 여섯 가지를 확인한 자료로 다시 적었다. 예전 글의 '뒤로 넘어가는 흔한 원인' · '몇 초면 굴러가요' ·
        '사고는 늘 그 잠깐에 나요' · '허리만 채우면 앞으로 미끄러져요' 는 출처가 없었다.
      · 한국소비자원 · 국가기술표준원 유모차 안전주의보 (2024.4) — 2019~2023 소비자위해감시시스템 접수 1,206건
          추락 66.2% (798건) · 정차 중 미끄러지거나 넘어짐 3.4% (41건) · 손잡이 · 접힘부 틈 끼임 3.4% (41건)
      · 한국소비자원 휴대형 유모차 비교시험 (2024.9) — 손잡이 걸이에 3kg 짐을 걸면 편평한 지면에서도 넘어질 수 있다
      · 행정안전부고시 「승강기 안전운행 및 관리에 관한 운영규정」 제18조 제9호 — 유모차를 가지고
          에스컬레이터 · 무빙워크에 탑승하지 않아야 한다 (유모차용으로 만든 것은 관리자 안내에 따라)
      · 질병관리청 「대상자별 온열질환 예방 행동요령」 어린이 보호자용 — 통풍이 안 되는 천과 담요를 쓰면
          유모차 내부 온도가 올라갈 수 있다

   ⚠️ 맨 위 하나는 접지 않는다. 예전엔 '손잡이 가방' 이 맨 위였다 (인스타 카드와 같은 순서).
      접수된 사고의 3분의 2가 아이가 떨어진 사고라서 안전벨트를 맨 위로 올렸다.
      접어두면 아무도 안 읽는다.

   index.html 은 한 줄도 안 고친다.
   필터 앞에 한 칸을 끼워 넣는다.

   index.html 에서 app.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var BLUE = "#7F77DD";
    var GRAY = "#A3958A";
    var DARK = "#4A413C";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    (function darkVars() {
        if (document.getElementById("sg-vars")) return;
        var st = document.createElement("style");
        st.id = "sg-vars";
        st.textContent =
            ":root{--sg-blue:#6A61CE;--sg-gold:#8A6D00;--sg-red:#C62828;}" +
            "body.dark-mode{--sg-blue:#7EB6FF;--sg-gold:#E8C766;--sg-red:#FF8A8A;}";
        (document.head || document.documentElement).appendChild(st);
    })();

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }
    // 서준 + 는 → 서준이는 (받침이 있으면 '이')
    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        return n + (jong && n !== "우리 아기" ? "이" : "") + (j || "");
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

    /* ---------- 여섯 가지 ---------- */

    var RULES = [
        { t: "태울 때마다 안전벨트",
          d: "한국소비자원에 들어온 유모차 사고 1,206건 중 <b>66%가 아이가 떨어진 사고</b>예요. " +
             "잠깐 태울 때도 벨트를 다 채우고, 아이 몸에 맞게 조여 주세요.",
          tone: "--sg-red" },
        { t: "손잡이에 가방을 걸지 마세요",
          d: "한국소비자원 휴대형 유모차 시험에서 손잡이 걸이에 <b>3kg 짐을 걸자 평평한 곳에서도 넘어질 수 있었어요.</b> " +
             "짐은 아래 바구니에 넣으세요.",
          tone: "--sg-red" },
        { t: "멈출 땐 브레이크, 손은 손잡이에",
          d: "멈춰 둔 유모차가 아이를 태운 채 <b>밀리거나 넘어진 사고</b>도 41건 접수됐어요. " +
             "설 때는 브레이크를 걸고 손잡이를 잡고 계세요.",
          tone: "--sg-red" },
        { t: "접고 펼 때는 아이를 떨어뜨려 두세요",
          d: "손잡이 · 접히는 곳 틈에 <b>몸이 끼인 사고</b>도 41건이에요. " +
             "펼친 뒤에는 잠금장치가 다 걸렸는지 확인하고 태우세요.",
          tone: "--sg-gold" },
        { t: "에스컬레이터에 싣지 마세요",
          d: "행정안전부 고시에 <b>유모차를 가지고 에스컬레이터 · 무빙워크에 타지 않아야 한다</b>고 적혀 있어요. " +
             "층을 옮길 땐 엘리베이터를 쓰세요. 유모차를 싣게 만든 무빙워크는 안내를 따르세요.",
          tone: "--sg-red" },
        { t: "더운 날 담요로 덮지 마세요",
          d: "질병관리청은 <b>통풍이 안 되는 천과 담요</b>를 쓰면 유모차 안 온도가 올라갈 수 있다고 안내해요. " +
             "바람이 통하는 차양을 쓰고, 안이 덥지 않은지 자주 보세요.",
          tone: "--sg-gold" }
    ];

    /* 번호 딱지 — 인스타 정보 카드(유모차 안전)와 같은 모양 · 색. ⚠️ 예전엔 🎒 🅿️ ✋ 🔒 🚫 🌡️ 이모지 */
    function badge(n, tone, size) {
        var c = tone === "--sg-red" ? ["#F9E3E3", "#C9454F"] : ["#F6ECD6", "#A9812E"];
        return '<div style="flex-shrink:0; width:' + size + 'px; height:' + size + 'px; border-radius:' + Math.round(size * 0.32) + 'px; ' +
            'background:' + c[0] + '; color:' + c[1] + '; font-size:' + Math.round(size * 0.52) + 'px; font-weight:900; ' +
            'display:flex; align-items:center; justify-content:center;">' + n + '</div>';
    }

    var open = false;
    window.toggleStrollerSafety = function () { open = !open; paint(); };

    function safetyHTML() {
        var head = RULES[0];
        var rest = RULES.slice(1).map(function (r, i) {
            return '<div style="display:flex; gap:11px; padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
                badge(i + 2, r.tone, 22) +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:var(' + r.tone + '); margin-bottom:5px;">' +
                        esc(r.t) + '</div>' +
                    '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.75; word-break:keep-all;">' + r.d + '</div>' +
                '</div>' +
            '</div>';
        }).join("");

        return '<div class="matrix-panel" style="margin-bottom:20px;">' +

            '<div style="display:flex; gap:12px; align-items:flex-start;">' +
                badge(1, head.tone, 26) +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:15px; font-weight:900; color:var(' + head.tone + '); margin-bottom:6px;">' +
                        esc(head.t) + '</div>' +
                    '<div style="font-size:13px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.75; word-break:keep-all;">' + head.d + '</div>' +
                '</div>' +
            '</div>' +

            '<div onclick="window.toggleStrollerSafety()" ' +
                'style="margin-top:14px; padding-top:13px; border-top:1px solid #EDE6DE; ' +
                'text-align:center; font-size:12.5px; font-weight:800; color:' + GRAY + '; cursor:pointer;">' +
                (open ? "접기 ▴" : "유모차 사고를 막는 나머지 다섯 가지 ▾") + '</div>' +

            (open ? '<div style="margin-top:6px;">' + rest +
                    '<div style="font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                        'margin-top:12px; line-height:1.7; word-break:keep-all;">' +
                        '여기 적은 건 일반적인 안내예요. 제품마다 다른 부분은 <b>설명서</b>를 따르세요.<br>' +
                        '확인한 곳 · 한국소비자원 · 국가기술표준원 유모차 안전주의보(2024년 4월) · 한국소비자원 휴대형 유모차 시험(2024년 9월) · ' +
                        '행정안전부 승강기 안전운행 및 관리에 관한 운영규정 제18조 · 질병관리청 온열질환 예방 행동요령</div>' +
                    '</div>'
                  : '') +
        '</div>';
    }

    /* ==========================================================
       비행기 — 국내 항공사 기내 기준 (276)
       ----------------------------------------------------------
       예전 글은 '기내반입 표시는 참고용이에요 … 유모차는 화물칸에서 제일 잘 망가지는 물건이에요' 였다.
       표시(⭕ · ❌)는 손으로 매긴 것이었고, 화물칸 이야기는 근거가 없었다.
       이제 항공사가 밝힌 것만 적는다 (2026년 12월 확인).
         · 아시아나항공 — 삼면의 합 115cm 이내 유모차는 기내 반입 (기내 보관이 될 때만, 안 되면 위탁)
         · 대한항공 — 세 변 합 115cm 이하 · 일자형으로 완전히 접히는 휴대용. 넘으면 탑승구까지 쓰고 위탁
         · 제주항공 — 일자형으로 접히는 소형 유아차만, 삼변의 합 115cm 이내
         · 유아 동반 무료 수하물에 접이식 유모차 1개 · 맡길 때 컵홀더 같은 액세서리는 떼어 둔다 (대한항공)
       목록에서 가장 작게 접히는 것도 115cm 를 넘어서, 그 이름과 숫자를 같이 보여 준다.
       ---------------------------------------------------------- */

    function cabinNoteHTML() {
        var best = null;
        try {
            strollerData.forEach(function (s) {
                var c = window.strollerCabin ? window.strollerCabin(s) : null;
                if (c && c.known && (!best || c.sum < best.c.sum)) best = { s: s, c: c };
            });
        } catch (e) {}
        var near = (best && !best.c.ok)
            ? '이 목록에서 가장 작게 접히는 <b>' + esc(best.s.name) + '도 ' + best.c.sum + 'cm</b>예요. '
            : '';
        return '<div style="background:#FFF9E6; border:1px solid #FDE68A; border-radius:14px; ' +
            'padding:15px 16px; margin-bottom:20px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:var(--sg-gold); margin-bottom:7px;">' +
                '비행기 기내 기준은 접은 세 변 합 115cm예요</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.75; word-break:keep-all;">' +
                '아시아나는 이 크기 안이면 들고 탈 수 있고, 대한항공 · 제주항공은 <b>일자형으로 접히는 것</b>만 받아요. ' +
                '기내 자리가 없으면 크기가 맞아도 맡겨요.<br><br>' +
                near +
                '넘으면 <b>탑승구까지 밀고 가서</b> 맡기면 되고, 아기와 함께면 유모차 1개는 <b>무료</b>예요.' +
                '<div style="margin-top:9px; font-size:11px; font-weight:700; color:' + GRAY + ';">' +
                    '확인한 곳 · 대한항공 · 아시아나항공 · 제주항공 안내 (2026년 12월)</div>' +
            '</div>' +
        '</div>';
    }

    /* ==========================================================
       지금 이 아기에게 맞는 종류
       ----------------------------------------------------------
       배냇함이 개월수를 안다. 그걸로 한 줄만 거든다.
       ---------------------------------------------------------- */

    function ageNoteHTML() {
        var m = monthsOld();
        if (m === null) return "";
        var name = esc(babyName());

        var txt;
        var unborn = (typeof window.curatorAgeText === "function" && window.curatorAgeText() === "출산 준비");
        /* 279: '목을 가누기 전에는 평평하게 · 고개가 앞으로 꺾여 숨길이 눌려요 · 휴대용은 이 시기에 맞지 않는 게 많아요' 였다.
                앞의 둘은 출처를 못 찾았고, 셋째는 우리 목록과 달랐다 (휴대용 11종 중 8종이 제조사 기준 신생아부터).
                유모차 안전기준(국가기술표준원)의 형식으로 말한다 — A형: 등받이와 좌석 사이 150도 이상 · 신생아부터,
                B형: 150도 미만 · 6개월부터. 그래서 나누는 때도 4개월 → 6개월 */
        var now = function () {
            return "<b>" + esc(nm("는")) + " 지금 " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이에요.</b> ";
        };
        var typeAB = "등받이가 <b>150도 이상 눕는 유모차(A형)</b>를 써요. 덜 눕는 B형은 6개월부터예요. " +
                     "휴대용이라는 이름만으로는 알 수 없어서, 제품에 적힌 형식과 사용 연령을 보세요.";
        if (unborn) {
            /* 배 속 아기에게 '지금 0개월이에요' 라고 했다 (빌드 270) */
            txt = "<b>" + esc(nm("가")) + " 태어나서 6개월 전까지는</b> " + typeAB;
        } else if (m < 6) {
            txt = now() + "6개월 전까지는 " + typeAB;
        } else if (m < 12) {
            txt = now() + "6개월이 지나면 등받이가 덜 눕는 <b>B형 유모차</b>도 쓸 수 있어요. " +
                  "유모차에서 낮잠을 재울 거라면 등받이가 얼마나 눕는지 같이 보세요.";
        } else if (m < 24) {
            txt = now() + "걷기 시작하면 유모차를 <b>접어서 드는 일</b>이 생겨요. 접은 무게를 같이 보세요.";
        } else {
            txt = now() + "걷는 시간이 길어져도, 나갔다가 잠들면 유모차가 필요해요. " +
                  "제품에 적힌 <b>최대 체중</b>을 같이 보세요.";
        }

        return '<div style="background:#F0EEFB; border:1px solid #DDD9F5; border-radius:14px; ' +
            'padding:15px 16px; margin-bottom:20px; font-size:13px; font-weight:600; ' +
            'color:var(--sg-blue); line-height:1.75; word-break:keep-all;">👶 ' + txt + '</div>';
    }

    /* ---------- 자리 잡기 ---------- */

    var HOST = "stroller-guide";

    function paint() {
        var host = document.getElementById(HOST);
        if (!host) return;
        host.innerHTML = ageNoteHTML() + safetyHTML() + cabinNoteHTML();
    }

    function mount() {
        /* index.html 에 박아 둔 자리(#stroller-guide)가 있으면 그 자리에 그린다.
           ⚠️ 예전엔 0.2초 뒤에 조건 고르기 앞에 새로 끼워 넣어서, 느린 폰에서 그 아래가 통째로 383px 밀려 내려갔다 */
        var ex = document.getElementById(HOST);
        if (ex) { if (!ex.firstChild) paint(); return; }
        var anchor = document.querySelector(".filter-section") ||
                     document.querySelector(".matrix-panel");
        if (!anchor || !anchor.parentNode) return;

        var box = document.createElement("div");
        box.id = HOST;
        anchor.parentNode.insertBefore(box, anchor);
        paint();
    }

    function boot() {
        mount();                    // 타이머 없이 — 탭 정리(strollertabs)가 첫 정리를 하기 전에 그려져 있어야 한다
        setTimeout(mount, 900);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.strollerGuideDebug = function () {
        var m = monthsOld();
        console.log("개월수:", m === null ? "생년월일 없음" : m + "개월");
        console.log("안전 카드 펼침:", open);
        console.log("붙었나:", !!document.getElementById(HOST));
        try {
            /* 276: 손으로 매긴 cabin 표시는 지웠다 — 접은 크기로 계산한 것을 작은 순으로 */
            var rows = strollerData.map(function (s) { return { s: s, c: window.strollerCabin(s) }; })
                .filter(function (r) { return r.c.known; })
                .sort(function (a, b) { return a.c.sum - b.c.sum; });
            console.log("─ 접은 세 변 합 (기내 기준 115cm) ─");
            rows.slice(0, 10).forEach(function (r) {
                console.log("   " + (r.c.ok ? "안 " : "넘음") + "  " + r.s.name + "  " + r.s.foldedDims.join("+") + " = " + r.c.sum + "cm");
            });
        } catch (e) {}
    };
})();