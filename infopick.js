/* ============================================================
   배냇함 — 지금 필요한 글 (infopick.js)  v2

   육아정보 탭에 좋은 글이 열한 개 있다.
   그런데 그 글에 닿으려면 네 번을 눌러야 했고,
   그 앞에는 쇼핑 여덟 칸이 있었다.
   "육아 백과사전" 이라고 써놓고 백과사전이 제일 아래, 뚜껑 안에 있었다.

   ─────────────────────────────────────────
   대형 육아앱은 주차별 콘텐츠로 이걸 한다. 에디터가 매주 쓴다.
   글 개수로는 못 이긴다.

   이길 수 있는 건 하나다.
   걔넨 그 아기가 지난주에 몇 도까지 올랐는지 모른다.
   배냇함은 안다.
   ─────────────────────────────────────────

   v2 에서 하는 일 여섯 가지

     1. 개월수와 기록에 맞는 글 세 개를 맨 위에 꺼낸다
     2. 라이브러리를 SOS 바로 밑으로 올린다 (쇼핑은 그 아래로)
     3. 면책 안내를 뚜껑 밖 맨 아래로 내려 항상 보이게 한다
     4. 열날 때 글 맨 위에 '이 아기 기준' 한 칸을 넣는다   ⭐ 새로
     5. 다음 예방접종까지 며칠 남았는지 띄운다              ⭐ 새로
     6. 최근 7밤 밤중 수유 — 하룻밤 평균 · 그 전 7밤과 · 밤별 칸   ⭐

   ⚠️ 4번은 의료 정보다. 새로 지어내지 않았다.
      이미 글 안에 있는 기준(3개월 미만 38도)과 같은 선을 쓰고,
      애매하면 무조건 병원·119 상담으로 보낸다.

   ⚠️ 5번은 표준 일정의 '달' 만 쓴다. 백신 이름을 새로 적지 않는다.
      data.js 의 vaccineData 가 있으면 그쪽 설명을 그대로 가져온다.

   index.html 은 한 줄도 안 고친다.
   글은 제목에 든 낱말로 찾는다. 순서를 바꾸셔도 따라간다.

   index.html 에서 script.js 다음이면 어디든 됩니다.
   emergency119.js 와 같이 쓰면 4번에서 119 카드로 연결됩니다.
   ============================================================ */
