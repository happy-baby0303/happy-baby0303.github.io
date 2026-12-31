/* ============================================================
   배냇함 — 응급 처치 화면 (firstaid.js)   빌드 339

   육아정보 탭의 위급 칸 셋(열경련 · 등 두드리기 · 심폐소생술)과
   SOS 센터의 두 단계(아기가 계속 울어요 · 열이 나거나 아파요)를 그린다.
   script.js 에 있던 openEmergencyModal 은 여기로 옮겼다.

   왜 다시 썼나 (3주치 기록을 넣고 새벽 세 시처럼 눌러 보니)
     · 심폐소생술 · 기도폐쇄가 '1세 미만' 하나뿐이었다. 돌 지난 아이 부모가 누르면 맞지 않는 방법이 나왔다.
     · 영아 가슴압박이 '두 손가락' 이었다. 2025년 한국 심폐소생술 가이드라인(2026.1 발표)은
       구조자 수와 상관없이 '양손 감싼 두 엄지' 를 권한다. 기도폐쇄 가슴 밀어내기는 '한 손 손꿈치'.
     · 심폐소생술에 '30번 · 2번을 계속 되풀이' 와 숨 확인이 없었다. 셋을 하고 나면 그다음이 없었다.
     · 기도폐쇄에 '울거나 세게 기침하면 두드리지 않기' · '의식을 잃으면 심폐소생술' 이 없었다.
     · 열경련은 '경련 시작 시간을 재세요' 라고 써 놓고 시계가 없었다. 시간 재기는 이 앱이 제일 잘하는 일이다.
     · 우는 아기 체크리스트는 '마지막 수유 시간을 확인하세요' 라고 했다. 그 시간은 앱에 있다.
       그리고 달래기보다 병원이 먼저인 울음(초록 토 · 장중첩 · 3개월 미만 열)과 '흔들지 마세요' 가 없었다.
     · '119 전문의 상담' 이라고 했다. 119 구급상황관리센터는 간호사 · 1급 응급구조사가 받고, 필요하면 의사에게 잇는다.

   근거 (2026년 12월 확인)
     · 질병관리청 · 대한심폐소생협회 「2025년 한국 심폐소생술 가이드라인」 보도자료 (2026.1.29)
     · 미국심장협회 · 미국소아과학회 2025 지침 (영아 두 손가락 압박 삭제 · 가슴 밀어내기 한 손 손꿈치)
     · 질병관리청 국가건강정보포털 「소아 발열 대처법」 (2026.9.29 수정)
     · 영국 NHS — 아기가 심하게 아플 때 · 우는 아기 달래기 · 아이가 목에 걸렸을 때
     · MSD 매뉴얼 — 중첩(장중첩)
     · 소방청 — 119 구급상황관리센터 상담

   ⚠️ 진단하지 않는다. 할 일 · 하지 말 일 · 지금 119인지만 말한다.
   ⚠️ 플레이 앱에서는 playlite.js 가 openEmergencyModal · openSOSModal · showSosMedical 을 막는다.
      이 파일이 다시 덮어써도 막힌 채로 남는다 (playlite 가 setter 로 감싼다).

   index.html 에서 sosplus.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';
    if (window.__firstaid) return;
    window.__firstaid = true;

    var RED = "#D32F2F", GOLD = "#A07722", PURPLE = "#6A61CE", GREEN = "#1F9D6B", BLUE = "#4A6FA5";
    var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    var LIVE = "tosil_seizure_live", LOG = "tosil_seizure_log";

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
    function pad(n) { return String(n).padStart(2, "0"); }
    function hm(ms) { var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
    function babyName() { return get("tosil_babyName") || "우리 아기"; }

    function dur(ms) {
        var m = Math.max(0, Math.floor(ms / MIN));
        if (m < 1) return "1분이 안 됐어요";
        var h = Math.floor(m / 60), r = m % 60;
        return h ? h + "시간" + (r ? " " + r + "분" : "") : r + "분";
    }
    function mmss(ms) {
        var s = Math.max(0, Math.floor(ms / 1000));
        return Math.floor(s / 60) + ":" + pad(s % 60);
    }
    function longDur(ms) {
        var s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
        return m ? m + "분" + (r ? " " + r + "초" : "") : r + "초";
    }

    /* 태어난 날부터 센 날수 (응급 기준은 교정 나이가 아니라 태어난 날 그대로) */
    function ageDays() {
        var s = get("tosil_startDate");
        if (!s) return null;
        var t = new Date(s + "T00:00:00").getTime();
        if (isNaN(t)) return null;
        var d = Math.floor((Date.now() - t) / DAY);
        return d < 0 ? null : d;
    }
    function ageLine(days) {
        if (days === null) return "";
        return days < 62 ? "생후 " + days + "일" : "생후 " + Math.floor(days / 30.436875) + "개월";
    }

    /* ---------- 화면 조각 ---------- */

    function ico(id, size, color) {
        return '<svg class="bn-ico bn-in" width="' + (size || 17) + '" height="' + (size || 17) + '" aria-hidden="true"' +
            (color ? ' style="color:' + color + ';"' : '') + '><use href="#bn-' + id + '"/></svg>';
    }

    function head(title, sub, color, icon) {
        return '<div style="font-size:19px; font-weight:900; color:' + color + '; margin:10px 26px 6px; word-break:keep-all;">' +
                (icon ? ico(icon, 20, color) : '') + esc(title) + '</div>' +
            '<div style="font-size:13.5px; font-weight:700; color:var(--text-s); word-break:keep-all;">' + esc(sub) + '</div>';
    }

    function num(n) {
        return '<span style="display:inline-flex; align-items:center; justify-content:center; width:21px; height:21px; ' +
            'border-radius:50%; background:var(--text-m); color:var(--bg-card); font-size:11.5px; font-weight:900; ' +
            'margin-right:7px; vertical-align:1px;">' + n + '</span>';
    }

    /* 순서 칸 — tone: 'red' 면 하지 말 것 */
    function step(n, title, body, tone, accent) {
        var red = tone === "red";
        return '<div class="' + (red ? "box-tint-red" : "box-sub") + '" style="padding:15px 16px; border-radius:16px; ' +
                'border-left:4px solid ' + (red ? "var(--danger)" : (accent || GOLD)) + ';">' +
            '<div style="font-size:14.5px; font-weight:900; color:' + (red ? "var(--danger)" : "var(--text-m)") + '; ' +
                'margin-bottom:6px; word-break:keep-all;">' + (n ? num(n) : '') + title + '</div>' +
            '<div style="font-size:13.5px; color:' + (red ? "var(--danger)" : "var(--text-s)") + '; line-height:1.6; word-break:keep-all;">' + body + '</div>' +
        '</div>';
    }

    /* 상자 — 제목 + 줄 여럿 */
    function box(color, title, lines, extra) {
        return '<div style="background:' + color + '0F; border:1px solid ' + color + '40; border-radius:16px; padding:14px 16px;">' +
            '<div style="font-size:14px; font-weight:900; color:' + color + '; margin-bottom:4px; word-break:keep-all;">' + title + '</div>' +
            lines.map(function (t) {
                return '<div style="font-size:13px; font-weight:700; color:var(--text-m); line-height:1.6; margin-top:5px; ' +
                    'padding-left:10px; text-indent:-10px; word-break:keep-all;">· ' + t + '</div>';
            }).join("") + (extra || "") +
        '</div>';
    }

    function call119(label, sub, pulse) {
        return '<a href="tel:119" style="display:block; text-decoration:none; background:var(--danger); color:#FFF; ' +
                'padding:15px 12px; border-radius:14px; font-weight:900; font-size:15px; text-align:center; ' +
                'box-shadow:0 4px 12px rgba(240,68,82,0.25);' + (pulse ? ' animation:pulseSOS 1.5s infinite;' : '') + '">' +
                '<svg class="bn-ico bn-in" width="18" height="18" aria-hidden="true" style="color:#FFFFFF;"><use href="#bn-call"/></svg>' +
                esc(label || "119 전화걸기") +
                (sub ? '<div style="font-size:12px; font-weight:700; margin-top:5px; opacity:0.95;">' + esc(sub) + '</div>' : '') +
            '</a>';
    }

    function softBtn(label, onclick, href, color) {
        var css = "flex:1; display:block; text-align:center; text-decoration:none; padding:13px 8px; border-radius:12px; " +
                  "background:var(--bg-sub); color:" + (color || "var(--text-m)") + "; font-size:12.5px; font-weight:900; cursor:pointer; word-break:keep-all;";
        return href
            ? '<a href="' + href + '"' + (/^tel:/.test(href) ? '' : ' target="_blank" rel="noopener"') + ' style="' + css + '">' + label + '</a>'
            : '<div onclick="' + onclick + '" style="' + css + '">' + label + '</div>';
    }

    function video(q, label) {
        return '<a href="https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '" target="_blank" rel="noopener" ' +
            'style="display:flex; align-items:center; justify-content:center; gap:8px; background:#4A413C; color:#FFF; padding:14px; ' +
            'border-radius:12px; font-weight:900; font-size:14px; text-decoration:none;">' +
            '<svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.8 L12 7 L3.5 12.2 Z" fill="currentColor"/></svg> ' +
            esc(label) + '</a>';
    }

    function note(t) {
        return '<div style="font-size:11px; font-weight:600; color:var(--text-sub); line-height:1.65; word-break:keep-all;">' + t + '</div>';
    }

    /* ==========================================================
       1. 돌 전 아기 / 돌 지난 아이 — 방법이 다르다
       ========================================================== */

    var who = null;          // 이번에 고른 쪽 (화면을 닫으면 아기 나이로 다시)

    function defaultWho() {
        var d = ageDays();
        return d !== null && d >= 365 ? "child" : "infant";
    }

    function whoChips(type) {
        var d = ageDays(), cur = who || defaultWho();
        var chip = function (k, label) {
            var on = cur === k;
            return '<div onclick="window.FirstAid.pick(\'' + type + '\', \'' + k + '\')" role="button" ' +
                'style="flex:1; text-align:center; padding:11px 6px; border-radius:10px; cursor:pointer; font-size:13.5px; font-weight:900; ' +
                (on ? 'background:var(--bg-card); color:var(--text-m); box-shadow:0 1px 4px rgba(0,0,0,0.10);'
                    : 'background:transparent; color:var(--text-sub);') + '">' + label + '</div>';
        };
        return '<div style="display:flex; gap:4px; background:var(--bg-sub); padding:4px; border-radius:13px;">' +
                chip("infant", "돌 전 아기") + chip("child", "돌 지난 아이") +
            '</div>' +
            (d !== null
                ? '<div style="text-align:center; font-size:11.5px; font-weight:700; color:var(--text-sub); margin-top:-4px;">' +
                    esc(babyName()) + ' · ' + esc(ageLine(d)) + (cur === defaultWho() ? '' : ' · 다른 아이 기준으로 보고 있어요') + '</div>'
                : '');
    }

    /* ==========================================================
       2. 목에 걸렸어요 (기도폐쇄)
          질병관리청 2025 가이드라인 — 영아: 등 5 · 가슴 밀어내기 5(한 손 손꿈치) 번갈아, 복부 X
                                        1세 이상: 등 5, 안 되면 복부 밀어내기(하임리히) 5
       ========================================================== */

    function chokeHTML() {
        var kid = (who || defaultWho()) === "child";
        var top = call119("119를 걸고 스피커폰으로 켜 둔 채 바로 시작하세요", "전화로 방법을 불러 줘요", true);

        var first = box(BLUE, "먼저 보세요", [
            "<b>세게 기침하거나 울 수 있으면</b> 두드리지 말고 기침하게 두면서 지켜보세요. 기침이 걸린 것을 밀어내요.",
            "<b>소리를 못 내거나, 기침이 소리 없이 약해지거나, 입술이 파래지면</b> 바로 아래를 시작해요."
        ]);

        var steps = kid
            ? step(1, "등 두드리기 5번",
                  "아이 옆이나 뒤에서 한 손으로 가슴을 받쳐 몸을 <b>앞으로 숙이게</b> 하고, " +
                  "<b>손꿈치</b>(손바닥과 손목 사이 불룩한 곳)로 <b>날개뼈 사이</b>를 세게 5번 쳐요.", "", PURPLE) +
              step(2, "안 나오면 배 밀어 올리기 5번 (하임리히)",
                  "아이 뒤에서 무릎을 꿇거나 서서 허리를 감싸 안아요. 한 손 주먹을 <b>배꼽과 명치 사이</b>에 대고 " +
                  "다른 손으로 감싸, <b>안쪽 위로</b> 세게 5번 당겨 올려요.", "", PURPLE) +
              step(3, "나올 때까지 번갈아",
                  "등 5번 → 배 5번을 걸린 것이 나오거나 아이가 숨 쉬고 울 때까지 되풀이해요. " +
                  "입 안에 <b>보이는 것만</b> 꺼내고, 손가락으로 더듬어 찾지 마세요. 더 깊이 밀려 들어가요.", "", PURPLE)
            : step(1, "등 두드리기 5번",
                  "아기를 팔뚝 위에 <b>엎드리게</b> 올리고, 손으로 <b>턱을 받쳐</b>(목은 누르지 않게) " +
                  "<b>머리가 가슴보다 낮게</b> 해요. 팔을 허벅지에 걸쳐 받치고 <b>손꿈치</b>(손바닥과 손목 사이 불룩한 곳)로 " +
                  "<b>날개뼈 사이</b>를 세게 5번 쳐요.", "", PURPLE) +
              step(2, "가슴 밀어내기 5번",
                  "머리를 받친 채 뒤집어 <b>하늘을 보게</b> 하고, 머리는 계속 낮게. " +
                  "젖꼭지를 이은 선 <b>바로 아래</b> 가슴 한가운데를 <b>한 손 손꿈치</b>로 5번 세게 눌러요.", "", PURPLE) +
              step(3, "나올 때까지 번갈아",
                  "등 5번 → 가슴 5번을 걸린 것이 나오거나 아기가 울고 숨 쉴 때까지 되풀이해요. " +
                  "입 안에 <b>보이는 것만</b> 꺼내고, 손가락으로 더듬어 찾지 마세요. 더 깊이 밀려 들어가요.", "", PURPLE);

        var after = box(BLUE, "알아 둘 것", kid
            ? ["나온 뒤에도 <b>진료를 받으세요</b>. 조각이 남았거나, 배를 밀어 올리다 다쳤을 수 있어요."]
            : ["<b>돌 전 아기는 배를 밀어 올리지 않아요.</b> 배 속 장기를 다칠 수 있어요.",
               "나온 뒤에도 <b>진료를 받으세요</b>. 조각이 남았거나 다쳤을 수 있어요."]);
        var stop = box(RED, "축 늘어지고 반응이 없으면", [
            "바로 <b>심폐소생술</b>로 바꿔요. 119가 올 때까지 멈추지 마세요."
        ],
            '<div onclick="window.openEmergencyModal(\'cpr\')" style="margin-top:10px; text-align:center; padding:12px; border-radius:11px; ' +
                'background:var(--bg-card); border:1px solid ' + RED + '40; color:' + RED + '; font-size:13.5px; font-weight:900; cursor:pointer;">' +
                ico("heart", 16, RED) + '심폐소생술 보기</div>');

        return top + whoChips("heimlich") + first + steps + stop + after +
            video(kid ? "소아 기도폐쇄 하임리히 소방청" : "영아 기도폐쇄 응급처치 소방청", "1분 영상으로 자세 보기") +
            note("2025년 한국 심폐소생술 가이드라인(질병관리청 · 대한심폐소생협회)을 따랐어요. 영상은 소방청 이름으로 찾아 드려요.");
    }

    /* ==========================================================
       3. 숨을 안 쉬어요 (심폐소생술)
          영아: 양손 감싼 두 엄지 (2025 한국 가이드라인 — 두 손가락은 빠졌다), 가슴 두께 1/3 · 약 4cm
          소아: 가슴뼈 아래쪽 절반, 한 손(또는 두 손) 손꿈치, 1/3 · 4~5cm. 둘 다 분당 100~120회, 30:2
       ========================================================== */

    function cprHTML() {
        var kid = (who || defaultWho()) === "child";
        var top = call119("119를 걸고 스피커폰으로 켜 두세요", "자동심장충격기(AED)도 찾아 달라고 하세요", true);

        var press = kid
            ? step(3, "가슴압박 30번",
                  "가슴 한가운데(<b>가슴뼈 아래쪽 절반</b>)에 <b>한 손 손꿈치</b>를 대요. 아이가 크면 두 손을 겹쳐요. " +
                  "가슴 두께의 <b>1/3(4~5cm)</b>이 눌리게, <b>1초에 2번</b> 빠르기로. 누른 뒤엔 가슴이 다 올라오게 해요.", "", GREEN)
            : step(3, "가슴압박 30번",
                  "<b>양손으로 가슴을 감싸고</b>, 두 엄지를 젖꼭지를 이은 선 <b>바로 아래</b> 가슴뼈 위에 나란히 대요. " +
                  "가슴 두께의 <b>1/3(약 4cm)</b>이 눌리게, <b>1초에 2번</b> 빠르기로. 누른 뒤엔 가슴이 다 올라오게 해요." +
                  '<div style="font-size:12.5px; margin-top:6px; color:var(--text-sub);">손으로 감싸기 어려우면 한 손 손꿈치로 눌러요.</div>', "", GREEN);

        var breath = kid
            ? step(4, "숨 불어넣기 2번",
                  "머리를 젖히고 턱을 들어 올린 채, <b>코를 막고</b> 아이 입에 내 입을 대고 가슴이 올라올 만큼 <b>1초씩 2번</b>.", "", GREEN)
            : step(4, "숨 불어넣기 2번",
                  "머리를 살짝 젖히고 턱을 들어, 아기 <b>입과 코를 내 입으로 한 번에</b> 덮고 가슴이 살짝 올라올 만큼 <b>1초씩 2번</b>.", "", GREEN);

        return top + whoChips("cpr") +
            step(1, "반응 보기",
                 (kid ? "어깨를 두드리며 이름을 불러요." : "<b>발바닥</b>을 두드리며 이름을 불러요.") +
                 " 반응이 없으면 큰 소리로 도움을 청하고, 단단하고 평평한 바닥에 똑바로 눕혀요.", "", GREEN) +
            step(2, "숨 보기 (10초 안에)",
                 "가슴이 오르내리는지 봐요. <b>숨을 안 쉬거나 헐떡이기만 하면</b> 바로 가슴압박을 시작해요.", "", GREEN) +
            press + breath +
            step(5, "30번 · 2번을 계속",
                 "119가 오거나 " + (kid ? "아이" : "아기") + "가 움직이고 숨 쉴 때까지 <b>멈추지 마세요</b>. " +
                 "숨 불어넣기가 어렵거나 자신 없으면 <b>가슴압박만</b> 쉬지 않고 계속해도 돼요. " +
                 "자동심장충격기가 오면 전원을 켜고 음성 안내대로 하세요.", "", GREEN) +
            video(kid ? "소아 심폐소생술 소방청" : "영아 심폐소생술 소방청", "1분 영상으로 자세 보기") +
            note("2025년 한국 심폐소생술 가이드라인(질병관리청 · 대한심폐소생협회)을 따랐어요. 돌 전 아기는 이번 개정부터 두 손가락 대신 양손으로 감싸 두 엄지로 눌러요.");
    }

    /* ==========================================================
       4. 경련할 때 — 시간 재기
          질병관리청 「소아 발열 대처법」: 옆으로 눕히기 · 입에 아무것도 넣지 않기 · 옷 풀기 · 시간 재기 · 동영상
            119 — 5분 이상 / 멈춘 뒤 의식이 안 돌아옴 / 숨 멈춤 · 입술 푸름 / 멈췄다 다시
            처음이면 멈췄어도 진료. 대부분 5분 안에 저절로 멈추고 후유증을 남기지 않는다
       ========================================================== */

    function liveAt() { var v = Number(get(LIVE)); return v > 0 && Date.now() - v < 2 * HOUR ? v : 0; }
    function logs() {
        try {
            var l = JSON.parse(get(LOG)) || [];
            return (Array.isArray(l) ? l : []).filter(function (x) { return x && x.s && x.e && Date.now() - x.e < 7 * DAY; });
        } catch (e) { return []; }
    }
    window.seizureLog = logs;
    window.seizureLive = liveAt;

    function timerHTML() {
        var at = liveAt(), now = Date.now();
        if (at) {
            var el = now - at, over = el >= 5 * MIN;
            var pct = Math.min(100, el / (5 * MIN) * 100);
            return '<div style="background:' + (over ? RED : GOLD) + '12; border:1.5px solid ' + (over ? RED : GOLD) + '55; ' +
                    'border-radius:16px; padding:16px; text-align:center;">' +
                '<div style="font-size:12px; font-weight:800; color:var(--text-sub);">' + hm(at) + '에 시작 · 경련</div>' +
                '<div style="font-size:40px; font-weight:900; letter-spacing:1px; color:' + (over ? RED : GOLD) + '; margin:4px 0 8px; ' +
                    'font-variant-numeric:tabular-nums;">' + mmss(el) + '</div>' +
                '<div style="height:6px; border-radius:3px; background:var(--bg-sub); overflow:hidden;">' +
                    '<div style="height:100%; width:' + pct.toFixed(1) + '%; background:' + (over ? RED : GOLD) + ';"></div></div>' +
                '<div style="font-size:12px; font-weight:800; color:' + (over ? RED : "var(--text-sub)") + '; margin-top:6px;">' +
                    (over ? '5분이 넘었어요. 지금 119에 전화하세요' : '5분이 넘으면 바로 119예요') + '</div>' +
                (over ? '<div style="margin-top:10px;">' + call119("지금 119 전화걸기", "", true) + '</div>' : '') +
                '<div style="display:flex; gap:8px; margin-top:12px;">' +
                    '<div onclick="window.FirstAid.stop()" style="flex:1.4; display:flex; align-items:center; justify-content:center; padding:14px 8px; ' +
                        'border-radius:12px; background:var(--text-m); color:var(--bg-card); font-size:14.5px; font-weight:900; cursor:pointer;">멈췄어요</div>' +
                    '<div onclick="window.FirstAid.earlier()" style="flex:1; display:flex; align-items:center; justify-content:center; padding:10px 6px; ' +
                        'border-radius:12px; background:var(--bg-card); border:1px solid var(--border); color:var(--text-s); font-size:12.5px; ' +
                        'font-weight:800; cursor:pointer; word-break:keep-all; line-height:1.35;">1분 전부터 했어요</div>' +
                '</div>' +
            '</div>';
        }
        var last = logs()[0];
        var lastLine = (last && now - last.e < 3 * HOUR)
            ? '<div style="background:var(--bg-sub); border-radius:14px; padding:13px 15px; margin-bottom:8px; text-align:center;">' +
                '<div style="font-size:14px; font-weight:900; color:var(--text-m);">' + hm(last.s) + '부터 ' + longDur(last.e - last.s) + ' 동안 했어요</div>' +
                '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-top:3px; word-break:keep-all;">' +
                    '병원에서 이 시간을 그대로 말해 주세요. 119에 읽어줄 카드에도 적었어요.</div>' +
              '</div>'
            : '';
        return lastLine +
            '<div onclick="window.FirstAid.start()" role="button" style="background:' + GOLD + '; color:#FFF; border-radius:16px; ' +
                'padding:17px 14px; text-align:center; cursor:pointer; box-shadow:0 4px 12px rgba(160,119,34,0.25);">' +
                '<div style="font-size:16px; font-weight:900;">' + (lastLine ? '다시 경련해요 · 시간 재기' : '경련 시작 · 시간 재기') + '</div>' +
                '<div style="font-size:12px; font-weight:700; opacity:0.92; margin-top:4px;">' +
                    (lastLine ? '멈췄다가 다시 시작하면 바로 119예요' : '누르면 여기서 시간을 세요. 5분이 넘으면 알려 드려요') + '</div>' +
            '</div>';
    }

    function seizureHTML() {
        var d = ageDays();
        var young = d !== null && d < 183;
        return '<div id="fa-timer">' + timerHTML() + '</div>' +
            step(1, "바닥에 옆으로 눕히기",
                 "평평한 바닥에 <b>옆으로</b> 눕혀 침이나 토한 것이 기도로 넘어가지 않게 해요. 주변의 딱딱하거나 뾰족한 것은 치워요.") +
            step(2, "입에는 아무것도 넣지 않기",
                 "손가락 · 수건 · 숟가락을 넣지 마세요. 혀를 깨물거나 삼키는 일은 일어나지 않아요. " +
                 "경련하는 동안 <b>해열제나 물도 먹이지 않아요.</b>", "red") +
            step(3, "옷을 풀고, 붙잡지 않기",
                 "목 둘레 단추나 조이는 옷을 풀어 숨을 편하게 해 주세요. 몸을 붙잡거나 주무르거나 손을 따도 경련은 멈추지 않아요.") +
            step(4, "어른이 둘이면 동영상",
                 "한 사람은 시간을 보고, 한 사람은 경련하는 모습을 찍어 두세요. 진료 때 큰 도움이 돼요.") +
            box(RED, "바로 119", [
                "경련이 <b>5분 넘게</b> 이어질 때",
                "멈췄는데 <b>의식이 잘 돌아오지 않을 때</b>",
                "<b>숨을 멈추거나</b> 입술이 푸르스름해질 때",
                "멈췄다가 <b>다시 경련할 때</b>"
            ].concat(young ? ["6개월 전 아기의 경련은 열성 경련이 아닐 수 있어요. 멈췄어도 <b>바로 진료</b>를 받으세요."] : [])) +
            box(GREEN, "멈춘 뒤", [
                "대부분 <b>5분 안에 저절로 멈추고</b> 후유증을 남기지 않아요.",
                "옆으로 눕힌 채 숨을 잘 쉬는지 보고, 깰 때까지 곁에 있어 주세요. 한동안 졸려 하는 건 흔해요.",
                "<b>처음 한 경련</b>이면 멈췄어도 진료를 받으세요.",
                "목이 뻣뻣하거나 계속 토하고 처지면 <b>바로 응급실</b>이에요."
            ]) +
            call119("119 전화걸기") +
            note("질병관리청 국가건강정보포털 「소아 발열 대처법」(2026년 9월)을 따랐어요. 열성 경련은 보통 생후 6개월~만 5세에 생겨요.");
    }

    var tick = null;
    function startTick() {
        if (tick) return;
        tick = setInterval(function () {
            var el = document.getElementById("fa-timer");
            var m = document.getElementById("emergency-modal");
            if (!el || !m || m.style.display === "none") { clearInterval(tick); tick = null; return; }
            if (liveAt()) el.innerHTML = timerHTML();
        }, 1000);
    }

    /* ==========================================================
       5. 모달 열기 (script.js 에 있던 것을 옮겼다)
       ========================================================== */

    var HEADS = {
        seizure:  ["경련할 때 · 열경련", "열이 나면서 눈이 돌아가고 몸이 굳거나 떨 때", GOLD, "thermo"],
        heimlich: ["목에 뭔가 걸렸어요", "숨을 못 쉬거나 소리를 못 낼 때", PURPLE, "hand"],
        cpr:      ["숨을 안 쉬어요", "반응이 없고, 숨을 안 쉬거나 헐떡이기만 할 때", GREEN, "heart"]
    };

    function paint(type) {
        var header = document.getElementById("em-header");
        var content = document.getElementById("em-content");
        var modal = document.getElementById("emergency-modal");
        if (!header || !content || !modal || !HEADS[type]) return;
        var h = HEADS[type];
        header.innerHTML = head(h[0], h[1], h[2], h[3]);
        content.innerHTML = type === "seizure" ? seizureHTML() : type === "heimlich" ? chokeHTML() : cprHTML();
        modal.style.display = "flex";
        var box = modal.querySelector(".box-main");
        if (box) box.scrollTop = 0;
        if (type === "seizure") startTick();
    }

    window.openEmergencyModal = function (type) {
        who = null;                                   // 열 때마다 아기 나이로
        var sos = document.getElementById("sos-modal");
        if (sos && sos.style.display !== "none" && typeof window.closeSOSForce === "function") window.closeSOSForce();
        paint(type);
    };

    window.FirstAid = {
        pick: function (type, k) { who = k; paint(type); },
        start: function () {
            set(LIVE, String(Date.now()));
            if (typeof window.showToast === "function") window.showToast("시작한 시각을 적었어요. 아이 곁에 계세요");
            paint("seizure");
        },
        earlier: function () {
            var at = liveAt();
            if (!at) return;
            set(LIVE, String(at - MIN));
            var el = document.getElementById("fa-timer");
            if (el) el.innerHTML = timerHTML();
        },
        stop: function () {
            var at = liveAt();
            if (!at) return;
            var l = logs();
            l.unshift({ s: at, e: Date.now() });
            set(LOG, JSON.stringify(l.slice(0, 5)));
            set(LIVE, null);
            paint("seizure");
            if (typeof window.refresh119 === "function") setTimeout(window.refresh119, 50);
        }
    };

    /* ==========================================================
       6. SOS 센터 — 아기가 계속 울어요
          '마지막 수유 시간을 확인하세요' 대신 그 시간을 보여 준다.
          기록이 없는 집은 무엇을 볼지만 말한다 (지어내지 않는다).
       ========================================================== */

    function trackerRecs() {
        try { var l = JSON.parse(get("tosil_tracker_records")) || []; return Array.isArray(l) ? l : []; } catch (e) { return []; }
    }

    function median(a) {
        var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
        return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
    }

    /* 모유 · 분유 · 유축 수유 (이유식 빼고) — 마지막 것과, 낮에 보통 몇 시간 간격이었는지 */
    function feedInfo(now) {
        var list = trackerRecs().filter(function (r) {
            return r && r.type === "feed" && r.subType !== "이유식" && Number(r.timestamp) > 0 && Number(r.timestamp) <= now;
        }).sort(function (a, b) { return Number(a.timestamp) - Number(b.timestamp); });
        if (!list.length) return null;
        var last = list[list.length - 1], gaps = [];
        for (var i = 1; i < list.length; i++) {
            var a = Number(list[i - 1].timestamp), b = Number(list[i].timestamp), h = new Date(a).getHours();
            if (a < now - 7 * DAY || h < 6 || h >= 21) continue;
            var g = b - a;
            if (g >= 45 * MIN && g <= 6 * HOUR) gaps.push(g);
        }
        var what = last.subType === "모유"
            ? "모유" + (Number(last.amount) ? " " + Number(last.amount) + "분" : "")
            : (last.subType || "수유") + (Number(last.amount) ? " " + Number(last.amount) + "ml" : "");
        return { at: Number(last.timestamp), what: what, gap: gaps.length >= 5 ? median(gaps) : null };
    }

    function lastOf(type, now) {
        var best = null;
        trackerRecs().forEach(function (r) {
            var t = Number(r && r.timestamp);
            if (!r || r.type !== type || !t || t > now) return;
            if (!best || t > Number(best.timestamp)) best = r;
        });
        return best;
    }

    function lastTemp(now, within) {
        var best = null;
        try {
            (JSON.parse(get("tosil_fever_records")) || []).forEach(function (r) {
                var t = Number(r && r.timestamp), v = Number(r && r.temp);
                if (!t || !v || t > now || now - t > within) return;
                if (!best || t > best.t) best = { t: t, v: v };
            });
        } catch (e) {}
        return best;
    }

    function lastPill(now, within) {
        var best = null;
        try {
            (JSON.parse(get("tosil_fever_records")) || []).forEach(function (r) {
                var t = Number(r && r.timestamp);
                if (!t || t > now || now - t > within || (r.type !== "red" && r.type !== "blue")) return;
                if (!best || t > best.t) best = { t: t, type: r.type };
            });
        } catch (e) {}
        return best;
    }

    /* 기록 한 줄 — 아이콘 · 제목 · 설명 · 딱지 */
    function rec(icon, title, sub, chip, chipColor) {
        return '<div style="display:flex; align-items:flex-start; gap:11px; padding:12px 0;">' +
            '<div style="flex-shrink:0; padding-top:1px;">' + ico(icon, 20) + '</div>' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:14px; font-weight:900; color:var(--text-m); word-break:keep-all;">' + title + '</div>' +
                (sub ? '<div style="font-size:12px; font-weight:700; color:var(--text-sub); margin-top:2px; line-height:1.5; word-break:keep-all;">' + sub + '</div>' : '') +
            '</div>' +
            (chip ? '<div style="flex-shrink:0; font-size:11.5px; font-weight:900; color:' + chipColor + '; background:' + chipColor + '14; ' +
                'padding:5px 8px; border-radius:8px; white-space:nowrap; margin-top:1px;">' + chip + '</div>' : '') +
        '</div>';
    }

    function rows(list) {
        return '<div style="background:var(--bg-card); border:1px solid var(--border); border-radius:16px; padding:0 15px;">' +
            list.join('<div style="height:1px; background:var(--border);"></div>') + '</div>';
    }

    /* 기록으로 본 네 줄 — 기록이 없는 칸은 무엇을 볼지만 말한다. 넷 다 없으면 cryHTML 이 '차례로 떠올려 보세요' 로 */
    function cryRows(now) {
        var out = [], d = ageDays(), data = 0;
        var hint = function (icon, title, sub) { out.push(rec(icon, title, sub, "", "")); };

        var f = feedInfo(now);
        if (f && now - f.at < 12 * HOUR) {
            data++;
            var e = now - f.at, chip = "", col = GOLD, sub = esc(f.what) + " · " + hm(f.at);
            if (e < 30 * MIN) { chip = "방금 먹었어요"; col = "#7A6F68"; sub += " · 트림이 덜 나왔는지 먼저 보세요"; }
            else if (f.gap && e >= f.gap - 15 * MIN) { chip = "먹을 때예요"; }
            if (f.gap) sub += "<br>요즘 낮에는 보통 " + dur(Math.round(f.gap / (10 * MIN)) * 10 * MIN) + " 간격으로 먹었어요";
            out.push(rec("bottle", "마지막 수유 · " + dur(e) + " 전", sub, chip, col));
        } else hint("bottle", "수유 · 최근 기록이 없어요", "마지막으로 먹은 지 얼마나 됐는지 떠올려 보세요");

        if (get("tosil_sleep_start")) {
            data++;
            out.push(rec("moon", "잠 기록이 켜져 있어요", "자다가 깨서 우는 거라면 잠 기록을 끄고 달래 주세요", "", ""));
        } else {
            var g = typeof window.sleepyGuess === "function" ? window.sleepyGuess(now) : null;
            var s = lastOf("sleep", now);
            var end = s ? (Number(s.endTs) || (Number(s.amount) > 0 ? Number(s.timestamp) + Number(s.amount) * MIN : 0)) : 0;
            if (g) {
                data++;
                var gs = g.state === "now" ? ["졸릴 때예요", GOLD] : g.state === "late" ? ["졸릴 때가 지났어요", GOLD] : ["", ""];
                out.push(rec(g.night ? "moon" : "sun", "깬 지 " + dur(now - g.wake), esc(g.sub), gs[0], gs[1]));
            } else if (end && end <= now && now - end < 8 * HOUR) {
                data++;
                out.push(rec("sun", "깬 지 " + dur(now - end), hm(end) + "에 깼어요", "", ""));
            } else hint("sun", "잠 · 최근 기록이 없어요", "깬 지 오래됐으면 졸려서 우는 일이 많아요");
        }

        var dp = lastOf("diaper", now);
        if (dp && now - Number(dp.timestamp) < 12 * HOUR) {
            data++;
            var de = now - Number(dp.timestamp);
            out.push(rec("diaper", "마지막 기저귀 · " + dur(de) + " 전", esc(dp.subType || "") + " · " + hm(Number(dp.timestamp)),
                de >= 150 * MIN ? "볼 때예요" : "", GOLD));
        } else hint("diaper", "기저귀 · 최근 기록이 없어요", "젖었거나 변을 봤는지 보세요");

        var t = lastTemp(now, 6 * HOUR);
        if (t) {
            data++;
            var hot = t.v >= 38;
            out.push(rec("thermo", "체온 " + t.v.toFixed(1) + "도 · " + dur(now - t.t) + " 전",
                hot && d !== null && d < 91 ? "<b style=\"color:" + RED + ";\">3개월 미만은 38.0℃만 넘어도 바로 응급실이에요</b>" : hm(t.t) + "에 쟀어요",
                hot ? (d !== null && d < 91 ? "바로 응급실" : "열이 있어요") : "", RED));
        } else {
            out.push(rec("thermo", "체온 · 최근 기록이 없어요",
                d !== null && d < 91 ? "이마나 목이 뜨거우면 재 보세요. <b>3개월 미만은 38.0℃만 넘어도 바로 응급실</b>이에요" : "이마나 목이 뜨거우면 한 번 재 보세요", "", ""));
        }
        out.data = data;
        return out;
    }

    function cryHTML() {
        var now = Date.now(), list = cryRows(now);
        var hasData = list.data > 0;
        var rowsHTML = hasData
            ? rows(list)
            : box(BLUE, "차례로 떠올려 보세요", [
                "마지막으로 먹은 지 얼마나 됐는지",
                "기저귀를 언제 갈았는지",
                "깬 지 얼마나 됐는지 (졸려서 우는 일이 많아요)",
                "몸이 뜨거운지 — 뜨거우면 체온을 재 보세요"
            ]);

        return '<div style="text-align:center; margin-bottom:16px;">' +
                '<div style="font-size:18px; font-weight:900; color:var(--text-m);">아기가 계속 울어요</div>' +
                '<div style="font-size:12.5px; font-weight:700; color:var(--text-sub); margin-top:4px; word-break:keep-all;">' +
                    (hasData ? '기록으로 먼저 보고, 손으로 확인해 보세요' : '하나씩 확인해 보세요') + '</div>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:10px;">' +
                (hasData ? '<div style="font-size:12px; font-weight:900; color:var(--text-sub); padding:0 2px;">기록으로 보면</div>' : '') +
                rowsHTML +
                box(BLUE, "손으로 확인할 것", [
                    "뒷목 · 등이 땀에 젖었으면 더운 거예요. 한 겹 벗겨 주세요.",
                    "머리카락이나 실이 <b>손가락 · 발가락에 감기지</b> 않았는지 — 감겨서 빨갛게 부었으면 바로 진료예요.",
                    "옷 라벨이나 기저귀 밴드가 살을 파고들지 않았는지."
                ]) +
                box(RED, "이럴 땐 달래기보다 진료", [
                    "울음이 평소와 다르게 <b>약하거나, 날카롭고 높게</b> 계속될 때 · 무엇을 해도 <b>전혀 그치지 않을</b> 때",
                    "<b>초록색으로 토할</b> 때",
                    "15~20분쯤 자지러지게 울며 토하다가 멀쩡해지기를 <b>되풀이</b>할 때, 피와 점액이 섞인 변 — 장이 겹쳐 들어가는 장중첩일 수 있어요 (주로 6개월~3세)",
                    "<b>3개월 미만</b>인데 38.0℃ 이상일 때",
                    "축 처지거나 잘 깨지 않을 때, 숨쉬기 힘들어할 때는 <b>119</b>"
                ], '<div style="display:flex; gap:8px; margin-top:12px;">' +
                        softBtn(ico("call", 15, RED) + "119 전화", "", "tel:119", RED) +
                        (typeof window.open119Card === "function" ? softBtn("119에 읽어줄 카드", "window.closeSOSForce(); window.open119Card();", "", RED) : "") +
                   '</div>') +
                box(GREEN, "달래 볼 것", [
                    "안고 천천히 걷거나 부드럽게 어르기",
                    "'쉬—' 소리나 백색소음, 쪽쪽이",
                    "불을 줄인 조용한 방으로 옮기기",
                    "다 해 봐도 안 되는 날도 있어요. 아기가 잘못된 게 아니에요."
                ]) +
                box(PURPLE, "너무 힘들 때", [
                    "<b>아기를 절대 흔들지 마세요.</b> 몇 초만 세게 흔들어도 뇌를 다칠 수 있어요.",
                    "한계가 오면 아기를 <b>아기 침대에 등을 대고 눕히고</b> 다른 방에서 5~10분 숨을 고르세요. 그동안 우는 건 아기를 해치지 않아요.",
                    "짝꿍이나 가족에게 바로 교대를 부탁하세요."
                ]) +
                note("영국 NHS · 미국 주 보건부 '흔들린 아기 증후군' 안내 · MSD 매뉴얼 · 질병관리청 「소아 발열 대처법」을 따랐어요. 기록은 이 폰과 짝꿍 폰에 적힌 것만 봐요.") +
                '<button class="btn-main" onclick="window.closeSOSForce()" style="width:100%; background:var(--primary) !important; color:#FFF !important; ' +
                    'padding:16px; border-radius:14px; font-size:15px; font-weight:900; border:none; margin-top:2px;">닫기</button>' +
            '</div>';
    }

    /* ==========================================================
       7. SOS 센터 — 열이 나거나 아파요
          질병관리청 「소아 발열 대처법」: 3개월 미만 38℃ 즉시 응급실 · 3~6개월 39℃ 진료 · 숫자보다 상태
       ========================================================== */

    function medHTML() {
        var now = Date.now(), d = ageDays();
        var adv = typeof window.feverAdvice === "function" ? window.feverAdvice(d) : null;
        var t = lastTemp(now, 24 * HOUR), p = lastPill(now, 24 * HOUR);
        var pill = function (k) { return k === "red" ? "아세트아미노펜(빨강)" : "이부프로펜 계열(파랑)"; };

        var nowList = [];
        if (t) nowList.push(rec("thermo", "체온 " + t.v.toFixed(1) + "도 · " + dur(now - t.t) + " 전", hm(t.t) + "에 쟀어요", t.v >= 38 ? "열이 있어요" : "", RED));
        if (p) nowList.push(rec("pill", "마지막 해열제 · " + dur(now - p.t) + " 전", pill(p.type) + " · " + hm(p.t), "", ""));
        var nowBox = nowList.length ? rows(nowList) : "";

        var advBox = adv
            ? '<div style="background:' + adv.color + '0F; border:1px solid ' + adv.color + '40; border-radius:16px; padding:14px 16px;">' +
                '<div style="font-size:11px; font-weight:900; color:' + adv.color + '; letter-spacing:1px;">' + esc(babyName()) + ' 기준 · ' + esc(adv.age) + '</div>' +
                '<div style="font-size:14px; font-weight:900; color:var(--text-m); margin-top:5px; line-height:1.55; word-break:keep-all;">' + esc(adv.head) + '</div>' +
                '<div style="font-size:12.5px; font-weight:700; color:var(--text-s); margin-top:4px; line-height:1.6; word-break:keep-all;">' + esc(adv.body) + '</div>' +
              '</div>'
            : "";

        return '<div style="text-align:center; margin-bottom:16px;">' +
                '<div style="font-size:18px; font-weight:900; color:var(--text-m);">열이 나거나 아파요</div>' +
                '<div style="font-size:12.5px; font-weight:700; color:var(--text-sub); margin-top:4px;">지금 병원에 가야 하는지부터 봐요</div>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:10px;">' +
                nowBox + advBox +
                box(RED, "바로 응급실 · 119", [
                    "<b>축 처지거나</b> 깨워도 잘 안 깰 때",
                    "숨이 매우 빠를 때(돌 전 아기는 <b>1분에 60번 넘게</b>), 숨 쉴 때 갈비뼈 사이가 쑥쑥 들어갈 때",
                    "눌러도 사라지지 않는 <b>점 모양 발진</b>",
                    "경련이 <b>5분 넘게</b> 이어질 때"
                ]) +
                box(GOLD, "오늘 안에 진료", [
                    "열이 <b>5일 넘게</b> 이어질 때",
                    "기저귀가 <b>6시간 넘게</b> 젖지 않을 때",
                    "생후 3~6개월인데 <b>39℃ 이상</b>일 때",
                    "해열제를 먹여도 계속 힘들어할 때"
                ]) +
                box(BLUE, "집에서는", [
                    "해열제는 열을 0으로 만드는 약이 아니라 <b>힘들 때 편하게 해 주는 약</b>이에요. 몸무게에 맞춰 주세요.",
                    "6개월 전 아기는 물 대신 <b>모유 · 분유를 자주</b> 주세요.",
                    "미온수 마사지와 두 가지 해열제를 번갈아 먹이는 건 <b>보통 권하지 않아요.</b>"
                ]) +
                call119("119 전화 · 상담도 돼요", "간호사 · 1급 응급구조사가 24시간 받고, 필요하면 의사와 이어 줘요") +
                '<div style="display:flex; gap:8px;">' +
                    (typeof window.open119Card === "function" ? softBtn("119에 읽어줄 카드", "window.closeSOSForce(); window.open119Card();", "", RED) : "") +
                    softBtn("해열제 시각 보기", "window.closeSOSForce(); window.switchTab && window.switchTab('toolbox', document.getElementById('nav-toolbox')); setTimeout(function(){ window.switchTool && window.switchTool('fever'); }, 80);", "") +
                '</div>' +
                '<div style="display:flex; gap:8px;">' +
                    softBtn("문 연 소아과 (달빛어린이병원)", "", "https://www.e-gen.or.kr/moonlight/main.do", GOLD) +
                    softBtn("휴일 · 심야 약국", "", "https://www.pharm114.or.kr/", GREEN) +
                '</div>' +
                note("질병관리청 국가건강정보포털 「소아 발열 대처법」(2026년 9월) · 소방청 119 상담 안내를 따랐어요. 판단이 서지 않으면 119에 물어보세요.") +
            '</div>';
    }

    /* ---------- SOS 두 단계에 끼우기 ---------- */

    function wrapStep(name, id, html) {
        var orig = window[name];
        if (typeof orig !== "function" || orig.__fa) return;
        var w = function () {
            var el = document.getElementById(id);
            if (el) { try { el.innerHTML = html(); } catch (e) {} }
            var out = orig.apply(this, arguments);
            var box = document.querySelector("#sos-modal .modal-content");
            if (box) box.scrollTop = 0;
            return out;
        };
        w.__fa = true;
        window[name] = w;
    }

    /* ---------- SOS 첫 화면에 경련 · 목에 걸림 · 심폐소생술 ----------
       SOS 를 연 부모가 경련하는 아이 앞에서 뒤로 가서 다른 칸을 찾게 하면 안 된다 */
    function mountChoice() {
        var choice = document.getElementById("sos-step-choice");
        if (!choice || document.getElementById("sos-row-fa")) return;
        var tile = function (fn, icon, title, sub, color) {
            return '<button onclick="' + fn + '" style="flex:1; min-width:0; height:112px; display:flex; flex-direction:column; ' +
                'align-items:center; justify-content:center; border-radius:16px; text-align:center; cursor:pointer; padding:10px; ' +
                'box-sizing:border-box; border:1px solid ' + color + '33; background:' + color + '12;">' +
                '<svg class="bn-ico" width="30" height="30" aria-hidden="true" style="margin-bottom:6px;"><use href="#bn-' + icon + '"/></svg>' +
                '<div style="font-size:14px; font-weight:900; color:' + color + '; margin-bottom:3px; line-height:1.2; word-break:keep-all;">' + title + '</div>' +
                '<div style="font-size:11px; font-weight:800; color:' + color + '; opacity:0.8;">' + sub + '</div></button>';
        };
        var wrap = document.createElement("div");
        wrap.id = "sos-row-fa";
        wrap.innerHTML =
            '<div style="display:flex; gap:12px; width:100%; margin-top:12px;">' +
                tile("window.openEmergencyModal('seizure')", "thermo", "경련해요", "시간 재기", GOLD) +
                tile("window.openEmergencyModal('heimlich')", "hand", "목에 걸렸어요", "등 두드리기", PURPLE) +
            '</div>' +
            '<div onclick="window.openEmergencyModal(\'cpr\')" role="button" style="display:flex; align-items:center; gap:12px; ' +
                'margin-top:12px; padding:14px 16px; border-radius:16px; cursor:pointer; background:' + GREEN + '12; border:1px solid ' + GREEN + '33;">' +
                '<svg class="bn-ico" width="30" height="30" aria-hidden="true" style="flex-shrink:0;"><use href="#bn-heart"/></svg>' +
                '<div style="flex:1; min-width:0; text-align:left;">' +
                    '<div style="font-size:14px; font-weight:900; color:' + GREEN + ';">숨을 안 쉬어요</div>' +
                    '<div style="font-size:11px; font-weight:800; color:' + GREEN + '; opacity:0.8; margin-top:2px;">반응이 없을 때 · 심폐소생술</div>' +
                '</div>' +
                '<div style="font-size:16px; color:' + GREEN + '; flex-shrink:0;">›</div></div>';
        choice.appendChild(wrap);
    }

    function boot() {
        wrapStep("showSosChecklist", "sos-step-cry", cryHTML);
        wrapStep("showSosMedical", "sos-step-medical", medHTML);
        mountChoice();
        setTimeout(mountChoice, 1500);
        setTimeout(mountChoice, 3500);   // sosplus 가 줄을 붙인 뒤에도 맨 아래에 오게
        var orig = window.openSOSModal;
        if (typeof orig === "function" && !orig.__fa) {
            var w = function () {
                var out = orig.apply(this, arguments);
                var row = document.getElementById("sos-row-fa");
                if (row && row.parentNode) row.parentNode.appendChild(row);   // 늘 맨 아래
                else mountChoice();
                return out;
            };
            w.__fa = true;
            window.openSOSModal = w;
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.firstAidDebug = function () {
        var now = Date.now();
        console.log("아기:", ageLine(ageDays()), "→ 기본:", defaultWho());
        console.log("경련 재는 중:", liveAt() ? hm(liveAt()) + "부터 " + mmss(now - liveAt()) : "아니요", "· 기록:", logs().length + "건");
        var f = feedInfo(now);
        console.log("마지막 수유:", f ? f.what + " · " + dur(now - f.at) + " 전 · 보통 간격 " + (f.gap ? dur(f.gap) : "모름") : "없음");
        console.log("우는 아기 줄:", cryRows(now).length + "줄");
    };
})();
