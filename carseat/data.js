/* ⚠️ 수수료를 받는 링크가 달린 화면이다.
      "가장" · "완벽" · "예술" 같은 말은 근거를 대야 하는 표현이고,
      근거 없이 쓰면 표시광고법 문제가 된다. 사실만 적는다.

   ⚠️ 카시트는 아기 목숨이 걸린 물건이다.
      ADAC 점수는 실제 값만 적는다 (1.6~2.5 가 '좋음' 등급이다).
      시험을 안 받은 제품은 "미참여" 라고 그대로 적는다.
      좋아 보이게 등급을 올려 적지 않는다. */

/* 빌드 271 — ADAC 원문과 판매처 표기로 다시 맞췄다 (2026-12 확인).
     · 주니어(부스터) 두 개(맥시코시 코어 프로 · 싸이벡스 솔루션 T)에 '지지대(레그)' 가 적혀 있었다.
       부스터는 바닥 기둥이 없다. 아이는 차 안전벨트로 매고, ISOFIX 는 있으면 의자를 붙잡아 두는 용도다.
       그래서 '카니발 · 3열' 을 고르면 '레그형이라 안 맞아요' 로 점수가 깎였다.
     · '코어 프로 주니어 리클라이닝' — 제품 이름은 '코어 프로 아이사이즈' 다. ADAC 원문에 눕히는 기능은 없다.
     · 브라이텍스 베르사픽스 — ADAC 2024년 10월 시험 2.5. '미참여' 라고 적혀 있었다.
     · 싸이벡스 솔루션 T 아이픽스 — ADAC 2.0 (1.9 로 적혀 있었다).
     · 클라우드 T · 이지고 모듈러 1.7 은 전용 베이스와 같이 단 점수다 (베이스 없이 안전벨트로 달면 2.1 · 2.0).
     · 다이치 이지캐리2 — 안전벨트로만 단다 (R44, 일반형). 'ISOFIX + 레그' 가 같이 적혀 있었다.
     · 에어보스 — 판매 이름은 '인펜트' 다.
   빌드 272 — 남은 두 개를 마저 확인했다.
     · 순성 아크 올인원 — 보도자료에 '하단 ISOFIX + 상단 탑 테더 2중 고정' 이라고 나온다.
       지지대(레그)가 아니다. 그래서 카니발 · 3열을 고르면 레그형이라고 깎이던 점수도 맞지 않았다.
     · 다이치 블리바 360 — '친환경 밤부 모달 소재' 를 뒷받침하는 자료가 없다.
       판매처 상품정보에 적힌 건 지지대(서포트 레그)와 옆면 보호 패드다.
   reportUrl 이 있으면 카드의 'ADAC 시험 결과' 가 검색 대신 ADAC 원문으로 간다.
   빌드 280 — carSize · compactOk 는 점수에 쓰지 않는다 (확인한 자료가 아니었다). 차 크기를 고르면 확인할 곳만 알려 준다 (app.js CAR_NOTE). */
