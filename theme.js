/* ============================================================
   배냇함 — 색 정리 (theme.js)

   이 앱에는 디자인 시스템이 두 개 겹쳐 있었다.
   뼈대는 토스 팔레트(파랑 #3182F6 이 185번, 차가운 회색 계열),
   그 위에 배냇함 감성이 페인트로 덧칠돼 있었다.

   아기 추억을 담는 앱에서 제일 많이 쓰인 색이 은행 파랑이면 안 된다.
   색이 전부 style="" 안에 박혀 있어 CSS 로는 못 덮으니,
   뜨는 순간 문자열을 갈아끼운다.

   원칙
     주조색  보라 #7F77DD  — 기록, 편지, 도감, 배냇함
     보조색  금색 #B98A2E  — 기념일, 엽서, 프리미엄
     경고색  빨강 #F04452  — 진짜 위험할 때만 (그대로 둔다)
     나머지는 전부 따뜻한 먹색과 미색

   index.html 의 <head> 맨 위 (theme-booting 스크립트 바로 다음) 에서 로드하세요.
   그래야 문서가 읽히는 동안 그려지는 칸도 파랗게 한 번 뜨지 않는다.
   ============================================================ */
(function () {
    'use strict';

    /* ---------- 1. 색 지도 ---------- */

    var MAP = {
        // 파랑 계열 → 배냇함 보라
        "#3182F6": "#7F77DD",
        "#1B64DA": "#6A61CE",
        "#38BDF8": "#B98A2E",   // VIP 하늘색 → 프리미엄 금색
        "#0F172A": "#3B322C",
        "#1E293B": "#4A403A",

        // 파랑 배경 → 연보라
        "#E8F3FF": "#F0EEFB",
        "#EBF4FF": "#F2F0FC",

        // 차가운 먹/회색 → 따뜻한 먹/회색
        "#191F28": "#4A413C",
        "#333D4B": "#5A4D44",
        "#4E5968": "#7A6F68",
        "#8B95A1": "#A3958A",
        "#B0B8C1": "#C4B5A9",
        "#94A3B8": "#B3A498",
        "#A1A1AA": "#B5A99E",

        // 차가운 테두리·바탕 → 종이 톤
        "#E5E8EB": "#EDE6DE",
        "#F2F5F8": "#F7F3ED",
        "#F9FAFB": "#FBF8F3",
        "#F2F4F6": "#F6F2EC",
        "#F8F9FA": "#FAF7F2",

        // 흩어진 보라들을 하나로
        "#A855F7": "#7F77DD",
        "#7C3AED": "#6A61CE",
        "#9333EA": "#6A61CE",
        "#F3E8FF": "#F0EEFB",
        "#FDF4FF": "#F7F4FD",
        "#F4EBFF": "#EFEBFB",
        "#FAF5FF": "#F6F3FC",

        // 초록(가계부)·주황 → 금색 계열로 흡수
        "#00B37A": "#B98A2E",
        "#10B981": "#B98A2E",
        "#059669": "#A07722",
        "#E6F7F2": "#FAF4E6",
        "#F59E0B": "#B98A2E",
        "#FBBF24": "#D2A340",
        "#D97706": "#A07722",
        "#FFFBEB": "#FDF9EE",
        "#FEF3C7": "#F7EBD2",

        /* ⚠️ 지도에 없던 파랑들 — 모유 수유 중 상자 · 진행 막대 · 역할 고르기 칸 · 뱃지.
              배경만 보라가 되고 테두리·글씨는 파랑으로 남아 반반이었다. */
        "#B1D6FF": "#D5D1F4",
        "#1C64F2": "#6A61CE",
        "#2563EB": "#6A61CE",
        "#1A73E8": "#6A61CE",
        "#BFDBFE": "#D5D1F4",
        "#D0E6FF": "#E4E0F8",
        "#D1E4FF": "#DEDAF6",
        "#D3E4FF": "#DEDAF6",
        "#E0F2FE": "#F2F0FC",
        "#E8F0FE": "#F0EEFB",
        "#F0F7FF": "#F2F0FC",
        "#F1F5F9": "#F6F2EC",
        "#F8FAFC": "#FAF7F2"

        // #F04452, #FFF0F1, #D32F2F, #EF4444 는 손대지 않는다.
        // 경고는 경고로 남아야 눈에 띈다.
    };

    var KEYS = Object.keys(MAP);
    var RE = new RegExp(KEYS.join("|"), "gi");
    var LOOKUP = {};
    KEYS.forEach(function (k) { LOOKUP[k.toUpperCase()] = MAP[k]; });

    /* ⚠️ 파랑이 #3182F6 으로만 박힌 게 아니었다. rgba(49,130,246,…) 로 64군데.
          맘마 수정 화면의 시간 선택 칸 하이라이트 · 입력칸 테두리 빛 · 옅은 파랑 바탕이
          전부 이 모양이라 지도에 안 걸려서 끝까지 파랗게 남았다. 투명도는 두고 색만 바꾼다. */
    var RGBA = [
        [/rgba?\(\s*49\s*,\s*130\s*,\s*246\s*/gi, "rgba(127, 119, 221"],
        [/rgba?\(\s*15\s*,\s*23\s*,\s*42\s*/gi,   "rgba(59, 50, 44"]
    ];
    var HAS_RGBA = /rgba?\(\s*(49\s*,\s*130|15\s*,\s*23)\s*,/i;

    /* ---------- 2. 다크모드는 '재서' 뒤집는다 ----------
       이 앱은 색이 인라인에 천 군데 넘게 박혀 있다.
       목록으로 외우는 건 불가능하니 밝기를 재서 판단한다.

       규칙은 한 방향으로만 간다.
         글자  — 어두우면 밝게. 이미 밝으면 그대로.
         바탕  — 밝으면 어둡게. 이미 어둡거나 색이 있으면 그대로.

       양방향으로 뒤집으면 보라 버튼 위의 흰 글씨가 검게 변한다. -------- */

    function hexToHsl(hex) {
        var r = parseInt(hex.slice(1, 3), 16) / 255,
            g = parseInt(hex.slice(3, 5), 16) / 255,
            b = parseInt(hex.slice(5, 7), 16) / 255;
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        var l = (mx + mn) / 2, h = 0, sat = 0;
        if (mx !== mn) {
            var d = mx - mn;
            sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
            if (mx === r)      h = ((g - b) / d + (g < b ? 6 : 0));
            else if (mx === g) h = ((b - r) / d + 2);
            else               h = ((r - g) / d + 4);
            h /= 6;
        }
        return { h: h, s: sat, l: l };
    }

    function hslToHex(o) {
        var h = o.h, s = o.s, l = o.l, r, g, b;
        if (s === 0) { r = g = b = l; }
        else {
            var hue = function (p, q, t) {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1 / 6) return p + (q - p) * 6 * t;
                if (t < 1 / 2) return q;
                if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
                return p;
            };
            var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            var p = 2 * l - q;
            r = hue(p, q, h + 1 / 3); g = hue(p, q, h); b = hue(p, q, h - 1 / 3);
        }
        var to = function (v) {
            var x = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16);
            return x.length === 1 ? "0" + x : x;
        };
        return "#" + to(r) + to(g) + to(b);
    }

    function lightenText(hex) {
        var c = hexToHsl(hex);
        if (c.l > 0.58) return hex;                 // 이미 읽히는 밝기
        c.l = 0.92 - c.l * 0.45;
        if (c.s > 0.55) c.s = 0.55;                 // 형광색 방지
        return hslToHex(c);
    }

    /* ⚠️ 크림 · 흰 바탕을 아래 계산(채도 30% · 밝기 11~18%)으로 어둡게 하면 누런 올리브색이 됐다
          (#F7F3ED → #3A301F · 흰색은 차가운 회색 #1C1C1C · 테두리 #EDE6DE 는 밝은 갈색 #4F3E2B).
          밤 화면(night.js) 바탕은 채도 13% 라, 인라인으로 칠한 칸만 누렇게 떠 보였다
          (수면 기록 '아직 자요 · 19:30부터 재기' 단추 · 빌드 288).
       → 따뜻한 무채색(흰색 · 회색 · 크림 · 베이지)은 밤 화면 색 넷 중 하나로 맞춘다.
          색이 있는 칸(연보라 · 분홍 · 노랑 띠)은 아래 계산 그대로 — 색이 뜻을 갖는다 */
    var NIGHT_TIERS = [[0.985, "#221E1A"], [0.93, "#2B2621"], [0.85, "#3A332D"], [0.80, "#463D35"]];
    function warmNeutral(hex) {
        var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx - mn > 21) return false;             // 색이 있다 (#FFF9E6 노랑 띠 25 · #EFE3CF 32)
        if (mx === mn) return true;                 // 흰색 · 회색
        var h = hexToHsl(hex).h * 360;
        return h >= 15 && h <= 55;                  // 크림 · 베이지 (연보라 249° · 분홍 356° 는 빼고)
    }

    function darkenSurface(hex) {
        var c = hexToHsl(hex);
        if (c.l < 0.80) return hex;                 // 어둡거나 색이 있으면 둔다
        if (warmNeutral(hex)) {
            for (var i = 0; i < NIGHT_TIERS.length; i++) if (c.l >= NIGHT_TIERS[i][0]) return NIGHT_TIERS[i][1];
        }
        c.l = Math.min(0.30, 0.11 + (1 - c.l) * 1.3);
        if (c.s > 0.30) c.s = 0.30;
        return hslToHex(c);
    }

    var HEX = /#[0-9A-Fa-f]{6}\b/g;
    var TEXT_PROP    = /^color$/i;
    var SURFACE_PROP = /^(background|background-color|background-image|border|border-color|border-(top|bottom|left|right)(-color)?|outline|outline-color)$/i;

    /* ⚠️ 자바스크립트가 칠한 색(el.style.background = '#FFF' · style.cssText = …)은 브라우저가
          'rgb(255, 255, 255)' 로 바꿔 적는다. #색만 재서 그냥 지나갔다 → 나들이 탭 위 세 갈래를 누르면
          눌린 칸이 밤에도 새하얗고 글자가 안 보였다 (빌드 298 · 사용자 제보). 이렇게 칠하는 곳이 125군데다.
       → rgb · rgba 도 #색과 똑같이 잰다. 바탕이 반투명(0.6 미만)이면 겹쳐 비치는 빛이라 둔다.
          글자는 투명도와 상관없이 잰다 (옅은 갈색 글씨는 밤 바탕에서 아예 사라진다) */
    var RGB = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([0-9.]+%?)\s*)?\)/gi;
    var HAS_RGB_COLOR = /(^|;)\s*(color|background(-color|-image)?|border(-(top|bottom|left|right))?(-color)?|outline(-color)?)\s*:[^;]*rgba?\(/i;
    function hx(n) {
        var x = Math.max(0, Math.min(255, +n)).toString(16);
        return x.length === 1 ? "0" + x : x;
    }
    function darkColors(val, fn, text) {
        if (val.indexOf("#") !== -1) val = val.replace(HEX, function (h) { return fn(h); });
        if (val.indexOf("rgb") === -1) return val;
        return val.replace(RGB, function (m, r, g, b, a) {
            if (a !== undefined && !text && parseFloat(a) / (/%$/.test(a) ? 100 : 1) < 0.6) return m;
            var src = "#" + hx(r) + hx(g) + hx(b), out = fn(src);
            if (out.toLowerCase() === src) return m;
            if (a === undefined) return out;
            return "rgba(" + parseInt(out.substr(1, 2), 16) + ", " + parseInt(out.substr(3, 2), 16) + ", " + parseInt(out.substr(5, 2), 16) + ", " + a + ")";
        });
    }

    function darkify(style) {
        return style.replace(/([a-zA-Z-]+)\s*:\s*([^;]*)/g, function (all, prop, val) {
            if (val.indexOf("#") === -1 && val.indexOf("rgb") === -1) return all;
            var fn = TEXT_PROP.test(prop) ? lightenText
                   : SURFACE_PROP.test(prop) ? darkenSurface
                   : null;
            if (!fn) return all;
            var nv = darkColors(val, fn, fn === lightenText);
            return nv === val ? all : all.slice(0, all.length - val.length) + nv;
        });
    }

    /* 사진으로 굽는 복사본만 낮 색으로 (night.js 가 html2canvas 의 복사본에서 부른다).
       ⚠️ 밤 화면에서 굽는 판(stage)이 body 에 붙으면 이 파일이 밤 색으로 칠해서, 저장한 사진이 어두운 판이 됐다.
          data-theme-src 에 처음 적힌 색이 남아 있으니, 그걸 낮 색으로 다시 칠한다. 지금 화면은 건드리지 않는다 */
    var dayOnly = 0;
    function isDark() {
        return !dayOnly && document.body && document.body.classList.contains("dark-mode");
    }
    window.themePaintDay = function (root) {
        if (!root || !root.querySelectorAll) return;
        dayOnly++;
        try {
            if (root.getAttribute && root.getAttribute("data-theme-src")) one(root);
            var list = root.querySelectorAll("[data-theme-src]");
            for (var i = 0; i < list.length; i++) one(list[i]);
        } finally { dayOnly--; }
    };

    function convert(text) {
        var out = text.replace(RE, function (m) {
            return LOOKUP[m.toUpperCase()] || m;
        });
        for (var ri = 0; ri < RGBA.length; ri++) out = out.replace(RGBA[ri][0], RGBA[ri][1]);
        return isDark() ? darkify(out) : out;
    }

    /* ---------- 3. CSS 변수 ---------- */

    (function vars() {
        if (document.getElementById("theme-vars")) return;
        var s = document.createElement("style");
        s.id = "theme-vars";
        s.textContent = `
:root {
    --primary: #7F77DD !important;
    --accent:  #B98A2E !important;
    --text-m:  #4A413C !important;
    --text-s:  #7A6F68 !important;
    --text-sub:#A3958A !important;
    --border:  #EDE6DE !important;
    --success: #B98A2E !important;
    --bg-main: #FAF7F2 !important;
    --bg-sub:  #F7F3ED !important;
    --btn-main:#4A413C !important;   /* 주 단추 (빌드 233 색 B안) — 단추를 직접 칠하는 코드는 이걸 쓴다 */
    --seg-on:  #FFFFFF !important;   /* 갈래 단추의 눌린 칸 (나들이 세 갈래 · 빌드 298) */
}
body:not(.dark-mode) { background: #FAF7F2 !important; }
body:not(.dark-mode) .wrapper { background: #FAF7F2 !important; }

.nav-item.active { color: #7F77DD !important; }
.system-status   { color: #7F77DD !important; }

/* 다크모드 — 변수 쪽도 같이 데운다 */
body.dark-mode {
    color-scheme: dark;                 /* select 드롭다운·달력 같은 기본 UI */
    --primary: #9B93E8 !important;
    --accent:  #D2A340 !important;
    --text-m:  #EDE7E1 !important;
    --text-s:  #C4B8AE !important;
    --text-sub:#9A8E84 !important;
    --border:  #3A332D !important;
    --bg-main: #16130F !important;
    --bg-card: #221E1A !important;
    --bg-sub:  #2B2621 !important;
    --btn-main:#806956 !important;   /* #4A413C 는 다크 바탕(#16130F)에 묻힌다 · 밤 화면 (night.js) 과 같은 색 */
    --seg-on:  #3A332D !important;   /* 흰색을 그냥 어둡게 하면 갈래 바탕(#2B2621)보다 어두워져서 눌린 칸이 꺼져 보인다 */
}
body.dark-mode .nav-item.active { color: #9B93E8 !important; }
body.dark-mode select option { background: #221E1A; color: #EDE7E1; }

/* 숫자가 배지에 밀려 잘리지 않게 */
[data-fit], .num-keep { min-width: 0; }
`;
        document.head.appendChild(s);
    })();

    /* ---------- 4. 인라인 스타일 갈아끼우기 ----------
       원본을 data-theme-src 에 남겨둔다. 그래야 다크모드를
       껐다 켜도 원래 색에서 다시 계산할 수 있다. -------- */

    var SKIP = { SCRIPT: 1, STYLE: 1, CANVAS: 1, IMG: 1 };

    function one(el) {
        if (!el || el.nodeType !== 1 || SKIP[el.tagName]) return;
        if (el.closest && el.closest("#mb-photo-viewer")) return;   // 사진 뷰어는 원래 어둡다
        if (el.closest && el.closest("#premium-paywall-modal, #vip-modal-overlay")) return;   // 결제 화면은 원래 색 그대로
        if (el.closest && el.closest("#kiosk-modal")) return;   // 키오스크는 실제 매장과 같아야 연습이 된다
        /* 영수증은 종이 영수증 그림이다 (저장해서 나눈다). 글씨만 밝아지고 종이(클래스 색 #F4F4F0)는 그대로라
              밤 화면에서 글씨가 다 사라졌다 (빌드 298 밤 화면 전수 점검) → 키오스크처럼 낮 색 그대로 */
        if (el.closest && el.closest("#receipt-content")) return;   // 종이만 — 아래 '이미지 저장' 단추는 다른 주 단추처럼 브라운
        /* 파란약(덱시부프로펜·이부프로펜)은 파랑이어야 한다. 빨간약·파란약은 실제 시럽 색이고,
              새벽에 약병과 화면을 맞춰 보는 색이다. 보라로 바뀌면 안 된다. */
        if (el.closest && el.closest("#btn-pill-blue, [data-keep-color]")) return;

        var src = el.getAttribute("data-theme-src");
        /* ⚠️ 마크업에 data-theme-src="" 를 적어 둔 곳이 있었다 (바통터치 카드 셋). 빈칸을 원본으로 읽으면
              그 칸의 스타일이 통째로 지워진다. 이 파일은 빈칸을 남기지 않으니, 빈칸은 '없음' 으로 본다 */
        if (!src) {
            src = el.getAttribute("style") || "";
            if (src.indexOf("#") === -1 && !HAS_RGBA.test(src) && !(isButton(el) && HAS_PURPLE_RGB.test(src)) && !/var\(--(brand-)?primary\)/.test(src) && !(isDark() && HAS_RGB_COLOR.test(src))) return;   // 색이 없으면 볼 일 없다 (보라 단추 var(--primary) · rgb 로 적힌 보라 단추는 본다 · 빌드 233 · 234)
            el.setAttribute("data-theme-src", src);
        }

                var next = brownButton(el, convert(src));

        // display 는 화면 로직의 것이다. 색만 바꾸고 이건 그대로 둔다.
        //    안 그러면 display:block 으로 연 화면을 기억해둔 display:none 으로 덮어버린다.
        var live = el.getAttribute("style") || "";
        var dm = live.match(/(^|;)\s*display\s*:\s*([^;]+)/i);
        if (dm) {
            var d = dm[2].trim();
            if (/(^|;)\s*display\s*:/i.test(next)) {
                next = next.replace(/(^|;)(\s*)display\s*:\s*[^;]+/i, "$1$2display:" + d);
            } else {
                next = next.replace(/;\s*$/, "") + "; display:" + d;
            }
        }

               if (next !== el.getAttribute("style")) {
            el.setAttribute("data-theme-applied", "true"); 
            el.setAttribute("style", next);
        }
    }

    /* ---------- 4-1. 주 단추는 브라운 하나로 (빌드 233 · 색 B안) ----------
       ⚠️ 외부 평가: 주 단추가 보라(가족 코드 만들기 · 길찾기 · 배냇함에 담기) · 브라운(대답하기 · 전국 행사 보기) ·
          금색(하나당 값 보기) 셋으로 섞여서 따뜻한 크림 바탕과 겉돌았다.
       → 단추(배경 보라 + 흰 글씨)는 모두 에스프레소 브라운으로 칠한다. 보라는 탭 · 배지 · 글씨 같은 작은 강조로만 남는다.
          단추마다 고치지 않고 여기서 한 번에 — 새로 만드는 단추도 따라온다.
          다크모드에서는 #4A413C 가 바탕(#16130F)에 묻혀서 한 톤 밝은 브라운으로 */
    /* ⚠️ 빌드 233 은 '#7F77DD' 로 적힌 단추만 잡았다. 자바스크립트가 칠한 색(style.setProperty · el.style.background = …)은
          브라우저가 'rgb(127, 119, 221)' 로 바꿔 적어서 그냥 지나갔다 → 맘마 · 기저귀 · 잠 '남기기' 와 냉장고 '냉동실 보관 시작' 이
          보라로 남았다 (빌드 234 중간 점검). rgb 로 적힌 것도 잡고, 단추 테두리에 남은 보라도 같이 칠한다 */
    var PURPLE_SRC = "#7F77DD|#9B93E8|rgb\\(\\s*127\\s*,\\s*119\\s*,\\s*221\\s*\\)|rgb\\(\\s*155\\s*,\\s*147\\s*,\\s*232\\s*\\)";
    var BTN_BG    = new RegExp("(background(?:-color)?\\s*:\\s*)(" + PURPLE_SRC + "|var\\(--(?:brand-)?primary\\))", "gi");
    /* ⚠️ 테두리는 '#7F77DD' · rgb 로 적힌 것만 잡았다. 'var(--primary)' 로 적힌 테두리는 보라로 남아서
          '매일 챙기기' 체크한 칸이 브라운 바탕에 보라 테두리였다 (빌드 253) */
    var BTN_EDGE  = new RegExp("(border(?:-color)?\\s*:[^;]*?)(" + PURPLE_SRC + "|var\\(--(?:brand-)?primary\\))", "gi");
    var BTN_WHITE = /(^|;)\s*color\s*:\s*(?:(?:#FFFFFF|#FFF|white)\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))/i;
    var BTN_GLOW  = /rgba\(\s*127\s*,\s*119\s*,\s*221\s*,\s*[0-9.]+\s*\)/g;
    var HAS_PURPLE_RGB = /rgb\(\s*(127\s*,\s*119\s*,\s*221|155\s*,\s*147\s*,\s*232)\s*\)/i;
    function isButton(el) {
        return el.tagName === "BUTTON" || el.hasAttribute("onclick") || el.getAttribute("role") === "button" ||
            (el.classList && el.classList.contains("btn-main"));
    }
    function brownButton(el, s) {
        BTN_BG.lastIndex = 0;
        if (!isButton(el) || !BTN_BG.test(s) || !BTN_WHITE.test(s)) return s;
        BTN_BG.lastIndex = 0;
        var brown = isDark() ? "#806956" : "#4A413C";   // 밤 화면 주 단추 (night.js 와 같은 색 · 흰 글씨 5.2 : 1)
        return s.replace(BTN_BG, "$1" + brown).replace(BTN_EDGE, "$1" + brown).replace(BTN_GLOW, "rgba(74,65,60,0.18)");
    }

    function paint(root) {
        root = root || document.body;
        if (!root || !root.querySelectorAll) return;
        one(root);
        var list = root.querySelectorAll('[style*="#"], [style*="rgba(49"], [style*="rgba(15"], [style*="var(--primary)"], [style*="var(--brand-primary)"], [style*="rgb(127"], [style*="rgb(155"], [data-theme-src]' + (isDark() ? ', [style*="rgb"]' : ''));
        for (var i = 0; i < list.length; i++) one(list[i]);
    }

    /* ---------- 5. 다시 그려도 따라가기 ----------
       ⚠️ 두 가지가 '파랑이 보라로 스르륵 물드는' 걸 만들었다.
          ① 새로 뜬 화면을 다음 장면(requestAnimationFrame)에 칠했다.
             그 사이 한 장면이 파랗게 그려지고, 버튼의 0.2초 전환 효과가 그걸 보라로 '물들였다'.
          ② 무엇이 바뀌든 문서 전체(수천 칸)를 다시 훑었다.
             수유 타이머가 1초마다 글자를 바꾸면 1초마다 전체를 훑었다 (배터리).
          이제 바뀐 가지만, 화면에 그려지기 전에(같은 순간에) 칠한다. 파란 장면이 아예 없다. -------- */

    function onMutations(muts) {
        for (var i = 0; i < muts.length; i++) {
            var m = muts[i];
            if (m.type === "childList") {
                if (m.target.tagName === "STYLE") { nightSheet(m.target); continue; }   // <style> 글을 갈아 끼웠다
                for (var a = 0; a < m.addedNodes.length; a++) {
                    var n = m.addedNodes[a];
                    if (n.nodeType !== 1) continue;          // 글자(텍스트)만 바뀐 건 볼 일이 없다
                    if (n.tagName === "STYLE") nightSheet(n);
                    else paint(n);
                }
                continue;
            }
            if (m.type === "attributes" && m.attributeName === "style") {
                var t = m.target;
                if (t.getAttribute("data-theme-applied") === "true") {
                    t.removeAttribute("data-theme-applied");   // theme.js 가 칠한 것 — 표시만 지운다 (무한 반복 방지)
                } else {
                    t.removeAttribute("data-theme-src");       // 다른 코드가 바꾼 것 — 새 값으로 다시 칠한다
                    one(t);
                }
            }
        }
    }

    function watch() {
        if (!window.MutationObserver || !document.documentElement) return;
        /* 문서 맨 위에서부터 지켜본다 (theme.js 를 <head> 로 올렸다).
           index.html 이 읽히는 동안 붙는 칸도 그려지기 전에 칠해진다. */
        new MutationObserver(onMutations).observe(document.documentElement, {
            childList: true, subtree: true,
            attributes: true, attributeFilter: ["style"]
        });
    }

    // 다크모드를 켜고 끌 때만 전부 다시 계산 (body 의 다른 class 가 바뀔 때마다 훑지 않는다)
    var lastDark = null;
    function watchDarkToggle() {
        if (!document.body || !window.MutationObserver) return;
        lastDark = isDark();
        new MutationObserver(function () {
            var d = isDark();
            if (d === lastDark) return;
            lastDark = d;
            paint();
        }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    /* ---------- 6. 기능 파일이 만든 <style> 도 밤 색으로 (빌드 298) ----------
       ⚠️ 얼마였지 · 퐁당맘마 · 배냇함 함 같은 기능 파일은 자기 <style> 을 만들어 붙인다 (20개 파일).
          거기 적힌 흰색 · 크림색은 인라인이 아니라서 위 계산이 못 봤다 → 밤 화면에서 하얀 판이 그대로 떴고,
          얼마였지 입력칸은 밝은 바탕에 밝은 글씨(var(--text-m))라 숫자가 안 보였다.
       → 그 <style> 마다 '밤 짝'(<style id="…--night">)을 바로 뒤에 붙인다. 규칙마다 앞에 body.dark-mode 를 달고
          색만 위 계산대로 바꾼다. 낮 화면에서는 짝이 하나도 안 걸린다.
          · 색을 안 바꾼 규칙도 짝을 만든다. 짝은 body.dark-mode 만큼 더 세서, 짝 없는 규칙을 이겨 버린다
            (예: 눌린 칸 .on 의 갈색이 흰 칸의 짝에 덮인다). 모두 짝이 있으면 원래 세기 · 순서 그대로 간다.
          · !important 는 원래 규칙에 있을 때만 — 자바스크립트가 인라인으로 고른 색(상태)은 그대로 이긴다.
          · 자기 밤 규칙(dark-mode)을 가진 <style> 은 건드리지 않는다 — 그 파일이 고른 밤 색이 먼저다.
          · night.js 의 손으로 고른 밤 색은 !important 라 짝보다 늘 앞선다. -------- */
    var SHEET_SKIP = { "theme-vars": 1, "night-css": 1, "night-boot-css": 1 };
    var SHEET_PROPS = ["color", "background-color", "background-image", "border-top-color", "border-right-color",
                       "border-bottom-color", "border-left-color", "outline-color"];
    function splitSel(s) {
        var out = [], depth = 0, cur = "";
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === "(") depth++;
            else if (c === ")") depth--;
            if (c === "," && depth === 0) { out.push(cur); cur = ""; }
            else cur += c;
        }
        out.push(cur);
        return out;
    }
    function nightSel(sel) {
        var parts = splitSel(sel), out = [];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i].trim();
            if (!p || /dark-mode|^:root|^html/i.test(p)) continue;
            out.push(/^body(?![\w-])/i.test(p) ? "body.dark-mode" + p.slice(4) : "body.dark-mode " + p);
        }
        return out.join(", ");
    }
    function nightRules(rules, out) {
        var changed = false;
        for (var i = 0; i < rules.length; i++) {
            var r = rules[i];
            if (r.media && r.cssRules) {                       // @media 안쪽도
                var inner = [];
                if (nightRules(r.cssRules, inner)) changed = true;
                if (inner.length) out.push("@media " + r.media.mediaText + "{" + inner.join("") + "}");
                continue;
            }
            if (!r.selectorText || !r.style) continue;         // @keyframes · @font-face 는 둔다
            var decl = [], st = r.style;
            for (var k = 0; k < SHEET_PROPS.length; k++) {
                var prop = SHEET_PROPS[k], v = st.getPropertyValue(prop);
                if (!v || (v.indexOf("rgb") === -1 && v.indexOf("#") === -1)) continue;
                var nv = darkColors(v, prop === "color" ? lightenText : darkenSurface, prop === "color");
                if (nv !== v) changed = true;
                decl.push(prop + ":" + nv + (st.getPropertyPriority(prop) ? " !important" : ""));
            }
            if (!decl.length) continue;
            var sel = nightSel(r.selectorText);
            if (sel) out.push(sel + "{" + decl.join(";") + "}");
        }
        return changed;
    }
    function nightSheet(el) {
        if (!el || el.tagName !== "STYLE" || !el.id || SHEET_SKIP[el.id] || /--night$/.test(el.id) || !el.parentNode) return;
        var id = el.id + "--night", twin = document.getElementById(id);
        var rules = null;
        try { rules = el.sheet && el.sheet.cssRules; } catch (e) { rules = null; }
        var out = [];
        var ok = rules && (el.textContent || "").indexOf("dark-mode") === -1 && nightRules(rules, out);
        if (!ok || !out.length) { if (twin && twin.parentNode) twin.parentNode.removeChild(twin); return; }
        if (!twin) { twin = document.createElement("style"); twin.id = id; }
        var css = out.join("\n");
        if (twin.textContent !== css) twin.textContent = css;
        if (twin.previousSibling !== el) el.parentNode.insertBefore(twin, el.nextSibling);
    }
    function nightSheets() {
        var list = document.querySelectorAll("style[id]");
        for (var i = 0; i < list.length; i++) nightSheet(list[i]);
    }

    watch();

    function boot() {
        nightSheets();                  // 이미 붙어 있는 기능 <style>
        paint();                        // 이미 그려진 것 한 번 (혹시 놓친 칸)

        // 첫 덧칠이 끝났다. 이제 애니메이션을 풀어준다.
        document.documentElement.classList.remove("theme-booting");

        watchDarkToggle();
        setTimeout(paint, 2500);        // 안전망 한 번
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.themeRepaint = function () { paint(); };
    window.themeMap = MAP;
    window.themeConvert = convert;   // 점검용: themeConvert('color:#3182F6')
})();