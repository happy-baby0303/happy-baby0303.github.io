// ==========================================
// 🗄️ 배냇함 DB (데이터 전담 파일 V13.6 - 링크 철통 방어 패치 및 최신화 완료)
// ==========================================

/* 278: 차종별 트렁크 치수(carDB)를 뺐다 — 줄자로 잰 우리 차 트렁크로만 계산한다.
   ⚠️ limitDepth · limitHeight 는 제조사가 공개하지 않는 값이다. 손으로 넣은 추정값이었다
      (오토뷰: 제조사는 용량(L)만 발표하고, 가로 · 세로 · 높이는 매체가 직접 잰다).
   ⚠️ 그 추정값을 고르기 탭(가장 짧은 변 ↔ 깊이)과 PLUS(가장 긴 변 ↔ 깊이)가 서로 다르게 써서
      360개 조합 중 154개가 엇갈렸다 — 캐스퍼 + 요요5 는 고르기 '들어가요' · PLUS '어려워요'.
   ⚠️ 목록도 오래됐다 — 아반떼는 2026년 8월 신형(CN8 · VDA 479L) · QM6 는 2025년 11월 판매 종료.
      같은 차도 연료마다 다르다 (쏘나타 가솔린 480L · LPG 360L, 제원표).
   → 부모가 잰 깊이 · 폭 · 입구 높이(cm)로, 접은 유모차를 여섯 방향으로 돌려 보며 계산한다.
     고르기 탭과 PLUS 가 이 함수 하나를 같이 쓴다 — 같은 유모차 · 같은 트렁크면 같은 답. */
window.TRUNK_KEYS = { d: "tosil_trunk_depth", w: "tosil_trunk_width", h: "tosil_trunk_height" };
window.TRUNK_SIDE = { d: "깊이", w: "폭", h: "입구 높이" };
window.TRUNK_ROOM_CM = 5;      // 세 방향 모두 이만큼 이상 남으면 '들어갈 것 같아요', 덜 남으면 '빠듯해요'
window.myTrunkPart = function () {
    var out = {};
    ["d", "w", "h"].forEach(function (k) {
        var v = NaN;
        try { v = parseFloat(localStorage.getItem(window.TRUNK_KEYS[k])); } catch (e) {}
        out[k] = (isFinite(v) && v >= 20 && v <= 250) ? v : null;      // 20cm 아래 · 250cm 위는 잘못 잰 값
    });
    return out;
};
window.myTrunk = function () {
    var t = window.myTrunkPart();
    return (t.d && t.w && t.h) ? t : null;
};
window.trunkFit = function (dims, t) {
    if (!Array.isArray(dims) || dims.length < 3 || !t || !(t.d > 0 && t.w > 0 && t.h > 0)) return null;
    var P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], best = null;
    P.forEach(function (p) {
        var at = { d: dims[p[0]], w: dims[p[1]], h: dims[p[2]] };      // 유모차의 어느 변을 깊이 · 폭 · 높이 쪽으로
        var left = { d: t.d - at.d, w: t.w - at.w, h: t.h - at.h };
        var min = Math.min(left.d, left.w, left.h);
        if (!best || min > best.min) best = { min: min, at: at, left: left };   // 가장 여유가 많은 방향
    });
    best.kind = best.min < 0 ? "no" : (best.min < window.TRUNK_ROOM_CM ? "tight" : "ok");
    var bySlack = function (a, b) { return best.left[a] - best.left[b]; };     // 가장 모자라는 쪽 · 가장 빠듯한 쪽이 먼저
    best.short = ["d", "w", "h"].filter(function (k) { return best.left[k] < 0; }).sort(bySlack);
    best.near = ["d", "w", "h"].filter(function (k) { return best.left[k] >= 0 && best.left[k] < window.TRUNK_ROOM_CM; }).sort(bySlack);
    return best;
};
window.trunkCm = function (v) { return Math.round(Math.abs(v) * 10) / 10; };

/* ⚠️ 수수료를 받는 링크가 달린 화면이다.
      "최고" · "완벽" 같은 말은 근거를 대야 하는 표현이고,
      근거 없이 쓰면 표시광고법 문제가 된다. 사실만 적는다.

   ⚠️ 쓰는 사람을 엄마로 못 박지 않는다.
      "들어 옮길 일이 많으면 부담" 같은 말은 빼고 상황으로 적는다.
      배냇함은 부부 둘이 같이 쓰는 앱이다. */

/* 빌드 272 — 판매처 · 제조사 자료로 다시 확인했다 (2026-12).
     · 아무 자료도 안 나와서 뺀 5종: 도노도노 블랑(도노도노는 침구 브랜드) · 퀴니 젯 · 킨즈 엑스 웨건 ·
       타보 미니스트라이크 · 뷔르트 웨건. 이미 고르신 분은 strollerown.js 가 '목록에 없는 유모차' 로 옮기고 알려 준다.
     · 다이치 앨리 — 9.8kg, 접으면 57×29×65cm, 한 손 원터치 폴딩 (보도자료 · 판매처).
       '다이치 전용 어댑터' 로 맥시코시 계열이 '잘 맞음' 으로 떴는데 근거가 없어서 비웠다.
     · 해밀턴 X1 플러스 7.5kg · 폼포라 N2 17kg · 폭 68cm · 98만 원 (수입사 제이엠아이엔티엘) ·
       킨즈 무브2 73.8만 원 · 타보 플렉스 탭3 29.8만 원.
     · '국산이라' — 만든 곳이 중국인 제품이 있다(리안 · 킨즈 판매처 표기). 브랜드가 국내라는 뜻으로만 적는다. */
/* 빌드 274 — A/S 칸은 확인되는 사실만 적는다 (2026-12).
     · 누가 수리를 맡는지(국내 수입사 · 회사)와 보증 기간만 쓴다.
       '응대가 친절해요' · '고장이 적어요' · '부품값이 싸요' · '바퀴가 빨리 닳아요' · '글로벌 4년 보증' 같은 말은 근거가 없어 뺐다.
     · 출처
       - 부가부: bugaboo.com/kr-ko 품질 보증 — 기본 2년, 공식 판매처에서 사고 3개월 안에 등록하면 2년 추가, 처음 산 사람만.
       - 스토케: stokke.com/KOR 고객 서비스 FAQ — 산 곳(안 되면 스토케 고객센터), 등록하면 섀시 결함 3년.
       - 한국소비자원 비교공감 2024-15호(휴대형 유모차): 요요2 6+ 3년(2024년 4월부터 산 제품, 그전 2년) ·
         플렉스탭3(타보) 1년 · 에어플러스(줄즈) 2년 + 정품 등록 시 8년(소모품 제외). 리안 · 와이업 · 타보는 한국 브랜드.
       - 어파베이비: uppababy.com 해외 판매사 목록(한국 ㈜아른) · 보증은 산 나라에서만.
       - 싸이벡스 ㈜필모어 · 오이스터 ㈜엠베이비 · 리안 ㈜에이원 · 킨즈 브랜뉴인터내셔널: 판매처 상품정보 고시.
       - 뉴나 에이원월드 · 잉글레시나 ㈜끄레델 · 줄즈 엔픽스(쿠팡 브랜드관): 보도자료 · 공식 판매처.
       - 다이치: 사용 설명서의 고객센터(파주).
     · 국내 수리처를 확인하지 못한 16종은 status 'unknown' · text '-' 로 칸을 숨긴다 (app.js 가 '-' 면 안 그린다):
       에그 3 · 에그 2 탠덤 · 실버크로스 듄 · 이지워커 하비5 · 찰리 · 해밀턴 X1 플러스 · 마이크라라이트 2종 ·
       베이비조거 2종 · 마운틴버기 나노 · 에이블 유모카 · 페도라 L3 · L4 · S9(2016년 뒤 소식 없음) · 엘레니어 레니(2018년 뒤 소식 없음).
       확인되면 status 'good' 과 문장을 넣으면 다시 보인다. */
