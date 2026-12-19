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
   빌드 280 — carSize · compactOk 는 점수에 쓰지 않는다 (확인한 자료가 아니었다). 차 크기를 고르면 확인할 곳만 알려 준다 (app.js CAR_NOTE).
   빌드 281 — 설명(desc) · 특징(reboundStopper)을 제조사 · 판매처 자료로 다시 맞췄다 (2026-12 확인).
     · '많이 팔리는' · '자주 비교되는' · '오래 팔린 독일 브랜드' · '집이 많아요' · '예산이 빠듯하면 좋은 선택' 은 확인할 수 없는 말이다.
     · '아반떼 · K3 앞좌석 공간이 꽤 확보' · '컴팩트 베이스' — 차종 이야기는 280 에 점수에서 뺀 것과 같은 이유로 뺐다.
     · 폴레드 올에이지 360 — 이름의 '락킹벨트' 는 ISOFIX 와 같이 쓰는 고정 끈이다 (폴레드: 'ISOFIX 와 락킹벨트로 충돌 때 전방 · 회전 힘을 제어').
       차 안전벨트로 다는 방식이 아니어서 install 의 belt 를 뺐다 → 'ISOFIX 가 없어요' 를 고르면 이제 안 나온다.
       키 '160cm' 는 확인한 자료가 없다 (다나와 · 판매처: 0~36kg, 신생아~12세쯤). 키 상한이 없으면 우리 카시트 카드가 설명서 값을 물어본다.
       폴레드 상세 이미지에 i-Size(R129) 문구가 있지만 인증서를 못 봐서 safety 에는 안 넣었다.
     · 베르사픽스 — 'V-Tether' 는 미국 브라이텍스 이름이다. 105cm 까지(하네스)는 ISOFIX + 탑테더로만 단다 (ADAC 2024-10 · RACE).
     · 맥시코시 코어(Kore) 프로 — 아이가 앉으면 버클 쪽에 불이 들어온다 (ClickAssist, 맥시코시).
     · 싸이벡스 솔루션 T — 헤드레스트를 뒤로 젖혀 잠든 머리가 앞으로 떨어지지 않게 (싸이벡스). 안전벨트만으로도 단다.
     · 싸이벡스 클라우드 T — 유모차에서는 'lie-flat' · 'near-flat' 이 같이 쓰여서 '거의 평평하게'.
     · 뉴나 프라임 — 버클을 채우고 하네스를 조이면 옆면 보호대가 저절로 펼쳐진다 (뉴나 설명서).
     · 다이치 브이가드 — 2018년 출시 · 헤드레스트와 어깨 폭이 V자로 같이 넓어진다 (다이치 보도자료).
     · 다이치 이지캐리2 — 접으면 35 × 17 × 41cm · 3.8kg (판매처 상품정보). 가방은 구성에 따라 따로라 '메고 다니는' 은 뺐다.
     · 듀얼픽스 — 리바운드 바가 두 단이라 아이가 크면 다리 공간을 늘린다. */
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
        specs: { adacScore: "1.8 (좋음)", reboundStopper: "한 손으로 360° 회전" }, // ADAC 1.6 ~ 2.5 는 '좋음' (1.5 이하만 '매우 좋음')
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/640/joie-i-spin-360",
        desc: "한 손으로 360° 돌려서 문 쪽에서 태우고 내릴 수 있어요. 뒤보기로 105cm까지 써요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "조이 아이스핀 360"
    },
    {
        id: "cs02", brand: "순성", name: "아크 올인원 아이사이즈",
        age: ["newborn", "toddler", "junior"], install: ["isofix_tether"], carSize: ["sedan", "suv", "carnival"],
        rotation: "yes", safety: ["isize", "kc"], price: "low", // 국내 KC 인증
        bodySpec: "📏 40~145cm / ⚖️ 12세까지",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "회전형 · 한 대로 12세쯤까지" },
        desc: "신생아부터 12세쯤까지 한 대로 쓰는 회전형이에요. 아래는 ISOFIX, 위는 탑테더(끈)로 2중 고정해요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "순성 아크 올인원"
    },
    {
        id: "cs03", brand: "폴레드", name: "올에이지 360",
        age: ["newborn", "toddler", "junior"], install: ["isofix_tether"], 
        carSize: ["compact", "sedan", "suv", "carnival"],
        compactOk: true, // 소형차에도 들어간다
        rotation: "yes", safety: ["kc"], price: "low", // 국내 KC 인증
        bodySpec: "📏 신생아~12세쯤 / ⚖️ 체중: ~36kg",   // 281: '160cm' 는 확인한 자료가 없다
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "락킹벨트 · 리바운드 스토퍼" },
        desc: "ISOFIX와 탑테더(끈)로 고정해서 바닥 지지대(레그)가 없어요. 폴레드는 같이 쓰는 '락킹벨트'가 충돌 때 앞으로 쏠리고 도는 힘을 잡아 준다고 설명해요.",   // 281: '락킹벨트' 는 차 안전벨트 장착이 아니었다
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "폴레드 올에이지 360" 
    },
    {
        id: "cs04", brand: "브라이텍스", name: "베르사픽스",
        age: ["toddler", "junior"], install: ["isofix_tether", "isofix_belt"], carSize: ["suv", "sedan", "carnival"],
        rotation: "no", safety: ["isize", "adac", "kc"], price: "high", // 국내 KC 인증
        bodySpec: "📏 76~150cm / ⚖️ 15개월~12세",
        specs: { adacScore: "2.5 (좋음)", reboundStopper: "탑테더 (충돌 때 앞으로 쏠리는 걸 줄여요)" },   // ADAC 2024-10: 76~105cm ISOFIX + 탑테더, 100~150cm 차 안전벨트
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/britax-roemer/britax-roemer-versafix-id-865/",
        desc: "바닥 지지대(레그) 없이 탑테더(끈)로 고정해서, 뒷좌석 바닥에 수납함이 있는 자리에도 달 수 있어요. 하네스로 쓰는 105cm까지는 차에 ISOFIX와 탑테더 고리가 둘 다 있어야 해요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "브라이텍스 베르사픽스"
    },
    {
        id: "cs05", brand: "맥시코시", name: "코어 프로 아이사이즈",
        age: ["junior"], install: ["isofix_belt", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 100~150cm",
        specs: { adacScore: "2.1 (좋음)", reboundStopper: "ClickAssist 버클 조명" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/666/maxi-cosi-kore-pro/",
        desc: "아이가 앉으면 차 안전벨트 버클 쪽에 불이 들어와서, 어두울 때도 아이가 혼자 벨트를 꽂기 쉬워요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "맥시코시 코어 프로"
    },
    {
        id: "cs06", brand: "에어보스", name: "신생아 다기능 인펜트 카시트",
        age: ["newborn"], install: ["belt"], carSize: ["compact", "sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "low",
        bodySpec: "📏 신생아 전용 / ⚖️ 최대 13kg",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "3점식 안전벨트 장착" },
        desc: "신생아용 바구니 카시트예요. 차 안전벨트(3점식)로 달아요. 아기를 안고 타면 안 돼서, 퇴원하는 날부터 카시트가 있어야 해요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "에어보스 바구니 카시트"
    },
    {
        id: "cs07", brand: "다이치", name: "브이가드 토들러/주니어",
        age: ["toddler", "junior"], install: ["isofix_tether"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "mid",
        bodySpec: "📏 9개월~12세 / ⚖️ 9~36kg",
        specs: { adacScore: "미참여 · KC 인증", reboundStopper: "V자 확장 (헤드레스트를 올리면 어깨 폭도 같이)" },
        desc: "2018년에 나온 국산 카시트예요. 헤드레스트를 올리면 어깨 폭도 V자로 같이 넓어져요.",
        purchasePlatform: "coupang", linkUrl: "", searchKeyword: "다이치 브이가드"
    },
    {
        id: "cs08", brand: "다이치", name: "이지캐리2 (휴대용)",
        age: ["toddler", "junior"], install: ["belt"], carSize: ["compact", "sedan", "suv", "carnival"],
        rotation: "no", safety: ["kc"], price: "low",
        bodySpec: "📏 12개월~5세 / ⚖️ 9~18kg",
        specs: { adacScore: 	"미참여", reboundStopper: "접으면 35 × 17 × 41cm · 3.8kg" },
        desc: "접어서 들고 다니는 휴대용 카시트예요. 차 안전벨트로 달아서 여행지 렌터카나 택시에서 쓰기 좋아요.",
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
        desc: "360° 돌아가서 문 쪽에서 태우고 내릴 수 있어요. 뒤보기로 105cm까지 쓰고, 리바운드 바가 두 단이라 아이가 크면 다리 공간을 늘릴 수 있어요.",
        purchasePlatform: "official", linkUrl: "https://brand.naver.com/safian", searchKeyword: "브라이텍스 듀얼픽스 공식몰"
    },
    {
        id: "cs11", brand: "싸이벡스", name: "솔루션 T 아이픽스 (주니어)",
        age: ["junior"], install: ["isofix_belt", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "no", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 100~150cm / ⚖️ 3~12세쯤",
        specs: { adacScore: "2.0 (좋음)", reboundStopper: "헤드레스트를 뒤로 젖힐 수 있어요" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/cybex/cybex-solution-t-i-fix-id-829/",
        desc: "아이가 잠들었을 때 머리가 앞으로 떨어지지 않게 헤드레스트를 뒤로 살짝 젖힐 수 있어요. ISOFIX가 없는 차에서는 차 안전벨트만으로도 달아요.",
        purchasePlatform: "official", linkUrl: "https://cybex-online.com/ko-kr", searchKeyword: "싸이벡스 솔루션 T 아이픽스"
    },
    {
        id: "cs12", brand: "싸이벡스", name: "클라우드 T 아이사이즈",
        age: ["newborn"], install: ["isofix_leg", "belt"], carSize: ["sedan", "suv", "carnival"],
        rotation: "yes", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 45~87cm",
        specs: { adacScore: "1.7 (베이스 T와 같이 · 좋음)", reboundStopper: "유모차에서 거의 평평하게 눕힘" }, // ADAC 1.6 ~ 2.5 는 '좋음' (1.5 이하만 '매우 좋음') · 베이스 없이 벨트로는 2.1
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/ausstattung-technik-zubehoer/kindersitze/kindersitztest/marken/cybex/cybex-cloud-t-plus-base-t-id-812/",
        desc: "유모차 어댑터를 끼우면 부가부 폭스 5 · 스토케 요요5 같은 유모차에 얹을 수 있어요. 유모차에 얹으면 거의 평평하게 눕혀져요.",   // 277: '그대로 얹히는' 이 아니었다 — 어댑터가 있어야 하고, 익스플로리 X 목록엔 없다
        purchasePlatform: "official", linkUrl: "https://cybex-online.com/ko-kr/car-seats/cloud-t-isize", searchKeyword: "싸이벡스 클라우드 T"
    },
    {
        id: "cs13", brand: "뉴나", name: "프라임 (PRYM)",
        age: ["newborn", "toddler"], install: ["isofix_leg"], carSize: ["suv", "sedan"],
        rotation: "yes", safety: ["isize", "adac"], price: "high",
        bodySpec: "📏 40~105cm",
        specs: { adacScore: "2.1 (좋음)", reboundStopper: "측면 보호대 자동 펼침" },
        reportUrl: "https://www.adac.de/rund-ums-fahrzeug/tests/kindersicherheit/kindersitztest/details/684/nuna-prym/",
        desc: "버클을 채우고 하네스를 조이면 옆면 보호대가 저절로 펼쳐져요. 360° 돌아가고, 뒤보기로 105cm까지 써요.",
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