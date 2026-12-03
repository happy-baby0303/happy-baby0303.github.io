/* ============================================================
   배냇함 — 큐레이터 이모지 → 배냇함 표시 (marks.js)

   ⚠️ 큐레이터 다섯 곳에 원색 이모지가 770곳 넘게 있었다 (⭕ ❌ ⚠️ 🚨 🔥 🥩 🧸 🚗 …).
      홈 · 기록 화면은 모두 배냇함 그림(bn-…)인데 큐레이터만 폰마다 모양이 다른 원색 이모지였다 (외부 평가에서 짚은 것).
      자료(data.js)의 ⭕ · ❌ 는 코드가 읽는 표시라서(cabin.includes('⭕') 같은 것) 자료는 그대로 두고, 화면에 그릴 때만 바꾼다.
      770곳을 손으로 고치면 다음에 누가 이모지를 또 넣어도 모른다 — 여기 한 곳에서 지킨다.

   바꾸는 법
     1. 뜻이 있는 표시  ⭕ ✅ ❌ ⚠️ 🚨 🔴 🟡 🟢 🔥 ⭐  → 작은 배냇함 표시 (그림이 이 안에 다 있어 '이미지로 저장' 에도 나온다)
     2. 그것만 있는 큰 칸 (그림 칸 · 그림 단추, 글씨 19px 넘게) → 배냇함 그림 (shared/bn.svg). 모르는 이모지는 그대로 둔다 (빈 칸이 안 생기게)
     3. 글 앞뒤에 붙은 꾸밈 이모지 (👶 2인 확장성 · 🚗 세단 · ⏱️ 10분) → 뺀다. 글이 뜻을 다 말한다
   ⚠️ 입력칸 · 글상자 · script · style 은 건드리지 않는다. select 의 option 은 그림을 못 넣어 빼기만 한다.
   ⚠️ 새로 그려지는 칸(결과 카드 · 탭 · 시트)도 따라간다 (MutationObserver) — 한 프레임에 한 번만 모아서.
   ⚠️ \p{Extended_Pictographic} 을 못 읽는 아주 옛 웹뷰에서는 아무것도 안 한다 (이모지가 그대로 보일 뿐 고장 나지 않는다).
   ⚠️ 카톡 공유 글 · 복사 글은 화면이 아니라 문자열이라 여기서 안 바뀐다 (메시지 속 이모지는 괜찮다).
   ============================================================ */
