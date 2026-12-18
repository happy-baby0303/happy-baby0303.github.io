/* ============================================================
   배냇함 — 유모차 중고 (strollerused.js)

   카시트 큐레이터에는 '중고로 사기 전에' 카드가 있다.
   거기 답은 간단하다 — 사고 이력이 있으면 쓰면 안 된다.

   유모차는 정반대다.

       카시트   중고는 위험하다. 겉이 멀쩡해도 안쪽이 상한다
       유모차   중고가 정상적인 선택이다. 오히려 흔하다

   100만원짜리 디럭스를 1년 쓰고 파는 사람이 널렸고,
   사는 쪽도 파는 쪽도 그게 이상한 일이 아니다.

   그런데 이 앱은 그 얘기를 한 마디도 안 한다.
   카시트 카드만 읽은 부모가 유모차도 중고면 위험한 줄 안다.

   ⚠️ 시세를 적지 않는다.
      우리가 값을 말하면 그건 근거를 대야 하는 숫자가 되고,
      매달 바뀐다. 대신 무엇을 볼지만 알려준다.

   ⚠️ "사세요 / 팔지 마세요" 라고 하지 않는다.
      판단은 부모가 한다. 우리는 볼 것만 짚는다.

   index.html 에서 strollerown.js 다음에 로드하세요.
   ============================================================ */
