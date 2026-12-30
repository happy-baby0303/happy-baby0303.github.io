/* ============================================================
   배냇함 — 장난감 안전 (toysafety.js)

   100종을 다 뒤져봤다. 세 낱말이 한 번도 안 나온다.

       버튼 배터리 · KC · 리콜

   그런데 소리 나거나 불이 들어오는 장난감이 12개다.
   사운드북, 피아노, 뮤직 플레이하우스, 공놀이 개구리연못…
   전부 단추형 전지가 들어간다.

   ⚠️ 단추형 전지는 장난감 사고 중 제일 위험하다.
      식도에 걸리면 침 속에서 전류가 흘러 알칼리 화상이 생긴다. 두 시간이면 구멍이 난다. (위산이 아니다)
      질식이 아니라 화상이다. 그래서 숨은 잘 쉬어진다.
      침을 흘리거나 안 먹으려 하는 정도라 부모가 알아차리기 어렵다.

   ⚠️ 우리가 처치법을 새로 만들지 않는다.
      해야 할 것과 하지 말아야 할 것만 적고, 나머지는 응급실에 맡긴다.
      "이렇게 하면 괜찮다" 는 말은 한 줄도 안 쓴다.

   ⚠️ 이건 안전이라 무료다. bathmold.js 와 같은 기준이다.
      PLUS 로 잠그면 안 되는 자리다.

   index.html 에서 bathmold.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var ID   = "toy-safety";
    var GRAY = "#A3958A", DARK = "#4A413C", RED = "#C62828", GOLD = "#8A6D00";

    /* 단추형 전지가 드는 것 — ⚠️ 이름(사운드 · 피아노 …)으로 골라서 AAA · C형 전지가 드는 튤립 사운드북 ·
          개구리연못까지 '가지고 계신 것 중' 에 띄웠다 (빌드 334). 장난감마다 적어 둔 전지(data.js battery)를 본다 */
    var COIN = /LR\s?\d|CR\s?\d|SR\s?\d|AG\s?\d|단추|코인|버튼형/i;
    /* 전지가 드는 것 — '필요 없음' · 유선 충전이 아닌 것 (전지함 나사 안내). 이름으로 고르면 깜짝볼(AA 3개)은 빠지고
       '소리' 가 든 책장에는 붙었다 */
    function hasBatt(t) {
        var b = String(t.battery || "").trim();
        return !!b && !/필요\s*없|유선/.test(b);
    }

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function toys() {
        try { if (typeof toyData !== "undefined" && toyData) return toyData; } catch (e) {}
        return window.toyData || [];
    }

    function mine() {
        try { return JSON.parse(localStorage.getItem("tosil_my_toys")) || []; } catch (e) { return []; }
    }

    function myBatt() {
        var have = mine();
        return toys().filter(function (t) {
            if (have.indexOf(t.id) === -1) return false;
            return COIN.test(String(t.battery || ""));
        });
    }

    var open = false;
    window.toggleToySafety = function () { open = !open; paint(); };

    /* ---------- 카드 ---------- */

    function html() {
        var list = myBatt();
        var names = list.slice(0, 4).map(function (t) { return t.name; }).join(" · ");

        /* 칸은 상자 없이 — 아래 'SOS 처방전 · 발달 상태' 와 같은 모양. 빨간 안내 상자만 남긴다 */
        return '<div id="' + ID + '" class="bnh-card">' +

            '<div data-plus-head style="font-size:18px; font-weight:900; color:' + RED + '; ' +
                'letter-spacing:-0.4px; margin-bottom:8px;">단추형 전지, 이것만은 알아두세요</div>' +

            '<div style="font-size:13px; font-weight:600; color:#7A6F68; ' +
                'line-height:1.8; word-break:keep-all;">' +
                '작은 리모컨 · 소리 나는 책 · 반짝이는 장난감에는 동전만 한 단추형 전지가 들어 있기도 해요.<br>' +
                '삼키면 <b>식도에 걸린 채로 그 자리를 태워요.</b> 침에 닿아 전류가 흐르면서, 두 시간 안에도 구멍이 날 수 있어요. ' +
                '<b>숨은 잘 쉬어져서</b> 부모가 알아차리기 어려워요.' +
                (list.length
                    ? '<br><br><b>가지고 계신 것 중 단추형 전지가 드는 것</b> · ' + esc(names) +
                      (list.length > 4 ? ' 외 ' + (list.length - 4) + '개' : '')
                    : '') +
            '</div>' +

            /* ⚠️ 이 다섯 줄은 지우지 마세요. 제일 중요한 부분입니다.
                  꿀: 돌 지난 아이만 · 10mL(두 작은술) 10분마다 · 여섯 번까지 · 꿀 때문에 출발을 늦추지 않기
                  (미국 독극물센터 지침 · CPSC). 돌 전 아기는 꿀이 안 되니 아무것도 주지 않는다 (빌드 285) */
            /* 플레이 앱(shared/curatorlite.js)에서는 응급 처치 안내를 숨기고 아래 한 줄만 보인다 */
            '<div class="pl-only" style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:13px; ' +
                'padding:14px 15px; margin-top:13px; font-size:13px; font-weight:900; color:' + RED + ';">' +
                '삼킨 것 같으면 기다리지 말고 바로 응급실에 가세요</div>' +
            '<div class="pl-hide" style="background:#FFF2F2; border:1px solid #FCA5A5; border-radius:13px; ' +
                'padding:14px 15px; margin-top:13px;">' +
                '<div style="font-size:13px; font-weight:900; color:' + RED + '; margin-bottom:7px;">' +
                    '삼킨 것 같으면 바로 응급실</div>' +
                '<div style="font-size:12.5px; font-weight:700; color:' + RED + '; line-height:1.9;">' +
                    '· <b>토하게 하지 마세요.</b> 올라오면서 식도를 또 지나요<br>' +
                    '· 돌 전 아기는 <b>물도 음식도 주지 마세요</b><br>' +
                    '· 돌이 지났고 잘 삼키면, 가는 길에 <b>꿀 두 작은술(10mL)</b>을 10분마다 먹여요. 여섯 번까지예요. 꿀 찾느라 출발을 늦추진 마세요<br>' +
                    '· 같은 전지나 제품 상자를 <b>들고 가세요.</b> 크기를 알아야 해요<br>' +
                    '· 확실하지 않아도 가요. <b>기다리는 게 제일 위험해요</b>' +
                '</div>' +
            '</div>' +

            '<div onclick="window.toggleToySafety()" ' +
                'style="margin-top:13px; padding-top:12px; border-top:1px solid #EDE6DE; ' +
                'text-align:center; font-size:12.5px; font-weight:800; color:' + GRAY + '; cursor:pointer;">' +
                (open ? "접기 ▴" : "미리 막는 법 · KC 마크 · 리콜 확인 ▾") + '</div>' +

            (open ? extraHTML() : "") +
        '</div>';
    }

    function extraHTML() {
        return '<div style="margin-top:8px;">' +

            row("🔩", "전지함이 나사로 잠겨 있나요",
                "손으로 열리는 뚜껑이면 아기 손에도 열려요. 살 때 <b>나사로 잠기는 것</b>을 고르세요. " +
                "이미 있는 건 나사가 풀려 있지 않은지 한 번 확인해 주세요.", RED) +

            row("🗑️", "뺀 전지를 식탁이나 서랍에 두지 마세요",
                "<b>다 쓴 전지도</b> 힘이 남아 있어서 삼키면 똑같이 위험해요. " +
                "빼 둔 전지는 아무 데나 두기 쉬우니 바로 테이프를 감아 높은 곳에 치우세요.", RED) +

            row("🏷️", "KC 마크와 연령 표시를 보세요",
                "국내에 파는 완구는 <b>KC 안전확인</b> 대상이에요. 마크와 <b>사용 연령</b>이 함께 적혀 있어요. " +
                "직구나 노마켓 제품은 이게 없는 경우가 있어요. " +
                "연령 표시는 취향이 아니라 <b>안전 기준</b>이에요. '36개월 미만 사용 금지'는 대개 삼킬 만한 작은 부품 때문에 붙어요.", GOLD) +

            row("📢", "리콜된 제품인지 확인하기",
                "모델명으로 찾으면 리콜된 제품인지 바로 나와요.<br>" +
                '<a href="https://www.safetykorea.kr" target="_blank" rel="noopener" ' +
                'style="display:inline-block; margin-top:9px; padding:11px 16px; border-radius:11px; ' +
                'background:#FBF8F3; border:1px solid #DCD3C8; color:' + DARK + '; ' +
                'font-size:12.5px; font-weight:900; text-decoration:none;">' +
                '제품안전정보센터에서 찾아보기<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; margin-left:2px;" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>' +
                '<div style="margin-top:7px; font-size:11px; font-weight:600; color:' + GRAY + ';">' +
                '국가기술표준원이 운영하는 곳이에요 · 배냇함과 관련 없어요</div>', GOLD) +

            '<div style="font-size:11.5px; font-weight:600; color:' + GRAY + '; ' +
                'margin-top:12px; line-height:1.7; word-break:keep-all;">' +
                '여기 적은 건 일반적인 안내예요. 제품마다 다른 부분은 <b>설명서</b>를 따르세요.</div>' +
        '</div>';
    }

    function row(icon, t, d, tone) {
        return '<div style="display:flex; gap:11px; padding:13px 0; border-bottom:1px solid #F6F2EC;">' +
            '<div style="font-size:18px; flex-shrink:0; width:24px; text-align:center;">' + icon + '</div>' +
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + tone + '; margin-bottom:5px;">' +
                    esc(t) + '</div>' +
                '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                    'line-height:1.75; word-break:keep-all;">' + d + '</div>' +
            '</div>' +
        '</div>';
    }

    /* ---------- 자리 ---------- */

    function paint() {
        var old = document.getElementById(ID);
        var box = document.createElement("div");
        box.innerHTML = html();
        if (old) { old.parentNode.replaceChild(box.firstChild, old); return; }

        var host = document.getElementById("view-toy-gear");
        if (!host) return;
        /* 곰팡이 카드 다음에. 둘 다 '이미 산 것' 얘기다. */
        var after = document.getElementById("bath-mold");
        if (after && after.parentNode === host) host.insertBefore(box.firstChild, after.nextSibling);
        else host.insertBefore(box.firstChild, host.firstChild);
    }

    window.refreshToySafety = paint;

    /* ---------- 전지 들어가는 카드에 한 줄 ---------- */


    /* ⚠️ 카드 위에 안내 줄을 붙이는 모듈이 넷이다 (전지 · 곰팡이 · 이미 있어요 · 시기).
          각자 맨 앞에 끼워 넣어서 순서가 로딩 순서대로 바뀌고, 줄끼리 딱 붙어 보였다.
          한 칸(.card-notes)에 모아 같은 간격(8px)으로 쌓는다. 급한 것(안전)이 위로. */
    function putNote(card, el, p) {
        var zone = card.querySelector(".card-notes");
        if (!zone) {
            zone = document.createElement("div");
            zone.className = "card-notes";
            zone.style.cssText = "display:flex; flex-direction:column; gap:8px; margin-bottom:16px;";
            card.insertBefore(zone, card.firstChild);
        }
        el.setAttribute("data-p", p);
        var before = null;
        for (var i = 0; i < zone.children.length; i++) {
            if (Number(zone.children[i].getAttribute("data-p")) > p) { before = zone.children[i]; break; }
        }
        zone.insertBefore(el, before);
    }

    function cleanZone(card) {
        var zone = card.querySelector(".card-notes");
        if (zone && !zone.children.length) zone.parentNode.removeChild(zone);
    }

    function markCards() {
        toys().forEach(function (t) {
            if (!hasBatt(t)) return;
            var card = document.getElementById("toy-card-" + t.id);
            if (!card || card.querySelector(".batt-note")) return;

            var d = document.createElement("div");
            d.className = "batt-note";
            d.style.cssText =
                "padding:11px 13px; border-radius:12px; margin:0; font-size:12px; font-weight:700; line-height:1.65; " +
                "background:#FFF2F2; border:1px solid #FCA5A5; color:#C62828;";
            d.innerHTML = "🔋 <b>전지함이 나사로 잠기는지 확인하세요.</b> " +
                          "손으로 열리는 뚜껑이면 아기 손에도 열려요.";
            putNote(card, d, 1);
        });
    }
    window.refreshBattMarks = markCards;

    function boot() {
        paint(); markCards();       // 타이머 없이 (예전 0.5초)
        setTimeout(function () { paint(); markCards(); }, 1600);

        ["updateToyView", "renderFavorites", "switchToyMainTab", "closeShelfSheet"].forEach(function (n) {
            var f = window[n];
            if (typeof f !== "function" || f.__safety) return;
            var w = function () {
                var o = f.apply(this, arguments);
                setTimeout(function () { paint(); markCards(); }, 80);
                return o;
            };
            w.__safety = true;
            window[n] = w;
        });
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.toySafetyDebug = function () {
        var all = toys().filter(hasBatt);
        console.log("전지 들어갈 만한 장난감(전체):", all.length + "개");
        all.forEach(function (t) { console.log("   " + t.name); });
        console.log("그중 갖고 계신 것:", myBatt().length + "개");
        console.log("카드에 붙은 안내:", document.querySelectorAll(".batt-note").length + "개");
        console.log("붙었나:", !!document.getElementById(ID));
    };
})();