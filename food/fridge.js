/* ============================================================
   배냇함 이유식 — 우리 집 냉장고 (food/fridge.js) v1 · 빌드 256

   엄마들은 장 본 재료로 이유식을 만들려고 GPT · 제미나이에 따로 묻고 있었다.
   레시피 탭의 '꼭 넣을 재료' 는 적은 재료가 '전부' 들어간 레시피만 보여 준다.
   냉장고에 있는 걸 다 적으면 0개 — 중기에 '소고기, 애호박' 두 개만 적어도 0개였다.

   하는 일
     · 장 본 재료를 담아 두면 기억한다 (tosil_fridge — 본 앱이 켜질 때 가족과 맞춘다: fridgesync.js)
     · 레시피를 냉장고 재료를 많이 쓰는 순으로 묶는다
         냉장고 재료로 바로 만들 수 있어요 · 하나만 더 있으면 돼요 · 냉장고 재료가 들어가요 · 다른 레시피
     · 단계 · 요즘 고민 · 뺄 재료 · '이 재료가 꼭 들어간 것만' 은 runFoodEngine 이 먼저 거른다 (그대로)
     · 먹여본 재료(이유식 달력)가 있으면 처음 먹는 재료를 적는다 (초기 · 중기만). 둘 이상이면 하나씩 먼저
     · 없는 재료는 눌러서 '장 볼 거 보내기' 창으로 (shoplist.js)

   재료 이름 맞추기 — 레시피에는 '소고기 안심 10g' · '중기 쌀가루' · '푹 익은 바나나' 처럼 적혀 있다.
     양 · 괄호를 떼고 → 집에 늘 있는 것(쌀 · 물 · 기름 · 간장 …)은 세지 않고 → 손질 말(다진 · 불린 …)을 떼고
     → 재료 사전(ingredientDB)의 이름 · 다른 이름으로 맞춘다. 달걀은 흰자 · 노른자 · 계란물을 하나로 본다.
     'A/B' 로 적힌 칸은 둘 중 하나만 있으면 된다.

   index.html 에서 app.js · shoplist.js 다음에 로드하세요 (foodSearch · ingredientDB · generateCardHTML 을 쓴다).
   ============================================================ */
