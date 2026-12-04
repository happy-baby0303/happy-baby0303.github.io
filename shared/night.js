/* ============================================================
   배냇함 — 큐레이터 밤 화면 (shared/night.js)

   본 앱은 설정 '화면 · 밤 화면' 을 고르면 어두워지는데 (night.js),
   유모차 · 카시트 · 젖병 · 장난감 · 이유식 큐레이터는 따로 떨어진 페이지라 밤에도 크림색 그대로였다.
   큐레이터 CSS 는 색이 변수 없이 수백 군데 박혀 있고(스타일 파일 + 카드를 그리는 app.js 의 style="")
   손으로 한 벌씩 만들면 큐레이터마다 따로 놀게 된다.

   그래서 색을 '재서' 바꾼다 (theme.js 의 다크 칠과 같은 생각, 따뜻한 먹색 한 벌로).
     바탕  — 아주 밝은 색(크림 · 흰색)은 먹색 카드(#221E1A · #2B2621 · #352E28),
             연한 파스텔(연보라 · 연분홍 칩)은 같은 빛깔의 어두운 칸으로. 가운데 밝기의 색(금색 막대 · 버튼)은 그대로.
             진한 브라운 단추(#4A413C 같은 것)는 본 앱 밤 단추와 같은 #806956.
     글씨  — 어두운 바탕(#221E1A)에서 4.5 : 1 이 안 되면 밝게. 색이 있는 글씨는 빛깔을 두고 밝기만 올린다.
             바탕을 그대로 둔 칸(금색 칩 등)의 글씨는 건드리지 않는다.
     테두리 — 밝은 선은 #3A332D.
   그림(img) · 아이콘의 채움색은 건드리지 않는다.

   스타일 파일은 규칙마다 'html.night 선택자' 를 하나 더 만들어 덮고 (원래가 !important 면 같이),
   style="" 는 원래 값을 data-night-src 에 두고 바꾼다. 나중에 생기는 카드 · <style> 도 따라간다.
   어둡게가 아니면 이 파일은 아무것도 안 한다.

   각 큐레이터 index.html <head> 맨 위쪽(스타일 파일보다 먼저)에서 부른다.
   ============================================================ */
