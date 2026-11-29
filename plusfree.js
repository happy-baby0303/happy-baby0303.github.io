/* ============================================================
   배냇함 — 출시 기념 무료 개방 (plusfree.js)

   구글은 앱 안에서 파는 디지털 상품에 구글 결제를 강제한다.
   그래서 출시 때는 PLUS 결제를 붙이지 않기로 했다.

   문제는 그다음이다.
   결제가 없으니 PLUS 기능을 잠가두면 아무도 못 쓰는 기능이 되고,
   그냥 열어두면 나중에 유료로 바꿀 때 '빼앗겼다' 가 된다.

   세 달 쓰던 사람이 어느 날 자물쇠를 보면 그건 기능 제한이 아니라
   빼앗김이다. 리뷰에 그대로 적힌다.

   그래서 처음부터 말해둔다.

       "지금은 출시 기념으로 모두 열려 있어요"

   처음부터 한정된 것이면 나중에 닫혀도 약속을 지킨 게 된다.

   ⚠️ 약속은 셋이고, 지킬 수 있는 것만 적는다.
      1. 유료로 바꾸기 30일 전에 미리 알린다
      2. 무료 기간에 만든 기록은 계속 볼 수 있다
      3. 안전에 걸리는 정보는 유료로 바꾸지 않는다

   ⚠️ 끝나는 날은 서버에서 정한다 (앱을 다시 올리지 않아도 된다).
      파이어베이스 콘솔 → Firestore → app_settings → flags 문서에
        plusFreeUntil : "2027-06-30"   (문자열)
      을 적으면 다음에 앱을 열 때부터 그 날짜로 바뀐다.
      ⚠️ 적기 전에는 끝나는 날이 없다 — '지금은 모두 열려 있어요 · 끝나는 날은 아직 정하지 않았어요'.
         결제를 붙일 수 있을 때(사업자 · 구글 결제) 날짜를 적는다. 예전에는 2027-01-31 을 기본으로 두어,
         결제도 없는데 그날 PLUS 가 잠기고 열 길이 없게 될 뻔했다.
      ⚠️ 날짜를 적으면 폰마다 그 날짜를 처음 본 날부터 최소 30일은 열어 둔다 (약속 1).
         날짜를 너무 가깝게 적어도, 바꿔 적어도 '30일 전 예고' 는 깨지지 않는다.
      기간이 지나면 자동으로 원래 규칙(결제한 사람만 PLUS)으로 돌아간다.

   index.html 에서 premium.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    /* ---------- 기본값 ----------
       서버 값(app_settings/flags.plusFreeUntil)이 없으면 끝나는 날이 없다 (위 설명).
       ⚠️ 날짜를 적은 뒤에는 앱이 알아서 30일 전에 예고하고 그날 닫습니다. 아래 참조. */
    var UNTIL_DEFAULT = "";          // 비어 있으면 끝나는 날 없이 계속 열림
    var SRV_KEY   = "tosil_plusfree_until_srv";
    var ON        = true;            // false 로 두면 무료 개방을 끈다
    var MIN_DAYS  = 14;              // 늦게 깐 사람도 최소 이만큼은 써본다
    var NOTICE    = 30;              // 끝나기 며칠 전부터 예고할지 (약속한 값)
    /* --------------------------------------- */

    var KEY = "tosil_free_open_until";
    var SEEN_AT = "tosil_plusfree_date_seen";   // { d: 서버 날짜, at: 이 폰이 그 날짜를 처음 본 때 }
    var DAY = 86400000;

    function until() {
        var v = null;
        try { v = localStorage.getItem(SRV_KEY); } catch (e) {}
        return (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : UNTIL_DEFAULT;
    }

    /* 출시 기념 기간이 실제로 끝나는 때 (ms) · 날짜가 없으면 null = 끝나는 날 없음
       ⚠️ 이 폰이 그 날짜를 처음 본 날부터 NOTICE 일은 꼭 남긴다 — 30일 전 예고 약속 */
    function fixedEnd() {
        var u = until();
        if (!u) return null;
        var t = new Date(u + "T23:59:59").getTime();
        if (isNaN(t)) return null;
        var seen = null;
        try { seen = JSON.parse(localStorage.getItem(SEEN_AT) || "null"); } catch (e) {}
        if (!seen || seen.d !== u || !seen.at) {
            seen = { d: u, at: Date.now() };
            try { localStorage.setItem(SEEN_AT, JSON.stringify(seen)); } catch (e) {}
        }
        return Math.max(t, seen.at + NOTICE * DAY);
    }
    function keyOf(ms) {
        var d = new Date(ms);
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    var CARD = "plusfree-card";
    var GOLD = "#B98A2E";

    /* ⚠️ 출시 막바지에 깐 사람은 이틀 쓰고 닫히게 된다. 그건 약속이 아니라 미끼다.
          처음 켠 날을 적어두고, 누구나 최소 MIN_DAYS 는 써보게 한다. */
    function firstRun() {
        var k = "tosil_first_open";
        var v = null;
        try {
            v = localStorage.getItem(k);
            if (!v) { v = String(Date.now()); localStorage.setItem(k, v); }
        } catch (e) {}
        return Number(v) || Date.now();
    }

    function endAt() {
        var fixed = fixedEnd();
        if (fixed === null) return Infinity;          // 끝나는 날을 아직 안 정했다
        var mine  = firstRun() + MIN_DAYS * DAY;
        return Math.max(fixed, mine);
    }

    function freeOpen() {
        if (!ON) return false;
        return Date.now() <= endAt();
    }
    window.isFreeOpen = freeOpen;

    function daysLeft() {
        var e = endAt();
        if (e === Infinity) return Infinity;
        return Math.max(0, Math.ceil((e - Date.now()) / DAY));
    }

    /* ⚠️ 출시 기념 기간이 끝난 뒤에 처음 깐 사람도 MIN_DAYS 동안은 열린다.
          그런데 화면에는 '출시 기념으로 2027년 1월 10일까지 열려 있어요 · 13일 남음' 처럼
          이미 지난 날짜와 남은 날이 같이 나왔다. 그 사람에게는 '처음 14일 체험' 으로 말한다. */
    function promoOver() {
        var fixed = fixedEnd();
        return fixed !== null && Date.now() > fixed;
    }
    function lateTrial() { return promoOver() && freeOpen(); }
    function openEnded() { return fixedEnd() === null; }
    function myEndKey() { return keyOf(endAt()); }
    function promoEndKey() { var f = fixedEnd(); return f === null ? "" : keyOf(f); }

    function pretty(k) {
        var p = String(k).split("-");
        return p.length === 3 ? (Number(p[0]) + "년 " + Number(p[1]) + "월 " + Number(p[2]) + "일") : k;
    }

    /* 큐레이터는 별도 페이지라 이 파일이 없다. 날짜를 남겨두면 그쪽도 읽는다. */
    function shareEnd() { try {
        /* ⚠️ 늦게 설치한 사람은 MIN_DAYS 만큼 더 열리는데, 큐레이터에는 UNTIL 만 넘겨서
              본 앱은 열려 있고 큐레이터는 잠기는 날이 생겼다. 이 사람의 실제 종료일을 넘긴다. */
        // 끝나는 날이 없으면 먼 날짜를 넘긴다 (큐레이터는 날짜만 보고 판단한다 · shared/plusgate.js · plusmark.js)
        if (freeOpen()) localStorage.setItem(KEY, openEnded() ? "2099-12-31" : myEndKey());
        else localStorage.removeItem(KEY);
    } catch (e) {} }
    shareEnd();

    /* 서버에 적힌 끝나는 날을 읽어 온다 (출시일이 정해지면 콘솔에서 한 번 적는다) */
    async function pullServerDate(tries) {
        if (!window.db || typeof window.getDoc !== "function" || typeof window.doc !== "function") {
            if ((tries || 0) < 10) setTimeout(function () { pullServerDate((tries || 0) + 1); }, 1500);
            return;
        }
        try {
            var snap = await window.getDoc(window.doc(window.db, "app_settings", "flags"));
            var v = snap && snap.exists() ? (snap.data() || {}).plusFreeUntil : null;
            var cur = null; try { cur = localStorage.getItem(SRV_KEY); } catch (e) {}
            if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
                if (v !== cur) { localStorage.setItem(SRV_KEY, v); changed(); }
            } else if (cur) { localStorage.removeItem(SRV_KEY); changed(); }
        } catch (e) { /* 오프라인이면 지난번 값을 그대로 쓴다 */ }
    }
    function changed() {
        shareEnd();
        try { if (document.getElementById(CARD)) mountCard(); } catch (e) {}
    }
    setTimeout(function () { pullServerDate(0); }, 2500);

    /* ---------- 무료 기간에는 모두 PLUS ----------
       ⚠️ 진짜 결제 여부는 지우지 않는다. isRealPremium() 으로 남겨둔다.
          나중에 유료로 바꿀 때 '누가 실제로 냈는지' 를 알아야 한다. -------- */

    (function openGate() {
        var orig = window.isPremiumUser;
        if (typeof orig !== "function" || orig.__free) return;

        window.isRealPremium = function () {
            try { return !!orig.apply(this, arguments); } catch (e) { return false; }
        };

        var wrapped = function () {
            if (freeOpen()) return true;
            return window.isRealPremium();
        };
        wrapped.__free = true;
        window.isPremiumUser = wrapped;
    })();

    /* ---------- 결제 안내 시트 맨 위에 붙는 띠 ---------- */

    function banner() {
        if (!freeOpen()) return "";
        return '<div style="background:rgba(185,138,46,0.10); border:1px solid rgba(185,138,46,0.30); ' +
            'border-radius:14px; padding:14px 16px; margin-bottom:16px;">' +
            '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + '; margin-bottom:4px;">' +
                (lateTrial() ? '처음 ' + MIN_DAYS + '일은 PLUS를 그냥 써 보세요' : '지금은 출시 기념으로 모두 열려 있어요') + '</div>' +
            '<div style="font-size:12px; font-weight:700; color:' + GOLD + '; line-height:1.7; ' +
                'word-break:keep-all; opacity:0.92;">' +
                (lateTrial()
                    ? pretty(myEndKey()) + '까지 PLUS 기능을 그냥 쓰실 수 있어요. 끝나기 전에 알려 드릴게요.</div>'
                    : (openEnded() ? 'PLUS 기능을 그냥 쓰실 수 있어요. ' : pretty(promoEndKey()) + '까지 PLUS 기능을 그냥 쓰실 수 있어요. ') +
                      '유료로 바뀔 때는 <b>30일 전에 미리</b> 알려 드릴게요.</div>') +
        '</div>';
    }

    /* PLUS 안내 창(premium.js openUpsell)이 맨 위에 넣는다 */
    window.plusFreeBanner = banner;

    function paintSheetBanner() {
        if (!freeOpen()) return;
        /* 결제 안내 창(showPaywall)이 열릴 때마다 맨 위에 한 번
           ⚠️ 'premium-modal' 은 이름과 달리 나들이 '행사' 를 눌렀을 때 뜨는 창이다. 거기에 이 띠를 넣고 있었다.
              게다가 넣은 띠에 표시(class)가 빠져서 '이미 넣었나' 를 못 알아봤고, 넣는 것 자체가 화면 변화라 0.3초마다 또 넣었다.
              → 행사를 누르면 '출시 기념으로 모두 열려 있어요' 가 끝없이 쌓여 행사 내용이 안 보였다 (앱을 켜 둔 내내 늘었다).
              진짜 결제 창(premium-paywall-modal)에만 넣고, 넣는 띠 자체에 표시를 단다. */
        var sheets = ["premium-paywall-modal", "premium-sheet", "plus-sheet", "paywall-sheet"];
        for (var i = 0; i < sheets.length; i++) {
            var el = document.getElementById(sheets[i]);
            if (!el || el.querySelector(".plusfree-banner")) continue;
            var host = el.querySelector("div") || el;
            var box = document.createElement("div");
            box.innerHTML = banner();
            var b = box.firstChild;
            if (!b) continue;
            b.classList.add("plusfree-banner");
            if (sheets[i] === "premium-paywall-modal") b.style.marginTop = "22px";   // 오른쪽 위 닫기(×) 버튼과 겹치지 않게
            host.insertBefore(b, host.firstChild);
        }
    }

    /* ---------- 설정 탭의 'PLUS 안내' 칸 ---------- */

    /* ⚠️ 설정 탭 맨 아래, 'Made with ♥' 푸터 밑에 붙어서 아무도 못 봤다.
          프로필 · 가족 코드 다음, '앱 설정' 소제목 바로 위에 둔다. 약속은 접어 두고 누르면 펼친다. */
    function cardHTML() {
        var open = freeOpen();
        /* ⚠️ 카드 첫 줄은 '열려 있어요' 인데 약속만 '알려드립니다 · 보실 수 있습니다' 였다 (앱 말투는 '해요').
              줄이 넘치면 둘째 줄이 '·' 밑으로 파고들어 '보실 / 수 있습니다' 처럼 끊겨 보였다 — 점 옆으로 들여 쓴다.
              플레이 앱(라이트)에서는 해열제 · 응급 처치를 숨기므로 그 줄은 처음부터 그리지 않는다
              (playlite.js 도 data-safe-line 을 지운다 — 두 겹) */
        function li(html, attr) {
            return '<div' + (attr || '') + ' style="display:flex; gap:6px;"><span style="flex-shrink:0;">·</span><span style="min-width:0;">' + html + '</span></div>';
        }
        var lite = typeof window.isPlayLite === 'function' && window.isPlayLite();
        var promise =
            '<details style="margin-top:12px;">' +
                '<summary style="font-size:12.5px; font-weight:800; color:var(--text-sub); cursor:pointer; list-style:none;">' +
                    '유료로 바뀔 때 지킬 것 ›</summary>' +
                '<div style="margin-top:10px; background:var(--bg-sub); border-radius:12px; padding:13px 15px; ' +
                    'font-size:12.5px; font-weight:700; color:var(--text-s); line-height:1.8; word-break:keep-all; display:flex; flex-direction:column; gap:4px;">' +
                    li('바뀌기 <b>30일 전</b>에 앱에서 먼저 알려 드려요') +
                    li('무료 기간에 담은 <b>사진 · 소리 · 편지 · 기록은 계속 보실 수 있어요</b>') +
                    li('무료 기간에 등록한 <b>둘째 · 셋째 아이도 그대로</b> 쓰실 수 있어요') +
                    li('할머니 · 시터 <b>돌봄 화면(도우미 1명)은 계속 무료</b>예요. 무료 기간에 연결한 도우미도 그대로 쓰실 수 있어요') +
                    (lite ? '' : li('해열제 간격, 응급 처치 같은 <b>안전 정보는 계속 무료</b>예요', ' data-safe-line="1"')) +
                '</div>' +
            '</details>';
        return '<div style="display:flex; align-items:center; gap:10px;">' +
                '<svg class="bn-ico" width="22" height="22" aria-hidden="true"><use href="#bn-gift"/></svg>' +   // ⚠️ 예전엔 🎁 · ✨ 이모지
                '<span style="font-size:15px; font-weight:900; color:var(--text-m);">PLUS</span>' +
                (open
                    ? '<span style="margin-left:auto; font-size:11px; font-weight:900; color:' + GOLD + '; ' +
                      'background:rgba(185,138,46,0.12); padding:5px 10px; border-radius:9px;">' + (lateTrial() ? '체험 중' : '무료 개방 중') + '</span>'
                    : '') +
            '</div>' +
            '<div style="font-size:13px; font-weight:700; color:var(--text-m); line-height:1.7; word-break:keep-all; margin-top:6px;">' +
                (open ? (lateTrial()
                            ? '처음 ' + MIN_DAYS + '일 체험으로 <b>' + pretty(myEndKey()) + '</b>까지 열려 있어요 · ' + daysLeft() + '일 남음'
                            : openEnded()
                                ? '출시 기념으로 지금은 <b>모두 열려 있어요</b>. 끝나는 날은 아직 정하지 않았어요.'
                                : '출시 기념으로 <b>' + pretty(promoEndKey()) + '</b>까지 모두 열려 있어요 · ' + daysLeft() + '일 남음')
                      : 'PLUS 기능과 요금은 준비되는 대로 안내드릴게요.') +
            '</div>' + promise;
    }

    function findLeaf(root, text) {
        var all = root.querySelectorAll("div, h1, h2, h3, span, p");
        for (var i = 0; i < all.length; i++) {
            var el = all[i];
            if (el.children.length || (el.closest && el.closest("#" + CARD))) continue;
            if ((el.textContent || "").trim() === text) return el;
        }
        return null;
    }

    function mountCard() {
        var host = document.getElementById("tab-settings");
        if (!host) return;
        var old = document.getElementById(CARD);
        var box = old || document.createElement("div");
        if (!old) {
            box.id = CARD;
            box.style.cssText = "background:var(--bg-card); padding:18px 20px; border-radius:16px; " +
                "border:1px solid rgba(185,138,46,0.28); margin-bottom:12px; box-sizing:border-box; width:100%;";
        }
        box.innerHTML = cardHTML();
        var anchor = findLeaf(host, "앱 설정");
        if (anchor && anchor.parentNode) {
            if (anchor.previousSibling !== box) anchor.parentNode.insertBefore(box, anchor);
        } else if (!old) {
            var shell = host.firstElementChild || host;
            shell.insertBefore(box, shell.children[1] || null);    // 못 찾으면 맨 위 카드 바로 다음
        }
    }
    window.refreshPlusFreeCard = mountCard;

    (function hookSettings() {
        var origin = window.renderSettingsTab;
        window.renderSettingsTab = function () {
            var out;
            if (typeof origin === "function") out = origin.apply(this, arguments);
            mountCard();                    // 그린 그 자리에서 — 0.06초 뒤에 붙으면 아래 카드가 그만큼 밀렸다
            setTimeout(mountCard, 60);
            return out;
        };
    })();

    /* ---------- 30일 전 예고 · 끝난 뒤 인사 ----------
       ⚠️ 이건 사람이 기억해서 누르는 게 아니라 앱이 알아서 한다.
          "30일 전에 알려드린다" 를 약속해놓고 잊으면 그게 제일 나쁘다. -------- */

    var SEEN = "tosil_free_notice_seen";

    function noticeHTML(kind, n) {
        var end = freeOpen();
        return '<div id="plusfree-notice" style="display:flex; align-items:flex-start; gap:11px; ' +
            'background:rgba(185,138,46,0.10); border:1px solid rgba(185,138,46,0.28); ' +
            'border-radius:18px; padding:14px 16px; margin-bottom:20px;">' +
            '<svg class="bn-ico" width="22" height="22" aria-hidden="true" style="margin-top:1px;"><use href="#bn-gift"/></svg>' +   // ⚠️ 예전엔 🎁 · 🙏 이모지
            '<div style="flex:1; min-width:0;">' +
                '<div style="font-size:13.5px; font-weight:900; color:' + GOLD + '; margin-bottom:3px;">' +
                    (end ? (lateTrial() ? "PLUS 체험이 " : "PLUS 무료 개방이 ") + n + "일 남았어요"
                         : (endAt() > (fixedEnd() || 0) ? "PLUS 체험이 끝났어요" : "출시 기념 무료 개방이 끝났어요")) + '</div>' +
                '<div style="font-size:12px; font-weight:700; color:' + GOLD + '; line-height:1.7; ' +
                    'word-break:keep-all; opacity:0.92;">' +
                    (end
                        ? "지금까지 담으신 사진·소리·편지·기록은 <b>그 뒤에도 그대로 보실 수 있어요.</b>"
                        : "그동안 담으신 기록은 <b>그대로 있습니다.</b> 새로 만드는 기능만 PLUS로 바뀌었어요.") +
                '</div>' +
            '</div>' +
            '<div onclick="window.dismissFreeNotice()" style="font-size:17px; font-weight:300; ' +
                'color:' + GOLD + '; flex-shrink:0; cursor:pointer; padding:0 2px; line-height:1;">×</div>' +
        '</div>';
    }

    window.dismissFreeNotice = function () {
        try { localStorage.setItem(SEEN, new Date().toISOString().slice(0, 10)); } catch (e) {}
        var el = document.getElementById("plusfree-notice");
        if (el) el.remove();
    };

    function mountNotice() {
        if (!ON) return;
        var n = daysLeft();
        var ended = !freeOpen();
        if (!ended && n > NOTICE) return;                 // 아직 예고할 때가 아니다 (끝나는 날이 없으면 Infinity)

        /* 닫으면 일주일은 안 뜬다. 매일 뜨면 그것도 성가시다. */
        try {
            var seen = localStorage.getItem(SEEN);
            if (seen && (Date.now() - new Date(seen + "T00:00:00").getTime()) < 7 * 86400000) return;
        } catch (e) {}
        if (document.getElementById("plusfree-notice")) return;

        var anchor = document.getElementById("home-month-gift") ||
                     document.getElementById("home-memory-card") ||
                     document.getElementById("now-status-card");
        if (!anchor || !anchor.parentNode) return;

        var box = document.createElement("div");
        box.innerHTML = noticeHTML(ended ? "end" : "soon", n);
        anchor.parentNode.insertBefore(box.firstChild, anchor);
    }
    window.refreshFreeNotice = mountNotice;

    /* ---------- 얼리버드 신청 잠재우기 ----------
       결제를 아직 안 붙였는데 '얼리버드 신청' 이 살아 있으면
       "승인되면 첫 1개월 무료" 같은, 지금 지킬 수 없는 약속이 다시 뜬다.
       무료 개방 중에는 그냥 닫는다. 기간이 끝나면 원래대로 돌아간다.
       ⚠️ 이 함수는 index.html 안에서 늦게 만들어진다. 생길 때까지 지켜본다. */
    (function calmEarlyBird() {
        var n = 0;
        var t = setInterval(function () {
            var orig = window.upgradeToEarlyBirdVIP;
            if (typeof orig === "function" && !orig.__free) {
                var w = function () {
                    if (freeOpen()) {
                        var el = document.getElementById("vip-modal-overlay");
                        if (el) el.style.display = "none";
                        if (typeof window.showToast === "function") {
                            window.showToast("지금은 모두 열려 있어요");
                        }
                        return;
                    }
                    return orig.apply(this, arguments);
                };
                w.__free = true;
                window.upgradeToEarlyBirdVIP = w;
                clearInterval(t);
                return;
            }
            if (++n > 25) clearInterval(t);
        }, 200);
    })();

    function boot() {
        setTimeout(mountNotice, 2200);
        setInterval(mountNotice, 30 * 60000);
        setTimeout(mountCard, 1800);
        if (window.MutationObserver) {
            var t = null;
            new MutationObserver(function () {
                if (t) return;
                t = setTimeout(function () { t = null; paintSheetBanner(); }, 300);
            }).observe(document.body, { childList: true, subtree: true });
        }
        setTimeout(paintSheetBanner, 1500);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    /* ---------- 점검용 ---------- */
    window.freeOpenDebug = function () {
        console.log("무료 개방:", freeOpen() ? "켜짐" : "꺼짐");
        console.log("종료일:", until() || "없음 (계속 열림)", "· 이 폰 실제 종료:", openEnded() ? "없음" : myEndKey(),
                    "· 남은 날:", openEnded() ? "-" : daysLeft() + "일", "· 서버 값:", localStorage.getItem(SRV_KEY) || "없음");
        console.log("이 사람이 실제로 결제했나:",
            (typeof window.isRealPremium === "function") ? window.isRealPremium() : "확인 불가");
        console.log("앱이 PLUS 로 보나:", window.isPremiumUser());
        console.log("설정 칸 붙음:", !!document.getElementById(CARD));
        console.log("큐레이터에 넘긴 날짜:", localStorage.getItem(KEY) || "없음");
    };
})();