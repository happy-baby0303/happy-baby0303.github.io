/* ============================================================
   배냇함 — 홈의 배냇함 (home.js)

   부모는 하루에 열 번 홈을 본다.
   그 열 번 동안 배냇함 얘기를 한 번도 안 하면
   배냇함은 영영 안 채워진다.

   기록 버튼 바로 밑에 자리를 만든다.
   수유 찍으러 들어온 김에 사진 한 장 담게.

   index.html 에서 anniversaries.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var HIDE_PLAY = true;   // 놀이 처방전을 홈에서 내린다 (툴박스에는 그대로 남음)
    var DAY = 86400000;

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function babyName() {
        return localStorage.getItem("tosil_babyName") || "우리 아기";
    }

    function todayKey() {
        var d = new Date();
        return d.getFullYear() + "-" +
               String(d.getMonth() + 1).padStart(2, "0") + "-" +
               String(d.getDate()).padStart(2, "0");
    }

    function dday() {
        var s = localStorage.getItem("tosil_startDate");
        if (!s) return 0;
        var b = new Date(s + "T00:00:00").getTime();
        if (isNaN(b)) return 0;
        var t = new Date(); t.setHours(0, 0, 0, 0);
        return Math.max(0, Math.floor((t.getTime() - b) / DAY));
    }

    function achievedCount() {
        try {
            var a = JSON.parse(localStorage.getItem("tosil_milestones")) || [];
            return a.length;
        } catch (e) { return 0; }
    }

    /* ---------- 최근 사진 몇 장 ----------
       ⚠️ 사진이 붙은 '날짜' 가 늦은 순이었다. 지난 날짜에 넣은 사진(도감 첫 순간 · 지난 달 채우기)은 방금 담아도
          앞에 안 와서, 홈엔 몇 주째 같은 사진이 떠 있었다 ("최신순이 아니다"). 이제 담은 시각(ts)이 늦은 순 —
          방금 담은 사진이 맨 앞이다. 담은 시각이 없는 옛 사진은 날짜 순으로 뒤에 */
    function recentPhotos(n) {
        if (typeof window.photoDays !== "function") return [];
        var all = [];
        window.photoDays().forEach(function (k) {
            (window.getDayPhotos(k) || []).forEach(function (p, i) {
                if (p) all.push({ key: k, photo: p, ts: Number(p.ts) || 0, i: i });
            });
        });
        all.sort(function (a, b) {
            if (b.ts !== a.ts) return b.ts - a.ts;
            if (a.key !== b.key) return a.key < b.key ? 1 : -1;
            return b.i - a.i;
        });
        return all.slice(0, n);
    }

    // 서준 + 의 → 서준이의 (data.js 의 babyCall 과 같은 규칙 · 성까지 쓴 이름은 '이' 없이)
    function nameJ(j) {
        try { if (typeof window.babyCall === "function") return window.babyCall(j); } catch (e) {}
        return babyName() + j;
    }

    /* ---------- 이달의 함 한 줄 (boxfill.js) ----------
       배냇함 탭 맨 위 함을 홈에서도 본다. 칸 하나가 하루 — 담은 날은 금색, 오늘은 테두리.
       ⚠️ 기록은 대부분 홈에서 한다. 배냇함 탭까지 안 오면 함이 차는 걸 영영 못 봤다.
       배 속 아기일 땐 함이 없으니 예전 한 줄 그대로. -------- */
    function monthRow(hint) {
        var s = null;
        try { s = (typeof window.boxFillStats === "function") ? window.boxFillStats() : null; } catch (e) {}
        if (!s) return '<div style="font-size:12.5px; font-weight:700; color:var(--text-sub); letter-spacing:-0.2px;">' + esc(hint) + '</div>';
        var ticks = s.days.map(function (d) {
            var bg = d.st === "on" ? "#C9A253" : (d.st === "future" ? "rgba(201,162,83,0.10)" : (d.st === "empty" ? "rgba(201,162,83,0.24)" : "transparent"));
            return '<i style="flex:1; height:14px; border-radius:3px; background:' + bg + ';' +
                (d.st === "today" ? ' box-shadow:inset 0 0 0 1.5px #C9A253;' : '') + '"></i>';
        }).join("");
        var right = s.todayOn ? (s.streak >= 2 ? s.streak + "일째 이어 담는 중" : "오늘 칸 채웠어요") : "오늘 칸이 비었어요";
        return '<div onclick="window.goToMemoryBox && window.goToMemoryBox()" role="button" aria-label="' + s.m + '월의 함 보기" style="cursor:pointer;">' +
            '<div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:8px;">' +
                '<span style="font-size:12.5px; font-weight:800; color:var(--text-m); letter-spacing:-0.2px;">' + s.m + '월의 함 ' +
                    '<b style="color:#B98A2E; font-weight:900;">' + s.n + '</b><span style="color:var(--text-sub); font-weight:700;">/' + s.last + '</span></span>' +
                '<span style="font-size:11.5px; font-weight:700; color:' + (s.todayOn ? '#B98A2E' : 'var(--text-sub)') + ';">' + right + '</span>' +
            '</div>' +
            '<div style="display:flex; gap:2px;">' + ticks + '</div>' +
        '</div>';
    }

    /* ---------- 카드 ---------- */

    function cardHTML() {
        var key = todayKey();
        var todayN = (typeof window.getLoosePhotos === "function") ? window.getLoosePhotos(key).length : 0;
        var shots = recentPhotos(3);
        var msN = achievedCount();
        var msPhoto = (typeof window.milestonePhotoCount === "function") ? window.milestonePhotoCount() : 0;

        // 아래 한 줄: 지금 뭐가 비어 있는지 말해준다
        var hint;
        if (!shots.length)          hint = nameJ("의") + " 첫 사진을 담아보세요";
        else if (!todayN)           hint = "오늘은 아직 비어 있어요";
        else if (msN > msPhoto)     hint = "처음 해낸 일 " + msN + "가지 중 " + msPhoto + "가지에 사진이 붙었어요";
        else                        hint = "D+" + dday() + "일째, 잘 쌓이고 있어요";

        var tiles = shots.map(function (s) {
            var id = /^[A-Za-z0-9_-]{1,80}$/.test(String(s.photo.id || "")) ? s.photo.id : "";
            var open = id ? "window.openDayPhoto ? window.openDayPhoto(\'" + s.key + "\',\'" + id + "\') : (window.openLoosePhoto && window.openLoosePhoto(\'" + s.key + "\',0))"
                          : "window.openLoosePhoto && window.openLoosePhoto(\'" + s.key + "\',0)";
            return '<div onclick="' + open + '" ' +
                'style="flex:1; aspect-ratio:1/1; border-radius:14px; overflow:hidden; cursor:pointer; background:var(--bg-sub);">' +
                '<img src="' + esc(window.photoThumb ? window.photoThumb(s.photo) : s.photo.url) + '" loading="lazy" alt="" style="width:100%; height:100%; object-fit:cover; display:block;">' +
            '</div>';
        }).join("");

        // 마지막 칸은 언제나 '담기'
        var addTile =
            '<div onclick="window.addDayPhoto && window.addDayPhoto(\'' + key + '\')" ' +
            'style="flex:1; aspect-ratio:1/1; border-radius:14px; cursor:pointer; border:1px dashed var(--border); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px;">' +
                '<span style="font-size:19px; font-weight:300; color:var(--text-sub); line-height:1;">+</span>' +
                '<span style="font-size:10px; font-weight:800; color:var(--text-sub);">오늘</span>' +
            '</div>';

        return '' +
        '<div id="home-memorybox-card" style="background:var(--bg-card); border:1px solid var(--border); border-radius:24px; padding:20px; margin-bottom:24px; box-shadow:0 12px 24px rgba(0,0,0,0.04);">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">' +
                '<span style="font-size:15px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;"><img src="./box.webp" alt="" width="22" height="17" style="width:22px; height:auto; vertical-align:-3px; margin-right:5px;">' + esc(nameJ("의")) + ' 배냇함</span>' +
                '<span onclick="window.goToMemoryBox && window.goToMemoryBox()" style="font-size:12px; font-weight:800; color:#7F77DD; background:rgba(127,119,221,0.10); padding:6px 12px; border-radius:12px; cursor:pointer;">전체 보기 ›</span>' +
            '</div>' +
            /* ⚠️ 사진이 없으면 '담기' 칸 하나가 한 줄을 다 차지해서 정사각형 큰 빈 상자가 됐다. 빈자리를 채워 세 칸을 유지한다 */
            '<div style="display:flex; gap:8px; margin-bottom:13px;">' + tiles + addTile +
                new Array(Math.max(0, 3 - shots.length - 1) + 1).join('<div style="flex:1; aspect-ratio:1/1; border-radius:14px; background:var(--bg-sub); opacity:0.55;"></div>') +
            '</div>' +
            monthRow(hint) +
        '</div>';
    }

    /* ---------- 자리 잡기 ----------
       기록 버튼(now-status-card) 바로 아래, 통계 위. -------- */

    function mount() {
        var anchor = document.getElementById("now-status-card");
        if (!anchor || !anchor.parentNode) return;

        var old = document.getElementById("home-memorybox-card");
        var box = document.createElement("div");
        box.innerHTML = cardHTML();
        var el = box.firstChild;

        if (old) old.parentNode.replaceChild(el, old);
        else anchor.parentNode.insertBefore(el, anchor.nextSibling);
    }

    window.refreshHomeMemoryBox = mount;

    /* ---------- 배냇함으로 가기 ----------
       탭 전환 함수 이름이 버전마다 달라서 아는 것부터 차례로 시도한다. -------- */

    window.goToMemoryBox = function () {
        var tries = ["openMemoryBox", "showMemoryBox", "renderMemoryBox"];
        for (var i = 0; i < tries.length; i++) {
            if (typeof window[tries[i]] === "function") {
                if (typeof window.switchTab === "function") { try { window.switchTab("memorybox"); } catch (e) {} }
                try { window[tries[i]](); return; } catch (e) {}
            }
        }
        var tab = document.querySelector('[onclick*="memorybox"], [onclick*="MemoryBox"], [data-tab="memorybox"]');
        if (tab) tab.click();
    };

    /* ---------- 놀이 처방전 내리기 ----------
       지우는 게 아니라 홈에서만 감춘다. 툴박스로는 그대로 들어간다. -------- */

    /* ---------- 도감 제목 찾기 ---------- */

    function milestoneList() {
        var list = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) list = MILESTONE_DATA; } catch (e) {}
        return list || window.MILESTONE_DATA || [];
    }

    function msTitle(id) {
        var m = milestoneList().filter(function (x) { return x.id === id; })[0];
        return m ? m.title : "";
    }

    function prettyKey(key) {
        var p = String(key).split("-");
        return p.length === 3 ? (Number(p[1]) + "월 " + Number(p[2]) + "일") : key;
    }

    /* 그날 아기 나이 — 홈 맨 위 줄과 같은 셈 ('3개월 22일' · '생후 3주' · '태어난 첫 주' · '태어난 날')
       엽서 고르는 줄 · 날마다 찍은 사진 엽서 제목(postcard.js)에 쓴다 */
    window.ageOnDay = function (key) {
        var A = window.BabyAge;
        var b = A && A.parse(localStorage.getItem("tosil_startDate")), d = A && A.parse(key);
        if (!b || !d) return "";
        var n = A.between(b, d);
        if (n < 0) return "";
        if (n === 0) return "태어난 날";
        if (n < 7) return "태어난 첫 주";
        var mb = A.monthsBetween(b, d);
        if (mb < 1) return "생후 " + Math.floor(n / 7) + "주";
        var last = new Date(b.getFullYear(), b.getMonth() + mb + 1, 0).getDate();
        var rest = A.between(new Date(b.getFullYear(), b.getMonth() + mb, Math.min(b.getDate(), last)), d);
        return rest > 0 ? mb + "개월 " + rest + "일" : mb + "개월 되는 날";
    };

    // 백일 · 첫돌 도장은 '처음 해낸 일' 이 아니라 그날 자체 (기념일)
    var ANNIV_MS = { m18: 1, m45: 1 };

    /* ---------- 엽서로 뽑을 수 있는 것들 ---------- */

    function postcardables() {
        if (typeof window.photoDays !== "function") return [];
        var out = [];
        window.photoDays().sort().reverse().forEach(function (k) {
            (window.getDayPhotos(k) || []).slice().reverse().forEach(function (p) {
                out.push({
                    key: k, id: p.id,
                    url: (window.photoThumb ? window.photoThumb(p) : p.url),
                    msId: p.msId || null,
                    label: p.msId ? (msTitle(p.msId) || prettyKey(k)) : prettyKey(k),
                    /* ⚠️ 날마다 찍은 사진 줄이 '9월 17일 / 그날의 사진 · 9월 17일' 로 날짜를 두 번 말했다 → 그날 나이로.
                          백일 · 첫돌은 '처음 해낸 일' 이 아니다 → 기념일 */
                    sub: p.msId
                        ? (ANNIV_MS[p.msId] ? "기념일" : "처음 해낸 일") + "  ·  " + prettyKey(k)
                        : "그날의 사진" + (window.ageOnDay(k) ? "  ·  " + window.ageOnDay(k) : "")
                });
            });
        });
        return out;
    }

    window.openPostcardPicker = function () {
        var items = postcardables();
        var wrap = document.getElementById("postcard-picker");
        if (wrap) wrap.remove();

        wrap = document.createElement("div");
        wrap.id = "postcard-picker";
        wrap.setAttribute("style", "position:fixed; top:0;right:0;bottom:0;left:0;inset:0; z-index:100001; background:rgba(25,21,18,0.55); display:flex; align-items:flex-end; justify-content:center;");
        wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };

        var rows = items.length
            ? items.map(function (it) {
                var act = it.msId
                    ? "window.downloadMilestone('" + it.msId + "')"
                    : "window.downloadPhotoCard('" + it.key + "','" + it.id + "')";
                return '<div onclick="document.getElementById(\'postcard-picker\').remove(); ' + act + '" ' +
                    'style="display:flex; align-items:center; gap:13px; padding:11px 4px; cursor:pointer;">' +
                    '<div style="width:52px; height:52px; border-radius:12px; overflow:hidden; flex-shrink:0; background:var(--bg-sub);">' +
                        '<img src="' + esc(it.url) + '" loading="lazy" alt="" style="width:100%; height:100%; object-fit:cover; display:block;">' +
                    '</div>' +
                    '<div style="flex:1; min-width:0;">' +
                        '<div style="font-size:14.5px; font-weight:800; color:var(--text-title); letter-spacing:-0.3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + esc(it.label) + '</div>' +
                        '<div style="font-size:11.5px; font-weight:700; color:var(--text-sub); margin-top:3px;">' + esc(it.sub) + '</div>' +
                    '</div>' +
                    '<span style="font-size:11.5px; font-weight:800; color:#B08423; background:rgba(185,138,46,0.12); padding:6px 11px; border-radius:10px; flex-shrink:0;">엽서</span>' +
                '</div>';
              }).join('<div style="height:1px; background:var(--border); opacity:0.5;"></div>')
            : '<div style="padding:30px 0 4px; text-align:center; font-size:13px; font-weight:700; color:var(--text-sub); line-height:1.7;">' +
                  '아직 담긴 사진이 없어요<br>배냇함에 한 장 담으면 엽서가 돼요' +
              '</div>' +
              /* ⚠️ '배냇함에 한 장 담으면' 이라고만 하고 담을 곳이 없었다 (막다른 창). 홈 배냇함 카드의 '+ 오늘' 과 같은 곳에 바로 담는다 */
              '<div onclick="document.getElementById(\'postcard-picker\').remove(); window.addDayPhoto && window.addDayPhoto(\'' + todayKey() + '\')" ' +
                  'style="margin:16px auto 0; width:fit-content; padding:12px 22px; border-radius:14px; background:#F0EEFB; color:#6A61CE; font-size:14px; font-weight:800; cursor:pointer;">+ 오늘 사진 담기</div>';

        wrap.innerHTML =
        '<div style="width:100%; max-width:520px; max-height:78vh; overflow-y:auto; background:var(--bg-card); border-radius:26px 26px 0 0; padding:24px 20px 34px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
                '<span style="font-size:16px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;">추억 엽서</span>' +
                '<span onclick="document.getElementById(\'postcard-picker\').remove()" style="font-size:22px; font-weight:300; color:var(--text-sub); cursor:pointer; line-height:1;">×</span>' +
            '</div>' +
            '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-bottom:16px;">한 장 고르면 바로 이미지로 저장돼요</div>' +
            rows +
        '</div>';

        document.body.appendChild(wrap);
    };

    /* ---------- 4구 그리드 손보기 ----------
       놀이 처방전은 홈에서만 내리고, 빈자리에 엽서를 넣는다.
       엽서는 인스타에 올라갈 물건인데 4단계 깊이에 묻혀 있었다. -------- */

    function fixGrid() {
        var badge = document.getElementById("play-dday-badge");
        var grid = null;

        if (badge && badge.closest) {
            var tile = badge.closest("div[onclick]");
            if (tile && tile.parentNode) {
                tile.style.display = HIDE_PLAY ? "none" : "";
                grid = tile.parentNode;
            }
        }
        if (!grid) return;

        // 엽서 타일 (없으면 만들고, 있으면 숫자만 갱신)
        var n = postcardables().length;
        var card = document.getElementById("home-postcard-tile");
        if (!card) {
            card = document.createElement("div");
            card.id = "home-postcard-tile";
            card.setAttribute("onclick", "window.openPostcardPicker()");
            card.style.cssText = "background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; padding: 18px 16px; display: flex; flex-direction: column; align-items: flex-start; text-align: left; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.02);";   // 네 칸과 같은 모양
            grid.appendChild(card);
        }
        card.innerHTML =
            /* ⚠️ 🖼️ 이모지였다 — 옆 칸들(도감 · 봉인 편지 · 편지함)과 같은 그림으로 (index.html 의 bn-photo) */
            '<div style="width: 38px; height: 38px; border-radius: 12px; background: #F5F1EA; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; color: #5B4636;">' +
                '<svg width="26" height="26" aria-hidden="true"><use href="#bn-photo"/></svg></div>' +
            '<div style="font-size:15px; font-weight:800; color:var(--text-m); margin-bottom:3px; letter-spacing:-0.3px;">추억 엽서</div>' +
            '<div style="font-size:12.5px; font-weight:600; color:var(--text-sub);">' +
                (n ? n + "장 만들 수 있어요" : "사진부터 담아 주세요") + '</div>';

        // 살아 있는 칸이 홀수면 마지막 하나를 한 줄로 편다
        var alive = [];
        for (var i = 0; i < grid.children.length; i++) {
            var c = grid.children[i];
            if (c.nodeType !== 1 || c.style.display === "none") continue;
            c.style.gridColumn = "";
            c.style.flexDirection = "column";
            c.style.gap = "";
            alive.push(c);
        }
        if (alive.length % 2 === 1) {
            var last = alive[alive.length - 1];
            last.style.gridColumn = "span 2";
            last.style.flexDirection = "row";
            last.style.justifyContent = "center";
            last.style.gap = "14px";
        }
    }

    /* ---------- 시작 ---------- */

    function boot() {
        mount();
        fixGrid();
        // 사진을 담거나 도감을 찍으면 홈도 같이 갱신되게
              // 30초마다 통째로 다시 그리면 스크롤·터치 중에 화면이 튄다.
        // 탭으로 돌아왔을 때와, 5분에 한 번만.
        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) { mount(); fixGrid(); }
        });
        setInterval(function () { mount(); fixGrid(); }, 5 * 60000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
})();