(function () {
    'use strict';
    if (window.__nightCur) return;
    window.__nightCur = true;

    var KEY = 'tosil_night', FROM = 21, TO = 7;
    function want() {
        try {
            var m = localStorage.getItem(KEY);
            if (m === 'on') return true;
            if (m !== 'auto') return false;
            var h = new Date().getHours();
            return h >= FROM || h < TO;
        } catch (e) { return false; }
    }
    if (!want()) return;

    var root = document.documentElement;
    root.classList.add('night');
    var boot = document.createElement('style');
    boot.id = 'night-boot';
    boot.textContent = 'html.night, html.night body { background: #16130F !important; color: #EDE7E1; color-scheme: dark; }';
    (document.head || root).appendChild(boot);
    try { var mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute('content', '#16130F'); } catch (e) {}

    /* ---------- 색 셈 ---------- */
    var NAMED = { white: [255, 255, 255], black: [0, 0, 0] };
    function parse(tok) {
        tok = String(tok).trim();
        var m, r, g, b, a = 1;
        if (tok.charAt(0) === '#') {
            var h = tok.slice(1);
            if (h.length === 3 || h.length === 4) h = h.split('').map(function (c) { return c + c; }).join('');
            if (h.length !== 6 && h.length !== 8) return null;
            r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
            if (h.length === 8) a = parseInt(h.slice(6, 8), 16) / 255;
        } else if ((m = tok.match(/^rgba?\(([^)]+)\)$/i))) {
            var p = m[1].replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
            if (p.length < 3) return null;
            r = parseFloat(p[0]); g = parseFloat(p[1]); b = parseFloat(p[2]);
            if (p.length > 3) a = /%$/.test(p[3]) ? parseFloat(p[3]) / 100 : parseFloat(p[3]);
        } else if (NAMED[tok.toLowerCase()]) {
            var n = NAMED[tok.toLowerCase()]; r = n[0]; g = n[1]; b = n[2];
        } else return null;
        if ([r, g, b, a].some(function (v) { return isNaN(v); })) return null;
        return { r: r, g: g, b: b, a: a };
    }
    function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    function lum(c) { return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b); }
    function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
    function hsl(c) {
        var r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0;
        if (mx !== mn) {
            var d = mx - mn;
            s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
            h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
            h /= 6;
        }
        return { h: h, s: s, l: l };
    }
    function rgb(o, a) {
        var h = o.h, s = o.s, l = o.l, r, g, b;
        if (s === 0) { r = g = b = l; }
        else {
            var f = function (p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
            var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
            r = f(p, q, h + 1 / 3); g = f(p, q, h); b = f(p, q, h - 1 / 3);
        }
        return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255), a: a == null ? 1 : a };
    }
    function out(c) {
        return c.a >= 0.999 ? '#' + [c.r, c.g, c.b].map(function (v) { var x = Math.max(0, Math.min(255, v)).toString(16); return x.length < 2 ? '0' + x : x; }).join('')
                            : 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + Math.round(c.a * 1000) / 1000 + ')';
    }
    var CARD = parse('#221E1A');

    /* 바탕 — 바꿨으면 새 색, 그대로 둘 색이면 null. btn: 단추 · 칩처럼 보이는 것 */
    function surface(c, btn) {
        if (c.a < 0.04) return null;
        var o = hsl(c), L = lum(c);
        if (o.l >= 0.85 || (o.l >= 0.74 && o.s < 0.3)) {
            if (o.s < 0.3) {
                var base = o.l >= 0.97 ? '#221E1A' : o.l >= 0.9 ? '#2B2621' : '#352E28';
                var n = parse(base); n.a = c.a; return n;
            }
            return rgb({ h: o.h, s: Math.min(o.s, 0.24), l: 0.19 }, c.a);
        }
        // 진한 브라운 단추 → 본 앱 밤 단추 색. ⚠️ 단추만 — 진한 브라운 카드(식단표 PLUS 칸)까지 밝은 브라운 판이 됐다
        if (btn && L < 0.09 && o.l > 0.12 && o.s < 0.35 && o.h <= 0.14 && c.a > 0.9) return parse('#806956');
        return null;
    }
    function text(c) {
        if (c.a < 0.04) return null;
        if (contrast(c, CARD) >= 4.5) return null;
        var o = hsl(c);
        if (o.s < 0.22) return parse(o.l < 0.35 ? '#EDE7E1' : o.l < 0.55 ? '#C4B8AE' : '#A89C92');
        var t = { h: o.h, s: Math.min(o.s, 0.6), l: Math.max(o.l, 0.55) }, n = rgb(t, c.a), k = 0;
        while (contrast(n, CARD) < 4.5 && k++ < 12) { t.l = Math.min(0.95, t.l + 0.04); n = rgb(t, c.a); }
        return n;
    }
    function edge(c) {
        if (c.a < 0.04) return null;
        var o = hsl(c);
        if (o.l < 0.72) return null;
        if (o.s < 0.3) { var n = parse('#3A332D'); n.a = c.a; return n; }
        return rgb({ h: o.h, s: Math.min(o.s, 0.3), l: 0.28 }, c.a);
    }

    var TOK = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b/g;
    function swap(val, fn) {
        var changed = false;
        var nv = String(val).replace(TOK, function (t) {
            var c = parse(t); if (!c) return t;
            var n = fn(c); if (!n) return t;
            changed = true; return out(n);
        });
        return changed ? nv : null;
    }
    var SURF = ['background-color', 'background-image'];
    var EDGE = ['border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color'];
    var TEXT = ['color', '-webkit-text-fill-color'];

    /* 한 덩어리(규칙 또는 style="")의 색을 바꾼다 → [[속성, 값, 중요?, 바꿨나], …]
       ⚠️ 바꾸지 않은 색도 같이 돌려준다 (규칙 덮개를 만들 때 쓴다). 덮개는 모두 'html.night ' 만큼 구체성이 올라가는데,
          바꾼 것만 덮으면 원래 더 구체적이던 규칙(예: .ms-chip.active 의 흰 글씨)이 덮개(html.night .ms-chip 의 밝힌 회색)에 졌다.
          색을 가진 규칙은 모두 같이 올려야 순서가 그대로다.
       ⚠️ 색 변수(--cg-red 등 · 가이드 글씨 색)는 글씨로 본다. 이름에 bg · line 같은 말이 있으면 바탕 · 선으로 */
    function convertStyle(st, all, btn) {
        var res = [], keptBg = false;
        var surf = function (c) { return surface(c, btn); };
        function add(p, v, nv) { if (nv || all) res.push([p, nv || v, st.getPropertyPriority(p), !!nv]); }
        SURF.forEach(function (p) {
            var v = st.getPropertyValue(p); if (!v || v === 'none') return;
            var nv = swap(v, surf);
            if (!nv && p === 'background-color') { var c = parse(v); if (c && c.a > 0.5 && lum(c) > 0.3) keptBg = true; }
            if (p === 'background-image') { if (nv) add(p, v, nv); }   // 그림 주소가 든 값은 바꿨을 때만 (주소가 옮겨지지 않게)
            else add(p, v, nv);
        });
        EDGE.forEach(function (p) {
            var v = st.getPropertyValue(p); if (!v) return;
            add(p, v, swap(v, edge));
        });
        TEXT.forEach(function (p) {
            var v = st.getPropertyValue(p); if (!v) return;
            add(p, v, keptBg ? null : swap(v, text));
        });
        for (var i = 0; i < st.length; i++) {
            var name = st[i];
            if (name.indexOf('--') !== 0) continue;
            var cv = st.getPropertyValue(name); if (!cv || !TOK.test(cv)) { TOK.lastIndex = 0; continue; }
            TOK.lastIndex = 0;
            var fn = /bg|back|surface|card|fill|soft|tint/i.test(name) ? surf : /line|border|edge|stroke/i.test(name) ? edge : text;
            add(name, cv, swap(cv, fn));
        }
        return res;
    }

    /* ---------- 1. 스타일 파일 · <style> ---------- */
    var sheetOut = document.createElement('style');
    sheetOut.id = 'night-cur';
    var done = typeof WeakSet === 'function' ? new WeakSet() : null;
    function splitSel(s) {
        var parts = [], depth = 0, cur = '';
        for (var i = 0; i < s.length; i++) {
            var ch = s.charAt(i);
            if (ch === '(') depth++;
            else if (ch === ')') depth--;
            if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
        }
        parts.push(cur);
        return parts.map(function (p) { return p.trim(); }).filter(Boolean);
    }
    function prefix(sel) {
        if (/^:root\b/.test(sel)) return sel.replace(/^:root/, 'html.night');
        if (/^html\b/.test(sel)) return sel.replace(/^html/, 'html.night');
        return 'html.night ' + sel;
    }
    function walk(rules, acc) {
        for (var i = 0; i < rules.length; i++) {
            var r = rules[i];
            if (r.type === 1 && r.selectorText) {        // CSSStyleRule
                var d = convertStyle(r.style, true, /button|btn|chip|\.active|\.on\b|\.sel|seg|pill/i.test(r.selectorText));
                if (d.length) acc.push(splitSel(r.selectorText).map(prefix).join(', ') + ' { ' + d.map(function (x) { return x[0] + ': ' + x[1] + (x[2] ? ' !important' : ''); }).join('; ') + '; }');
            } else if (r.cssRules && (r.type === 4 || r.type === 12)) {   // @media · @supports
                var inner = [];
                walk(r.cssRules, inner);
                if (inner.length) acc.push('@' + (r.type === 4 ? 'media ' + r.media.mediaText : 'supports ' + r.conditionText) + ' { ' + inner.join('\n') + ' }');
            }
        }
    }
    function doSheet(sh) {
        if (!sh || sh.ownerNode === sheetOut || sh.ownerNode === boot) return;
        if (done && done.has(sh)) return;
        var rules;
        try { rules = sh.cssRules; } catch (e) { return; }           // 다른 곳 파일 (글꼴) — 못 읽는다
        if (!rules) return;
        if (done) done.add(sh);
        var acc = [];
        walk(rules, acc);
        if (acc.length) sheetOut.appendChild(document.createTextNode('\n' + acc.join('\n')));
        if (sheetOut.parentNode !== document.head && document.head) document.head.appendChild(sheetOut);
        else if (document.head && document.head.lastChild !== sheetOut) document.head.appendChild(sheetOut);   // 늘 맨 뒤
    }
    function allSheets() { for (var i = 0; i < document.styleSheets.length; i++) doSheet(document.styleSheets[i]); }

    /* ---------- 2. style="" ---------- */
    var probe = document.createElement('div');
    function convertInline(src, btn) {
        probe.setAttribute('style', src);
        var d = convertStyle(probe.style, false, btn);
        if (!d.length) return null;
        d.forEach(function (x) { probe.style.setProperty(x[0], x[1], x[2]); });
        return probe.getAttribute('style');
    }
    function one(el) {
        if (!el || el.nodeType !== 1 || el.tagName === 'IMG' || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return;
        var src = el.getAttribute('data-night-src');
        if (src === null) {
            src = el.getAttribute('style');
            if (!src || !/#|rgb|white|black/i.test(src)) return;
        }
        var nv = convertInline(src, el.tagName === 'BUTTON' || el.hasAttribute('onclick') || el.getAttribute('role') === 'button' || /btn|chip/i.test(String(el.className)));
        if (nv === null) return;
        if (el.getAttribute('data-night-src') === null) el.setAttribute('data-night-src', src);
        if (el.getAttribute('style') !== nv) { el.__nightSet = true; el.setAttribute('style', nv); }
    }
    function paint(rootEl) {
        if (!rootEl || !rootEl.querySelectorAll) return;
        one(rootEl);
        var list = rootEl.querySelectorAll('[style]');
        for (var i = 0; i < list.length; i++) one(list[i]);
    }

    function watch() {
        new MutationObserver(function (muts) {
            var sheets = false;
            for (var i = 0; i < muts.length; i++) {
                var m = muts[i];
                if (m.type === 'childList') {
                    for (var k = 0; k < m.addedNodes.length; k++) {
                        var n = m.addedNodes[k];
                        if (n.nodeType !== 1) continue;
                        if (n.tagName === 'STYLE' || (n.tagName === 'LINK' && /stylesheet/i.test(n.rel))) { sheets = true; if (n.tagName === 'LINK') n.addEventListener('load', allSheets); }
                        else paint(n);
                    }
                } else if (m.type === 'attributes') {
                    var t = m.target;
                    if (t.__nightSet) { t.__nightSet = false; continue; }
                    t.removeAttribute('data-night-src');                  // 다른 코드가 바꾼 것 — 새 값으로 다시
                    one(t);
                }
            }
            if (sheets) allSheets();
        }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    }
    watch();

    function boot2() { allSheets(); paint(document.body); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot2);
    else boot2();
    window.addEventListener('load', boot2);

    window.nightCurConvert = convertInline;   // 점검용
})();