(function () {
    'use strict';
    if (window.Fridge) return;

    var KEY = 'tosil_fridge';

    /* ---------- 저장 — 재료마다 고친 시각(at) · 담겨 있나(on).
                   뺀 것도 남긴다. 안 그러면 가족 폰과 맞출 때 짝꿍 폰에 남은 게 되살아난다 ---------- */
    function db() {
        try {
            var v = JSON.parse(localStorage.getItem(KEY));
            if (v && v.items && typeof v.items === 'object') return v;
        } catch (e) {}
        return { items: {} };
    }
    function put(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
    function names() {
        var it = db().items;
        return Object.keys(it).filter(function (k) { return it[k] && it[k].on; })
            .sort(function (a, b) { return (it[a].at || 0) - (it[b].at || 0); });
    }
    function setOn(name, on) {
        if (!name) return;
        var d = db();
        d.items[name] = { at: Date.now(), on: !!on };
        put(d);
    }

    /* ---------- 재료 이름 맞추기 ---------- */
    var STAPLE = /^(물|정수물|육수|멸치육수|다시마육수|채수|채소육수|다시마|쌀|쌀가루|초기쌀가루|중기쌀가루|후기쌀가루|불린쌀|찹쌀|찹쌀가루|밥|진밥|무른밥|아기밥|오트밀가루|퀵오트밀|아기간장|간장|현미유|식용유|참기름|들기름|올리브유|무염버터|버터|전분|감자전분|전분물|밀가루|빵가루|무염빵가루|부침가루|분유|분유물|모유|아기면|우동면|아기용무염카레|무염카레|깨|참깨|껍질깐들깨가루|들깨가루|김|무조미김|김가루)$/;
    var LOOSE = /^(다진야채|야채|채소|다진채소|과일|제철과일)$/;   // 아무거나 되는 칸 — 있다 · 없다로 세지 않는다
    var PREP = /^(초기용|중기용|후기용|초기|중기|후기|완료기|후숙|푹 익은|잘 익은|생물|익힌|물기 짠|찌개용|찐|불린|다진|삶은|데친|볶은|냉동|손질한|말린|무첨가|껍질깐|껍질 깐|생|아기용|아기 1단계|아기)\s+/;
    /* 아무 버섯이나 되는 칸 — '버섯 10g' 은 표고만이 아니다 */
    var ANY = { "버섯": ["표고버섯", "양송이버섯", "새송이버섯", "팽이버섯", "느타리버섯"] };
    var SAME = {
        "소고기 안심": "소고기", "소고기안심": "소고기", "소고기 다짐육": "소고기", "소고기다짐육": "소고기", "다짐육": "소고기", "한우": "소고기", "쇠고기": "소고기",
        "닭다리살": "닭고기", "닭안심": "닭고기", "닭가슴살": "닭고기",
        "대구살": "흰살생선", "가자미살": "흰살생선", "가자미": "흰살생선", "대구": "흰살생선",
        "아기치즈": "치즈", "슬라이스치즈": "치즈",
        "알배추": "배추", "알배기배추": "배추", "방토": "방울토마토", "생토마토": "토마토", "브로콜리 꽃송이": "브로콜리",
        "새우살": "새우", "게살": "게", "전복": "조개", "가리비 관자": "조개", "관자": "조개",
        "케일 잎": "케일", "옥수수알": "옥수수", "미니단호박": "단호박", "돼지 안심": "돼지고기", "돼지안심": "돼지고기",
        "레드렌틸콩": "렌틸콩", "사과즙": "사과", "지리멸치": "잔멸치"
    };
    var EGG = /^(계란|달걀|계란흰자|계란노른자|달걀노른자|달걀흰자|노른자|흰자|계란물|달걀물|전란)$/;
    var SHOW = { "생우유": "우유", "땅콩버터·견과 가루": "견과 가루" };   // 냉장고 칩 · 카드 줄에 보일 이름

    /* '계란 1/2개' 의 '/' 는 '또는' 이 아니다 — 숫자 사이 '/' 는 분수 표시(⁄)로 바꿔 둔다 */
    function frac(s) { return String(s == null ? '' : s).replace(/([0-9])\s*\/\s*([0-9])/g, '$1⁄$2'); }
    function clean(part) {
        var s = frac(part).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        s = s.replace(/\s*(약|대략)?\s*[0-9][0-9.~⁄]*\s*(g|kg|ml|mL|L|개|큰술|작은술|숟가락|스푼|컵|장|알|조각|쪽|줌|꼬집|방울|cm|마리|모|송이|줄기|T|t)?\s*$/, '').trim();
        s = s.replace(/\s*(약간|조금|한 ?줌|한 ?방울|두어 ?방울|한 ?꼬집|반 ?개|반|적당량|소량)$/, '').trim();
        return s;
    }
    function eggOr(n) { return /^계란(흰자|노른자)$/.test(n) ? '달걀' : n; }

    var CACHE = {};
    function canon(raw) {
        var key = String(raw == null ? '' : raw);
        if (Object.prototype.hasOwnProperty.call(CACHE, key)) return CACHE[key];
        var out = (function () {
            var s = clean(raw);
            if (!s) return null;
            var flat = s.replace(/\s+/g, '');
            if (STAPLE.test(flat)) return { staple: true, name: flat };
            if (LOOSE.test(flat)) return { loose: true, name: flat };
            var t = s, guard = 0;
            while (PREP.test(t) && guard++ < 3) t = t.replace(PREP, '').trim();
            var tf = t.replace(/\s+/g, '');
            if (STAPLE.test(tf)) return { staple: true, name: tf };
            if (LOOSE.test(tf)) return { loose: true, name: tf };
            if (SAME[t]) t = SAME[t]; else if (SAME[tf]) t = SAME[tf];
            tf = t.replace(/\s+/g, '');
            if (EGG.test(tf)) return { name: '달걀' };
            if (ANY[tf]) return { name: tf, any: ANY[tf] };
            /* 사전 이름 · 다른 이름과 딱 맞으면 (한 글자는 이름이 딱 맞을 때만 — '감' 이 감자가 되지 않게) */
            if (typeof foodSearch === 'function') {
                var hit = foodSearch(tf)[0], sc = (foodSearch.lastScores || [])[0] || 0;
                if (hit && (sc >= 90 || (sc >= 80 && tf.length >= 2))) return { name: eggOr(hit.name) };
            }
            /* 사전 이름 · 다른 이름이 글자 안에 들어 있으면 (긴 것부터) — '아기 1단계 치즈' → 치즈 · '양송이버섯' 은 '버섯' 보다 양송이버섯 */
            var best = null, bl = 0;
            (typeof ingredientDB !== 'undefined' ? ingredientDB : []).forEach(function (i) {
                [i.name].concat(i.keywords || []).forEach(function (k) {
                    var kk = String(k).replace(/\s+/g, '');
                    if (kk.length >= 2 && kk.length > bl && tf.indexOf(kk) > -1) { best = i; bl = kk.length; }
                });
            });
            if (best) return { name: eggOr(best.name) };
            return { name: tf };
        })();
        CACHE[key] = out;
        return out;
    }
    function show(n) { return SHOW[n] || n; }
    function uniq(a) { var s = {}; return a.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }

    /* 레시피 재료 → [{ ns: [이름(또는 대신 쓸 수 있는 이름들)], raw: '소고기 안심 10g' }, …]
       집에 늘 있는 것 · 아무거나 되는 칸은 뺀다 */
    function parts(r) {
        if (r.__fridgeParts) return r.__fridgeParts;
        var out = [], seen = {};
        String(r.ingredients || '').split(',').forEach(function (p) {
            var alts = frac(p).split('/').map(canon).filter(Boolean);
            if (!alts.length || alts.some(function (a) { return a.loose; })) return;
            if (alts.some(function (a) { return a.staple; })) return;   // '쌀가루/찹쌀가루' 처럼 늘 있는 것으로 대신 되는 칸
            var ns = uniq([].concat.apply([], alts.map(function (a) { return a.any || [a.name]; })));
            var k = ns.join('|');
            if (seen[k]) return;          // '소고기 10g, 다진 소고기 …' 처럼 두 번 적힌 재료
            seen[k] = 1;
            // 없을 때 보일 이름 — '사과 또는 배' · 아무 버섯이나 되는 칸은 그냥 '버섯'
            var label = uniq(alts.map(function (a) { return show(a.name); })).join(' 또는 ');
            out.push({ ns: ns, raw: p.trim(), label: label });
        });
        try { Object.defineProperty(r, '__fridgeParts', { value: out, enumerable: false, configurable: true }); } catch (e) {}
        return out;
    }

    /* 먹여본 재료 — 이유식 달력(무사 통과 · 지켜보는 중). 반응이 있었던(fail) 것은 빼고 */
    function passedSet() {
        var s = new Set();
        try {
            var cal = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
            Object.keys(cal).forEach(function (d) {
                (Array.isArray(cal[d]) ? cal[d] : []).forEach(function (row) {
                    if (!row || !row.ingredient || row.status === 'fail') return;
                    String(row.ingredient).split(/[,\/·]/).forEach(function (x) {
                        var c = canon(x);
                        if (c && !c.staple && !c.loose) s.add(c.name);
                    });
                });
            });
        } catch (e) {}
        return s;
    }

    /* 먹여본 재료 이름 그대로 (반응이 있었던 것은 빼고) — '처음 먹어요' 는 같은 재료일 때만 먹여 본 걸로 친다.
       ⚠️ 장보기 이름(canon)으로 셌다 — 노른자를 먹여 봤으면 달걀(흰자까지)도, 대구를 먹여 봤으면 가자미도(흰살생선) '처음' 이 아니었다 (빌드 332) */
    function passedRaw() {
        var out = [];
        try {
            var cal = JSON.parse(localStorage.getItem('tosil_food_calendar')) || {};
            Object.keys(cal).forEach(function (d) {
                (Array.isArray(cal[d]) ? cal[d] : []).forEach(function (row) {
                    if (!row || !row.ingredient || row.status === 'fail') return;
                    String(row.ingredient).split(/[,\/·]/).forEach(function (x) { if (String(x).trim()) out.push(String(x).trim()); });
                });
            });
        } catch (e) {}
        return out;
    }
    function isNew(p, passed) {
        var FF = window.FoodFamily;
        if (FF && FF.tried && passed && passed.raw) {
            return frac(p.raw).split('/').every(function (a) { return !FF.tried(a, passed.raw); });
        }
        return p.ns.every(function (n) { return !passed.has(n); });
    }
    function score(r, have, passed) {
        var hv = [], miss = [], missRaw = [], fresh = [];
        parts(r).forEach(function (p) {
            var got = p.ns.filter(function (n) { return have.has(n); });
            if (got.length) hv.push(got[0]);
            else { miss.push(p.label); missRaw.push(p.raw); }
            if (passed && isNew(p, passed)) fresh.push(p.label);
        });
        return { have: uniq(hv), miss: uniq(miss), missRaw: missRaw, fresh: uniq(fresh) };
    }

    /* ---------- 결과 — runFoodEngine 이 거른 목록을 받아 묶어 그린다 ---------- */
    function esc(s) { return typeof foodEsc === 'function' ? foodEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function arg(s) { return typeof foodArg === 'function' ? foodArg(s) : esc("'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"); }

    function strip(r, sc) {
        var h = '';
        if (sc.have.length) h += '<span class="frg-tag frg-have">' + (sc.miss.length ? '있어요 ' : '다 있어요 ') + esc(sc.have.map(show).join(' · ')) + '</span>';
        if (sc.miss.length) h += '<span class="frg-tag frg-miss" role="button" onclick="window.Fridge.send(' + arg(r.name) + ')">' +
            '없어요 ' + esc(sc.miss.join(' · ')) + '<b>장보기 ›</b></span>';
        if (sc.fresh.length === 1) h += '<span class="frg-tag frg-new">처음 먹어요 ' + esc(sc.fresh[0]) + '</span>';
        else if (sc.fresh.length > 1) h += '<span class="frg-tag frg-warn">처음 먹는 재료 ' + sc.fresh.length + '가지 · 하나씩 먼저 먹여 보세요</span>';
        return h ? '<div class="frg-strip">' + h + '</div>' : '';
    }

    function render(list, age, area) {
        var have = new Set(names());
        if (!have.size || !area || typeof generateCardHTML !== 'function') return false;
        var passed = (age === 'early' || age === 'mid') ? passedSet() : null;
        if (passed && !passed.size) passed = null;          // 달력이 비었으면 처음인지 알 수 없다 — 적지 않는다
        if (passed) passed.raw = passedRaw();
        var rows = list.map(function (r, i) { return { r: r, i: i, sc: score(r, have, passed) }; });
        function by(a, b) {
            return (b.sc.have.length - a.sc.have.length) || (a.sc.miss.length - b.sc.miss.length) ||
                   (Math.min(a.sc.fresh.length, 2) - Math.min(b.sc.fresh.length, 2)) || (a.i - b.i);
        }
        function grp(f) { return rows.filter(f).sort(by); }
        var ready = grp(function (x) { return x.sc.have.length && !x.sc.miss.length; });
        var one = grp(function (x) { return x.sc.have.length && x.sc.miss.length === 1; });
        var some = grp(function (x) { return x.sc.have.length && x.sc.miss.length > 1; });
        var rest = rows.filter(function (x) { return !x.sc.have.length; });

        var top = '', more = '', hidden = 0;
        function cards(arr) { return arr.map(function (x) { return generateCardHTML(x.r, x.sc.have.length ? strip(x.r, x.sc) : ''); }).join(''); }
        function part(title, arr, n, sub) {
            if (!arr.length) return;
            var a = arr.slice(0, n), b = arr.slice(n);
            if (a.length) top += '<div class="frg-h">' + title + ' <span>' + arr.length + '가지</span></div>' + (sub ? '<div class="frg-hs">' + sub + '</div>' : '') + cards(a);
            if (b.length) { more += '<div class="frg-h2">' + title + (a.length ? ' · 나머지 ' : ' ') + b.length + '가지</div>' + cards(b); hidden += b.length; }
        }
        if (ready.length || one.length) {
            part('냉장고 재료로 바로 만들 수 있어요', ready, 3);
            part('하나만 더 있으면 돼요', one, ready.length ? 2 : 3);
            part('냉장고 재료가 들어가요', some, 0);
            part('다른 레시피', rest, 0);
        } else if (some.length) {
            part('냉장고 재료가 들어가요', some, 3, '바로 만들 수 있는 레시피는 아직 없어요. 냉장고 재료가 많이 들어가는 것부터 보여 드려요.');
            part('다른 레시피', rest, 0);
        } else {
            top += '<div class="frg-none">냉장고 재료가 들어간 ' + ({ early: '초기', mid: '중기', late: '후기', done: '완료기' }[age] || '') + ' 레시피는 아직 없어요. 다른 재료를 담아 보세요.</div>';
            part('다른 레시피', rest, 3);
        }
        if (hidden) {
            top += '<button id="food-show-more-btn" class="frg-more" onclick="toggleFoodOthers()">나머지 ' + hidden + '개 레시피 더보기 ▾</button>' +
                   '<div id="food-other-area" style="display:none; flex-direction:column;">' + more + '</div>';
        }
        area.innerHTML = top;
        return true;
    }

    /* ---------- 모양 ---------- */
    (function style() {
        if (document.getElementById('frg-style')) return;
        var s = document.createElement('style');
        s.id = 'frg-style';
        s.textContent =
            /* 냉장고 칸 — '식단 고르기' 안, 다른 칸 이름(label)과 같은 글씨 */
            '.frg-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;}' +
            '.frg-head span{font-size:13px;color:#7A6F68;font-weight:800;}' +
                        '.frg-chips{display:flex;flex-wrap:wrap;gap:8px;}' +
            '.frg-chip{display:inline-flex;align-items:center;gap:2px;padding:8px 6px 8px 13px;border-radius:999px;background:#F6F2EC;border:1px solid #EDE6DE;font-size:14px;font-weight:800;color:#4A413C;}' +
            '.frg-chip i{font-style:normal;font-size:12px;color:#A3958A;padding:2px 6px;cursor:pointer;line-height:1;}' +
            '.frg-add{display:inline-flex;align-items:center;padding:8px 13px;border-radius:999px;background:#FFFFFF;border:1px dashed #DCD3C8;font-size:14px;font-weight:800;color:#7A6F68;cursor:pointer;}' +
            '.frg-empty{padding:16px;border-radius:14px;background:#FBF8F3;border:1px dashed #DCD3C8;font-size:13.5px;font-weight:600;color:#7A6F68;line-height:1.6;word-break:keep-all;cursor:pointer;}' +
            '.frg-empty b{display:block;margin-top:6px;color:#4A413C;font-weight:800;}' +
            /* 결과 묶음 이름 — 원래 '추천 식단 N가지' · '다른 레시피' 와 같은 글씨 */
            '.frg-h{font-size:16px;font-weight:800;color:#4A413C;margin-bottom:16px;word-break:keep-all;}' +
            '.frg-h span{font-size:13px;font-weight:800;color:#A3958A;margin-left:2px;}' +
            '.frg-hs{font-size:13px;font-weight:600;color:#A3958A;margin:-10px 0 16px;line-height:1.5;word-break:keep-all;}' +
            '.frg-h2{font-size:14px;font-weight:800;color:#A3958A;margin-bottom:16px;word-break:keep-all;}' +
            '.frg-none{padding:16px;margin-bottom:20px;border-radius:14px;background:#FBF8F3;border:1px solid #EDE6DE;font-size:13.5px;font-weight:700;color:#7A6F68;line-height:1.6;word-break:keep-all;}' +
            '.frg-more{display:block;width:100%;padding:16px;margin-top:8px;margin-bottom:24px;background:#FFFFFF;border:1px solid #DCD3C8;border-radius:14px;font-size:14px;font-weight:700;color:#7A6F68;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.02);}' +
            /* 카드 이름 밑 한 줄 */
            '.frg-strip{display:flex;flex-wrap:wrap;gap:6px;margin:-8px 0 16px;}' +
            '.frg-tag{display:inline-block;padding:6px 10px;border-radius:10px;font-size:12.5px;font-weight:700;line-height:1.4;word-break:keep-all;}' +
            '.frg-have{background:#F3EFE9;color:#4A413C;}' +
            '.frg-miss{background:#FFF9EC;color:#8A5A00;cursor:pointer;}' +
            '.frg-miss b{font-weight:800;margin-left:6px;}' +
            '.frg-new{background:#EFEDFB;color:#5B52B8;}' +
            '.frg-warn{background:#FFF5F3;color:#B42318;}' +
            /* 담기 창 — '장 볼 거 보내기' 창과 같은 모양 */
            '#frg-sheet{position:fixed;top:0;right:0;bottom:0;left:0;inset:0;z-index:100004;background:rgba(43,36,30,0.45);display:flex;align-items:flex-end;justify-content:center;}' +
            '#frg-sheet .frg-panel{width:100%;max-width:480px;max-height:86vh;overflow-y:auto;background:#FFFFFF;border-radius:24px 24px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));box-sizing:border-box;}' +
            '#frg-sheet .frg-bar{width:40px;height:5px;background:#EDE6DE;border-radius:3px;margin:0 auto 16px;}' +
            '#frg-sheet .frg-title{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}' +
            '#frg-sheet .frg-title b{display:block;font-size:18px;font-weight:900;color:#4A413C;}' +
            '#frg-sheet .frg-title small{display:block;font-size:12.5px;font-weight:600;color:#A3958A;margin-top:4px;line-height:1.5;word-break:keep-all;}' +
            '#frg-sheet .frg-x{font-size:22px;color:#A3958A;cursor:pointer;line-height:1;padding:2px 4px;}' +
            '#frg-sheet input{width:100%;box-sizing:border-box;margin-top:14px;padding:14px 16px;border:1px solid #EDE6DE;border-radius:14px;background:#FBF8F3;font-size:15px;font-weight:700;color:#4A413C;outline:none;}' +
            '#frg-sheet .frg-sec{font-size:13px;font-weight:800;color:#7A6F68;margin:18px 0 10px;}' +
            '#frg-sheet .frg-pick{display:flex;flex-wrap:wrap;gap:8px;}' +
            '#frg-sheet .frg-p{padding:9px 13px;border-radius:999px;border:1px solid #EDE6DE;background:#FFFFFF;font-size:14px;font-weight:700;color:#4A413C;cursor:pointer;line-height:1.3;text-align:center;}' +
            '#frg-sheet .frg-p small{display:block;font-size:10.5px;font-weight:700;color:#A3958A;margin-top:1px;}' +
            '#frg-sheet .frg-p.on{background:#4A413C;border-color:#4A413C;color:#FFFFFF;}' +
            '#frg-sheet .frg-p.on small{color:#DDD3C8;}' +
            '#frg-sheet .frg-hint{font-size:13px;font-weight:600;color:#A3958A;}' +
            '#frg-sheet .frg-done{width:100%;margin-top:22px;padding:16px;border:none;border-radius:14px;background:#4A413C;color:#FFFFFF;font-size:15px;font-weight:900;cursor:pointer;}' +
            '#frg-sheet .frg-clear{display:block;margin:14px auto 0;background:none;border:none;font-size:12.5px;font-weight:700;color:#A3958A;text-decoration:underline;cursor:pointer;}';
        (document.head || document.documentElement).appendChild(s);
    })();

    /* ---------- 냉장고 칸 ---------- */
    /* 식단표 탭(까만 상자) 안의 한 줄 — 담긴 재료 · 담기 */
    function renderPlanLine() {
        var el = document.getElementById('plan-fridge-line');
        if (!el) return;
        var ns = names().map(show);
        var txt = ns.length ? '냉장고 · ' + ns.slice(0, 3).join(' · ') + (ns.length > 3 ? ' 외 ' + (ns.length - 3) + '가지' : '') : '냉장고에 재료를 담아 두면 그 재료부터 써요';
        el.innerHTML = '<div role="button" onclick="window.Fridge.open()" style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-8px 0 20px;padding:11px 14px;border-radius:12px;background:rgba(255,255,255,0.08);cursor:pointer;">' +
            '<span style="font-size:13px;font-weight:700;color:#F6F2EC;word-break:keep-all;line-height:1.5;">' + esc(txt) + '</span>' +
            '<span style="flex-shrink:0;font-size:13px;font-weight:800;color:#DDD3C8;">' + (ns.length ? '고치기 ›' : '담기 ›') + '</span></div>';
    }
    function changed() {
        renderPlanLine();
        try { window.dispatchEvent(new Event('fridgechange')); } catch (e) {}
    }
    function renderBox() {
        renderPlanLine();
        var box = document.getElementById('fridge-box');
        if (!box) return;
        var ns = names();
        // 담는 길은 하나 — 칩 끝의 '+ 재료' (머리말에 '담기 ›' 를 또 두면 같은 단추가 둘)
        box.innerHTML =
            '<div class="frg-head"><span>우리 집 냉장고</span></div>' +
            (ns.length
                ? '<div class="frg-chips">' + ns.map(function (n) {
                      return '<span class="frg-chip">' + esc(show(n)) + '<i role="button" aria-label="' + esc(show(n)) + ' 빼기" onclick="window.Fridge.del(' + arg(n) + ')">✕</i></span>';
                  }).join('') + '<span class="frg-add" role="button" onclick="window.Fridge.open()">+ 재료</span></div>'
                : '<div class="frg-empty" role="button" onclick="window.Fridge.open()">장 본 재료를 담아 두면, 그 재료로 만들 수 있는 레시피부터 보여 드려요.<b>재료 담기 ›</b></div>');
    }

    /* ---------- 담기 창 ---------- */
    var GROUPS = [
        ['고기 · 생선', ['소고기', '닭고기', '흰살생선', '연어', '돼지고기', '새우']],
        ['달걀 · 두부 · 유제품', ['달걀', '두부', '치즈', '요거트']],
        ['채소', ['애호박', '브로콜리', '당근', '양파', '감자', '고구마', '단호박', '양배추', '시금치', '청경채', '무', '배추', '비트',
                 '가지', '파프리카', '표고버섯', '양송이버섯', '콜리플라워', '오이', '연근', '아스파라거스', '케일', '완두콩', '옥수수', '콩나물', '대파']],
        ['과일', ['사과', '배', '바나나', '아보카도', '블루베리', '딸기', '복숭아', '토마토', '자두', '수박']]
    ];
    var STAGE_ORDER = { early: 0, mid: 1, late: 2, done: 3 };
    var STAGE_FROM = { mid: '중기부터', late: '후기부터', done: '돌 지나서' };
    function info(n) {
        var nm = n === '달걀' ? '계란노른자' : n;
        var all = typeof ingredientDB !== 'undefined' ? ingredientDB : [];
        for (var i = 0; i < all.length; i++) if (all[i].name === nm) return all[i];
        return null;
    }
    /* 지금 단계엔 아직 이른 재료 — 장 본 거니까 담을 수는 있다. 이른 줄만 작게 적는다 */
    function early(n) {
        var it = info(n), ageEl = document.getElementById('food-age'), age = ageEl ? ageEl.value : 'early';
        if (!it) return '';
        if (it.status === 'red') return '돌 전엔 안 줘요';
        if (it.from && STAGE_ORDER[it.from] > STAGE_ORDER[age]) return STAGE_FROM[it.from] || '';
        return '';
    }
    function pickChip(n, on) {
        var e = early(n);
        return '<span class="frg-p' + (on ? ' on' : '') + '" role="button" onclick="window.Fridge.toggle(' + arg(n) + ')">' + esc(show(n)) + (e ? '<small>' + esc(e) + '</small>' : '') + '</span>';
    }
    var query = '', clearArmed = false, dirty = false;
    function sheetHTML() {
        var have = new Set(names());
        var q = query.trim(), found = '';
        if (q) {
            var mine = canon(q);
            var hits = uniq((typeof foodSearch === 'function' ? foodSearch(q) : []).slice(0, 8).map(function (i) { return eggOr(i.name); }))
                .filter(function (n) { var c = canon(n); return !(c && c.staple); });
            var custom = mine && !mine.staple && !mine.loose && !mine.any && hits.indexOf(mine.name) < 0 ? mine.name : null;
            found = '<div class="frg-sec">찾은 재료</div><div class="frg-pick">' +
                hits.map(function (n) { return pickChip(n, have.has(n)); }).join('') +
                (custom ? '<span class="frg-p' + (have.has(custom) ? ' on' : '') + '" role="button" onclick="window.Fridge.toggle(' + arg(custom) + ')">\'' + esc(custom) + '\' 담기</span>' : '') +
                (mine && mine.staple ? '<span class="frg-hint">늘 있는 재료라 안 담아도 돼요</span>' : '') +
                (!hits.length && !custom && !(mine && mine.staple) ? '<span class="frg-hint">찾는 재료가 없어요</span>' : '') +
                '</div>';
        }
        return '<div class="frg-panel" onclick="event.stopPropagation()">' +
            '<div class="frg-bar"></div>' +
            '<div class="frg-title"><div><b>냉장고에 담기</b><small>' + (have.size ? have.size + '가지 담겨 있어요. ' : '') + '쌀 · 물 · 기름처럼 늘 있는 건 안 담아도 돼요.</small></div>' +
                '<div class="frg-x" role="button" aria-label="닫기" onclick="window.Fridge.close()">✕</div></div>' +
            '<input id="frg-q" type="text" placeholder="재료 이름 (예: 애호박)" value="' + esc(query) + '" oninput="window.Fridge.find(this.value)" autocomplete="off">' +
            found +
            GROUPS.map(function (g) {
                return '<div class="frg-sec">' + g[0] + '</div><div class="frg-pick">' + g[1].map(function (n) { return pickChip(n, have.has(n)); }).join('') + '</div>';
            }).join('') +
            '<button class="frg-done" onclick="window.Fridge.close()">다 담았어요</button>' +
            (have.size ? '<button class="frg-clear" onclick="window.Fridge.clear()">' + (clearArmed ? '한 번 더 누르면 다 비워요' : '냉장고 다 비우기') + '</button>' : '') +
        '</div>';
    }
    function paintSheet(keepFocus) {
        var w = document.getElementById('frg-sheet');
        if (!w) return;
        var inp = document.getElementById('frg-q'), pos = inp && keepFocus ? (inp.selectionStart || query.length) : 0;
        var panel = w.querySelector('.frg-panel'), top = panel ? panel.scrollTop : 0;
        w.innerHTML = sheetHTML();
        var p2 = w.querySelector('.frg-panel');
        if (p2) p2.scrollTop = top;
        if (keepFocus) { var i2 = document.getElementById('frg-q'); if (i2) { i2.focus(); try { i2.setSelectionRange(pos, pos); } catch (e) {} } }
    }
    /* 냉장고 재료로 다시 고른 결과로 내려간다 (위에 붙은 머리말만큼 덜) */
    function toResults() {
        var el = document.getElementById('food-result-area');
        if (!el || !el.firstElementChild) return;
        var hd = document.querySelector('.app-header'), off = hd ? hd.getBoundingClientRect().height : 0;
        var y = el.getBoundingClientRect().top + (window.pageYOffset || 0) - off - 12;
        try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, y)); }
    }
    function rerun() { if (typeof runFoodEngine === 'function') { try { runFoodEngine(); } catch (e) {} } }
    function open() {
        shut();
        query = ''; clearArmed = false; dirty = false;
        var w = document.createElement('div');
        w.id = 'frg-sheet';
        w.onclick = function () { window.Fridge.close(); };
        document.body.appendChild(w);
        document.body.style.overflow = 'hidden';
        paintSheet(false);
    }
    function shut() {
        var w = document.getElementById('frg-sheet');
        if (w) w.remove();
        document.body.style.overflow = '';
    }

    window.Fridge = {
        list: names,
        canon: canon,
        parts: parts,
        score: score,
        render: render,
        renderBox: renderBox,
        open: open,
        close: function () {
            if (!document.getElementById('frg-sheet')) return;
            shut();
            renderBox();
            rerun();
            if (dirty) changed();
            if (dirty && names().length && document.getElementById('fridge-box') && document.getElementById('fridge-box').offsetParent) setTimeout(toResults, 60);
            dirty = false;
        },
        find: function (v) { query = String(v || ''); paintSheet(true); },
        toggle: function (n) {
            var on = names().indexOf(n) < 0;
            setOn(n, on);
            clearArmed = false; dirty = true;
            paintSheet(!!query);
        },
        del: function (n) {
            setOn(n, false);
            renderBox();
            rerun();
            changed();
        },
        /* 이 재료가 냉장고에 있나 (레시피 · 장보기 글자 그대로 넣어도 된다 — '소고기 안심' · '애호박 1/2개') */
        has: function (raw) {
            var c = canon(raw);
            if (!c || c.staple || c.loose) return false;
            var s = new Set(names());
            return (c.any || [c.name]).some(function (n) { return s.has(n); });
        },
        clear: function () {
            if (!clearArmed) { clearArmed = true; paintSheet(false); return; }
            names().forEach(function (n) { setOn(n, false); });
            clearArmed = false; dirty = true;
            paintSheet(false);
        },
        /* '이 재료가 꼭 들어간 것만' 에 냉장고 재료를 다 적어서 0개가 나왔을 때 — 적은 걸 냉장고로 옮긴다 */
        fromTerms: function () {
            var inp = document.getElementById('fridge-search');
            var added = [];
            String(inp ? inp.value : '').split(/[\s,]+/).filter(Boolean).forEach(function (t) {
                var c = canon(t);
                if (c && !c.staple && !c.loose) { setOn(c.name, true); added.push(show(c.name)); }
            });
            if (inp) inp.value = '';
            renderBox();
            rerun();
            changed();
            if (added.length && window.foodToast) window.foodToast(uniq(added).join(' · ') + ' 냉장고에 담았어요');
            setTimeout(toResults, 60);
        },
        /* 없는 재료만 짝꿍에게 — '장 볼 거 보내기' 창 (shoplist.js). 양은 레시피에 적힌 대로 */
        send: function (recipeName) {
            var r = (typeof babyFoodData !== 'undefined' ? babyFoodData : []).filter(function (x) { return x.name === recipeName; })[0];
            if (!r) return;
            var sc = score(r, new Set(names()), null);
            if (!sc.missRaw.length) return;
            if (typeof window.openShopSend === 'function') return window.openShopSend(r.name, [sc.missRaw.join(', ')], '[' + r.name + '] 하려는데 이것만 없어요.');
            if (window.foodToast) window.foodToast('없는 재료: ' + sc.miss.join(', '));
        }
    };

    /* 처음 그리기 — 레시피 목록은 app.js 의 window.onload 가 runFoodEngine 으로 그린다 (그때 이 묶음을 쓴다) */
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderBox); else renderBox();

    /* 점검용 */
    window.fridgeDebug = function () {
        console.log('냉장고:', names().map(show).join(', ') || '비었음');
        console.log('먹여본 재료:', Array.from(passedSet()).join(', ') || '없음');
    };
})();