const carseatData = [
    // --------------------------------------------------------
    // 온라인에서 흔히 사는 제품 — 앱은 가격비교(네이버 쇼핑)만 잇는다. 예전 쿠팡 파트너스 링크(linkUrl)는 비웠다
    // --------------------------------------------------------
    {
        id: "cs01", brand: "조이", name: "아이스핀 360",
        age: ["newborn", "toddler"], install: ["isofix_leg"], carSize: ["compact", "sedan", "suv"], 
        compactOk: true,   // 소형차 장착 가능
        rotation: "yes", safety: ["isize", "adac"], price: "mid",
        bodySpec: "📏 40~105cm / ⚖️ 최대 19kg",
        specs: { adacScore: "1.8 (좋음)", reboundStopper: "컴팩트 베이스" }, // ADAC 1.6 ~ 2.5 는 '좋음' (1.5 이하만 '매우 좋음')
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/640/joie-i-spin-360",
        desc: "회전형 중에 많이 팔리는 제품이에요. 하단 베이스가 슬림해서 아반떼, K3 같은 준중형 차량 뒷좌석에 장착해도 앞좌석 공간이 꽤 확보돼요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "조이 아이스핀 360"
    },
    {
        id: "cs02", brand: "순성", name: "아크 올인원 아이사이즈",
        age: ["newborn", "toddler", "junior"], install: ["isofix_tether"], carSize: ["sedan", "suv", "carnival"],
        rotation: "yes", safety: ["isize", "kc"], price: "low", // 국내 KC 인증
        bodySpec: "📏 40~145cm / ⚖️ 12세까지",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "성장 맞춤형 이너시트" },
        desc: "예산이 빠듯하면 좋은 선택이에요. 다만 단계별 제품만큼 각 시기에 꼭 맞지는 않아요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "순성 아크 올인원"
    },
    {
        id: "cs03", brand: "폴레드", name: "올에이지 360",
        age: ["newborn", "toddler", "junior"], install: ["isofix_tether", "belt"], 
        carSize: ["compact", "sedan", "suv", "carnival"],
        compactOk: true, // 소형차에도 들어간다
        rotation: "yes", safety: ["kc"], price: "low", // 국내 KC 인증
        bodySpec: "📏 신생아~160cm / ⚖️ 체중: ~36kg",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "락킹벨트 (안전벨트로도 장착)" },
        desc: "ISOFIX가 없는 차에도 안전벨트로 달 수 있어요. 바닥 지지대 없이 탑테더(끈)로 고정해요.",   // 280: '카니발이나 팰리세이드 3열에도 좋아요' — 확인한 자료가 없다
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "폴레드 올에이지 360" 
    },
    {
        id: "cs04", brand: "브라이텍스", name: "베르사픽스",
        age: ["toddler", "junior"], install: ["isofix_tether", "isofix_belt"], carSize: ["suv", "sedan", "carnival"],
        rotation: "no", safety: ["isize", "adac", "kc"], price: "high", // 국내 KC 인증
        bodySpec: "📏 76~150cm / ⚖️ 15개월~12세",
        specs: { adacScore: "2.5 (좋음)", reboundStopper: "V-Tether (탑테더)" },   // ADAC 2024-10: 76~105cm ISOFIX + 탑테더, 100~150cm 차 안전벨트
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/britax-roemer/britax-roemer-versafix-id-865/",
        desc: "바닥 지지대(레그) 없이 탑테더(끈)로 고정해서, 뒷좌석 바닥에 수납함이 있는 자리에도 달 수 있어요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "브라이텍스 베르사픽스"
    },
    {
        id: "cs05", brand: "맥시코시", name: "코어 프로 아이사이즈",
        age: ["junior"], install: ["isofix_belt", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 100~150cm",
        specs: { adacScore: "2.1 (좋음)", reboundStopper: "Click Assist 라이트 시스템" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/666/maxi-cosi-kore-pro/",
        desc: "버클 쪽에 불이 들어와서 어두운 지하주차장에서도 아이가 혼자 안전벨트를 매기 쉬워요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "맥시코시 코어 프로"
    },
    {
        id: "cs06", brand: "에어보스", name: "신생아 다기능 인펜트 카시트",
        age: ["newborn"], install: ["belt"], carSize: ["compact", "sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "low",
        bodySpec: "📏 신생아 전용 / ⚖️ 최대 13kg",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "3점식 안전벨트 장착" },
        desc: "신생아용 바구니 카시트예요. 퇴원할 때 아기를 안고 타면 안 돼서, 오래 쓸 카시트를 아직 못 골랐다면 바구니형을 먼저 준비하는 집이 많아요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "에어보스 바구니 카시트"
    },
    {
        id: "cs07", brand: "다이치", name: "브이가드 토들러/주니어",
        age: ["toddler", "junior"], install: ["isofix_tether"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "mid",
        bodySpec: "📏 9개월~12세 / ⚖️ 9~36kg",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "확장형 V자 프레임" },
        desc: "국내에서 오래 팔린 주니어 카시트예요. 아이가 클수록 어깨 골격에 맞춰 프레임이 V자로 넓어져요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "다이치 브이가드"
    },
    {
        id: "cs08", brand: "다이치", name: "이지캐리2 (휴대용)",
        age: ["toddler", "junior"], install: ["belt"], carSize: ["compact", "sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "low",
        bodySpec: "📏 12개월~5세 / ⚖️ 9~18kg",
        specs: { adacScore: 	"미참여", reboundStopper: "백팩 폴딩 시스템" },
        desc: "접어서 가방처럼 메고 다닐 수 있는 휴대용 카시트예요. 여행지 렌터카나 택시를 탈 때 쓰기 좋아요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "다이치 이지캐리2"
    },
    {
        id: "cs09", brand: "다이치", name: "블리바 360",
        age: ["newborn", "toddler"], install: ["isofix_leg"], carSize: ["sedan", "suv"],
        rotation: "yes", safety: ["isize"], price: "mid",
        bodySpec: "📏 신생아~105cm / ⚖️ 18kg",
        specs: { adacScore: "미참여", reboundStopper: "지지대(서포트 레그) · 옆면 보호 패드" },
        desc: "다이치의 회전형 카시트예요. 차 바닥을 받치는 지지대와 옆면 보호 패드가 달려 있어요.",
        purchasePlatform: "coupang", linkUrl: "",
        searchKeyword: "다이치 블리바 360"
    },

    // --------------------------------------------------------
    // 공식몰에서 파는 제품 (제휴 링크 아님)
    // --------------------------------------------------------
    {
        id: "cs10", brand: "브라이텍스", name: "듀얼픽스 아이사이즈",
        age: ["newborn", "toddler"], install: ["isofix_leg"], carSize: ["suv", "sedan"],
        rotation: "yes", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 40~105cm",
        specs: { adacScore: "2.1 (좋음)", reboundStopper: "리바운드 스토퍼 (충돌 뒤 튕김을 줄임)" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/britax-roemer/britax-roemer-dualfix-i-size-id-549/",
        desc: "오래 팔린 독일 브랜드예요. 값이 나가는 만큼 오래 쓰는 쪽에 가깝고, 정품 확인과 A/S를 생각하면 공식몰이 안전해요.",
        purchasePlatform: "official", linkUrl: "https://brand.naver.com/safian", searchKeyword: "브라이텍스 듀얼픽스 공식몰"
    },
    {
        id: "cs11", brand: "싸이벡스", name: "솔루션 T 아이픽스 (주니어)",
        age: ["junior"], install: ["isofix_belt", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 100~150cm / ⚖️ 3~12세쯤",
        specs: { adacScore: "2.0 (좋음)", reboundStopper: "헤드레스트 각도 조절" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/cybex/cybex-solution-t-i-fix-id-829/",
        desc: "주니어 카시트에서 자주 비교되는 제품이에요. 차에서 아이가 잠들었을 때 머리가 앞으로 쏠리는 걸 줄이도록 헤드레스트 각도를 조절할 수 있어요.",
        purchasePlatform: "official", linkUrl: "https://cybex-online.com/ko-kr", searchKeyword: "싸이벡스 솔루션 T 아이픽스"
    },
    {
        id: "cs12", brand: "싸이벡스", name: "클라우드 T 아이사이즈",
        age: ["newborn"], install: ["isofix_leg", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "yes", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 45~87cm",
        specs: { adacScore: "1.7 (베이스 T와 같이 · 좋음)", reboundStopper: "유모차에서 평평하게 눕힘" }, // ADAC 1.6 ~ 2.5 는 '좋음' (1.5 이하만 '매우 좋음') · 베이스 없이 벨트로는 2.1
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/cybex/cybex-cloud-t-plus-base-t-id-812/",
        desc: "유모차 어댑터를 끼우면 부가부 폭스 5 · 스토케 요요5 같은 유모차에 얹을 수 있어요. 유모차에 얹으면 평평하게 눕혀져요.",   // 277: '그대로 얹히는' 이 아니었다 — 어댑터가 있어야 하고, 익스플로리 X 목록엔 없다
        purchasePlatform: "official", linkUrl: "https://cybex-online.com/ko-kr/car-seats/cloud-t-isize", searchKeyword: "싸이벡스 클라우드 T"
    },
    {
        id: "cs13", brand: "뉴나", name: "프라임 (PRYM)",
        age: ["newborn", "toddler"], install: ["isofix_leg"], carSize: ["suv", "sedan"],
        rotation: "yes", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 40~105cm",
        specs: { adacScore: "2.1 (좋음)", reboundStopper: "측면 보호대 자동 펼침" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/684/nuna-prym/",
        desc: "네덜란드 브랜드예요. 아이를 태우면 측면 보호대(SIP)가 자동으로 펼쳐지는 구조예요.",
        purchasePlatform: "official", linkUrl: "https://nunababy.com/kr", searchKeyword: "뉴나 프라임"
    },
    {
        id: "cs14", brand: "스토케", name: "이지고 모듈러 X1 by 비세이프",
        gone: "스토케가 단종 제품으로 올린 카시트예요. 이미 쓰시는 분을 위해 남겨 둬요",   // 279: 스토케 고객센터 'Discontinued products list' (2026-12 확인) · 지원 페이지에 ca. 2019 - ca. 2024
        age: ["newborn"], install: ["isofix_leg", "belt"], carSize: ["suv", "sedan", "carnival"],
        rotation: "no", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 40~75cm",
        specs: { adacScore: "1.7 (전용 베이스와 같이 · 좋음)", reboundStopper: "익스플로리 X에 어댑터 없이 결합" }, // ADAC 1.6 ~ 2.5 는 '좋음' (1.5 이하만 '매우 좋음') · 베이스 없이는 2.0
        desc: "스토케 익스플로리 X에는 어댑터 없이 바로 꽂혀요. 요요5는 요요5 카시트 어댑터가 있어야 해요.",   // 277: '스토케 유모차라면 어댑터 없이' — 요요5 는 어댑터가 있어야 한다 (스토케 공식)
        purchasePlatform: "official", linkUrl: "https://www.stokke.com/KOR/ko-kr/", searchKeyword: "스토케 이지고 모듈러"
    }
];