(function () {
    'use strict';

    var CARD_ID = "info-pick";
    var VAC_ID  = "info-vaccine";
    var MON_ID  = "info-month";
    var GUIDE   = "info-fever-guide";

    var GOLD    = "#B98A2E";
    var PURPLE  = "#7F77DD";
    var RED     = "#D32F2F";
    var GREEN   = "#2E8B6B";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

    /* ---------- 이 아기가 지금 어떤 상태인가 ---------- */

    function birthTime() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return null;
        var t = new Date(s + "T00:00:00").getTime();
        return isNaN(t) ? null : t;
    }

    function monthsOld() {
        var b = birthTime();
        if (b === null) return null;
        var m = Math.floor((Date.now() - b) / 86400000 / 30.436875);
        return m < 0 ? null : m;
    }

    /* 이른둥이는 교정 나이로 고른다 (shared/babyage.js). 열 기준(3개월 미만)은 태어난 날 그대로 — monthsOld */
    function devMonths() {
        var m = monthsOld();
        if (m === null || !window.BabyAge || !window.BabyAge.on()) return m;
        var d = window.BabyAge.days();
        return d === null ? m : Math.max(0, Math.floor(d / 30.436875));
    }

    function context() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_fever_records")) || []; } catch (e) {}
        var now = Date.now(), maxTemp = 0, lastAt = 0, hot = 0, lastTemp = 0, lastTempAt = 0;

        recs.forEach(function (r) {
            if (!r || !Number(r.timestamp)) return;
            var t = Number(r.timestamp), temp = Number(r.temp);
            if (temp && t > lastTempAt) { lastTemp = temp; lastTempAt = t; }
            if (t < now - 7 * 86400000 || temp < 37.8) return;
            hot++;
            if (temp > maxTemp) maxTemp = temp;
            if (t > lastAt) lastAt = t;
        });

        var opens = [];
        try { opens = JSON.parse(localStorage.getItem("tosil_open_records")) || []; } catch (e) {}

        return {
            months:     monthsOld(),
            dev:        devMonths(),
            corr:       !!(window.BabyAge && window.BabyAge.on()),
            hot:        hot,
            maxTemp:    maxTemp,
            feverAgo:   lastAt ? Math.floor((now - lastAt) / 86400000) : null,
            lastTemp:   lastTemp,
            lastTempAt: lastTempAt,
            opens:      opens.length,
            stage:      localStorage.getItem("tosil_feedingStage") || "모유/분유",
            vacSoon:    (function () { var v = nextVaccine(); return v ? v.left : null; })()
        };
    }

    function agoDays(d) {
        if (d === null) return "";
        if (d <= 0) return "오늘";
        if (d === 1) return "어제";
        return d + "일 전";
    }

    function agoShort(ms) {
        var m = Math.floor((Date.now() - ms) / 60000);
        if (m < 60) return m + "분 전";
        var h = Math.floor(m / 60);
        if (h < 24) return h + "시간 전";
        return Math.floor(h / 24) + "일 전";
    }

    /* ==========================================================
       1. 어떤 글이 언제 필요한가
       ---------------------------------------------------------- */

    var RULES = [
        { find: "열날 때", ranges: [[0, 99]], whys: [""], base: 4,
          boost: function (c) {
              if (!c.hot) return null;
              return { s: 120, why: agoDays(c.feverAgo) + " " + c.maxTemp.toFixed(1) + "도" };
          } },

        { find: "울음",    ranges: [[0, 4]],  whys: ["많이 우는 시기"], base: 60 },
        { find: "분수토",  ranges: [[0, 6]],  whys: ["자주 게워낼 때"],   base: 55 },

        { find: "보리차", ranges: [[4, 9]], whys: ["이유식 시작 무렵"], base: 50,
          boost: function (c) {
              return c.stage.indexOf("이유식") > -1 ? { s: 25, why: c.stage + " 중" } : null;
          } },

        { find: "통잠",    ranges: [[2, 9]],           whys: ["밤잠이 길어질 즈음"], base: 58 },
        // 쪽쪽이: 물리기 시작할 때 · 6~12개월에 줄여 가기(중이염) · 두 돌 무렵 떼기(치아)
        { find: "쪽쪽이",  ranges: [[0, 3], [6, 12], [18, 26]], whys: ["쪽쪽이 물릴 무렵", "슬슬 줄여 갈 때", "이제 뗄 때"], base: 45 },
        { find: "똥 색깔", ranges: [[0, 5]],           whys: ["변 색이 자주 바뀔 때"], base: 48 },

        { find: "개봉 후", ranges: [[0, 99]], whys: [""], base: 3,
          boost: function (c) {
              if (!c.opens) return null;
              return { s: 40, why: "언제깠지에 " + c.opens + "개" };
          } },

        { find: "떨어졌어요", ranges: [[4, 15]],  whys: ["뒤집기 시작하면"],   base: 62 },
        { find: "화상",       ranges: [[8, 26]],  whys: ["잡고 서기 시작하면"], base: 52 },

        { find: "두드러기", ranges: [[5, 10]], whys: ["새 재료를 늘릴 때"], base: 50,
          boost: function (c) {
              return c.stage.indexOf("이유식") > -1 ? { s: 35, why: c.stage + " 중" } : null;
          } },

        /* ---- libraryplus.js 가 붙이는 글 ---- */

        { find: "눕히는 자세", ranges: [[0, 12]], whys: ["돌 전엔 이게 먼저"], base: 70 },
        { find: "신생아 목욕", ranges: [[0, 1]],  whys: ["첫 목욕 무렵"],        base: 68 },
        { find: "터미타임",   ranges: [[0, 5]],  whys: ["목 가누기 연습할 때"], base: 63 },
        { find: "낯가림",     ranges: [[8, 18]], whys: ["낯가림이 시작될 즈음"], base: 55 },
        { find: "영상",       ranges: [[0, 24]], whys: ["영상 고민될 때"],      base: 40 },
        { find: "코막힘",     ranges: [[0, 24]], whys: ["코가 자주 막힐 때"], base: 47 },
        { find: "배앓이",     ranges: [[0, 4]],  whys: ["배앓이가 잦은 시기"],   base: 64 },
        { find: "이앓이",     ranges: [[4, 14]], whys: ["첫니 나올 무렵"],     base: 56 },
        { find: "트림",       ranges: [[0, 6]],  whys: ["트림 시킬 때"],       base: 57 },
        { find: "손톱",       ranges: [[0, 12]], whys: ["손톱이 자라 긁을 때"], base: 44 },
        { find: "아기띠",     ranges: [[0, 12]], whys: ["아기띠 쓸 무렵"],     base: 50 },

        { find: "안 쌌어요", ranges: [[4, 24]], whys: ["변이 단단해질 즈음"], base: 46,
          boost: function (c) {
              return c.stage.indexOf("이유식") > -1 ? { s: 18, why: c.stage + " 중" } : null;
          } },

        { find: "접종 하고", ranges: [[0, 24]], whys: [""], base: 6,
          boost: function (c) {
              return (c.vacSoon !== null && c.vacSoon <= 7 && c.vacSoon >= -3)
                  ? { s: 70, why: (c.vacSoon > 0 ? "접종 D-" + c.vacSoon : "접종한 지 얼마 안 됐어요") }
                  : null;
          } },

        { find: "체온, 어디서", ranges: [[0, 99]], whys: [""], base: 5,
          boost: function (c) {
              return c.hot ? { s: 44, why: "최근 열 기록이 있어요" } : null;
          } },

        { find: "약 먹이기", ranges: [[0, 99]], whys: [""], base: 4,
          boost: function (c) {
              return c.hot ? { s: 30, why: "약 먹인 기록이 있어요" } : null;
          } }
    ];

    // 몇 번째 구간에 들었는지까지 알려준다 (쪽쪽이는 구간마다 이유가 다르다)
    function rangeHit(m, ranges) {
        if (m === null) return -1;
        for (var i = 0; i < ranges.length; i++) {
            if (m >= ranges[i][0] && m <= ranges[i][1]) return i;
        }
        return -1;
    }

    // library2.js 가 글을 더 넣으면 그 글들의 규칙도 같이 받는다
    function allRules() {
        var extra = window.INFO_RULES_EXTRA;
        return (extra && extra.length) ? RULES.concat(extra) : RULES;
    }

    function inRange(m, ranges) {
        if (m === null) return false;
        for (var i = 0; i < ranges.length; i++) {
            if (m >= ranges[i][0] && m <= ranges[i][1]) return true;
        }
        return false;
    }

    function articles() {
        var tab = document.getElementById("tab-info");
        if (!tab) return [];
        var out = [], items = tab.querySelectorAll("details.lib-item");

        for (var i = 0; i < items.length; i++) {
            var sum = items[i].querySelector("summary");
            if (!sum) continue;
            var head = sum.firstElementChild;
            var title = ((head ? head.textContent : sum.textContent) || "").trim();
            if (title) out.push({ el: items[i], title: title });
        }
        return out;
    }

    function findArticle(word) {
        var all = articles();
        for (var i = 0; i < all.length; i++) if (all[i].title.indexOf(word) > -1) return all[i].el;
        return null;
    }

    function pick(n) {
        var c = context(), scored = [];

        articles().forEach(function (a, idx) {
            var rules = allRules();
            for (var i = 0; i < rules.length; i++) {
                var r = rules[i];
                if (a.title.indexOf(r.find) === -1) continue;

                var s = 0, why = "";

                var hit = rangeHit(c.dev, r.ranges);
                if (hit > -1) {
                    s += r.base;
                    why = (r.whys && r.whys[hit]) ? r.whys[hit]
                        : ((c.dev === 0) ? "갓 태어난 무렵" : (c.corr ? "교정 " : "생후 ") + c.dev + "개월");
                }
                if (r.boost) {
                    var b = r.boost(c);
                    if (b) { s += b.s; why = b.why; }
                }

                // 예비 글(열·개봉기한)이 이유 없이 뽑힌 거면 딱지를 안 단다.
                // "생후 20개월이라 열날 때" 는 이유가 아니다.
                if (s < 10) why = "";

                var alt = (hit > -1 && r.whys && r.whys[hit]) ? r.whys[hit] : "";
                if (s > 0) scored.push({ el: a.el, title: a.title, score: s, why: why, alt: alt, idx: idx });
                break;
            }
        });

        scored.sort(function (x, y) {
            return (y.score !== x.score) ? y.score - x.score : x.idx - y.idx;
        });

        var top = scored.slice(0, n || 3);

        // 같은 딱지가 두 번 나오면 두 번째는 다른 말로 바꾼다.
        // 셋 다 "초기 이유식 중이라" 면 그건 딱지가 아니라 배경이다.
        var seen = {};
        top.forEach(function (a) {
            if (!a.why) return;
            if (!seen[a.why]) { seen[a.why] = 1; return; }
            a.why = (a.alt && !seen[a.alt]) ? a.alt : "";
            if (a.why) seen[a.why] = 1;
        });

        return { list: top, ctx: c };
    }

    /* ==========================================================
       2. 글 열기
       ---------------------------------------------------------- */

    var opened = [];

    function showLibrary(on) {
        var tab = document.getElementById("tab-info");
        var shell = tab && tab.firstElementChild;
        var lib = tab && tab.querySelector(".library-container");
        var block = (shell && lib) ? childOf(shell, lib) : null;
        if (block) block.style.display = on ? "" : "none";

        var btn = document.getElementById("info-all-btn");
        // 앱 다른 곳과 같은 표시: 펼치기 ▾ · 접기 ▴
        if (btn) btn.textContent = on ? "글 접기 ▴" : ("글 전체 보기 " + articles().length + "개 ▾");

        /* ⚠️ 접는 버튼이 목록 '위' 에만 있으면, 펼친 뒤 아래로 내려간 사람은
              그 버튼을 못 찾는다. 화면 밖으로 올라가 있기 때문이다.
              목록 '아래' 에도 같은 버튼을 둔다. */
        var foot = document.getElementById("info-all-btn-foot");
        if (on && block) {
            if (!foot) {
                foot = document.createElement("div");
                foot.id = "info-all-btn-foot";
                foot.onclick = function () { window.toggleInfoLibrary(); };
                foot.style.cssText =
                    "text-align:center; margin:4px 0 18px; padding:15px; " +
                    "background:var(--bg-card); border:1px solid var(--border); " +
                    "border-radius:14px; font-size:13px; font-weight:800; " +
                    "color:var(--text-sub); cursor:pointer;";
                foot.textContent = "글 접기 ▴";
                if (block.parentNode) block.parentNode.insertBefore(foot, block.nextSibling);
            }
            foot.style.display = "";
        } else if (foot) {
            foot.style.display = "none";
        }

        return block;
    }

    function openEl(el) {
        if (!el) return;
        showLibrary(true);
        var wrap = el.closest ? el.closest("details.main-lib-wrapper") : null;
        if (wrap) wrap.open = true;

        var tab = document.getElementById("tab-info");
        if (tab) {
            var all = tab.querySelectorAll("details.lib-item");
            for (var k = 0; k < all.length; k++) if (all[k] !== el) all[k].open = false;
        }
        el.open = true;
        setTimeout(function () {
            /* ⚠️ center 로 보내면 화면 한가운데에 놓여서
                  '내가 누른 게 이거구나' 가 잘 안 보인다.
                  위쪽에 붙이고 잠깐 테두리를 줘서 눈이 바로 가게 한다. */
            try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
            try {
                el.style.transition = "box-shadow .3s";
                el.style.boxShadow = "0 0 0 2px " + GOLD;
                setTimeout(function () { el.style.boxShadow = "none"; }, 1400);
            } catch (e) {}
        }, 120);
    }

    // 글 내용만 떼어온다 (제목 줄 빼고). 원본은 건드리지 않고 베낀다.
    function bodyHTML(el) {
        if (!el) return "";
        var out = "";
        for (var i = 0; i < el.children.length; i++) {
            if (el.children[i].tagName === "SUMMARY") continue;
            out += el.children[i].outerHTML;
        }
        return out.replace(/\sid=("[^"]*"|'[^']*')/g, "");   // id 가 두 벌이 되지 않게
    }

    window.openInfoArticle = function (i) {
        var a = opened[i];
        if (!a) return;

        var box = document.getElementById("pick-body-" + i);
        var arrow = document.getElementById("pick-arrow-" + i);
        if (!box) return;

        var opening = (box.style.display === "none" || !box.style.display);

        // 한 번에 하나만 열어둔다. 셋 다 펼치면 그게 전체 목록이다.
        for (var k = 0; k < opened.length; k++) {
            var b = document.getElementById("pick-body-" + k);
            var r = document.getElementById("pick-arrow-" + k);
            if (b) b.style.display = "none";
            if (r) r.textContent = "›";
        }

        if (!opening) return;

        if (!box.getAttribute("data-filled")) {
            box.innerHTML = bodyHTML(a.el);
            box.setAttribute("data-filled", "1");
        }
        box.style.display = "block";
        if (arrow) arrow.textContent = "︿";
    };

    window.openInfoWord = function (word) { openEl(findArticle(word)); };

    window.toggleInfoLibrary = function () {
        var tab = document.getElementById("tab-info");
        var shell = tab && tab.firstElementChild;
        var lib = tab && tab.querySelector(".library-container");
        var block = (shell && lib) ? childOf(shell, lib) : null;
        if (!block) return;

        var opening = (block.style.display === "none");
        showLibrary(opening);

        if (opening) {
            setTimeout(function () {
                try { block.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
            }, 120);
        }
    };
    window.openInfoLibrary = function () { showLibrary(true); };

    /* ==========================================================
       3. 열날 때 글 안에 '이 아기 기준' 넣기   ⭐
       ----------------------------------------------------------
       글에 이미 "3개월 미만 38도" 가 적혀 있다. 그 선을 그대로 쓴다.
       달라지는 건 하나뿐이다 — 부모가 새벽에 개월수를 계산하지 않아도 된다.
       ---------------------------------------------------------- */

    /* 339: 열 기준은 emergency119.js 의 feverAdvice 한 곳에서 (질병관리청 「소아 발열 대처법」).
            예전엔 3~6개월 '38.5도면 소아과 · 39도면 응급실', 6개월부터 '39도가 넘으면 응급실' — 숫자만으로 응급실을 정하지 않는다 */
    function feverLine() {
        var b = birthTime();
        var days = b === null ? null : Math.floor((Date.now() - b) / 86400000);
        var a = typeof window.feverAdvice === "function" ? window.feverAdvice(days) : null;
        if (!a) return null;
        return { color: a.color, head: a.age + " · " + a.head, body: a.body };
    }

    function injectFeverGuide() {
        var el = findArticle("열날 때");
        if (!el || el.querySelector("#" + GUIDE)) return;

        var c = context();
        var g = feverLine(c.months);
        if (!g) return;

        var now = "";
        if (c.lastTemp && c.lastTempAt > Date.now() - 24 * 3600000) {
            now = '<div style="font-size:13px; font-weight:900; color:' +
                  (c.lastTemp >= 38 ? RED : "var(--text-m)") + '; margin-bottom:7px;">' +
                  '지금 ' + c.lastTemp.toFixed(1) + '도 · ' + agoShort(c.lastTempAt) + ' 기록</div>';
        }

        var btn119 = (typeof window.open119Card === "function")
            ? '<div onclick="event.stopPropagation(); window.open119Card()" ' +
              'style="flex:1; text-align:center; padding:11px; background:' + RED + '; color:#FFF; ' +
              'border-radius:11px; font-size:12.5px; font-weight:800; cursor:pointer;"><svg class="bn-ico bn-in" width="16" height="16" aria-hidden="true"><use href="#bn-siren"/></svg>119에 읽어줄 카드</div>'
            : '';

        var card = document.createElement("div");
        card.id = GUIDE;
        card.style.cssText =
            "background:rgba(211,46,46,0.06); border:1px solid rgba(211,46,46,0.20); " +
            "border-radius:14px; padding:14px 15px; margin:0 0 14px;";
        card.innerHTML =
            '<div style="font-size:10.5px; font-weight:900; color:' + g.color + '; ' +
                'letter-spacing:1.4px; margin-bottom:6px;">' + esc(babyName()) + ' 기준</div>' +
            now +
            '<div style="font-size:13.5px; font-weight:900; color:var(--text-m); margin-bottom:5px;">' +
                esc(g.head) + '</div>' +
            '<div style="font-size:12.5px; font-weight:700; color:var(--text-sub); ' +
                'line-height:1.65; word-break:keep-all;">' + esc(g.body) + '</div>' +
            '<div style="display:flex; gap:7px; margin-top:11px;">' +
                btn119 +
                '<a href="tel:119" onclick="event.stopPropagation();" ' +
                    'style="flex:1; text-align:center; text-decoration:none; padding:11px; ' +
                    'background:var(--bg-sub); color:var(--text-m); border-radius:11px; ' +
                    'font-size:12.5px; font-weight:800;"><svg class="bn-ico bn-in" width="15" height="15" aria-hidden="true"><use href="#bn-call"/></svg>119 의료상담</a>' +
            '</div>' +
            '<div style="font-size:11px; font-weight:600; color:var(--text-sub); ' +
                'line-height:1.6; margin-top:9px; word-break:keep-all;">' +
                '망설여지면 119에 물어보세요. 간호사 · 1급 응급구조사가 24시간 상담하고, 필요하면 의사와 이어 줘요.</div>';

        var sum = el.querySelector("summary");
        if (sum && sum.nextSibling) el.insertBefore(card, sum.nextSibling);
        else el.appendChild(card);
    }

    /* ==========================================================
       4. 다음 예방접종   ⭐
       ---------------------------------------------------------- */

    var VAC_MONTHS = [0, 1, 2, 4, 6, 12, 15, 18, 24, 36, 48, 60];

    function addMonths(t, m) {
        var d = new Date(t);
        d.setMonth(d.getMonth() + m);
        return d.getTime();
    }

    function vacDesc(month) {
        try {
            var list = null;
            try { if (typeof vaccineData !== "undefined" && vaccineData) list = vaccineData; } catch (e) {}
            list = list || window.vaccineData;
            if (!list || !list.length) return "";
            for (var i = 0; i < list.length; i++) {
                if (Number(list[i].maxMonth) === month) return String(list[i].desc || list[i].title || "");
            }
            return "";
        } catch (e) { return ""; }
    }

    function nextVaccine() {
        var b = birthTime();
        if (b === null) return null;

        var now = Date.now();
        for (var i = 0; i < VAC_MONTHS.length; i++) {
            var m = VAC_MONTHS[i];
            var when = addMonths(b, m);
            var left = Math.ceil((when - now) / 86400000);
            if (left >= -14) return { month: m, when: when, left: left, desc: vacDesc(m) };
        }
        return null;
    }

    function vaccineHTML() {
        var v = nextVaccine();
        if (!v) return "";

        // 다섯 달 뒤 접종을 오늘 말해줄 이유가 없다.
        // 늘 떠 있는 카드는 아무도 안 본다. 한 달 안쪽일 때만 나온다.
        if (v.left > 30) return "";

        var head, color;
        if (v.left > 14)      { head = "D-" + v.left;  color = "var(--text-sub)"; }
        else if (v.left > 3)  { head = "D-" + v.left;  color = GOLD; }
        else if (v.left > 0)  { head = "D-" + v.left;  color = GREEN; }
        else if (v.left === 0){ head = "오늘";          color = GREEN; }
        else                  { head = Math.abs(v.left) + "일 지남"; color = RED; }

        var sub = (v.left < 0)
            ? "아직이면 병원에 예약하세요"
            : (v.desc || ("생후 " + v.month + "개월 접종 시기예요"));

        return '<div id="' + VAC_ID + '" onclick="window.goVaccineSchedule()" ' +
            'style="display:flex; align-items:center; gap:12px; cursor:pointer; ' +
            'background:var(--bg-card); border:1px solid var(--border); ' +
            'border-radius:16px; padding:14px 16px; margin-bottom:12px;">' +

            '<svg class="bn-ico" width="24" height="24" aria-hidden="true"><use href="#bn-syringe"/></svg>' +   // ⚠️ 예전엔 💉 이모지
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:13.5px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;">' +
                    '생후 ' + v.month + '개월 접종' +
                    '<span style="margin-left:8px; font-size:12px; font-weight:900; color:' + color + ';">' +
                        esc(head) + '</span>' +
                '</div>' +
                '<div style="font-size:11.5px; font-weight:700; color:var(--text-sub); margin-top:2px; ' +
                    'white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + esc(sub) + '</div>' +
            '</div>' +
            '<div style="font-size:12px; color:var(--text-sub); flex-shrink:0;">›</div>' +
        '</div>';
    }

    window.goVaccineSchedule = function () {
        try {
            if (typeof window.switchTab === "function") {
                window.switchTab("toolbox", document.getElementById("nav-toolbox"));
            }
            setTimeout(function () {
                if (typeof window.switchTool === "function") window.switchTool("growth");
            }, 60);
        } catch (e) {}
    };

    /* ==========================================================
       5. 최근 7밤 밤중 수유   ⭐
       ----------------------------------------------------------
       기록한 것만 센다. 그렇게 화면에도 적는다.
       안 적은 수유까지 센 척하면 숫자가 거짓말이 된다.

       ⚠️ 예전엔 '12월 밤중 수유 8번 · 2월부터 지난달과 비교해 드려요' 였다.
          '8번' 이 며칠치인지 알 수 없었고(달 중간에 쓰기 시작한 집은 보름치),
          그 달 1~3일에 시작하지 않은 집은 두 달 뒤에야 견줘 줬다 — 왜 2월인지는 화면에 없었다.
          밤을 하나씩 센다: 최근 7밤의 하룻밤 평균을 그 전 7밤과. 쓰기 시작하고 2주면 견준다.
       밤 = 밤 10시 ~ 다음 날 새벽 6시. 지금이 새벽이면 아직 안 끝난 밤은 빼고 그 전 밤까지.
       ⚠️ 기록하지 않은 밤을 0번으로 세지 않는다 — 그 밤 사이에 남긴 기록(무엇이든)이 있거나,
          그 밤에 4시간 넘게 걸친 잠 기록이 있는 밤만 센다. 그런 밤이 최근 7밤 중 넷이 안 되면 띄우지 않는다.
       ⚠️ 넉 달 전 아기는 밤에 먹는 게 보통이다. 밤중 수유가 2주 동안 한 번도 안 적혔으면 안 적은 걸로 보고 띄우지 않는다.
       ---------------------------------------------------------- */

    function nightFeeds() {
        var recs = [];
        try { recs = JSON.parse(localStorage.getItem("tosil_tracker_records")) || []; } catch (e) {}
        if (!recs.length) return null;

        var H = 3600000, now = new Date();
        var b = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 0, 0, 0);
        var dawn = now.getTime() < b.getTime();
        if (dawn) b.setDate(b.getDate() - 1);                     // 새벽 6시 전 — 지금 밤은 아직 안 끝났다
        var nights = [];
        for (var i = 13; i >= 0; i--) {
            var end = new Date(b.getFullYear(), b.getMonth(), b.getDate() - i, 6, 0, 0, 0);
            var start = new Date(b.getFullYear(), b.getMonth(), b.getDate() - i - 1, 22, 0, 0, 0);
            nights.push({ s: start.getTime(), e: end.getTime(), day: start.getDay(), n: 0, seen: false });
        }
        var first = nights[0].s, last = nights[nights.length - 1].e;

        recs.forEach(function (r) {
            if (!r) return;
            var t = Number(r.timestamp);
            if (!t) return;
            var sr = null;
            if (r.type === "sleep" && typeof window.getSleepRange === "function") {
                try { sr = window.getSleepRange(r); } catch (e) { sr = null; }
                if (sr && !(sr.end - sr.start > 0 && sr.end - sr.start < 20 * H)) sr = null;
            }
            if ((t < first || t >= last) && !(sr && sr.end > first && sr.start < last)) return;
            for (var k = 0; k < nights.length; k++) {
                var x = nights[k];
                if (t >= x.s && t < x.e) {
                    x.seen = true;
                    if (r.type === "feed" && r.subType !== "이유식") x.n++;
                }
                if (sr && Math.min(sr.end, x.e) - Math.max(sr.start, x.s) >= 4 * H) x.seen = true;
            }
        });

        function sum(list) {
            var seen = list.filter(function (x) { return x.seen; });
            var total = seen.reduce(function (s, x) { return s + x.n; }, 0);
            return { nights: seen.length, total: total, avg: seen.length ? total / seen.length : 0,
                     fed: seen.filter(function (x) { return x.n > 0; }).length };
        }
        var recent = nights.slice(7), A = sum(recent), B = sum(nights.slice(0, 7));
        if (A.nights < 4) return null;
        if (!A.total && !B.total) {
            var m = devMonths();
            if (m === null || m < 4) return null;
        }
        return { avg: A.avg, total: A.total, fed: A.fed, nights: A.nights,
                 prev: B.nights >= 4 ? B.avg : null, list: recent, dawn: dawn };
    }

    function monthHTML() {
        var n = nightFeeds();
        if (!n) return "";

        var one = function (v) { v = Math.round(v * 10) / 10; return v % 1 ? v.toFixed(1) : String(v); };
        var head = n.total ? "밤중 수유 · 하룻밤 평균 " + one(n.avg) + "번" : "최근 " + n.nights + "밤, 밤중 수유 없이 잤어요";

        /* 그 전 7밤 기록이 모자라면 견주는 줄은 없다 (예전 '2월부터 비교해 드려요' 같은 약속도 하지 않는다) */
        var line = "", color = "var(--text-sub)";
        if (n.prev !== null) {
            var was = "그 전 7밤(평균 " + one(n.prev) + "번)";
            if (Math.abs(n.avg - n.prev) < 0.3) line = was + "과 비슷해요";
            else if (n.avg < n.prev)            { line = was + "보다 줄었어요"; color = GREEN; }
            else                                { line = was + "보다 늘었어요"; color = GOLD; }
        }

        /* 밤마다 한 칸 — 왼쪽이 이레 전 밤, 오른쪽 끝이 어젯밤. 아무것도 안 적은 밤은 '–' */
        var DAYS = ["일", "월", "화", "수", "목", "금", "토"];
        var cells = n.list.map(function (x, i) {
            var last = i === n.list.length - 1;
            var bg = !x.seen ? "transparent" : (x.n === 0 ? "var(--bg-sub)" : x.n === 1 ? "rgba(127,119,221,0.16)" : x.n === 2 ? "rgba(127,119,221,0.30)" : "rgba(127,119,221,0.46)");
            return '<div style="flex:1; min-width:0; text-align:center;">' +
                '<div style="height:24px; border-radius:7px; background:' + bg + ';' + (x.seen ? '' : ' border:1px dashed var(--border); box-sizing:border-box;') +
                    ' display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:800; color:' + (x.seen ? 'var(--text-m)' : 'var(--text-sub)') + ';">' +
                    (x.seen ? x.n : '–') + '</div>' +
                '<div style="font-size:10px; font-weight:' + (last ? '800' : '600') + '; color:var(--text-sub); margin-top:3px; white-space:nowrap;">' +
                    (last && !n.dawn ? '어젯밤' : DAYS[x.day]) + '</div>' +
            '</div>';
        }).join("");

        /* 345: 홈에선 한 줄 — 일곱 밤 칸 · 설명까지 178px 이었다 ('홈이 길다'). 누르면 펼치고, 펼친 데서 '통잠 이야기' 로 */
        var open = !!window.__nightFeedOpen;
        return '<div id="' + MON_ID + '" onclick="window.__nightFeedOpen = !window.__nightFeedOpen; window.refreshNightFeedRow && window.refreshNightFeedRow();" ' +
            'style="cursor:pointer; background:var(--bg-card); border:1px solid var(--border); ' +
            'border-radius:16px; padding:13px 16px; margin-bottom:16px;">' +

            '<div style="display:flex; align-items:center; gap:12px;">' +
                '<svg class="bn-ico" width="24" height="24" aria-hidden="true"><use href="#bn-moon"/></svg>' +   // ⚠️ 예전엔 🌙 이모지
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px; word-break:keep-all;">' +
                        esc(head) + '</div>' +
                    (line ? '<div style="font-size:11.5px; font-weight:800; color:' + color + '; margin-top:2px;">' + esc(line) + '</div>' : '') +
                '</div>' +
                '<div style="font-size:12px; font-weight:700; color:var(--text-sub); flex-shrink:0; display:inline-block; transform:rotate(' + (open ? '-90' : '90') + 'deg);">›</div>' +
            '</div>' +

            (open ? '<div style="display:flex; gap:5px; margin-top:12px;">' + cells + '</div>' +
            '<div style="font-size:10.5px; font-weight:600; color:var(--text-sub); ' +
                'margin-top:10px; padding-top:9px; border-top:1px solid var(--border); line-height:1.55; word-break:keep-all;">' +
                '밤 10시~새벽 6시에 남긴 수유만 셌어요. 아무것도 안 적은 밤은 빼고 셌어요. ' +
                '<span onclick="event.stopPropagation(); window.openInfoWord(\'통잠\')" style="color:#7F77DD; font-weight:800; white-space:nowrap;">통잠 이야기 ›</span></div>' : '') +
        '</div>';
    }

    /* ==========================================================
       6. 맞춤 글 카드
       ---------------------------------------------------------- */

    function rowHTML(a, i) {
        var color = a.score >= 100 ? RED : PURPLE;
        var bg    = a.score >= 100 ? "rgba(211,46,46,0.10)" : "rgba(127,119,221,0.10)";

        return '<div>' +
            '<div onclick="window.openInfoArticle(' + i + ')" ' +
                'style="display:flex; align-items:center; gap:10px; padding:12px 2px; cursor:pointer;">' +
                // ⚠️ 한 줄 말줄임이라 오른쪽 이유 칸에 밀려 '터미타임(엎드려 놀기), 언제부터 얼…' 처럼 제목이 잘렸다. 두 줄까지 보인다
                '<span style="flex:1; min-width:0; font-size:13.5px; font-weight:800; color:var(--text-m); ' +
                    'letter-spacing:-0.3px; line-height:1.45; word-break:keep-all; overflow:hidden; ' +
                    'display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2;">' +
                    esc(a.title) + '</span>' +
                (a.why
                    ? '<span style="flex-shrink:0; font-size:10.5px; font-weight:800; color:' + color + '; ' +
                      'background:' + bg + '; padding:4px 9px; border-radius:8px; white-space:nowrap;">' +
                      esc(a.why) + '</span>'
                    : '') +
                '<span id="pick-arrow-' + i + '" style="font-size:11px; color:var(--text-sub); ' +
                    'flex-shrink:0; width:12px; text-align:center;">›</span>' +
            '</div>' +
            '<div id="pick-body-' + i + '" style="display:none; padding:2px 2px 14px;"></div>' +
        '</div>';
    }

    function pickHTML(res) {
        var head = (res.ctx.dev === null)
            ? "지금 챙기면 좋은 글"
            : (res.ctx.corr ? "교정 " : "") + res.ctx.dev + "개월 " + ((typeof window.babyCall === "function") ? window.babyCall("에게") : babyName() + "에게") + " 지금 필요한 것";

        var rows = res.list.map(rowHTML).join(
            '<div style="height:1px; background:var(--border); opacity:0.55;"></div>');

        return '<div id="' + CARD_ID + '" ' +
            'style="background:var(--bg-card); border:1px solid var(--border); ' +
            'border-radius:18px; padding:15px 16px; margin-bottom:16px;">' +
            '<div style="font-size:11.5px; font-weight:900; color:' + GOLD + '; ' +
                'letter-spacing:0.3px; margin-bottom:5px; word-break:keep-all;">' + esc(head) + '</div>' +
            rows +
            '<div id="info-all-btn" onclick="window.toggleInfoLibrary()" ' +
                'style="text-align:center; margin-top:11px; padding-top:11px; ' +
                'border-top:1px solid var(--border); font-size:11.5px; font-weight:800; ' +
                'color:var(--text-sub); cursor:pointer;">글 전체 보기 ' + articles().length + '개 ▾</div>' +
        '</div>';
    }

    /* ==========================================================
       7. 탭 순서 바꾸기
       ----------------------------------------------------------
       HTML 을 오려붙이지 않는다. 다 그려진 뒤에 자리만 옮긴다.
       오려붙이다 괄호 하나 어긋나면 탭이 통째로 날아간다.
       ---------------------------------------------------------- */

    function childOf(shell, node) {
        while (node && node.parentNode && node.parentNode !== shell) node = node.parentNode;
        return (node && node.parentNode === shell) ? node : null;
    }

    var moved = false;

    function relayout(tab) {
        if (moved) return;

        var shell = tab.firstElementChild;
        if (!shell) return;

        var lib = tab.querySelector(".library-container");
        var sosBtn = tab.querySelector('[onclick*="openSOSModal"]');
        if (!lib || !sosBtn) return;

        var sosBlock = childOf(shell, sosBtn);
        var libBlock = childOf(shell, lib);
        if (!sosBlock || !libBlock) return;

        shell.insertBefore(libBlock, sosBlock.nextSibling);

        // 라이브러리는 '글 전체 보기' 로만 연다.
        // 접힌 아코디언 헤더가 따로 또 있으면 문이 두 개가 된다.
        var wrap = libBlock.querySelector("details.main-lib-wrapper") ||
                   (libBlock.matches && libBlock.matches("details.main-lib-wrapper") ? libBlock : null);
        if (wrap) {
            var sum = wrap.querySelector("summary");
            if (sum) sum.style.display = "none";
            wrap.open = true;
        }
        libBlock.style.display = "none";

        // 면책은 라이브러리 뚜껑 밖으로. 펼쳐야 보이는 면책은 면책이 아니다.
        var divs = tab.querySelectorAll("div"), titleEl = null;
        for (var i = 0; i < divs.length && !titleEl; i++) {
            if (divs[i].children.length === 0 &&
                (divs[i].textContent || "").indexOf("의료 및 안전 면책 안내") > -1) titleEl = divs[i];
        }
        if (titleEl && titleEl.parentNode && titleEl.parentNode !== shell) {
            var box = titleEl.parentNode;
            box.style.marginTop = "22px";
            shell.appendChild(box);
        }

        moved = true;
    }

    /* ---------- 붙이기 ---------- */

    function place(shell, before, id, html) {
        var old = document.getElementById(id);
        if (!html) { if (old) old.remove(); return; }

        var box = document.createElement("div");
        box.innerHTML = html;
        var el = box.firstChild;

        if (old) { old.parentNode.replaceChild(el, old); return; }
        if (before) shell.insertBefore(el, before);
        else shell.appendChild(el);
    }

    function mount() {
        var tab = document.getElementById("tab-info");
        if (!tab || !tab.firstElementChild) return;

        relayout(tab);
        injectFeverGuide();

        var shell = tab.firstElementChild;
        var lib = tab.querySelector(".library-container");
        var libBlock = lib ? childOf(shell, lib) : null;

        // 라이브러리 바로 앞에 위에서부터 접종 → 맞춤 글 → 이번 달
        place(shell, libBlock, VAC_ID, vaccineHTML());

        var res = pick(3);
        opened = res.list;
        place(shell, libBlock, CARD_ID, res.list.length ? pickHTML(res) : "");

        /* ⚠️ 이번 달 밤중 수유는 여기서 뺐다.
              육아정보 탭은 '읽을거리' 다. 접종 일정, 백과사전, 월령별 글.
              그런데 이것만 '내 기록 통계' 라서 혼자 성격이 달랐다.
              읽을거리 사이에 숫자 카드가 끼어 있으니 뜬금없어 보인다.

              홈의 통계 바로 밑으로 옮긴다. 거기가 숫자들이 사는 자리다.
              mountHome() 이 그 일을 한다. */
    }

    /* ==========================================================
       이번 달 밤중 수유 — 홈 통계 밑에 놓는다
       ----------------------------------------------------------
       다른 육아앱이 못 하는 자리가 여기다.
       걔넨 그 아기가 지난달에 몇 번 깼는지 모른다.

       ⚠️ 홈 카드로 만들지 않는다.
          homelayout.js 가 카드를 둘까지만 남기는데, 거기 끼어들면
          배냇함 카드나 기한 알림을 밀어낸다.
          통계의 한 줄로 조용히 붙는다.
       ========================================================== */

    function mountHome() {
        var old = document.getElementById(MON_ID + "-home");
        var html = monthHTML();

        if (!html) { if (old) old.remove(); return; }

        var stats = document.getElementById("tracker-stats-container");
        if (!stats || !stats.parentNode) { if (old) old.remove(); return; }

        var box = document.createElement("div");
        box.innerHTML = html;
        var el = box.firstChild;
        if (!el) return;
        el.id = MON_ID + "-home";
        el.style.marginTop = "-10px";      // 통계 블록에 붙여둔다

        if (old) old.parentNode.replaceChild(el, old);
        else stats.parentNode.insertBefore(el, stats.nextSibling);
    }

    window.refreshNightFeedRow = mountHome;

    window.refreshInfoPick = mount;

    /* ---------- 시작 ---------- */

    function boot() {
        setTimeout(mountHome, 1800);
        setTimeout(mountHome, 4200);
        setInterval(mountHome, 10 * 60000);
        /* 기록을 남기면 바로 고친다 (예전엔 10분마다만 — 어젯밤 수유를 뒤늦게 적어도 칸이 그대로였다) */
        (function hookDash(tries) {
            var f = window.updateTrackerDashboard;
            if (typeof f !== "function") { if (tries < 20) setTimeout(function () { hookDash(tries + 1); }, 500); return; }
            if (f.__nightRow) return;
            var w = function () { var r = f.apply(this, arguments); setTimeout(mountHome, 0); return r; };
            w.__nightRow = true;
            window.updateTrackerDashboard = w;
        })(0);
        document.addEventListener("visibilitychange", function () {
            if (!document.hidden) setTimeout(mountHome, 600);
        });

        setTimeout(mount, 1600);
        setTimeout(mount, 3800);

        var orig = window.switchTab;
        if (typeof orig === "function" && !orig.__infopick) {
            var wrapped = function (id) {
                var out = orig.apply(this, arguments);
                if (id === "info") setTimeout(mount, 60);
                return out;
            };
            wrapped.__infopick = true;
            window.switchTab = wrapped;
        }

        // 체온을 재면 열 안내와 글 순서가 바로 바뀐다
        var f = window.addFeverRecord;
        if (typeof f === "function" && !f.__infopick) {
            var fw = function () {
                var out = f.apply(this, arguments);
                setTimeout(function () {
                    var g = document.getElementById(GUIDE);
                    if (g && g.parentNode) g.parentNode.removeChild(g);   // 다시 그리게 지운다
                    mount();
                }, 300);
                return out;
            };
            fw.__infopick = true;
            window.addFeverRecord = fw;
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.infoDebug = function () {
        var c = context();
        console.log("개월수:", c.months === null ? "생년월일 없음" : c.months + "개월");
        console.log("최근 7일 열:", c.hot ? c.hot + "회 · 최고 " + c.maxTemp.toFixed(1) + "도 · " + agoDays(c.feverAgo) : "없음");
        console.log("언제깠지:", c.opens + "개   ·   이유식:", c.stage);

        var v = nextVaccine();
        console.log("다음 접종:", v
            ? "생후 " + v.month + "개월 · " + (v.left >= 0 ? "D-" + v.left : Math.abs(v.left) + "일 지남") +
              (v.desc ? " · " + v.desc : "  (vaccineData 없음 — 달만 표시)")
            : "생년월일 없음");

        var n = nightFeeds();
        console.log("밤중 수유:", n ? ("최근 " + n.nights + "밤 " + n.total + "번 (밤마다 " + n.avg.toFixed(1) + ") / 그 전 7밤 " + (n.prev === null ? "기록 모자람" : n.prev.toFixed(1))) : "적은 밤이 넷이 안 되거나 넉 달 전 아기의 0번이라 안 띄움");

        var g = feverLine(c.months);
        console.log("열 기준 안내:", g ? g.body : "생년월일이 없어 안 띄움");

        console.log("찾은 글:", articles().length + "개");
        pick(99).list.forEach(function (a, i) {
            console.log("  " + (i < 3 ? "⭐" : "  ") + " " + a.score + "점  " + a.title + "   (" + (a.why || "-") + ")");
        });
        console.log("자리 옮김:", moved, "· 열 안내 붙음:", !!document.getElementById(GUIDE));
    };
})();