(function () {
    'use strict';

    var INK = "#4A413C", GRAY = "#A3958A", RED = "#C62828";
    var ID = "stroller-used";

    /* 살 때 — 눈으로 볼 수 있는 것만 적는다
       278: '중고에서 제일 흔한 고장' · '통째로 버리게 돼요' · '따로 사기 어렵고 비싸요' · '한쪽으로 쏠려요' 는 근거가 없어 뺐다.
            볼 곳과 물어볼 곳만 적는다. */
    var BUY = [
        { t: "프레임 이음새에 금이 갔나",
          d: "접히는 관절과 바퀴가 붙는 자리를 손으로 만져보세요. " +
             "<b>금이 간 프레임은 쓰지 마세요.</b>" },
        { t: "브레이크가 진짜 잠기나",
          d: "밟아 놓고 <b>밀어 보세요.</b> 바퀴가 굴러가면 브레이크가 안 잡히는 거예요." },
        { t: "바퀴가 흔들리나",
          d: "앞바퀴를 잡고 좌우로 흔들어 보세요. 헐거우면 사기 전에 고칠 수 있는지 물어보세요." },
        { t: "부품을 아직 파나",
          d: "단종된 모델은 바퀴 같은 <b>부품을 못 구할 수 있어요.</b> " +
             "브랜드 고객센터에 모델명으로 한 번 물어보세요." },
        { t: "리콜된 모델은 아닌가",
          d: "모델명으로 <a href=\"https://www.safetykorea.kr\" target=\"_blank\" rel=\"noopener\" style=\"color:#6A61CE; font-weight:800;\">제품안전정보센터</a>에서 확인하세요. 국가기술표준원이 운영하는 공공 사이트예요." },
        { t: "안전벨트와 차양이 다 있나",
          d: "5점식 벨트, 차양, 아래 바구니가 다 있는지 보세요. 빠진 게 있으면 제조사가 따로 파는지 물어보세요." }
    ];

    /* 팔 때 */
    var SELL = [
        /* 278: '대부분 시트가 분리돼요' · '사는 쪽이 깎아요' · '제일 먼저 묻는 게' · '질문이 반으로 줄어요' 는 근거가 없었다.
                '보증 기간이 남았으면 그대로 넘어가요' 는 틀렸다 — 부가부 품질 보증 페이지: '제조사 품질 보증은 양도할 수 없으며
                따라서 최초 소유주만 보증을 청구할 수 있습니다' · 연장 보증은 '중고 제품을 구매한 경우' 제외 (bugaboo.com/kr-ko 품질 보증).
                '세탁 방법은 자세한 사양에 있어요' 도 38종 중 18종만 맞아서 — 세탁기 되는 것(폭스 5) · 닦기만 하는 것(익스플로리 X) 이 다 있다 */
        { t: "시트를 깨끗이 해 두세요",
          d: "세탁기에 빨 수 있는 모델도, 닦기만 해야 하는 모델도 있어요. <b>설명서의 세탁 방법</b>대로 해 두세요." },
        { t: "부속품을 다 모으세요",
          d: "차양 · 컵홀더 · 레인커버 · 설명서를 같이 챙겨 두세요." },
        { t: "접은 크기를 적어 두세요",
          d: "접은 크기(가로 × 세로 × 높이)를 적어 두면 사는 사람이 <b>자기 차 트렁크</b>에 맞춰 볼 수 있어요." },
        { t: "보증이 넘어가는지 확인하세요",
          d: "브랜드마다 달라요. 부가부는 <b>보증을 넘길 수 없어서</b> 처음 산 사람만 받을 수 있어요. " +
             "다른 브랜드는 고객센터에 물어보고, 산 날짜와 영수증을 같이 챙겨 두세요." }
    ];

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    var side = "buy";
    window.switchUsedSide = function (v) { side = v; paint(); };

    function rows(list) {
        return list.map(function (r, i) {
            return '<div style="display:flex; gap:11px; padding:13px 0; ' +
                (i < list.length - 1 ? 'border-bottom:1px solid #F6F2EC;' : '') + '">' +
                '<div style="width:20px; flex-shrink:0; font-size:12px; font-weight:900; ' +
                    'color:' + GRAY + '; padding-top:2px;">' + (i + 1) + '</div>' +
                '<div style="flex:1; min-width:0;">' +
                    '<div style="font-size:13.5px; font-weight:900; color:' + INK + '; ' +
                        'margin-bottom:5px; word-break:keep-all;">' + esc(r.t) + '</div>' +
                    '<div style="font-size:12.5px; font-weight:600; color:#7A6F68; ' +
                        'line-height:1.75; word-break:keep-all;">' + r.d + '</div>' +
                '</div>' +
            '</div>';
        }).join("");
    }

    function tab(id, label) {
        var on = (side === id);
        return '<div onclick="window.switchUsedSide(\'' + id + '\')" ' +
            'style="flex:1; text-align:center; padding:11px 0; border-radius:11px; cursor:pointer; ' +
            'font-size:13.5px; font-weight:800; transition:0.15s; ' +
            (on ? 'background:#FFFFFF; color:' + INK + '; box-shadow:0 2px 6px rgba(0,0,0,0.07);'
                : 'background:transparent; color:' + GRAY + ';') + '">' + label + '</div>';
    }

    function html() {
        return '<div class="matrix-panel" id="' + ID + '" style="margin-bottom:20px;">' +
            '<div class="matrix-header">유모차 중고로 사고팔기</div>' +

            /* ⚠️ 카시트와 반대라는 걸 먼저 말한다.
                  카시트 카드만 읽은 부모가 유모차도 위험한 줄 안다. */
            '<div style="font-size:13px; font-weight:600; color:#7A6F68; ' +
                'margin:-16px 0 16px; line-height:1.75; word-break:keep-all;">' +
                '유모차를 중고로 사고팔 때 볼 것들이에요.<br>' +
                '<span style="color:' + RED + '; font-weight:800;">다만 카시트는 달라요. ' +
                '사고 이력이 있으면 겉이 멀쩡해도 쓰면 안 돼요.</span>' +
            '</div>' +

            '<div style="display:flex; gap:5px; background:#F6F2EC; border-radius:13px; ' +
                'padding:4px; margin-bottom:6px;">' +
                tab("buy", "살 때 볼 것") + tab("sell", "팔 때 챙길 것") +
            '</div>' +

            rows(side === "buy" ? BUY : SELL) +

            '<div style="margin-top:14px; padding-top:13px; border-top:1px dashed #EDE6DE; ' +
                'font-size:11.5px; font-weight:600; color:' + GRAY + '; line-height:1.7; ' +
                'word-break:keep-all;">' +
                '값은 적지 않았어요. 모델과 연식마다 달라서, 배냇함이 숫자를 말하면 ' +
                '그게 기준처럼 읽히거든요. 볼 것만 짚어 드려요.' +
            '</div>' +
        '</div>';
    }

    function paint() {
        var el = document.getElementById(ID);
        if (!el) return;
        var box = document.createElement("div");
        box.innerHTML = html();
        el.parentNode.replaceChild(box.firstChild, el);
    }

    function mount() {
        var h = document.getElementById("view-stroller-use");
        var ex = document.getElementById(ID);
        if (ex && !ex.firstChild) { paint(); return; }      // index.html 에 박아 둔 자리 — 그 자리에 그린다
        if (!h || ex) return;
        var box = document.createElement("div");
        box.innerHTML = html();
        if (box.firstChild) h.appendChild(box.firstChild);
    }

    function boot() {
        mount();                    // 타이머 없이 (예전 0.9초 — 그 사이 탭 정리가 끝나서 붙을 때마다 카드가 밀렸다)
        setTimeout(mount, 2600);
        setInterval(mount, 5000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();

    window.usedDebug = function () {
        console.log("지금 쪽:", side);
        console.log("붙었나:", !!document.getElementById(ID));
    };
})();