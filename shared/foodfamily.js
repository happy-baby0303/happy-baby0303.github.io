/* ==========================================================
   foodfamily.js — 이름이 달라도 같은 재료 (빌드 283)
   ----------------------------------------------------------
   다음 재료 카드는 '달걀' · '땅콩버터' 로 적고, PLUS 식단표는 '계란' · '땅콩' 글자로만 찾았다.
     · 달걀을 먹여 봤어도 식단표는 계란을 안 먹여 본 재료로 보고 계란 테스트를 또 넣었다.
     · '달걀' 에 반응이 있었던 아기에게 '계란' 이 든 레시피로 테스트를 넣을 수 있었다
       ('달걀' 글자만 찾으니 '계란 노른자 감자 죽' 은 걸러지지 않았다).
   그래서 둘로 나눠 본다.
     ① 반응이 있었던 재료는 무리째 뺀다 — 노른자에 반응이 있었으면 흰자 · 메추리알이 든 것도,
        대구살이면 다른 생선도, 두부면 콩나물 · 간장 · 된장도. 덜 빼는 것보다 더 빼는 쪽이 안전하다.
     ② 먹여 본 재료는 같은 것일 때만 같다고 본다 — 계란 = 달걀, 땅콩버터 = 땅콩.
        노른자만 먹여 봤으면 달걀은 아직이고, 대구살을 먹여 봤다고 생선을 다 먹여 본 건 아니다.
   본 앱(토핑 기록) · 이유식 큐레이터(식단표 · 레시피 · 다음 재료 · 장보기)가 같이 쓴다.
   ⚠️ 정규식에 뒤돌아보기 (?<! ) 를 쓰지 않는다 — 옛 아이폰 사파리에서 파일 전체가 안 읽힌다.
   ========================================================== */
(function () {
    'use strict';
    var CAL = 'tosil_food_calendar';

    /* keys: 식단표의 '큰 알레르기 재료' 이름 · any: 이 무리에 드는 말 · same: 이 이름이면 같은 것 (먹여 본 것을 셀 때만) */
    var FAMILY = [
        { keys: ['계란', '달걀'], any: /계란|달걀|노른자|흰자|메추리알|전란/, same: /^(완숙|삶은|익힌)?(계란|달걀|전란)(물|찜)?$/ },
        { keys: ['땅콩'], any: /땅콩/, same: /땅콩/ },
        { keys: ['우유', '치즈'], any: /우유|치즈|요거트|요구르트|생크림|(^|[^콩])버터/ },                    // 땅콩버터는 우유가 아니다
        { keys: ['두부', '대두'], any: /두부|대두|두유|콩물|된장|간장|콩나물|서리태|검은콩/ },                // 완두콩은 대두가 아니다
        { keys: ['밀가루'], any: /(^|[^트])밀가루|통밀|소면|우동|파스타|식빵|빵가루|부침가루|(^|[^쌀])국수/ },  // 오트밀가루 · 쌀국수는 밀이 아니다
        { keys: ['새우'], any: /새우|게살|꽃게|대게|랍스터|가재/ },
        { keys: ['생선'], any: /생선|대구|가자미|연어|광어|도미|삼치|고등어|참치|멸치|황태|북어|명태|동태|어묵/ }
    ];

    function clean(n) { return String(n == null ? '' : n).trim(); }

    /* 이 이름이 드는 무리 (없으면 빈 배열) */
    function famsOf(n) {
        n = clean(n);
        var out = [];
        if (!n) return out;
        for (var i = 0; i < FAMILY.length; i++) if (FAMILY[i].any.test(n)) out.push(FAMILY[i]);
        return out;
    }

    /* 달력에 '반응 있었어요' 로 적힌 재료 이름 */
    function failed(db) {
        if (!db) { try { db = JSON.parse(localStorage.getItem(CAL)) || {}; } catch (e) { db = {}; } }
        var out = [];
        Object.keys(db || {}).forEach(function (d) {
            (db[d] || []).forEach(function (r) {
                if (!r || !r.ingredient || r.status !== 'fail') return;
                if (!(r.type === 'test' || !r.menu)) return;
                var n = clean(r.ingredient);
                if (n && out.indexOf(n) === -1) out.push(n);
            });
        });
        return out;
    }

    /* text(레시피 이름 + 재료)에 names 중 하나가 들었나 — 무리째 본다.
       무리가 없는 이름은 literal(text, name) 로 (안 주면 글자 그대로). 들었으면 그 이름, 아니면 null */
    function hit(text, names, literal) {
        text = String(text || '');
        for (var i = 0; i < (names || []).length; i++) {
            var n = clean(names[i]);
            if (!n) continue;
            var fs = famsOf(n);
            for (var j = 0; j < fs.length; j++) if (fs[j].any.test(text)) return n;
            if (literal ? literal(text, n) : text.indexOf(n) > -1) return n;
        }
        return null;
    }

    /* 먹여 본 이름에 같은 것의 이름을 더한다 (달걀 → 계란 · 달걀, 땅콩버터 → 땅콩) */
    function widen(names) {
        var out = (names || []).slice();
        (names || []).forEach(function (n) {
            var t = clean(n).replace(/\s+/g, '');
            FAMILY.forEach(function (f) {
                if (f.same && f.same.test(t)) f.keys.forEach(function (k) { if (out.indexOf(k) === -1) out.push(k); });
            });
        });
        return out;
    }

    /* 반응 있던 이름 → 무리의 대표 이름 (노른자 → 계란 · 달걀, 대구살 → 생선) */
    function keysOf(names) {
        var out = [];
        (names || []).forEach(function (n) {
            famsOf(n).forEach(function (f) { f.keys.forEach(function (k) { if (out.indexOf(k) === -1) out.push(k); }); });
        });
        return out;
    }

    /* 한 가지 음식인 무리(달걀 · 땅콩)의 말 — '계란' 을 아직 안 먹여 봤으면 '달걀' · '노른자' 가 든 것도 같이 본다.
       우유 무리처럼 여러 음식을 묶은 건 null (치즈를 먹여 봤는데 '우유' 때문에 치즈 레시피까지 막지 않게) */
    function oneFood(k) {
        var fs = famsOf(k);
        for (var i = 0; i < fs.length; i++) if (fs[i].same) return fs[i].any;
        return null;
    }

    window.FoodFamily = { failed: failed, hit: hit, widen: widen, keysOf: keysOf, famsOf: famsOf, oneFood: oneFood };
})();
