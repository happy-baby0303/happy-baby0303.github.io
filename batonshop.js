/* ============================================================
   배냇함 — 바통터치 장보기 (batonshop.js) · 빌드 347

   ⚠️ '퇴근길 장보기' 단추가 "퇴근길에 장 좀 봐 줘요" 한 줄을 그대로 보냈다.
      받은 사람은 마트에서 전화를 건다 — "뭐 사 가?"
      부탁은 무엇을 할지 딱 정해야 흘러가지 않는다.
   그래서 단추를 누르면 살 것을 고르는 칸이 열린다.
     · 앱이 이미 아는 것부터 — 기한 지난 분유 · 물티슈(언제깠지), 두 개 이하 남은 큐브(냉동실)
     · 늘 사는 것 몇 가지 + 직접 적기 (쉼표로 여러 개)
   보내면 kind 'shop' · items — 이유식 큐레이터 장보기와 같은 모양이라
   받는 폰 홈 카드 · 툴박스 목록이 한 줄씩 그린다. 마트에서 그대로 보면 된다.

   index.html 에서 script.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var BASE = ['기저귀', '물티슈', '분유', '우유', '과일', '생수'];
    /* 약 · 연고 · 퓨레는 장보기가 아니다 (약은 약국, 퓨레는 만든다) */
    var BUYABLE = { formula: 1, wipe: 1, cream: 1, bottle_part: 1 };
    var PURPLE = 'rgb(127, 119, 221)', GOLD = 'rgb(160, 119, 34)';
    var picked = [];

    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function list(k) { try { var v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
    function day0(v) { var d = new Date(v); d.setHours(0, 0, 0, 0); return d; }

    /* 앱이 이미 아는 것 — 기한 지난 것 · 거의 떨어진 큐브 */
    function hints() {
        var out = [], seen = {}, today = day0(Date.now()).getTime();
        function add(name, why) {
            name = String(name || '').trim().slice(0, 16);
            if (!name || seen[name]) return;
            seen[name] = 1; out.push({ name: name, why: why });
        }
        list('tosil_open_records').forEach(function (r) {
            if (!r || !BUYABLE[r.type] || !r.openDate || !r.limitDays) return;
            var open = day0(r.openDate).getTime();
            if (isNaN(open)) return;
            if (Number(r.limitDays) - Math.floor((today - open) / 86400000) < 0) add(r.name, '기한 지남');
        });
        list('tosil_cube_records').forEach(function (r) {
            if (!r || !r.name) return;
            var q = Number(r.qty), made = day0(r.date).getTime();
            if (!(q >= 0) || q > 2 || isNaN(made) || today - made > 21 * 86400000) return;   // 3주 지난 큐브는 어차피 버린다
            add(r.name, '큐브 ' + q + '개 남음');
        });
        return out.slice(0, 4);
    }

    function chip(name, why) {
        var on = picked.indexOf(name) > -1;
        return '<button type="button" class="bts-chip" data-item="' + esc(name) + '" onclick="window.toggleBatonShopItem(this)" ' +
            'style="display:inline-flex; align-items:center; gap:6px; padding:9px 13px; border-radius:999px; ' +
            'font-size:13px; font-weight:800; cursor:pointer; font-family:inherit; ' +
            'border:1px solid ' + (on ? PURPLE : 'var(--border)') + ' !important; ' +
            'background:' + (on ? 'rgb(242, 240, 252)' : 'var(--bg-card)') + ' !important; ' +
            'color:' + (on ? PURPLE : 'var(--text-m)') + ' !important;">' + esc(name) +
            (why ? '<span style="font-size:11px; font-weight:700; color:' + (on ? PURPLE : GOLD) + ' !important;">' + esc(why) + '</span>' : '') +
        '</button>';
    }

    function extraItems() {
        var el = document.getElementById('baton-shop-extra'), out = [];
        if (!el || !el.value.trim()) return out;
        el.value.split(/[,，、·\n]+/).forEach(function (s) {
            s = s.trim().slice(0, 30);
            if (s && out.indexOf(s) < 0) out.push(s);
        });
        return out;
    }
    function items() {
        var all = picked.slice();
        extraItems().forEach(function (s) { if (all.indexOf(s) < 0) all.push(s); });
        return all.slice(0, 20);
    }

    function paintCount() {
        var b = document.getElementById('baton-shop-send');
        if (!b) return;
        var n = items().length;
        b.textContent = n ? '장 볼 거 ' + n + '가지 보내기' : '장 볼 거 보내기';
        b.style.setProperty('opacity', n ? '1' : '0.45', 'important');
    }

    function paint() {
        var box = document.getElementById('baton-shop-box');
        if (!box) return;
        var hs = hints(), known = hs.map(function (h) { return h.name; });
        var base = BASE.filter(function (n) { return known.indexOf(n) < 0; });
        box.innerHTML =
            '<div style="background:var(--bg-sub); border-radius:16px; padding:16px;">' +
                '<div style="font-size:14px; font-weight:900; color:var(--text-m); letter-spacing:-0.3px;">뭘 사 올지 골라 주세요</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--text-s); margin:3px 0 12px; line-height:1.5;">짝꿍 폰에 목록으로 떠요. 마트에서 그대로 보면 돼요</div>' +
                '<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">' +
                    hs.map(function (h) { return chip(h.name, h.why); }).join('') +
                    base.map(function (n) { return chip(n); }).join('') +
                '</div>' +
                '<input id="baton-shop-extra" type="text" maxlength="80" enterkeyhint="done" ' +
                    'placeholder="더 적기 · 쉼표로 여러 개 (예: 애호박, 두부)" oninput="window.paintBatonShopCount()" ' +
                    'style="width:100%; box-sizing:border-box; border:1px solid var(--border); border-radius:12px; padding:13px; ' +
                    'font-size:13.5px; font-weight:700; background:var(--bg-card); color:var(--text-m); outline:none; font-family:inherit; margin-bottom:10px;">' +
                '<button id="baton-shop-send" type="button" onclick="window.sendBatonShop()" ' +
                    'style="width:100%; padding:14px; background:' + PURPLE + ' !important; color:#FFF !important; border:none; ' +
                    'border-radius:12px; font-size:14px; font-weight:900; cursor:pointer; font-family:inherit;">장 볼 거 보내기</button>' +
            '</div>';
        paintCount();
    }

    function setOpen(on) {
        var box = document.getElementById('baton-shop-box');
        var btn = document.getElementById('baton-shop-chip');
        if (box) box.style.display = on ? 'block' : 'none';
        if (btn) btn.classList.toggle('bts-on', !!on);
        if (!on && box) box.innerHTML = '';
    }

    window.openBatonShop = function () {
        var box = document.getElementById('baton-shop-box');
        if (!box) return;
        if (box.style.display === 'block') { setOpen(false); return; }
        picked = [];
        paint();
        setOpen(true);
        try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    };

    window.toggleBatonShopItem = function (el) {
        var name = el && el.getAttribute('data-item');
        if (!name) return;
        var i = picked.indexOf(name);
        if (i > -1) picked.splice(i, 1); else picked.push(name);
        var keep = (document.getElementById('baton-shop-extra') || {}).value || '';
        paint();
        var ex = document.getElementById('baton-shop-extra');
        if (ex) ex.value = keep;
        paintCount();
    };

    window.paintBatonShopCount = paintCount;

    /* 약속 — addQuickBaton 과 같은 방식으로 읽는다 */
    function rewardNow() {
        var sel = document.getElementById('baton-reward'), cus = document.getElementById('baton-reward-custom');
        if (!sel) return '없음';
        if (sel.value === 'custom') return (cus && cus.value.trim()) ? '\u2728 ' + cus.value.trim() : '없음';
        return sel.value || '없음';
    }

    window.sendBatonShop = async function () {
        var all = items();
        if (!all.length) { if (window.showToast) window.showToast('살 것을 하나 이상 골라 주세요'); return; }
        if (typeof window.createBatonTask !== 'function') return;
        var text = '퇴근길 장보기 — ' + all.join(' · ');
        if (text.length > 90) text = text.slice(0, 88) + '…';
        var ok = await window.createBatonTask(text, rewardNow(), { kind: 'shop', items: all });
        if (ok === false) return;
        picked = [];
        setOpen(false);
    };

    /* 고른 칸 표시 — 단추는 index.html 에 있고 색은 여기서 */
    (function css() {
        if (document.getElementById('batonshop-347-css')) return;
        var st = document.createElement('style');
        st.id = 'batonshop-347-css';
        st.textContent = '#baton-shop-chip.bts-on{border-color:' + PURPLE + ' !important; color:' + PURPLE + ' !important; background:rgb(242, 240, 252) !important;}';
        (document.head || document.documentElement).appendChild(st);
    })();

    window.BatonShop = { hints: hints, items: items };
})();
