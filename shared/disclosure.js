/* ============================================================
   배냇함 — 제휴 고지 (disclosure.js) · 이제 하는 일 없음

   ⚠️ 큐레이터 다섯 곳 맨 위에 '이 페이지는 쿠팡 파트너스 활동의 일환으로 … 수수료를 제공받습니다' 를 띄웠다.
      빌드 229 에서 수수료 링크를 모두 걷어냈다 (가격 비교 · 후기만 잇는다). 알릴 것이 없다.
   남겨 둔 까닭: 예전 화면을 아직 들고 있는 폰이 이 파일을 부르면, 남아 있는 고지 상자를 치운다.
   ============================================================ */
(function () {
    function off() { var d = document.getElementById("coupang-disclosure"); if (d && d.parentNode) d.parentNode.removeChild(d); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", off); else off();
})();
