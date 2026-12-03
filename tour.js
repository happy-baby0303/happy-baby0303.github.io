/* ============================================================
   배냇함 — 로그인 없이 둘러보기 (tour.js)

   ⚠️ 처음 여는 폰에는 '카카오로 시작하기' 하나뿐이었다.
      무엇을 하는 앱인지 보려면 먼저 가입해야 했다 (외부 평가에서 짚은 것).
   → 시작 화면의 '먼저 둘러볼게요' 를 누르면, 로그인 전에 실제 화면을 한 장씩 넘겨 본다.
      ⚠️ 견본 계정 · 견본 기록은 만들지 않는다. 지우다 남는 것이 없고, 서버에 아무것도 쓰지 않는다.
      ⚠️ 그림은 열 때만 받는다 (tour/*.webp · 장마다 20KB 안쪽). 처음 여는 화면을 무겁게 하지 않는다.
         그림은 블로그 '배냇함 소식' 화면에서 카드만 잘라 냈다 — 바깥 여백까지 넣으면 글씨가 너무 작았다.
      ⚠️ 바탕화면 위젯은 안드로이드에만 있다. 아이폰에서는 그 장을 뺀다 (없는 기능을 보여 주지 않는다).
   아래 '카카오로 시작하기' 는 시작 화면의 단추와 같은 길(window.loginWithKakao) · 같은 모양(글자만, 카카오 그림은 그리지 않는다)이다.
   뒤로가기는 backbutton.js 가 closeTour 로 닫는다.
   ============================================================ */