/* 빌드 275 — 카드의 '써보면' 칸을 확인된 사양으로 바꿨다 (2026-12).
     · 45종을 제조사 · 판매처 · 한국소비자원 자료로 다시 확인했다. 무게 · 접은 크기 · 폭이 많이 틀렸다.
       부가부 폭스 5 10.4kg → 12.2kg(시트 포함) · 드래곤플라이 7.9 → 9.9 · 에그 3 12.5 → 15.3 · 줄즈 허브2 10.9 → 9.3 ·
       잉글레시나 앱티카 11.8 → 10.4(2026년형) · 리안 스핀 로얄 11.2 → 12.3 · 타보 플렉스 탭3 6.8 → 7.6(한국소비자원 측정) 등.
     · '미는 느낌이 좋아요' · '분리가 편해요' · '디자인이 예뻐요' 같은 말(road · wash · flight · joint · flaw · trunk · foldedRef · tags)은
       잰 사람도 출처도 없어서 뺐다. 대신 fact { wheel 바퀴 · seat 시트 · fold 접기 · basket 바구니 · care 세탁 } 에
       제조사 사양 그대로 적는다. 못 찾은 칸은 비운다 — 화면이 그 줄을 안 그린다.
     · price 는 '참고 가격' 이다. priceNote 에 어디서 본 값인지 적는다(부가부 코리아 정가 · 다나와 최저가 …). 비어 있으면 출처를 못 찾은 값.
       hiddenTax('따로 사는 것 ○○원') 의 금액은 근거가 없어 없앴다. 대신 box(기본 구성) · extra(따로 사는 것)를 금액 없이 적는다.
     · foldedDims 가 null 이면 접은 크기를 못 찾은 것 (웨건 2종). foldedNote 는 그 크기가 어떤 상태인지 (시트를 단 채 · 프레임만).
     · 목록에서 뺀 10종 — STROLLER_GONE_WHY 에 이유를 적는다.
       단종: 베이비젠 요요2(→ 스토케 요요5, 2026.9 국내 출시) · 와이업 지니제로3(→ 지니에스3, 제조사 안내) · 킨즈 무브2(→ 무브 2.0 4인용) ·
             에그 2 탠덤(에그 3에 탠덤 어댑터) · 스토케 크루시.
       자료: 페도라 L3 · L4 · S9 · 엘레니어 레니 · 에이블 유모카 — 제조사 사양을 찾을 수 없었다.
       이미 고르신 분은 strollerown.js 가 '목록에 없는 유모차' 로 옮기고 이유를 알려 준다. 찜은 찜 화면이 알려 준다.
     · 출처 (2026-12 확인)
       - 부가부 코리아 제품 페이지 (폭스 5 · 드래곤플라이 · 동키 6) · 스토케 (요요5: 스토케 영국 · MacroBaby · 한국경제 2026.9 · 29cm)
       - 279: 익스플로리 X — 한국경제 2026.9.4 스토케코리아 대표 "스토케에서 디럭스 모델은 단종됐다".
              익스플로리 X 가 스토케의 디럭스다. 스토케 공식 단종 목록(고객센터)에는 아직 없다.
              이미 쓰는 집이 많아서 목록에서 빼지 않고 이름 밑에 적는다 (한 줄에 들어가게 '디럭스' 는 뺐다)
              (빼면 '우리 유모차' · 트렁크 · 카시트 칸을 못 쓴다)
       - 한국소비자원 비교공감 2024-15호 휴대형 유모차 (타보 플렉스탭3 크기 · 무게 · 바퀴, 발받침 포함 · 안전바 빼고 잰 값)
       - 와이업 공식몰 (지니에스3) · 잉글레시나 공식 사이트(한국) (앱티카 · 퀴드3) · 싸이벡스 공식 사이트 (프리암 · 미오스)
       - 판매처 상품정보 고시: SSG · 롯데아이몰 · 현대Hmall · 다나와 (리안 · 다이치 · 폼포라 · 킨즈 · 해밀턴)
       - 해외 판매처 · 리뷰: John Lewis · Pottery Barn Kids · Babylist · Pramworld · Mumsnet · MadeForMums */
const STROLLER_GONE = ["도노도노 블랑", "퀴니 젯", "킨즈 엑스 웨건", "타보 미니스트라이크", "뷔르트 웨건", "페도라 L4", "페도라 S9", "페도라 L3", "엘레니어 레니", "에이블 유모카", "에그 2 탠덤", "스토케 크루시 (단종)", "베이비젠 요요2", "와이업 지니제로3", "킨즈 무브2"];
window.STROLLER_GONE = STROLLER_GONE;
/* 뺀 이유 — 단종: 더 이상 안 팔아요 · 자료: 제조사 사양을 찾을 수 없었어요. NEXT 는 후속 모델 */
window.STROLLER_GONE_WHY = { "도노도노 블랑": "자료", "퀴니 젯": "자료", "킨즈 엑스 웨건": "자료", "타보 미니스트라이크": "자료", "뷔르트 웨건": "자료", "페도라 L4": "자료", "페도라 S9": "자료", "페도라 L3": "자료", "엘레니어 레니": "자료", "에이블 유모카": "자료", "에그 2 탠덤": "단종", "스토케 크루시 (단종)": "단종", "베이비젠 요요2": "단종", "와이업 지니제로3": "단종", "킨즈 무브2": "단종" };
/* ── 276: 기내 반입 · 개찰구 — 손으로 매긴 '기내 ⭕ · ⚠️ · ❌' 대신 확인한 규정으로 계산한다 ──
   기내 (2026년 12월 항공사 안내)
     · 아시아나항공 — 삼면의 합 115cm 이내 유모차는 기내 반입. 일자로 접히는 소형은 115×25×25cm 이내. 기내 보관이 안 되면 위탁
     · 대한항공 — 세 변 합 115cm 이하, 일자형으로 완전히 접히는 휴대용. 넘으면 탑승구까지 쓰고 위탁 (무료)
     · 제주항공 — 일자형으로 접히는 소형 유아차만, 삼변의 합 115cm 이내
     · 유아 동반 무료 수하물에 접이식 유모차 1개 (세 곳 모두)
   개찰구
     · 교통약자의 이동편의 증진법 시행규칙 [별표 1] — 개찰구 1개 이상 자동개폐식, 통과 유효폭 0.8m 이상
     · 같은 법 제2조 — 영유아를 동반한 사람은 교통약자
     · 서울교통공사는 통로 폭 0.9m 이상을 '교통약자용 개집표기' 로 나눈다 (공공데이터포털, 2026.9)
     · 일반 개찰구 폭을 밝힌 공식 자료는 못 찾았다 — 그래서 일반 개찰구를 지나는지는 말하지 않는다 */
