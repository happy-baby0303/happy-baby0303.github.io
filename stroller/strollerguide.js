/* ============================================================
   배냇함 — 유모차 안전 (strollerguide.js)

   49종을 뒤져봤다. 트렁크 계산도, 숨은 비용도, A/S 정보도 다 있다.
   다섯 큐레이터 중에 제일 공들인 데이터다.

   그런데 이 낱말들이 데이터 전체에서 0번 나온다.

       브레이크 · 전복 · 끼임 · 안전벨트 · 손잡이

   유모차는 카시트보다 사고가 잦다. 매일 쓰기 때문이다.
   그리고 사고 원인은 제품이 아니라 거의 늘 같은 여섯 가지다.
   그래서 제품마다 적을 게 아니라 한 곳에 모아 위에 둔다.

   ⚠️ 제일 흔한 것 하나는 접지 않는다.
      손잡이에 가방을 거는 건 거의 모든 부모가 하고,
      유모차가 뒤로 넘어가는 흔한 원인이다. (⚠️ '가장' 은 근거를 댈 수 없어서 뺐다 — 인스타 카드와 같은 말)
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
        { t: "손잡이에 가방을 걸지 마세요",
          d: "유모차가 <b>뒤로 넘어가는 흔한 원인</b>이에요. 특히 아기를 안아 올린 순간, 앞쪽 무게가 사라지면서 그대로 넘어가요. " +
             "짐은 <b>아래 바구니</b>에 넣으세요. 거기가 무게 중심이 제일 낮아요.",
          tone: "--sg-red" },
        { t: "손을 뗄 때는 반드시 브레이크",
          d: "지하철 승강장, 경사진 주차장, 카페 앞 턱. <b>몇 초면 굴러가요.</b> " +
             "브레이크를 밟았는지 <b>발로 확인</b>하고 손을 떼는 습관을 들이세요.",
          tone: "--sg-red" },
        { t: "아기를 태운 채로 접거나 펴지 마세요",
          d: "접히는 관절에 <b>손가락이 끼여요.</b> 아이가 옆에 서 있을 때도 마찬가지예요. " +
             "펼 때는 딸깍 소리가 나고 잠금이 걸렸는지 꼭 확인하세요.",
          tone: "--sg-gold" },
        { t: "안전벨트는 매번, 어깨까지",
          d: "허리만 채우면 아기가 <b>서다가 앞으로 미끄러져요.</b> 5점식이면 어깨끈까지 채우세요. " +
             "잠깐 태우는 거라도요. 사고는 늘 그 잠깐에 나요.",
          tone: "--sg-gold" },
        { t: "에스컬레이터는 타지 마세요",
          d: "유모차를 실은 채 에스컬레이터를 타다 넘어지면 <b>크게 다쳐요.</b> " +
             "돌아가더라도 엘리베이터를 쓰세요. 이건 예외를 두지 마시길 권해요.",
          tone: "--sg-red" },
        { t: "여름에 담요로 덮지 마세요",
          d: "햇빛 가린다고 유모차 위에 담요나 손수건을 덮으면 <b>안쪽 온도가 빠르게 올라가요.</b> 바람도 막히고요. " +
             "차양을 펴고 그늘로 다니시는 편이 훨씬 안전해요.",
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
                        '여기 적은 건 일반적인 안내예요. 제품마다 다른 부분은 <b>설명서</b>를 따르세요.</div>' +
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
        if (unborn) {
            /* 배 속 아기에게 '지금 0개월이에요' 라고 했다 (빌드 270) */
            txt = "<b>" + esc(nm("가")) + " 태어나 목을 가누기 전까지는</b> " +
                  "<b>등받이가 거의 평평하게 눕는 것</b>이어야 해요. 각도가 서면 고개가 앞으로 꺾여 숨길이 눌려요. " +
                  "휴대용은 이 시기에 맞지 않는 게 많아요.";
        } else if (m < 4) {
            txt = "<b>" + esc(nm("는")) + " 지금 " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이에요.</b> 목을 가누기 전에는 " +
                  "<b>등받이가 거의 평평하게 눕는 것</b>이어야 해요. 각도가 서면 고개가 앞으로 꺾여 숨길이 눌려요. " +
                  "휴대용은 이 시기에 맞지 않는 게 많아요.";
        } else if (m < 12) {
            txt = "<b>" + esc(nm("는")) + " 지금 " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이에요.</b> 앉기 시작하면 고를 폭이 넓어져요. " +
                  "다만 <b>완전히 눕는 각도</b>는 낮잠 잘 때 여전히 쓰이니 아예 없는 건 피하시는 게 좋아요.";
        } else if (m < 24) {
            txt = "<b>" + esc(nm("는")) + " 지금 " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이에요.</b> 돌이 지나면 <b>무게가 제일 중요해져요.</b> " +
                  "걷다 안기다를 반복해서, 접어서 드는 일이 하루에도 여러 번 생기거든요.";
        } else {
            txt = "<b>" + esc(nm("는")) + " 지금 " + (window.BabyAge ? window.BabyAge.pre() : "") + m + "개월이에요.</b> 유모차를 오래 타지는 않지만 " +
                  "<b>외출 끝자락에 잠들 때</b> 필요해요. 가벼운 휴대용 하나가 알맞은 시기예요.";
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