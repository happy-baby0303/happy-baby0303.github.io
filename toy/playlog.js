/* ============================================================
   배냇함 — 놀이 기록 (playlog.js)

   이유식 탭과 나란히 놓으면 장난감 탭이 왜 빈약한지가 보인다.

       이유식   짜준다 → 산다 → 만든다 → 기록한다 → 도감이 쌓인다
       장난감   짜준다 → 끝

   기록이 없으니 쌓이는 게 없고, 쌓이는 게 없으니
   두 달 뒤에 해지해도 아까울 게 없다.

   그래서 셋을 만든다.
     1. 놀이 기록  — 처방전에서 '했어요' 한 번
     2. 이번 달 리포트 — 몇 번 놀았나 · 아빠는 며칠 · 제일 많이 한 놀이
     3. 지금 시기 안내 — 이 시기에 할 수 있는 놀이가 몇 개인지

   ⚠️ 전부 무료다. 기록을 잠그면 아무도 안 쌓는다.
      PLUS 는 그 기록으로 '다음 주를 짜주는 것' 하나뿐이다.
      대신 기록이 쌓일수록 처방전이 똑똑해진다 — 한 놀이는 뒤로 민다.

   index.html 에서 playweek.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var KEY = "tosil_play_log";
    var GRAY = "#A3958A", DARK = "#4A413C", BLUE = "#7F77DD", GREEN = "#1F9D6B", PURPLE = "#7F77DD";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function babyName() { return localStorage.getItem("tosil_babyName") || "우리 아기"; }

    function plays() {
        try { if (typeof playData !== "undefined" && playData) return playData; } catch (e) {}
        return window.playData || [];
    }
    function byId(id) {
        var a = plays();
        for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
        return null;
    }

    /* 이름 + 조사. babyswitch.js 가 없는 폴더에서도 혼자 맞게 붙는다. */
    function nm(j) {
        try { if (typeof window.babyNm === "function") return window.babyNm(j); } catch (e) {}
        var n = babyName(), c = n.charCodeAt(n.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        return n + (jong ? "이" : "") + (j || "");
    }
    function today() {
        var t = new Date();
        return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") +
               "-" + String(t.getDate()).padStart(2, "0");
    }

    function log() {
        try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    }
    function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

    window.didPlayToday = function (id) {
        var d = log()[today()] || [];
        return d.indexOf(id) > -1;
    };

    window.togglePlayDone = function (id) {
        var o = log(), k = today();
        if (!o[k]) o[k] = [];
        var i = o[k].indexOf(id);
        if (i > -1) o[k].splice(i, 1); else o[k].push(id);
        if (!o[k].length) delete o[k];
        save(o);
        paintMarks();
        paintCard();
        if (typeof window.refreshPlayWeek === "function") window.refreshPlayWeek();
    };

    /* 최근에 한 놀이 — 처방전에서 뒤로 밀 때 쓴다 */
    window.recentPlayIds = function (days) {
        var o = log(), out = [], n = days || 14;
        for (var i = 0; i < n; i++) {
            var t = new Date(); t.setDate(t.getDate() - i);
            var k = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") +
                    "-" + String(t.getDate()).padStart(2, "0");
            (o[k] || []).forEach(function (id) { if (out.indexOf(id) === -1) out.push(id); });
        }
        return out;
    };

    /* ---------- 이번 달 ---------- */

    function monthStats() {
        var o = log(), t = new Date();
        var pre = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0");
        var days = 0, total = 0, cnt = {}, dadDays = 0;
        Object.keys(o).forEach(function (k) {
            if (k.indexOf(pre) !== 0) return;
            var list = o[k] || [];
            if (!list.length) return;
            days++; total += list.length;
            var hadDad = false;
            list.forEach(function (id) {
                cnt[id] = (cnt[id] || 0) + 1;
                var p = byId(id);
                if (p && p.category === "dad") hadDad = true;
            });
            if (hadDad) dadDays++;
        });
        var top = null;
        Object.keys(cnt).forEach(function (id) { if (!top || cnt[id] > cnt[top]) top = id; });
        return { days: days, total: total, top: top, topN: top ? cnt[top] : 0, dadDays: dadDays };
    }

    /* ---------- 도감 : 여태 해본 놀이 ---------- */

    function everDone() {
        var o = log(), seen = {}, out = [];
        Object.keys(o).forEach(function (k) {
            (o[k] || []).forEach(function (id) { if (!seen[id]) { seen[id] = 1; out.push(id); } });
        });
        return out;
    }

    /* ---------- 시기 ---------- */

    var MS = [
        { id: "newborn", name: "신생아",   next: "터미타임", to: 2 },
        { id: "tummy",   name: "터미타임", next: "뒤집기",   to: 4 },
        { id: "flip",    name: "뒤집기",   next: "배밀이",   to: 7 },
        { id: "crawl",   name: "배밀이",   next: "잡고 서기", to: 10 },
        { id: "stand",   name: "잡고 서기", next: "걷기",    to: 13 },
        /* 혼자 걷는 아이 (빌드 267) — 시기가 '잡고 서기' 에서 끝나서 25개월도 10개월과 같은 놀이였다 */
        { id: "walk",    name: "걷기",     next: null,      to: 99 }
    ];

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

    /* 배 속 아기 — 생일 칸에 예정일을 넣은 집 (큐레이터 맨 위 뱃지가 '출산 준비' 라고 적는 그 기준) */
    function unbornNow() {
        try { return typeof window.curatorAgeText === "function" && window.curatorAgeText() === "출산 준비"; } catch (e) { return false; }
    }

    function stageNow() {
        var m = monthsOld();
        if (m === null) return MS[2];
        for (var i = 0; i < MS.length; i++) if (m < MS[i].to) return MS[i];
        return MS[MS.length - 1];
    }

    /* 이 시기가 지나면 영원히 못 하게 되는 놀이.
       targetAge 에 다음 시기가 하나도 없으면 그 놀이는 여기서 끝난다.
       ⚠️ 겁주는 문구로 쓰지 않는다. 사실만 담담히 말한다. */
    function closingSoon() {
        var s = stageNow(), i = MS.indexOf(s);
        if (i < 0 || i >= MS.length - 1) return { next: null, list: [] };
        var later = MS.slice(i + 1).map(function (x) { return x.id; });
        var list = plays().filter(function (p) {
            if (!p.targetAge || p.targetAge.indexOf(s.id) === -1) return false;
            return !later.some(function (l) { return p.targetAge.indexOf(l) > -1; });
        });
        return { next: MS[i + 1], list: list };
    }

    /* ---------- 카드 ---------- */

    // 받침에 맞는 조사만 ('터미타임를' · '배밀이이 되면' 이 나왔다)
    function pp(w, pair) {
        var t = String(w || ""), c = t.charCodeAt(t.length - 1);
        var jong = (c >= 0xAC00 && c <= 0xD7A3) && ((c - 0xAC00) % 28 !== 0);
        var q = pair.split("/");
        return jong ? q[0] : q[1];
    }

    function html() {
        var st = monthStats();
        var s = stageNow(), m = monthsOld();
        var unborn = unbornNow();
        var canNow = plays().filter(function (p) {
            return p.targetAge && p.targetAge.indexOf(s.id) > -1;
        }).length;
        var nextStage = MS[MS.indexOf(s) + 1];
        var canNext = nextStage ? plays().filter(function (p) {
            return p.targetAge && p.targetAge.indexOf(nextStage.id) > -1 &&
                   p.targetAge.indexOf(s.id) === -1;
        }).length : 0;

        var ever = everDone();
        var doneNow = plays().filter(function (p) {
            return p.targetAge && p.targetAge.indexOf(s.id) > -1 && ever.indexOf(p.id) > -1;
        }).length;
        var pct = canNow ? Math.round(doneNow / canNow * 100) : 0;

        var cs = closingSoon();
        var closeLeft = cs.list.filter(function (p) { return ever.indexOf(p.id) === -1; });

        var topP = st.top ? byId(st.top) : null;
        var t = new Date();

        /* 칸은 상자 없이 18px 제목 (놀이 탭 전체가 같은 모양) — 흰 상자로 감싸져 있었다 */
        return '<div id="play-log" class="bnh-card">' +

            '<div style="font-size:18px; font-weight:900; color:' + DARK + '; letter-spacing:-0.4px; margin-bottom:6px;">' +
                (t.getMonth() + 1) + '월 놀이 기록</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:' + GRAY + '; margin-bottom:14px;">' +
                '놀이 카드에서 <b>놀았어요</b>를 누르면 여기 쌓여요</div>' +

            (st.days === 0
                ? '<div style="background:#FBF8F3; border-radius:13px; padding:18px 14px; ' +
                  'text-align:center; font-size:12.5px; font-weight:700; color:' + GRAY + '; ' +
                  'line-height:1.7;">아직 기록이 없어요.<br>오늘 논 놀이에 <b>놀았어요</b>를 눌러보세요.</div>'
                : '<div style="display:flex; gap:8px; margin-bottom:12px;">' +
                    '<div style="flex:1; text-align:center; background:#F2F0FC; border-radius:13px; padding:13px 6px;">' +
                        '<div style="font-size:20px; font-weight:900; color:' + BLUE + ';">' + st.days + '</div>' +
                        '<div style="font-size:10.5px; font-weight:800; color:' + GRAY + '; margin-top:2px;">논 날</div></div>' +
                    '<div style="flex:1; text-align:center; background:#F5F4FF; border-radius:13px; padding:13px 6px;">' +
                        '<div style="font-size:20px; font-weight:900; color:' + PURPLE + ';">' + st.total + '</div>' +
                        '<div style="font-size:10.5px; font-weight:800; color:' + GRAY + '; margin-top:2px;">놀이 수</div></div>' +
                    '<div style="flex:1; text-align:center; background:#EAF7F1; border-radius:13px; padding:13px 6px;">' +
                        '<div style="font-size:20px; font-weight:900; color:' + GREEN + ';">' + st.dadDays + '</div>' +
                        /* 334: '아빠 날' 이었다 — 누가 했는지가 아니라 몸 놀이 갈래(dad)를 한 날을 센다 */
                        '<div style="font-size:10.5px; font-weight:800; color:' + GRAY + '; margin-top:2px;">몸 놀이 날</div></div>' +
                  '</div>' +
                  (topP ? '<div style="background:#FBF8F3; border-radius:12px; padding:12px 14px; ' +
                        'font-size:12.5px; font-weight:700; color:#7A6F68; line-height:1.6;">' +
                        '🏆 제일 많이 한 놀이 · <b>' + esc(topP.title) + '</b> ' + st.topN + '번</div>' : '')
            ) +

            '<div style="height:1px; background:#F6F2EC; margin:14px 0;"></div>' +

            /* ── 지금 시기 + 도감 진행률 ── */
            '<div style="font-size:12.5px; font-weight:900; color:' + DARK + '; margin-bottom:8px;">' +
                /* ⚠️ 시기 나눔이 '잡고 서기(10개월~)' 에서 끝나서, 25개월 아이에게도 '잡고 서기 시기예요' 라고 했다.
                      걷는 아이(13개월~)는 시기 이름 대신 개월수로 말한다 — '걷기 시기예요' 는 두 돌 넘은 아이에게 어색하다 */
                /* 배 속 아기에게 '지금 신생아 시기예요 · 0개월' 이라고 했다 (빌드 270) */
                (unborn
                    ? '🌱 ' + esc(nm("가")) + ' 태어나면 <span style="color:' + PURPLE + ';">신생아</span> 놀이부터 해요'
                    : s.id === "walk" && m !== null
                    ? '🌱 ' + esc(nm("는")) + ' 지금 <span style="color:' + PURPLE + ';">' + (window.BabyAge ? window.BabyAge.pre() : '') + m + '개월</span>이에요'
                    : '🌱 ' + esc(nm("는")) + ' 지금 <span style="color:' + PURPLE + ';">' + s.name + '</span> 시기예요' +
                      (m !== null ? ' <span style="font-weight:700; color:' + GRAY + ';">· ' + (window.BabyAge ? window.BabyAge.pre() : '') + m + '개월</span>' : '')) + '</div>' +

            '<div style="font-size:12px; font-weight:600; color:#7A6F68; line-height:1.7; ' +
                'word-break:keep-all; margin-bottom:8px;">' +
                /* ⚠️ 처음엔 '66개 중에 0개 해보셨어요' 라고 떴다. 0개일 때는 있는 놀이 수만 */
                (doneNow ? '지금 할 수 있는 놀이 <b>' + canNow + '개</b> 중에 <b style="color:' + PURPLE + ';">' +
                           doneNow + '개</b> 해 보셨어요'
                         : (unborn ? '태어나서 바로 할 수 있는 놀이가 <b>' : '지금 할 수 있는 놀이가 <b>') + canNow + '개</b> 있어요') +
                (nextStage && canNext ? '<br><b>' + nextStage.name + '</b> 시기가 되면 <b>' + canNext + '개</b>가 더 열려요.' : '') +   // '잡고 서기가 되면' 이었다
            '</div>' +

            '<div style="height:7px; background:#F6F2EC; border-radius:4px; overflow:hidden;">' +
                '<div style="width:' + pct + '%; height:100%; background:' + PURPLE + '; border-radius:4px;"></div>' +
            '</div>' +

            /* ── 이 시기가 지나면 닫히는 놀이 ──
               다른 육아앱은 '이 시기에 좋은 놀이' 까지만 말한다.
               '이 시기가 지나면 다시 못 한다' 는 아무도 안 알려준다. */
            (closeLeft.length
                ? '<div style="margin-top:14px; background:#F3F0FC; border:1px solid #DDD9F5; ' +
                  'border-radius:13px; padding:14px 15px;">' +
                  '<div style="font-size:12.5px; font-weight:900; color:#6A61CE; margin-bottom:6px;">' +
                      '⏳ ' + cs.next.name + pp(cs.next.name, "을/를") + ' 시작하기 전에 하기 좋은 놀이</div>' +
                  '<div style="font-size:12px; font-weight:600; color:#7A6F68; line-height:1.7; ' +
                      'word-break:keep-all;">아직 안 해보신 게 <b>' + closeLeft.length + '개</b> 남았어요. ' +
                      '크면 금방 시시해하는 놀이라, 지금 해보시면 좋아요.</div>' +
                  '<div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">' +
                      closeLeft.slice(0, 4).map(function (p) {
                          return '<div onclick="window.openPlayFromWeek(\'' + p.id + '\')" ' +
                              'style="font-size:12.5px; font-weight:800; color:#6A61CE; cursor:pointer; ' +
                              'word-break:keep-all;">· ' + esc(String(p.title).replace(/^\[[^\]]+\]\s*/, '')) +
                              ' <span style="font-weight:700; color:' + GRAY + ';">' + (p.playTime || '') + '분</span></div>';
                      }).join('') +
                      (closeLeft.length > 4
                          ? '<div style="font-size:11.5px; font-weight:700; color:' + GRAY + ';">외 ' +
                            (closeLeft.length - 4) + '개</div>' : '') +
                  '</div></div>'
                /* ⚠️ 신생아 시기에만 하는 놀이는 0개다(전부 터미타임까지 이어진다). 그래서 놀이 기록이 하나도 없는 신생아에게
                      '✅ 이 시기에만 할 수 있는 놀이는 다 해보셨어요' 가 떴다. 그런 놀이가 있을 때만 (빌드 270) */
                : (cs.next && cs.list.length
                    ? '<div style="margin-top:12px; font-size:12px; font-weight:800; color:#1F6F52; ' +
                      'line-height:1.6;">✅ 이 시기에만 할 수 있는 놀이는 다 해보셨어요.</div>'
                    : '')) +

            '<div onclick="window.openBaenaetForPhoto()" style="margin-top:14px; text-align:center; ' +
                'padding:13px; background:#F6F2EC; color:#7A6F68; border-radius:12px; ' +
                'font-size:13px; font-weight:800; cursor:pointer;">' +
                '📷 오늘 논 사진은 배냇함에 남겨두세요</div>' +
        '</div>';
    }

    window.openBaenaetForPhoto = function () {
        location.href = "../index.html";
    };

    function paintCard() {
        var host = document.getElementById("view-toy-play");
        if (!host) return;
        var old = document.getElementById("play-log");
        var box = document.createElement("div");
        box.innerHTML = html();
        if (old) { old.parentNode.replaceChild(box.firstChild, old); return; }
        /* ⚠️ appendChild 면 놀이 42개 목록 아래로 내려가서 아무도 못 본다.
              처방전 바로 밑에 놓는다. */
        var week = document.getElementById("play-week");
        if (week && week.parentNode === host) host.insertBefore(box.firstChild, week.nextSibling);
        else host.insertBefore(box.firstChild, host.firstChild);
    }
    window.playLogRepaint = paintCard;

    /* ---------- 처방전 카드에 '했어요' ---------- */

    function paintMarks() {
        /* ⚠️ 처방전 카드에는 손대지 않는다. playweek.js 가 직접 그린다.
              여기서 또 붙이면 버튼이 두 개가 되고 줄이 흐트러진다.

              대신 놀이 목록(app.js)의 '오늘 놀았어요' 는 여기서 칠해준다.
              app.js 는 다시 그릴 때 눌린 상태를 모르기 때문이다. */
        var els = document.querySelectorAll('[id^="playdone-"]');
        for (var i = 0; i < els.length; i++) {
            var el = els[i];
            var id = el.id.slice("playdone-".length);
            var on = window.didPlayToday(id);
            el.textContent = on ? "\u2713 오늘 놀았어요" : "오늘 놀았어요";
            el.style.background = on ? "#EAF7F1" : "#FFFFFF";
            el.style.color = on ? "#1F6F52" : "#7A6F68";
            el.style.border = "1px solid " + (on ? "#A7DFC8" : "#DCD3C8");
        }
    }

    function boot() {
        paintCard(); paintMarks();  // 타이머 없이 (예전 0.7초)
        setTimeout(function () { paintCard(); paintMarks(); }, 1800);
        setTimeout(function () { paintMarks(); }, 3200);

        ["makePlayWeek", "swapPlayDay", "switchToyMainTab",
         "filterPlays", "updateToyView", "renderFavorites"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__log) return;
            var w = function () {
                var o = f.apply(this, arguments);
                setTimeout(function () { paintMarks(); paintCard(); }, 90);
                return o;
            };
            w.__log = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.playLogDebug = function () {
        var o = log(), st = monthStats();
        console.log("기록한 날:", Object.keys(o).length + "일");
        console.log("이번 달: 논 날 " + st.days + " · 놀이 " + st.total + " · 아빠 날 " + st.dadDays);
        if (st.top) console.log("제일 많이 한 놀이:", (byId(st.top) || {}).title, st.topN + "번");
        console.log("최근 14일에 한 놀이:", window.recentPlayIds(14).length + "개");
        console.log("지금 시기:", stageNow().name, "· 개월수:", monthsOld());
        console.log("카드에 붙은 '했어요':", document.querySelectorAll(".play-done").length + "개");
    };
})();