window.STROLLER_CABIN_CM = 115;
window.STROLLER_GATE_CM = 80;
window.strollerCabin = function (s) {
    var d = s && s.foldedDims;
    if (!Array.isArray(d) || d.length !== 3) return { known: false, ok: false, sum: 0, over: 0 };
    var sum = Math.round((Number(d[0]) + Number(d[1]) + Number(d[2])) * 10) / 10;
    return { known: true, ok: sum <= 115, sum: sum, over: Math.round((sum - 115) * 10) / 10 };
};
window.STROLLER_NEXT = { "베이비젠 요요2": "스토케 요요5", "와이업 지니제로3": "와이업 지니에스3", "킨즈 무브2": "킨즈 무브 2.0", "에그 2 탠덤": "에그 3" };

/* 277: 카시트 연결 (seatfit) — 예전 adapter { maxi, stokke } 는 손으로 적은 말이었다.
   ⚠️ '전용 어댑터(7.5만) 필요' 의 값은 출처가 없었고, 퀴드3 은 '호환 ❌' 인데 '따로 사는 것' 에 카시트 어댑터가 있었다.
      그램플러스 '오토폴딩 구조상 불가' · 에어2 '🚨분리 필수' 도 확인한 곳이 없었다.
   제조사 어댑터 목록(없으면 판매처 목록)에서 확인한 것만 적는다 (2026년 12월).
     how   adapter 어댑터를 따로 사요 · included 들어 있어요 · direct 어댑터 없이 · strap 유모차 끈으로 · none 못 얹어요 · unknown 자료 없음
     tag   배지 문구를 따로 쓸 때 (익스플로리 X — 스토케 카시트만)
     fits  목록에 있는 카시트 브랜드
     cs12  싸이벡스 클라우드 T 아이사이즈 · cs14 스토케 이지고 모듈러 X1 (카시트 탭의 바구니 카시트 둘)
           y 목록에 있어요 · eu 유럽판 어댑터 목록에만 · direct 어댑터 없이 · n 목록에 없어요 · 없으면 확인 못 함
   ⚠️ 국내 클라우드 T 는 아이사이즈(유럽판)다. 미국 판매처 목록의 'Cloud T' 는 미국판이라 옮기지 않았다
      (줄즈 호환표가 'Cybex Cloud T i-size' 와 'Cybex Cloud T (USA)' 를 따로 시험했다). 어파베이비도 미국판 어댑터 목록엔 클라우드 T 가 없다.
   ⚠️ 스토케 이지고 모듈러 X1 은 비세이프 iZi Go Modular X1 과 같은 설계다 (스토케 고객센터) — 다른 회사 목록의 그 이름을 같은 카시트로 본다.
      이름이 'iZi Go Modular (i-Size)' 처럼 X1 없이 적힌 목록은 '확인 못 함' 으로 둔다.
   확인한 곳: 부가부(Fox 5 Renew · Dragonfly · Donkey 6 어댑터 페이지) · 스토케(Xplory X FAQ · YOYO⁵ 어댑터 · 고객센터 '멀티 어댑터 단종') ·
             싸이벡스(Priam · Mios 프레임 구성품) · 실버크로스(Dune 2 구성품 · 어댑터 목록) · 에그 영국 공식몰 · 어파베이비(uppababy.com · 영국 판매처) ·
             줄즈 호환표 · 마운틴버기 호환표 · Halfords · Strolleria · Babylist 외 */