(function () {
    'use strict';
    var RE;
    try {
        RE = new RegExp('(?:\\p{Extended_Pictographic}|\\p{Regional_Indicator})(?:\\uFE0F|\\u20E3|\\u200D(?:\\p{Extended_Pictographic})\\uFE0F?|[\\u{1F3FB}-\\u{1F3FF}])*', 'gu');
    } catch (e) { return; }
    if (!('content' in document.createElement('template')) || !window.MutationObserver || !String.fromCodePoint) return;

    /* 글자 기호로 쓰는 것 — 이모지 모양(FE0F)이 붙지 않으면 그대로 둔다 */
    var TEXTY = '♥©®™‼⁉↔↕↖↗↘↙↩↪▪▫▶◀◻◼◽◾✔✖➡⤴⤵〰〽✳✴❇';
    var ARROW = { '⬆': '↑', '⬇': '↓', '↕': '↕', '↔': '↔', '➡': '→', '⬅': '←' };

    /* 1. 뜻이 있는 표시 — 그림이 이 안에 다 있다 (밖의 파일을 부르지 않는다) */
    function svg(inner, label) {
        return '<svg class="bn-mark" width="1em" height="1em" viewBox="0 0 24 24" role="img" aria-label="' + label + '" ' +
            'style="display:inline-block; width:1em; height:1em; vertical-align:-0.14em; flex-shrink:0;">' + inner + '</svg>';
    }
    function dot(c, label) { return svg('<circle cx="12" cy="12" r="6.2" fill="' + c + '"/>', label); }
    var MARK = {
        '⭕': svg('<circle cx="12" cy="12" r="7.6" fill="none" stroke="#7F77DD" stroke-width="3"/>', '됨'),                                        // ⭕
        '✅': svg('<path d="M5.5 12.6l4.2 4.1 8.8-9.4" fill="none" stroke="#5E9C88" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>', '확인'),  // ✅
        '✔': svg('<path d="M5.5 12.6l4.2 4.1 8.8-9.4" fill="none" stroke="#5E9C88" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>', '확인'),  // ✔️ (FE0F 붙은 것만)
        '☑': svg('<path d="M5.5 12.6l4.2 4.1 8.8-9.4" fill="none" stroke="#5E9C88" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>', '확인'),  // ☑️
        '❌': svg('<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#C8574D" stroke-width="3.2" stroke-linecap="round"/>', '안 됨'),            // ❌
        '❎': svg('<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#C8574D" stroke-width="3.2" stroke-linecap="round"/>', '안 됨'),            // ❎
        '✖': svg('<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#C8574D" stroke-width="3.2" stroke-linecap="round"/>', '안 됨'),            // ✖️ (FE0F 붙은 것만)
        '⚠': svg('<path d="M12 3.6L21.4 19.6H2.6Z" fill="#F3E3BC" stroke="#B98A2E" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 9.4v4.8" stroke="#8A6420" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="16.9" r="1.35" fill="#8A6420"/>', '주의'),  // ⚠️
        '🚨': svg('<path d="M12 3.6L21.4 19.6H2.6Z" fill="#F6D7D2" stroke="#C8574D" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 9.4v4.8" stroke="#A3443B" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="16.9" r="1.35" fill="#A3443B"/>', '꼭 확인'),  // 🚨
        '❗': svg('<path d="M12 5v9" stroke="#C8574D" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="18.6" r="1.8" fill="#C8574D"/>', '주의'),  // ❗
        '❕': svg('<path d="M12 5v9" stroke="#B98A2E" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="18.6" r="1.8" fill="#B98A2E"/>', '주의'),  // ❕
        '🔴': dot('#D9785B', '빨강'), '🟠': dot('#E8954A', '주황'), '🟡': dot('#E3BE6A', '노랑'),
        '🟢': dot('#5E9C88', '초록'), '🔵': dot('#7F77DD', '파랑'), '⚪': dot('#DCD3C8', '흰색'), '⚫': dot('#4A413C', '검정'),
        '🟣': dot('#9C8FE0', '보라'), '🟤': dot('#9C7A5B', '갈색'),
        '🔥': svg('<path d="M12 3.4c.9 3.1 4.6 5 4.6 9.4a4.6 4.6 0 0 1-9.2 0c0-2.3 1.2-3.7 2.3-4.9.2 1.5 1 2.4 1.9 2.4 0-2.6-.4-4.7.4-6.9z" fill="#E8954A"/>', '힘'),  // 🔥 (놀이 힘 빼기 단계)
        '⭐': svg('<path d="M12 3.8l2.4 5 5.4.6-4 3.7 1.1 5.4L12 15.8l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="#E3BE6A"/>', '별'),            // ⭐
        '🌟': svg('<path d="M12 3.8l2.4 5 5.4.6-4 3.7 1.1 5.4L12 15.8l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="#E3BE6A"/>', '별')       // 🌟
    };
    /* ✔ ✖ 는 글자 기호로도 쓴다 — 이모지 모양(FE0F)이 붙었을 때만 표시로 */
    var MARK_NEEDS_FE0F = { '✔': 1, '✖': 1 };

    /* 2. 큰 그림 칸 — shared/bn.svg 의 배냇함 그림 */
    var ICON = {};
    function put(list, id) { list.split(' ').forEach(function (e) { ICON[e] = id; }); }
    put('🍼', 'bottle');                                                                   // 🍼
    put('🥄', 'spoon');                                                                    // 🥄
    put('🥣 🍚 🍽 🍲 🍱 🍳 🥘', 'bowl');  // 🥣 🍚 🍽 🍲 🍱 🍳 🥘
    put('🥩 🍖 🍗 🐟 🦐', 'meat');                 // 🥩 🍖 🍗 🐟 🦐
    put('🥦 🥬 🥕 🌽 🥔 🍠 🌱 🌿 🫘', 'leaf');  // 🥦 🥬 🥕 🌽 🥔 🍠 🌱 🌿 🫘
    put('🍎 🍌 🍓 🍐 🍑 🍇 🍊', 'apple');  // 🍎 🍌 🍓 🍐 🍑 🍇 🍊
    put('🧊', 'cube');                                                                     // 🧊
    put('🌙 🌛 🌜 🛌 😴 💤', 'moon');    // 🌙 🌛 🌜 🛌 😴 💤
    put('☀ 🌞 🔆 🌤', 'sun');                                     // ☀ 🌞 🔆 🌤
    put('💧 🚿 🛁 🫧 🌊 🚰 💦', 'drop');  // 💧 🚿 🛁 🫧 🌊 🚰 💦
    put('🧴 🧼', 'lotion');                                                      // 🧴 🧼
    put('🛒 👜 🎒 🛍', 'bag');                               // 🛒 👜 🎒 🛍
    put('📅 🗓 📆', 'cal');                                            // 📅 🗓 📆
    put('📷 📸 🖼', 'photo');                                          // 📷 📸 🖼
    put('🎁 🎈 🎀', 'gift');                                           // 🎁 🎈 🎀
    put('🔔 📢 📣', 'bell');                                           // 🔔 📢 📣
    put('✏ 📝 ✍ 🖊', 'pencil');                                        // ✏ 📝 ✍ 🖊
    put('💌 ✉ 📩 📨', 'mail');                                    // 💌 ✉ 📩 📨
    put('📦', 'parcel');                                                                   // 📦
    put('💰 💸 🐷 💵 🪙', 'piggy');                // 💰 💸 🐷 💵 🪙
    put('💊', 'pill');                                                                     // 💊
    put('🌡 🤒', 'thermo');                                                      // 🌡 🤒
    put('📏 📐 ⚖', 'ruler');                                                // 📏 📐 ⚖
    put('🩹 🧰 🏥 🚑', 'medkit');                            // 🩹 🧰 🏥 🚑
    put('❤ 💕 💗 💛 🤍 🧡 💜 💖 💝', 'heart');  // ❤ 💕 💗 💛 🤍 🧡 💜 💖 💝
    put('🔍 🔎', 'search');                                                      // 🔍 🔎
    put('📖 📚 📗 📘 📕', 'book');                 // 📖 📚 📗 📘 📕
    put('🏷 🔖', 'tag');                                                         // 🏷 🔖
    put('🧸 🐻 🧩 🪀 🪁 🎪 🎠 🎡', 'bear');  // 🧸 🐻 🧩 🪀 🪁 🎪 🎠 🎡
    put('🚗 🚙 🚘 🚐 💺 🚖 🚕', 'car');  // 🚗 🚙 🚘 🚐 💺 🚖 🚕
    put('👶 🚼', 'stroller');                                                    // 👶 🚼
    put('👕 🧥 🧦 🧢 🧣', 'onesie');               // 👕 🧥 🧦 🧢 🧣
    put('🫙 🍯', 'jar');                                                         // 🫙 🍯
    put('🥛', 'can');                                                                      // 🥛
    put('👀', 'search');                                                                   // 👀
    put('👵 👴 👩 👨 🧑 👪 👣 🚶', 'person');  // 👵 👴 👩 👨 🧑 👪 👣 🚶
    put('😭 😢 😩 😫 😣 😤 😖 😞 😟 😰 😥 🥺 😡 😠 🤯 🤮', 'cry');  // 😭 😢 😩 😫 😣 😤 😖 😞 😟 😰 😥 🥺 😡 😠 🤯 🤮
    put('😍 🥰 😊 🙂 😀 😃 😄 😁 🤗 ☺', 'heart');  // 😍 🥰 😊 🙂 😀 😃 😄 😁 🤗 ☺
    put('🤔 ❓ ❔ ⁉', 'ask');                                                // 🤔 ❓ ❔ ⁉
    put('🔄 🔁 🔃 ♻', 'renew');                                 // 🔄 🔁 🔃 ♻
    put('🤱', 'breast');                                                                   // 🤱
    put('😣 😖 😫', 'fuss');                                // 😣 😖 😫 — bn-cry 는 작게 보면 웃는 얼굴로 읽혔다 (빌드 232)
    put('🔗 ⛓', 'link');                                                // 🔗 ⛓ (ISOFIX · 연결)
    put('🙅 🙋 🙆 ✋ 🤚 👋 👍 👌 🙌 👏 🤏 🔓 🔒', 'hand');  // 🙅 🙋 🙆 ✋ 🤚 👋 👍 👌 🙌 👏 🤏 🔓 🔒
    put('🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛 ⏰ ⏱ ⏲ ⌛ ⏳', 'cal');  // 🕐…🕛 ⏰ ⏱ ⏲ ⌛ ⏳
    put('⚙ 🔧 🔩 🛠', 'gear');                                // ⚙ 🔧 🔩 🛠
    put('🏆 🥇 🎖 🏅 🎯', 'medal');            // 🏆 🥇 🎖 🏅 🎯
    put('💬 🗨 🗯', 'qa');                                           // 💬 🗨 🗯
    put('📋 📄 📃 🗒', 'note');                           // 📋 📄 📃 🗒
    put('💩', 'poop');                                                                     // 💩
    put('💉', 'syringe');                                                                  // 💉
    put('📞 ☎ 📱 📲', 'phone');                                 // 📞 ☎ 📱 📲
    put('🏠 🏡 🚪', 'door');                                         // 🏠 🏡 🚪
    put('☁ 🌧 ⛅ ☔ 🌂', 'rain');                                 // ☁ 🌧 ⛅ ☔ 🌂
    put('⚡ 🔋', 'renew');                                                            // ⚡ 🔋 (충전 · 건전지)
    put('🚦 🚥', 'apple');                                                      // 🚦 (알레르기 신호등 — 음식 그림)

    var BASE = '../shared/bn.svg';
    try { if (document.currentScript && document.currentScript.src) BASE = new URL('bn.svg', document.currentScript.src).href.split('?')[0]; } catch (e) {}
    function icon(id, px) {
        return '<svg class="bn-emo" width="' + px + '" height="' + px + '" aria-hidden="true" style="display:inline-block; vertical-align:middle; color:#5B4636;">' +   // 이모지처럼 칸의 글 정렬(가운데 · 왼쪽)을 따른다
            '<use href="' + BASE + '#bn-' + id + '"/></svg>';
    }

    function bare(e) { return e.replace(/[️⃣]/g, '').replace(/\uD83C[\uDFFB-\uDFFF]/g, ''); }
    function first(e) { var b = bare(e); return b ? String.fromCodePoint(b.codePointAt(0)) : ''; }
    function keepTexty(e) { var b = bare(e); return b.length === 1 && TEXTY.indexOf(b) > -1 && e.indexOf('️') < 0; }
    function markOf(e) {
        var b = first(e);
        if (!MARK[b]) return null;
        if (MARK_NEEDS_FE0F[b] && e.indexOf('️') < 0) return null;
        return MARK[b];
    }
    var tpl = document.createElement('template');
    function nodeOf(html) { tpl.innerHTML = html; return tpl.content.firstChild; }

    var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1, TEMPLATE: 1, CODE: 1, PRE: 1 };
    var SVGNS = 'http://www.w3.org/2000/svg';

    /* 글 마디 하나를 고친다. 바꿀 것이 없으면 아무것도 건드리지 않는다 (그래야 MutationObserver 가 끝없이 돌지 않는다) */
    function fix(node) {
        var t = node.nodeValue;
        if (!t) return;
        RE.lastIndex = 0;
        if (!RE.test(t)) return;
        var el = node.parentNode;
        if (!el || el.nodeType !== 1 || SKIP[el.tagName] || el.namespaceURI === SVGNS || el.isContentEditable) return;
        if (el.closest && el.closest('[data-keep-emoji]')) return;

        /* 조각으로 나눈다: { t: 글 } · { e: 이모지 } */
        var segs = [], last = 0, m, buf = '';
        RE.lastIndex = 0;
        while ((m = RE.exec(t))) {
            var e = m[0];
            buf += t.slice(last, m.index); last = m.index + e.length;
            if (keepTexty(e)) { buf += e; continue; }
            var b = bare(e);
            if (ARROW[b]) { buf += ARROW[b]; continue; }
            segs.push({ t: buf }); buf = '';
            segs.push({ e: e });
        }
        buf += t.slice(last);
        segs.push({ t: buf });
        var emos = segs.filter(function (x) { return x.e; });
        var joined = segs.map(function (x) { return x.e ? '' : x.t; }).join('');
        if (!emos.length) { if (joined !== t) node.nodeValue = joined; return; }

        /* select 의 option · 창 제목 — 그림을 못 넣는다. 빼기만 */
        if (el.tagName === 'OPTION' || el.tagName === 'SELECT' || el.tagName === 'TITLE' || el.tagName === 'OPTGROUP') {
            var plain = joined.replace(/ {2,}/g, ' ').replace(/^\s+/, '');
            if (plain !== t) node.nodeValue = plain;
            return;
        }

        var onlyEmoji = !/\S/.test(joined), px = 0, big = false;
        if (onlyEmoji) {
            /* 그림 칸인가: 글씨가 크거나(19px 넘게), 글 없이 이모지만 든 네모 칸(22px 넘는 블록)이면 그림 칸이다.
               ⚠️ 글씨 크기만 보면 16px 이모지를 담은 32px 동그라미가 '꾸밈' 으로 읽혀 빈 동그라미가 남는다 */
            try {
                var cs = getComputedStyle(el); px = parseFloat(cs.fontSize) || 0;
                if (px >= 19) big = true;
                else if (cs.display !== 'inline' && !/\S/.test((el.textContent || '').replace(RE, ''))) {
                    var rc = el.getBoundingClientRect(); big = rc.width >= 22 && rc.height >= 22;
                }
            } catch (e) {}
        }
        var changed = false;
        emos.forEach(function (x) {
            var mk = markOf(x.e);
            if (mk) { x.html = mk; changed = true; return; }
            if (big) {
                var id = ICON[first(x.e)];
                if (id) { x.html = icon(id, Math.round(Math.min(60, Math.max(20, px * 1.25)))); changed = true; }   // 배냇함 그림은 안쪽 여백이 있어 이모지보다 1.25배
                else x.keep = true;                 // 모르는 큰 그림은 그대로 (빈 칸이 생기지 않게)
                return;
            }
            x.drop = true; changed = true;          // 꾸밈 이모지 — 뺀다
        });
        if (!changed) return;

        /* 뺀 자리의 공백 — 조각은 늘 글 · 이모지 · 글 … 차례다.
           맨 앞이거나 앞 글이 공백으로 끝나면 뒤 공백을 먹고, 맨 끝이면 앞 공백을 먹는다 ('👶 2인' → '2인' · '기내 💡' → '기내') */
        for (var i = 1; i < segs.length; i += 2) {
            if (!segs[i].drop) continue;
            var prev = segs[i - 1], next = segs[i + 1];
            if ((i === 1 && prev.t === '') || /\s$/.test(prev.t)) next.t = next.t.replace(/^\s+/, '');
            if (i + 1 === segs.length - 1 && !/\S/.test(next.t)) { prev.t = prev.t.replace(/\s+$/, ''); next.t = ''; }
        }

        var frag = document.createDocumentFragment(), txt = '';
        function flushTxt() { if (txt) { frag.appendChild(document.createTextNode(txt)); txt = ''; } }
        segs.forEach(function (x) {
            if (x.t !== undefined) { txt += x.t; return; }
            if (x.keep) { txt += x.e; return; }
            if (x.drop) return;
            flushTxt();
            var n = nodeOf(x.html);
            if (n) frag.appendChild(n);
        });
        flushTxt();
        if (!frag.childNodes.length) { node.nodeValue = ''; return; }
        if (frag.childNodes.length === 1 && frag.firstChild.nodeType === 3) { node.nodeValue = frag.firstChild.nodeValue; return; }
        el.replaceChild(frag, node);
    }

    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) { fix(root); return; }
        if (root.nodeType !== 1 && root.nodeType !== 11 && root.nodeType !== 9) return;
        if (root.nodeType === 1 && SKIP[root.tagName]) return;
        var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
        while ((n = tw.nextNode())) list.push(n);
        for (var i = 0; i < list.length; i++) fix(list[i]);
        if (root.querySelectorAll) {
            var ph = root.querySelectorAll('input[placeholder], textarea[placeholder]');
            for (var k = 0; k < ph.length; k++) {
                var v = ph[k].getAttribute('placeholder'); RE.lastIndex = 0;
                if (v && RE.test(v)) ph[k].setAttribute('placeholder', v.replace(RE, function (e) { return keepTexty(e) ? e : ''; }).replace(/\s{2,}/g, ' ').trim());
            }
        }
    }

    var queue = [], raf = 0;
    function flush() {
        raf = 0;
        var q = queue; queue = [];
        for (var i = 0; i < q.length; i++) { if (q[i].isConnected !== false) walk(q[i]); }
    }
    function push(n) { queue.push(n); if (!raf) raf = (window.requestAnimationFrame || setTimeout)(flush); }

    var mo = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (r.type === 'characterData') push(r.target);
            else for (var k = 0; k < r.addedNodes.length; k++) {
                var a = r.addedNodes[k];
                if (a.nodeType === 1 && a.classList && (a.classList.contains('bn-mark') || a.classList.contains('bn-emo'))) continue;
                push(a);
            }
        }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    function all() { walk(document.body); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();

    window.marksDebug = function () {
        var left = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
        while ((n = tw.nextNode())) { RE.lastIndex = 0; if (RE.test(n.nodeValue) && n.parentNode && !SKIP[n.parentNode.tagName]) left.push(n.nodeValue.trim().slice(0, 40)); }
        console.log('남은 이모지 글', left.length, left.slice(0, 30));
        return left;
    };
})();