(function () {
    'use strict';

    var SLIDES = [
        /* ⚠️ 첫 두 장이 맘마 기록 · 짝꿍 초대였다. 이 앱만 있는 것(한 달이 함 하나로 · 연대기)은 다섯째 장에야 나왔다 (외부 평가, 빌드 232).
              인스타에서 '배냇함' 을 보고 온 사람이 처음 보는 장이 그것이어야 한다 */
        { img: 'tour/month.webp', w: 510, h: 760,  t: '하루 한 칸, 한 달이 함 하나로',   s: '사진 · 목소리 · 한 줄을 담으면 칸이 차요\n열두 달이 모이면 첫 해 책이 돼요' },
        { img: 'tour/chron.webp', w: 553, h: 760,  t: '태어난 날부터 쌓이는 연대기',     s: '그날의 편지와 기념일이\n날마다 한 줄씩 남아요' },
        { img: 'tour/home.webp', w: 760, h: 616,   t: '맘마 · 기저귀 · 잠, 한눈에',   s: '마지막으로 먹은 지 얼마나 됐는지\n묻지 않아도 보여요' },
        { img: 'tour/rec.webp', w: 476, h: 760,    t: '누르면 바로 적혀요',           s: '분유 · 모유 · 이유식, 시각은 저절로 들어가요' },
        { img: 'tour/pair.webp', w: 760, h: 640,   t: '짝꿍 폰에도 바로 떠요',         s: '한 사람이 적으면 다른 사람 폰에도 보여요\n할머니 · 할아버지 · 시터까지 다섯 명, 무료예요' },
        { img: 'tour/widget.webp', w: 760, h: 697, t: '바탕화면에서 바로',             s: '앱을 열지 않아도 먹은 지 · 간 지가 보여요', android: true },
        { img: 'tour/qa.webp', w: 636, h: 760,     t: '둘이 같이 남기는 육아 문답',     s: '같은 날을 서로 어떻게 기억하는지 남겨요' }
    ];

    var ID = 'ob-tour';

    function isIOS() {
        var ua = navigator.userAgent || '';
        return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    }
    function slides() { var ios = isIOS(); return SLIDES.filter(function (x) { return !(x.android && ios); }); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function style() {
        if (document.getElementById('ob-tour-style')) return;
        var st = document.createElement('style');
        st.id = 'ob-tour-style';
        st.textContent =
            '#ob-tour { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 10000000; background: #F7F3EE;' +
            '  display: flex; flex-direction: column; align-items: center; opacity: 0; transition: opacity .22s ease; }' +
            '#ob-tour.on { opacity: 1; }' +
            '#ob-tour .tr-wrap { width: 100%; max-width: 480px; height: 100%; display: flex; flex-direction: column; }' +
            '#ob-tour .tr-top { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 6px 22px;' +
            '  padding-top: max(14px, env(safe-area-inset-top)); }' +
            '#ob-tour .tr-name { font-size: 14px; font-weight: 800; color: #8A7F76; }' +
            '#ob-tour .tr-x { width: 40px; height: 40px; border: none; background: transparent; color: #8A7F76; cursor: pointer;' +
            '  display: flex; align-items: center; justify-content: center; border-radius: 12px; }' +
            '#ob-tour .tr-track { flex: 1; min-height: 0; display: flex; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory;' +
            '  -webkit-overflow-scrolling: touch; scrollbar-width: none; }' +
            '#ob-tour .tr-track::-webkit-scrollbar { display: none; }' +
            '#ob-tour .tr-slide { flex: 0 0 100%; scroll-snap-align: center; scroll-snap-stop: always; display: flex; flex-direction: column;' +
            '  align-items: center; justify-content: center; padding: 0 24px; box-sizing: border-box; text-align: center; }' +
            '#ob-tour .tr-img { display: block; width: auto; height: auto; max-width: 300px; max-height: 300px;' +
            '  max-width: min(88vw, 420px); max-height: min(54vh, 460px); border-radius: 18px; }' +
            '#ob-tour .tr-t { margin: 14px 0 0; font-size: 20px; font-weight: 800; color: #3B322C; letter-spacing: -0.5px; line-height: 1.4; word-break: keep-all; }' +
            '#ob-tour .tr-s { margin: 8px 0 0; font-size: 14px; font-weight: 600; color: #8A7F76; line-height: 1.65; word-break: keep-all; white-space: pre-line; }' +
            '#ob-tour .tr-foot { padding: 10px 24px; padding-bottom: max(24px, env(safe-area-inset-bottom)); }' +
            '#ob-tour .tr-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; min-height: 36px; }' +
            '#ob-tour .tr-dots { display: flex; gap: 6px; }' +
            '#ob-tour .tr-dots i { width: 7px; height: 7px; border-radius: 4px; background: #DCD3C8; transition: width .2s, background .2s; }' +
            '#ob-tour .tr-dots i.on { width: 20px; background: #7F77DD; }' +
            '#ob-tour .tr-next { border: none; background: transparent; font-family: inherit; font-size: 14.5px; font-weight: 800; color: #4A413C;' +
            '  cursor: pointer; padding: 8px 4px 8px 12px; }' +
            '#ob-tour .tr-go { width: 100%; padding: 17px; border-radius: 16px; background: #FEE500; color: #3B322C; font-family: inherit;' +
            '  font-weight: 900; font-size: 16px; border: none; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 8px; }';
        document.head.appendChild(st);
    }

    function paint(box, i, n) {
        var dots = box.querySelectorAll('.tr-dots i');
        for (var k = 0; k < dots.length; k++) dots[k].className = k === i ? 'on' : '';
        var nx = box.querySelector('.tr-next');
        if (nx) nx.style.visibility = i >= n - 1 ? 'hidden' : 'visible';
    }

    window.openTour = function () {
        if (document.getElementById(ID)) return;
        style();
        var list = slides(), n = list.length;
        var box = document.createElement('div');
        box.id = ID;
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-label', '배냇함 둘러보기');
        box.innerHTML =
            '<div class="tr-wrap">' +
                '<div class="tr-top"><span class="tr-name">배냇함 둘러보기</span>' +
                    '<button type="button" class="tr-x" aria-label="닫기" onclick="window.closeTour()">' +
                        '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
                    '</button></div>' +
                '<div class="tr-track">' +
                    list.map(function (x, i) {
                        return '<section class="tr-slide" aria-label="' + (i + 1) + ' / ' + n + '">' +
                            '<img class="tr-img" src="' + x.img + '" width="' + x.w + '" height="' + x.h + '" alt="' + esc(x.t) + '" decoding="async"' + (i > 1 ? ' loading="lazy"' : '') + '>' +
                            '<h2 class="tr-t">' + esc(x.t) + '</h2>' +
                            '<p class="tr-s">' + esc(x.s) + '</p>' +
                        '</section>';
                    }).join('') +
                '</div>' +
                '<div class="tr-foot">' +
                    '<div class="tr-row"><div class="tr-dots">' + list.map(function () { return '<i></i>'; }).join('') + '</div>' +
                        '<button type="button" class="tr-next" onclick="window.tourNext()">다음 ›</button></div>' +
                    '<button type="button" class="tr-go" onclick="window.tourStart()">카카오로 시작하기</button>' +
                '</div>' +
            '</div>';
        document.body.appendChild(box);

        var track = box.querySelector('.tr-track'), cur = 0, raf = 0;
        track.addEventListener('scroll', function () {
            if (raf) return;
            raf = requestAnimationFrame(function () {
                raf = 0;
                var w = track.clientWidth || 1;
                var i = Math.max(0, Math.min(n - 1, Math.round(track.scrollLeft / w)));
                if (i !== cur) { cur = i; paint(box, cur, n); }
            });
        }, { passive: true });
        paint(box, 0, n);
        requestAnimationFrame(function () { box.classList.add('on'); });
        try { if (typeof window.gtag === 'function') window.gtag('event', 'tour_open'); } catch (e) {}
    };

    window.tourNext = function () {
        var box = document.getElementById(ID);
        if (!box) return;
        var track = box.querySelector('.tr-track');
        var w = track.clientWidth || 1;
        var i = Math.round(track.scrollLeft / w) + 1;
        try { track.scrollTo({ left: i * w, behavior: 'smooth' }); } catch (e) { track.scrollLeft = i * w; }
    };

    window.closeTour = function () {
        var box = document.getElementById(ID);
        if (box && box.parentNode) box.parentNode.removeChild(box);
    };

    window.tourStart = function () {
        try { if (typeof window.gtag === 'function') window.gtag('event', 'tour_start'); } catch (e) {}
        window.closeTour();
        if (typeof window.loginWithKakao === 'function') window.loginWithKakao();
    };
})();