const strollerData = [
    // --- [디럭스 11종] ---
    { name: "스토케 익스플로리 X", type: "디럭스", price: 1850000, priceNote: "", box: "", extra: "캐리콧(신생아용)", asInfo: { status: "good", text: "산 곳이나 스토케코리아에 수리를 맡겨요. 제품을 등록하면 뼈대 결함을 3년 보증해요" }, specs: { weight: 13.4, folding: "시트 분리 후 접기" }, foldedDims: [47.5, 56, 105], foldedNote: "프레임만 접은 크기 (시트는 따로)", expand: "불가 ❌", width: 56, seatfit: { how: "direct", tag: "스토케 카시트만 바로 끼워요", fits: ["스토케"], cs12: "n", cs14: "direct", note: "스토케 카시트는 비세이프 · 뉴나가 만든 스토케판이에요. 다른 브랜드용 멀티 어댑터는 단종됐다고 스토케가 안내해요", src: "스토케 고객센터" }, fact: { wheel: "펑크 안 나는 통바퀴", seat: "6개월부터 22kg(약 4세)까지 · 양대면", fold: "시트를 떼고 두 번에 나눠 접어요 · 접으면 혼자 못 서요", basket: "5kg까지", care: "물수건으로 닦아요 (세탁기는 안 돼요)" }, note: "스토케코리아가 2026년 9월 단종을 밝혔어요", src: "스토케 · John Lewis · Pramworld · Strollberry" },
    { name: "부가부 폭스 5", type: "디럭스", price: 2460000, priceNote: "부가부 코리아 정가", box: "배시넷 · 시트 · 레인커버", extra: "카시트 어댑터 · 컵홀더", asInfo: { status: "good", text: "기본 2년에, 산 지 3달 안에 등록하면 2년 더 보증해요. 처음 산 사람만 받을 수 있어요" }, specs: { weight: 12.2, folding: "한 손 접기" }, foldedDims: [45, 60, 90], foldedNote: "시트를 단 채 접은 크기", expand: "불가 ❌", width: 60, seatfit: { how: "adapter", fits: ["부가부", "맥시코시", "싸이벡스", "뉴나", "비세이프", "브라이텍스", "조이", "툴레", "키디", "악스키드"], cs12: "y", cs14: "y", src: "부가부 공식 어댑터 페이지" }, fact: { wheel: "앞 22cm · 뒤 30cm · 네 바퀴와 프레임 서스펜션", seat: "배시넷으로 신생아부터 · 22kg(48개월)까지 · 양대면", fold: "시트를 단 채 접혀요 · 접으면 혼자 서요", basket: "10kg까지", care: "천은 30도로 세탁기에 빨아요" }, note: "", src: "부가부 코리아 제품 페이지" },
    { name: "싸이벡스 프리암", type: "디럭스", price: 2019000, priceNote: "다나와 최저가", box: "", extra: "", asInfo: { status: "good", text: "국내 수입사(필모어)가 수리를 맡아요" }, specs: { weight: 12.9, folding: "한 손 접기" }, foldedDims: [31.5, 51.5, 85], foldedNote: "", expand: "불가 ❌", width: 60, seatfit: { how: "included", fits: ["싸이벡스"], cs12: "y", note: "싸이벡스는 자기 카시트만 목록에 올려요. 다른 브랜드는 수입사에 물어보세요", src: "싸이벡스 공식 사이트 프레임 구성품" }, fact: { wheel: "네 바퀴 서스펜션", seat: "신생아부터 22kg(약 4세)까지 · 양대면", fold: "접으면 혼자 서요", basket: "5kg까지", care: "천 커버는 30도로 세탁기에 빨아요" }, note: "", src: "싸이벡스 한국 사이트 · 미국 판매처 · 다나와" },
    { name: "어파베이비 비스타 V2", type: "디럭스", price: 1750000, priceNote: "", box: "배시넷 · 토들러 시트 · 레인커버 · 모기장 (미국 구성)", extra: "카시트 어댑터(메사 말고 다른 카시트)", asInfo: { status: "good", text: "국내 수입사(아른)가 수리를 맡아요. 보증은 산 나라에서만 받을 수 있어요" }, specs: { weight: 12.2, folding: "한 번에 접기" }, foldedDims: [44, 65, 85], foldedNote: "시트를 단 채 접은 크기", expand: "가능 ⭕ (럼블시트를 달면 연년생 · 쌍둥이도 태워요)", width: 65, seatfit: { how: "adapter", fits: ["어파베이비", "맥시코시", "싸이벡스", "뉴나", "비세이프", "클렉", "조이"], cs12: "eu", cs14: "eu", note: "어댑터가 나라마다 달라요. 살 때 유럽판 어댑터인지 판매처에 물어보세요", src: "어파베이비 공식 · 영국 판매처" }, fact: { wheel: "펑크 안 나는 바퀴 · 네 바퀴 서스펜션", seat: "3개월부터 22.7kg까지 · 배시넷으로 신생아부터 · 양대면", fold: "시트를 단 채 접혀요 · 접으면 혼자 서요", basket: "13.6kg까지", care: "" }, note: "2026년 11월에 후속 비스타 V3가 나왔어요", src: "Pottery Barn Kids · Albee Baby (미국 판매처)" },
    { name: "에그 3", type: "디럭스", price: 2200000, priceNote: "", box: "섀시 · 시트 · 레인커버 · 범퍼바 · 모기장", extra: "캐리콧(신생아용) · 카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 15.3, folding: "시트 분리 후 접기" }, foldedDims: [32, 59, 71], foldedNote: "시트를 떼고 섀시만 접은 크기", expand: "가능 ⭕ (탠덤 어댑터로 연년생을 위아래로 태워요)", width: 59, seatfit: { how: "adapter", fits: ["에그", "맥시코시", "싸이벡스", "비세이프", "브라이텍스", "페그페레고", "레카로"], cs12: "y", note: "앞뒤로 두 자리를 쓰는 쌍둥이 모드에선 클라우드 T를 못 얹어요", src: "에그 영국 공식몰" }, fact: { wheel: "앞 18.8cm · 뒤 28cm · 네 바퀴 서스펜션", seat: "6개월부터 25kg까지 · 캐리콧으로 신생아부터 · 양대면", fold: "시트를 떼고 섀시를 한 손으로 접어요 · 접으면 혼자 서요", basket: "3kg까지 (21L)", care: "스펀지로 닦아요" }, note: "", src: "영국 판매처 (Tony Kealys · John Lewis)" },
    { name: "오이스터 3", type: "디럭스", price: 1050000, priceNote: "", box: "레인커버", extra: "카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(엠베이비)가 수리를 맡아요" }, specs: { weight: 11.75, folding: "두 손 접기" }, foldedDims: [37, 57, 71], foldedNote: "시트를 단 채 접은 크기", expand: "불가 ❌", width: 57, seatfit: { how: "adapter", fits: ["오이스터", "맥시코시", "싸이벡스", "조이", "비세이프", "아비오넛"], cs12: "y", src: "영국 판매처 (Halfords)" }, fact: { wheel: "펑크 안 나는 통바퀴 · 네 바퀴 서스펜션", seat: "신생아부터 22kg까지 · 양대면", fold: "시트를 어느 쪽으로 달아도 같이 접혀요 · 접으면 혼자 서요", basket: "", care: "스펀지로 닦아요" }, note: "", src: "John Lewis · Next · Mumsnet" },
    { name: "뉴나 데미 그로우", type: "디럭스", price: 1650000, priceNote: "", box: "카시트 어댑터 2세트 · 펜더 · 레인커버", extra: "형제 시트", asInfo: { status: "good", text: "국내 수입사(에이원월드)가 수리를 맡아요" }, specs: { weight: 13.8, folding: "" }, foldedDims: [55, 62, 89], foldedNote: "", expand: "가능 ⭕ (형제 시트를 달면 둘을 태워요)", width: 62, seatfit: { how: "included", fits: ["뉴나"], cs12: "n", cs14: "n", note: "들어 있는 어댑터는 뉴나 피파 시리즈용이에요", src: "미국 판매처 (Strolleria)" }, fact: { wheel: "듀얼 서스펜션", seat: "신생아부터 22.7kg까지", fold: "접으면 혼자 서요", basket: "", care: "" }, note: "", src: "뉴나 말레이시아 · 캐나다 판매처" },
    { name: "줄즈 지오 3", type: "디럭스", price: 2080000, priceNote: "수입사 정가", box: "섀시 · 시트 · 캐리콧 · 선후드 · 범퍼바 · 레인커버 (컴플리트)", extra: "듀오 세트 · 카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(엔픽스)가 수리를 맡아요. 정품 등록을 하면 보증이 길어져요" }, specs: { weight: 13, folding: "" }, foldedDims: [47, 60, 93], foldedNote: "시트를 단 채 접은 크기", expand: "가능 ⭕ (시트를 위아래로 두 개 달아요)", width: 60, seatfit: { how: "adapter", fits: ["맥시코시", "싸이벡스", "뉴나", "비세이프", "브라이텍스", "아비오넛", "클렉", "키디"], cs12: "y", note: "위 자리 · 아래 자리 어댑터가 따로 있어요", src: "줄즈 호환표 · 유럽 판매처" }, fact: { wheel: "앞 22cm · 뒤 30cm 펑크 안 나는 바퀴 · 네 바퀴 서스펜션", seat: "6개월부터 22kg까지 · 캐리콧으로 신생아부터", fold: "", basket: "15kg까지 (60L)", care: "닦아서 관리해요" }, note: "", src: "Pramworld · John Lewis · 수입사 판매가" },
    { name: "잉글레시나 앱티카", type: "디럭스", price: 1520000, priceNote: "2024년형 판매처 정상가", box: "시트 · 풋머프 · 바구니 · 컵홀더", extra: "카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(끄레델)가 수리를 맡아요" }, specs: { weight: 10.4, folding: "한 손 접기" }, foldedDims: [42, 51.5, 87], foldedNote: "", expand: "불가 ❌", width: 51.5, seatfit: { how: "adapter", fits: ["뉴나", "맥시코시", "싸이벡스", "클렉"], note: "확인한 목록이 미국 판매처 것이라, 국내판 카시트(아이사이즈)는 수입사에 확인해야 해요", src: "미국 판매처" }, fact: { wheel: "", seat: "등받이 폭 37cm · 높이 55cm · 양대면", fold: "시트를 어느 쪽으로 달아도 같이 접혀요 · 접으면 혼자 서요", basket: "5kg까지", care: "" }, note: "", src: "잉글레시나 공식 사이트(한국) · SSG" },
    { name: "리안 스핀 로얄", type: "디럭스", price: 759000, priceNote: "롯데아이몰 판매가", box: "", extra: "", asInfo: { status: "good", text: "국내 회사(에이원)가 수리를 맡아요" }, specs: { weight: 12.3, folding: "" }, foldedDims: [35, 58, 75], foldedNote: "", expand: "불가 ❌", width: 58, seatfit: { how: "unknown" }, fact: { wheel: "서스펜션", seat: "신생아부터 15kg(36개월)까지 · 양대면", fold: "", basket: "", care: "" }, note: "", src: "SSG · 롯데아이몰 상품정보 · 다나와" },
    { name: "이지워커 하비5", type: "디럭스", price: 1250000, priceNote: "", box: "", extra: "카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 11, folding: "" }, foldedDims: [47, 59, 77], foldedNote: "시트를 단 채 접은 크기", expand: "가능 ⭕ (어댑터로 시트를 하나 더 달아요)", width: 59, seatfit: { how: "adapter", fits: ["맥시코시", "싸이벡스", "비세이프", "뉴나", "브라이텍스"], note: "구성에 따라 어댑터가 들어 있기도 해요", src: "유럽 판매처" }, fact: { wheel: "앞 19.8cm · 뒤 27.8cm", seat: "신생아부터 약 4세(22kg)까지", fold: "", basket: "10kg까지 (25L)", care: "천은 세탁기에 빨아요" }, note: "", src: "이지워커 공식 사이트 · 독일 판매처" },

    // --- [절충형 10종] ---
    { name: "싸이벡스 미오스", type: "절충형", price: 1350000, priceNote: "", box: "", extra: "", asInfo: { status: "good", text: "국내 수입사(필모어)가 수리를 맡아요" }, specs: { weight: 9.8, folding: "한 손 접기" }, foldedDims: [30, 50, 65], foldedNote: "", expand: "불가 ❌", width: 50, seatfit: { how: "included", fits: ["싸이벡스"], cs12: "y", note: "싸이벡스는 자기 카시트만 목록에 올려요. 다른 브랜드는 수입사에 물어보세요", src: "싸이벡스 공식 사이트 프레임 구성품" }, fact: { wheel: "", seat: "신생아부터 약 4세(22kg)까지 · 양대면", fold: "", basket: "", care: "천 커버는 30도로 세탁기에 빨아요" }, note: "", src: "싸이벡스 공식 사이트" },
    { name: "잉글레시나 일렉타", type: "절충형", price: 1050000, priceNote: "", box: "시트 · 풋머프 · 바구니 · 컵홀더", extra: "카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(끄레델)가 수리를 맡아요" }, specs: { weight: 8.7, folding: "한 손 접기" }, foldedDims: [32, 50, 80], foldedNote: "시트가 부모를 보게 접은 크기", expand: "불가 ❌", width: 50, seatfit: { how: "adapter", fits: ["뉴나", "맥시코시", "싸이벡스", "클렉"], note: "확인한 목록이 미국 판매처 것이라, 국내판 카시트(아이사이즈)는 수입사에 확인해야 해요", src: "미국 판매처" }, fact: { wheel: "앞 17.5cm · 뒤 21.5cm · 네 바퀴 서스펜션", seat: "신생아부터 25kg까지 · 등받이 155도까지", fold: "시트를 어느 쪽으로 달아도 같이 접혀요 · 바깥을 보게 접으면 30×50×73.5cm · 접으면 혼자 서요", basket: "5kg까지", care: "천을 떼서 30도로 손세탁해요" }, note: "", src: "잉글레시나 공식 사이트 · 미국 판매처" },
    { name: "실버크로스 듄", type: "절충형", price: 1550000, priceNote: "", box: "섀시 · 시트 · 범퍼바 · 레인커버 · 카시트 어댑터", extra: "", asInfo: { status: "unknown", text: "-" }, specs: { weight: 11.7, folding: "한 손 접기" }, foldedDims: [29, 58.5, 68.5], foldedNote: "", expand: "불가 ❌", width: 58.5, seatfit: { how: "included", fits: ["맥시코시", "싸이벡스", "비세이프", "브라이텍스", "뉴나", "아비오넛"], cs12: "y", src: "실버크로스 공식 사이트" }, fact: { wheel: "", seat: "신생아부터 22kg까지 · 양대면", fold: "접으면 혼자 서요", basket: "5kg까지", care: "" }, note: "", src: "실버크로스 공식 사이트 · Harrods" },
    { name: "부가부 드래곤플라이", type: "절충형", price: 1600000, priceNote: "부가부 코리아 정가", box: "섀시 · 시트 · 캐노피 · 바구니 · 범퍼바 · 어깨끈", extra: "컵홀더 · 카시트 어댑터", asInfo: { status: "good", text: "기본 2년에, 산 지 3달 안에 등록하면 2년 더 보증해요. 처음 산 사람만 받을 수 있어요" }, specs: { weight: 9.9, folding: "한 손 접기" }, foldedDims: [36, 52, 90], foldedNote: "", expand: "불가 ❌", width: 52, seatfit: { how: "adapter", fits: ["부가부", "맥시코시", "싸이벡스", "뉴나", "비세이프", "브라이텍스", "조이", "툴레", "키디", "악스키드"], cs12: "y", cs14: "y", note: "미국판엔 어댑터가 들어 있지만 국내 구성엔 없어요", src: "부가부 공식 어댑터 페이지 · 부가부 코리아 구성" }, fact: { wheel: "앞 18cm · 뒤 22cm · 풀 서스펜션", seat: "신생아부터 22kg(48개월)까지 · 6개월 전엔 코쿤 · 양대면", fold: "시트나 배시넷을 단 채 접혀요 · 접으면 혼자 서요", basket: "10kg까지 · 뒤 주머니 2.5kg", care: "천은 30도로 세탁기에 빨아요" }, note: "", src: "부가부 코리아 제품 페이지" },
    { name: "어파베이비 크루즈 V3", type: "절충형", price: 1250000, priceNote: "", box: "시트 · 신생아 이너 · 레인커버 · 모기장 (미국 구성)", extra: "카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(아른)가 수리를 맡아요. 보증은 산 나라에서만 받을 수 있어요" }, specs: { weight: 12, folding: "한 번에 접기" }, foldedDims: [43, 57, 83], foldedNote: "시트를 단 채 접은 크기", expand: "가능 ⭕ (피기백 보드를 달면 큰아이가 서서 타요)", width: 57, seatfit: { how: "adapter", fits: ["어파베이비", "맥시코시", "싸이벡스", "뉴나", "비세이프", "클렉", "조이"], cs12: "eu", cs14: "eu", note: "어댑터가 나라마다 달라요. 살 때 유럽판 어댑터인지 판매처에 물어보세요", src: "어파베이비 공식 · 영국 판매처" }, fact: { wheel: "펑크 안 나는 바퀴 · 스프링 서스펜션", seat: "신생아부터 22.7kg까지 · 등받이 4단계 · 양대면", fold: "시트를 단 채 한 번에 접혀요 · 접으면 혼자 서요", basket: "13.6kg까지", care: "시트 패드는 세탁기에 빨아요" }, note: "", src: "Target · Bloomingdale's · Babylist · Zola (미국 판매처)" },
    { name: "뉴나 트리브 넥스트", type: "절충형", price: 1150000, priceNote: "", box: "링 어댑터", extra: "", asInfo: { status: "good", text: "국내 수입사(에이원월드)가 수리를 맡아요" }, specs: { weight: 8.3, folding: "한 손 접기" }, foldedDims: [38, 57, 61], foldedNote: "", expand: "불가 ❌", width: 57, seatfit: { how: "included", fits: ["뉴나"], cs12: "n", cs14: "n", note: "들어 있는 링 어댑터는 뉴나 피파 시리즈용이에요", src: "뉴나 · 미국 판매처" }, fact: { wheel: "폼 채운 고무 바퀴 · 네 바퀴 서스펜션", seat: "신생아부터 22.7kg까지 (6개월까진 피파 카시트 권장) · 양대면", fold: "시트 방향과 상관없이 접혀요 · 접으면 혼자 서요", basket: "", care: "" }, note: "", src: "뉴나 미국 · Babylist · Pottery Barn Kids" },
    { name: "줄즈 허브2", type: "절충형", price: 1270000, priceNote: "쿠팡 수입사 판매가", box: "섀시 · 시트 · 바구니 · 범퍼바 · 어깨끈", extra: "카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(엔픽스)가 수리를 맡아요. 정품 등록을 하면 보증이 길어져요" }, specs: { weight: 9.3, folding: "한 손 접기" }, foldedDims: [29, 52.5, 66.5], foldedNote: "", expand: "불가 ❌", width: 52.5, seatfit: { how: "adapter", fits: ["맥시코시", "싸이벡스", "뉴나", "조이", "키디", "브라이텍스", "클렉", "비세이프"], cs12: "y", src: "줄즈 호환표 · 판매처" }, fact: { wheel: "네 바퀴 서스펜션", seat: "신생아부터 약 4세(22kg)까지 · 양대면", fold: "접으면 혼자 서요 · 어깨끈으로 메요", basket: "10kg까지", care: "손세탁해요" }, note: "", src: "John Lewis · 미국 판매처 · 쿠팡" },
    { name: "리안 솔로", type: "절충형", price: 568000, priceNote: "에이원 공식몰 판매가", box: "", extra: "", asInfo: { status: "good", text: "국내 회사(에이원)가 수리를 맡아요" }, specs: { weight: 9.8, folding: "" }, foldedDims: [59, 62, 92], foldedNote: "", expand: "불가 ❌", width: 62, seatfit: { how: "unknown" }, fact: { wheel: "EVA 바퀴", seat: "신생아부터 15kg(36개월)까지 (유럽 기준 22kg)", fold: "", basket: "", care: "" }, note: "2025년형 기준이에요", src: "현대Hmall 상품정보 · 쿠팡 · 에이원베이비" },
    { name: "다이치 앨리", type: "절충형", price: 550000, priceNote: "", box: "", extra: "", asInfo: { status: "good", text: "국내 회사(다이치)가 수리를 맡아요" }, specs: { weight: 9.8, folding: "한 손 접기" }, foldedDims: [29, 57, 65], foldedNote: "", expand: "불가 ❌", width: 57, seatfit: { how: "unknown" }, fact: { wheel: "큰 PU 바퀴 · 네 바퀴 독립 서스펜션", seat: "신생아부터 15kg(약 36개월)까지 · 등받이 175도까지 3단계", fold: "시트를 떼지 않고 어느 쪽 방향이든 접혀요", basket: "", care: "" }, note: "2019년에 나온 모델이에요", src: "다이치 보도자료 · 판매처 상품정보" },
    { name: "이지워커 찰리", type: "절충형", price: 650000, priceNote: "", box: "", extra: "카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 8.5, folding: "" }, foldedDims: [27, 51, 65], foldedNote: "시트를 단 채 접은 크기", expand: "불가 ❌", width: 51, seatfit: { how: "adapter", fits: [], src: "이지워커" }, fact: { wheel: "네 바퀴 서스펜션", seat: "양대면", fold: "접으면 혼자 서요", basket: "5kg까지", care: "" }, note: "2019년에 나온 모델이에요", src: "Babyshop · Strollberry" },

    // --- [휴대용 11종] ---
    { name: "리안 그램플러스", type: "휴대용", price: 265000, priceNote: "다나와 최저가", box: "", extra: "", asInfo: { status: "good", text: "국내 회사(에이원)가 수리를 맡아요" }, specs: { weight: 6.7, folding: "한 손 접기" }, foldedDims: [32, 51, 59], foldedNote: "", expand: "불가 ❌", width: 51, seatfit: { how: "unknown" }, fact: { wheel: "", seat: "신생아부터 15kg(36개월)까지 (유럽 기준 22kg)", fold: "", basket: "", care: "" }, note: "2025년형 기준 · 2022년형은 5.8kg", src: "롯데아이몰 · SSG 상품정보 · 다나와" },
    { name: "잉글레시나 퀴드3", type: "휴대용", price: 638000, priceNote: "다나와 최저가", box: "범퍼바 · 바구니", extra: "레인커버 · 가방 · 카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(끄레델)가 수리를 맡아요" }, specs: { weight: 6.4, folding: "한 손 접기" }, foldedDims: [19, 46.5, 59], foldedNote: "", expand: "불가 ❌", width: 46.5, seatfit: { how: "adapter", fits: ["뉴나", "맥시코시", "싸이벡스", "클렉"], note: "확인한 목록이 미국 판매처 것이라, 국내판 카시트(아이사이즈)는 수입사에 확인해야 해요", src: "미국 판매처" }, fact: { wheel: "", seat: "25kg까지 · 등받이 170도까지 (제조사는 신생아부터 쓴다고 안내해요)", fold: "접으면 혼자 서요 · 어깨끈으로 메요", basket: "10kg까지", care: "" }, note: "", src: "잉글레시나 공식 사이트(한국) · Babylist · 다나와" },
    { name: "줄즈 에어2", type: "휴대용", price: 780000, priceNote: "", box: "", extra: "범퍼바 · 카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(엔픽스)가 수리를 맡아요. 정품 등록을 하면 보증이 길어져요" }, specs: { weight: 6.5, folding: "한 손 접기" }, foldedDims: [23, 44, 53], foldedNote: "", expand: "불가 ❌", width: 45, seatfit: { how: "adapter", fits: ["부가부", "맥시코시", "싸이벡스", "뉴나", "클렉"], note: "확인한 목록이 미국 판매처 것이라, 국내판 카시트(아이사이즈)는 수입사에 확인해야 해요", src: "미국 판매처" }, fact: { wheel: "고무 바퀴 · 네 바퀴 서스펜션", seat: "신생아부터 22kg까지 · 등받이 148도까지", fold: "접으면 혼자 서요 · 어깨끈으로 메요", basket: "8kg까지", care: "얼룩만 닦아요" }, note: "", src: "Pottery Barn Kids · Mumsnet · Baby Village" },
    { name: "스토케 요요5", type: "휴대용", price: 890000, priceNote: "29cm 베이직팩", box: "프레임 · 등받이 · 바구니 · 캐노피 · 어깨끈 · 보호 가방", extra: "범퍼바 · 뉴본팩(신생아용) · 카시트 어댑터", asInfo: { status: "good", text: "스토케코리아가 수리를 맡아요" }, specs: { weight: 7, folding: "한 손 접기" }, foldedDims: [22, 45, 52], foldedNote: "", expand: "", width: 45, seatfit: { how: "adapter", fits: ["비세이프", "싸이벡스", "맥시코시", "뉴나", "클렉", "조이", "브라이텍스"], cs12: "y", cs14: "y", note: "요요5 전용 어댑터만 맞아요. 예전 요요 어댑터는 안 맞아요", src: "스토케 공식 사이트" }, fact: { wheel: "네 바퀴 독립 서스펜션", seat: "6개월부터 22kg(48개월)까지 · 등받이 97~149도 · 신생아는 뉴본팩(따로)", fold: "한 번에 접혀요 · 어깨끈으로 메요", basket: "10kg까지", care: "" }, note: "요요3 후속 · 2026년 9월 국내 출시", src: "스토케 · MacroBaby · 한국경제 · 29cm" },
    { name: "해밀턴 X1 플러스", type: "휴대용", price: 750500, priceNote: "2022년형 다나와 최저가", box: "", extra: "카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 7.5, folding: "오토 폴딩" }, foldedDims: [26, 48, 57], foldedNote: "", expand: "불가 ❌", width: 48, seatfit: { how: "adapter", fits: ["해밀턴"], note: "판매처 자료에 해밀턴 제노 카시트만 나와요", src: "해외 판매처" }, fact: { wheel: "네 바퀴 서스펜션", seat: "신생아부터 22kg까지", fold: "버튼을 누르면 저절로 접혀요 (배터리 없이)", basket: "2kg까지", care: "" }, note: "", src: "해외 판매처 (mumzworld · ANWB · ek.ua) · 다나와" },
    { name: "타보 플렉스 탭3", type: "휴대용", price: 315000, priceNote: "다나와 최저가", box: "", extra: "", asInfo: { status: "good", text: "국내 브랜드라 수리를 국내에서 맡겨요. 보증은 1년이에요" }, specs: { weight: 7.6, folding: "한 손 접기" }, foldedDims: [39, 49.5, 58.5], foldedNote: "발받침을 포함해 잰 크기", expand: "불가 ❌", width: 42, seatfit: { how: "unknown" }, fact: { wheel: "앞 14cm · 뒤 16.5cm · 네 바퀴 독립 서스펜션", seat: "22kg까지 (사용 나이는 판매처마다 0~6세 · 1~6세로 달라요)", fold: "등받이도 한 손으로 조절해요", basket: "", care: "시트를 떼서 빨 수 있어요" }, note: "", src: "한국소비자원 비교공감 2024-15호 · 다나와" },
    { name: "와이업 지니에스3", type: "휴대용", price: 498000, priceNote: "와이업 공식몰 판매가", box: "", extra: "", asInfo: { status: "good", text: "국내 브랜드라 수리를 국내에서 맡겨요" }, specs: { weight: 6.4, folding: "한 손 접기" }, foldedDims: [25, 42, 58], foldedNote: "", expand: "불가 ❌", width: 42, seatfit: { how: "unknown" }, fact: { wheel: "PU 바퀴", seat: "신생아부터 22kg까지 · 등받이 95~175도 4단계", fold: "한 번에 접혀요 · 접으면 혼자 서요", basket: "30L", care: "" }, note: "지니제로3 후속 · 2026년 1월 출시", src: "와이업 공식몰" },
    { name: "어파베이비 미누 V2", type: "휴대용", price: 650000, priceNote: "", box: "범퍼바", extra: "배시넷 · 카시트 어댑터", asInfo: { status: "good", text: "국내 수입사(아른)가 수리를 맡아요. 보증은 산 나라에서만 받을 수 있어요" }, specs: { weight: 7.7, folding: "한 손 접기" }, foldedDims: [29, 52, 58], foldedNote: "", expand: "불가 ❌", width: 52, seatfit: { how: "adapter", fits: ["어파베이비", "맥시코시", "싸이벡스", "뉴나", "비세이프"], cs12: "n", cs14: "eu", note: "어댑터가 나라마다 달라요. 살 때 유럽판 어댑터인지 판매처에 물어보세요", src: "어파베이비 공식 · 영국 판매처" }, fact: { wheel: "EVA 폼 바퀴 · 네 바퀴 서스펜션", seat: "3개월부터 22kg까지", fold: "한 번에 접혀요 · 접으면 혼자 서요 · 어깨끈으로 메요", basket: "9kg까지", care: "얼룩만 닦거나 찬물로 손세탁해요" }, note: "", src: "Pottery Barn Kids · 어파베이비 호주" },
    { name: "마이크라라이트 프로폴드", type: "휴대용", price: 500000, priceNote: "", box: "레인커버 · 범퍼바 · 어깨끈 · 양면 시트 라이너", extra: "", asInfo: { status: "unknown", text: "-" }, specs: { weight: 7, folding: "한 손 접기" }, foldedDims: [24, 44, 51.5], foldedNote: "", expand: "불가 ❌", width: 44, seatfit: { how: "unknown" }, fact: { wheel: "네 바퀴 서스펜션", seat: "신생아부터 15kg(약 3세)까지", fold: "접으면 혼자 서요", basket: "", care: "시트 라이너는 세탁기에 빨아요" }, note: "", src: "Mumsnet · MadeForMums" },
    { name: "베이비조거 시티투어2", type: "휴대용", price: 450000, priceNote: "", box: "캐리백", extra: "카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 6.5, folding: "한 손 접기" }, foldedDims: [19, 49, 58], foldedNote: "", expand: "불가 ❌", width: 49.5, seatfit: { how: "adapter", fits: ["베이비조거", "그라코"], note: "확인한 목록이 미국 판매처 것이에요", src: "미국 판매처" }, fact: { wheel: "", seat: "신생아부터 20kg까지 (미국 판매처)", fold: "", basket: "", care: "닦아서 관리해요" }, note: "", src: "John Lewis · Target" },
    { name: "마운틴버기 나노", type: "휴대용", price: 250000, priceNote: "", box: "가방", extra: "", asInfo: { status: "unknown", text: "-" }, specs: { weight: 5.9, folding: "" }, foldedDims: [30, 51, 54], foldedNote: "", expand: "불가 ❌", width: null, seatfit: { how: "strap", fits: ["마운틴버기", "맥시코시", "싸이벡스", "브라이텍스", "페그페레고"], cs14: "n", note: "어댑터 대신 유모차에 달린 끈으로 카시트를 묶어요. 목록이 나라마다 달라요", src: "마운틴버기 호환표" }, fact: { wheel: "5.5인치 EVA 바퀴", seat: "신생아부터 20kg(약 4세)까지", fold: "", basket: "5kg까지", care: "" }, note: "", src: "phil&teds · 마운틴버기" },

    // --- [쌍둥이 · 웨건 6종] ---
    { name: "부가부 동키 6", type: "쌍둥이", price: 3030000, priceNote: "부가부 코리아 정가", box: "시트 2개 · 배시넷 2개", extra: "카시트 어댑터", asInfo: { status: "good", text: "기본 2년에, 산 지 3달 안에 등록하면 2년 더 보증해요. 처음 산 사람만 받을 수 있어요" }, specs: { weight: 17.9, folding: "" }, foldedDims: [56, 79.5, 90], foldedNote: "트윈으로 접은 크기", expand: "가능 ⭕ (한 명 → 연년생 → 쌍둥이로 바꿔 써요)", width: 74, seatfit: { how: "adapter", fits: ["부가부", "비세이프", "브라이텍스", "싸이벡스", "조이", "키디", "뉴나", "툴레", "맥시코시"], cs12: "y", cs14: "y", note: "카시트 두 개를 나란히 얹으려면 트윈 어댑터가 따로 있어요", src: "부가부 공식 어댑터 페이지" }, fact: { wheel: "앞 25cm · 뒤 30cm 폼 고무 바퀴", seat: "신생아부터 4세(22kg)까지", fold: "", basket: "15kg까지 (70L)", care: "천은 30도로 세탁기에 빨아요" }, note: "트윈 기준 · 모노는 15.2kg · 폭 60cm", src: "부가부 코리아 제품 페이지" },
    { name: "베이비조거 시티투어2 더블", type: "쌍둥이", price: 800000, priceNote: "", box: "", extra: "", asInfo: { status: "unknown", text: "-" }, specs: { weight: 10.5, folding: "한 손 접기" }, foldedDims: [25, 63, 66.5], foldedNote: "", expand: "불가 ❌ (이미 2인용)", width: 66.5, seatfit: { how: "unknown" }, fact: { wheel: "앞바퀴 서스펜션", seat: "한 자리에 15kg까지 · 신생아부터 (영국 판매처)", fold: "접으면 저절로 잠겨요", basket: "", care: "" }, note: "", src: "John Lewis · Babylist" },
    { name: "잉글레시나 트윈 스케치", type: "쌍둥이", price: 550000, priceNote: "", box: "범퍼바 · 바구니", extra: "레인커버", asInfo: { status: "good", text: "국내 수입사(끄레델)가 수리를 맡아요" }, specs: { weight: 12.5, folding: "한 손 접기" }, foldedDims: [32, 57, 77], foldedNote: "", expand: "불가 ❌ (이미 2인용)", width: 77, seatfit: { how: "none", note: "캐리콧이나 카시트를 얹는 구조가 없어요", src: "국내 판매처" }, fact: { wheel: "앞바퀴 서스펜션", seat: "한 자리에 15kg까지 · 신생아부터", fold: "접으면 혼자 서요", basket: "", care: "" }, note: "캐리콧 · 카시트는 못 달아요", src: "잉글레시나 공식 사이트 · Strollberry" },
    { name: "폼포라 N2 웨건", type: "웨건", price: 689000, priceNote: "폼포라 공식몰 판매가", box: "", extra: "", asInfo: { status: "good", text: "국내 수입사(제이엠아이엔티엘)가 수리를 맡아요" }, specs: { weight: 17, folding: "" }, foldedDims: null, foldedNote: "", expand: "가능 ⭕ (다인승 구조)", width: 68, seatfit: { how: "unknown" }, fact: { wheel: "", seat: "안전벨트가 있어요", load: "아이와 짐을 합쳐 100kg까지", fold: "", basket: "", care: "" }, note: "", src: "다나와 · 폼포라 공식몰" },
    { name: "킨즈 무브 2.0", type: "웨건", price: 612360, priceNote: "다나와 최저가", box: "", extra: "", asInfo: { status: "good", text: "국내 회사(브랜뉴인터내셔널)가 수리를 맡아요" }, specs: { weight: 23, folding: "" }, foldedDims: null, foldedNote: "", expand: "가능 ⭕", width: 65, seatfit: { how: "unknown" }, fact: { wheel: "서스펜션 · 브레이크", seat: "4인용 · 안전벨트가 있어요", load: "아이와 짐을 합쳐 100kg까지", fold: "", basket: "", care: "" }, note: "2025년에 나온 4인용이에요", src: "다나와 상품정보" },
    { name: "마이크라라이트 투폴드", type: "쌍둥이", price: 1200000, priceNote: "", box: "", extra: "캐리콧 · 두 번째 시트 · 카시트 어댑터", asInfo: { status: "unknown", text: "-" }, specs: { weight: 12, folding: "" }, foldedDims: [45, 48.5, 105], foldedNote: "", expand: "가능 ⭕ (앞뒤로 둘을 태워요)", width: 48.5, seatfit: { how: "adapter", fits: [], src: "미국 판매처" }, fact: { wheel: "", seat: "캐리콧으로 신생아부터 22kg까지", fold: "접으면 혼자 서요", basket: "", care: "" }, note: "2012년에 처음 나온 모델이에요", src: "MadeForMums · Which" },
];
