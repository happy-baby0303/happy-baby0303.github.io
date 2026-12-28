/* 육아문답 질문 — 짧고, 한 번에 하나만 묻는다.
   '벅찬 · 몽글몽글 · 찰나 · 우주 · 압도적' 같은 말을 겹쳐 쓰면 읽는 순간 사람이 쓴 글 같지 않다.
   답은 부부가 쓰는 것이니, 질문은 말 거는 정도면 충분하다.
   ⚠️ {babyName} 뒤에는 가 · 의 · 는 · 를 · 와 · 라 만 쓴다 (받침에 맞춰 '이' 가 붙는다). */
const questionDB = [
    { id: 1, context: "육아", category: "위로", question: "오늘 고생한 서로에게, 지금 가장 먼저 해주고 싶은 말은?" },
    { id: 2, context: "부부", category: "추억", question: "처음 만난 날, 서로의 어떤 모습이 가장 먼저 눈에 들어왔어요?" },
    { id: 3, context: "육아", category: "사랑", question: "잠든 {babyName}의 손을 잡고 있으면 어떤 생각이 들어요?" },
    { id: 4, context: "부부", category: "일상", question: "딱 하루, 부모가 아니라 둘이서만 보낼 수 있다면 뭘 하고 싶어요?" },
    { id: 5, context: "육아", category: "성장", question: "아이가 태어나고 가장 크게 달라진 내 생각 하나는?" },
    { id: 6, context: "부부", category: "감사", question: "내가 제일 못난 모습일 때도 받아줘서 고마웠던 날이 있어요?" },
    { id: 7, context: "육아", category: "미래", question: "{babyName}가 처음 어린이집에 가는 날, 우리는 어떤 얼굴일까요?" },
    { id: 8, context: "부부", category: "사랑", question: "처음 손잡던 날과 지금, 서로의 손이 어떻게 다르게 느껴져요?" },
    { id: 9, context: "육아", category: "일상", question: "정신없는 하루 중에 둘이 잠깐 숨 돌리는 시간은 언제예요?" },
    { id: 10, context: "부부", category: "추억", question: "반지를 나눠 끼던 날, 그때 기분을 한 문장으로 적는다면?" },
    { id: 11, context: "육아", category: "성장", question: "{babyName}가 걷게 되면 제일 먼저 같이 걷고 싶은 길은 어디예요?",
      until: 18, alt: "{babyName}와 같이 걸어 본 길 중에 제일 좋았던 곳은 어디예요?" },   // 빌드 313 — 19개월부터는 지난 일로
    { id: 12, context: "부부", category: "위로", question: "피곤해서 날 선 말을 했던 날, 늦었지만 지금 하고 싶은 말은?" },
    { id: 13, context: "육아", category: "감사", question: "아침에 눈 떴을 때 옆에 잠든 가족을 보면 무슨 생각이 들어요?" },
    { id: 14, context: "부부", category: "사랑", question: "연애할 때와 비교해서, 요즘 짝꿍이 더 멋있어 보이는 점은?" },
    { id: 15, context: "육아", category: "위로", question: "부족한 부모 같아서 속상할 때, 서로에게 해주고 싶은 말은?" },
    { id: 16, context: "부부", category: "일상", question: "하루 끝에 소파에 나란히 누워 있을 때, 제일 좋은 건 뭐예요?" },
    { id: 17, context: "육아", category: "추억", question: "{babyName}가 태어나던 날, 가장 또렷하게 기억나는 장면은?" },
    { id: 18, context: "부부", category: "사랑", question: "짝꿍이 나를 볼 때 '사랑받고 있구나' 싶은 순간은 언제예요?" },
    { id: 19, context: "육아", category: "미래", question: "{babyName}가 커서 우리를 어떤 엄마 아빠로 기억해 주면 좋겠어요?" },
    { id: 20, context: "부부", category: "추억", question: "첫 데이트 날, 아직도 기억나는 장면 하나는?" },
    { id: 21, context: "육아", category: "일상", question: "오늘 {babyName} 때문에 제일 크게 웃은 순간은?" },
    { id: 22, context: "부부", category: "위로", question: "밖에서 힘든 날, 짝꿍의 어떤 말이나 행동이 제일 힘이 돼요?" },
    { id: 23, context: "육아", category: "성장", question: "부모가 되고 나서 내 부모님이 새삼 이해된 순간이 있어요?" },
    { id: 24, context: "부부", category: "미래", question: "우리 가족 저축 목표를 이루면, 둘이서 뭘 하며 축하할까요?" },
    { id: 25, context: "육아", category: "감동", question: "{babyName}가 잠결에 품으로 파고들 때, 어떤 기분이 들어요?" },
    { id: 26, context: "부부", category: "사랑", question: "연애할 때 서로를 부르던 애칭, 기억나요?" },
    { id: 27, context: "육아", category: "감사", question: "짝꿍이 말없이 집안일이나 목욕을 맡아줬을 때, 고마웠던 날은?" },
    { id: 28, context: "부부", category: "추억", question: "신혼여행 얘기 중에 지금 꺼내도 웃긴 일은?" },
    { id: 29, context: "육아", category: "미래", question: "{babyName}가 열 살이 되면, 주말마다 같이 하고 싶은 게 있어요?" },
    { id: 30, context: "부부", category: "일상", question: "서로 달라서 부딪혔지만, 이제는 잘 맞춰진 부분이 있어요?" },
    { id: 31, context: "육아", category: "사랑", question: "{babyName}가 짝꿍을 꼭 닮았으면 하는 점 하나는?" },
    { id: 32, context: "부부", category: "위로", question: "완전히 지친 날, 짝꿍이 해주면 제일 위로가 되는 건 뭐예요?" },
    { id: 33, context: "육아", category: "성장", question: "아이를 키우며 처음 알게 된 내 다정한 모습이 있어요?" },
    { id: 34, context: "부부", category: "감사", question: "나를 쉬게 해주려고 짝꿍이 애써준 아침이 있었어요?" },
    { id: 35, context: "육아", category: "추억", question: "{babyName}라는 이름을 지을 때, 우리가 나눴던 얘기 기억나요?" },
    { id: 36, context: "부부", category: "사랑", question: "짝꿍이 어른으로서 가장 존경스러웠던 순간은?" },
    { id: 37, context: "육아", category: "미래", question: "훗날 {babyName}가 이 문답을 읽는다면, 어떤 걸 알아주면 좋겠어요?" },
    { id: 38, context: "부부", category: "일상", question: "요즘 우리 집에서 들리는 소리 중에 제일 좋은 소리는?" },
    { id: 39, context: "육아", category: "일상", question: "요즘 제일 힘든 육아 일과 하나, 제일 기다려지는 순간 하나는?" },
    { id: 40, context: "부부", category: "위로", question: "오늘 밤 둘이 먹을 야식을 하나 고른다면?" },
    { id: 41, context: "육아", category: "사랑", question: "{babyName} 얼굴에서 짝꿍 어릴 때 모습이 보일 때가 있어요?" },
    { id: 42, context: "부부", category: "추억", question: "연애 시절로 딱 하루 돌아간다면, 어느 날로 가고 싶어요?" },
    { id: 43, context: "육아", category: "위로", question: "혼자 울고 싶을 만큼 힘들었던 날, 어떻게 버텼어요?" },
    { id: 44, context: "부부", category: "감사", question: "짝꿍만의 작지만 다정한 습관 하나는?" },
    { id: 45, context: "육아", category: "성장", question: "'부모가 되길 참 잘했다' 싶었던 순간은?" },
    { id: 46, context: "부부", category: "미래", question: "우리 가족을 영화로 만든다면 무슨 장르일까요?" },
    { id: 47, context: "육아", category: "추억", question: "아이가 생긴 걸 처음 알았던 날, 서로 어떤 표정이었어요?" },
    { id: 48, context: "부부", category: "사랑", question: "짝꿍의 표정 중에 제일 좋아하는 표정은?" },
    { id: 49, context: "육아", category: "감동", question: "우리 가족이 내 전부라고 느낀 순간이 있어요?" },
    { id: 50, context: "부부", category: "위로", question: "짝꿍을 만나기로 한 그때의 나에게, 한마디 해준다면?" },
    { id: 51, context: "육아", category: "일상", question: "밖에 못 나가는 주말, 집에서 제일 재밌게 노는 방법은?" },
    { id: 52, context: "부부", category: "추억", question: "같이 찍은 사진 중에 제일 좋아하는 한 장은?" },
    { id: 53, context: "육아", category: "미래", question: "{babyName}가 처음 ‘엄마’ ‘아빠’를 부르는 날, 뭐라고 대답해 줄 거예요?",
      until: 18, alt: "{babyName}가 우리를 부르는 소리 중에 제일 좋은 건요?" },   // 빌드 313 — 말이 늦은 아기도 있다 ('소리' 로 묻는다)
    { id: 54, context: "부부", category: "사랑", question: "말 안 해도 서로 같은 생각을 하고 있었던 적 있어요?" },
    { id: 55, context: "육아", category: "감사", question: "{babyName}가 오고 나서 좋게 달라진 내 모습 하나는?" },
    { id: 56, context: "부부", category: "위로", question: "해결책보다 '내 편'이 되어줘서 위로받았던 대화가 있어요?" },
    { id: 57, context: "육아", category: "성장", question: "{babyName}가 넘어지고 속상해할 때, 우리는 어떤 부모이고 싶어요?" },
    { id: 58, context: "부부", category: "미래", question: "일흔 살의 우리는 어떤 모습일까요?" },
    { id: 59, context: "육아", category: "일상", question: "별거 아닌데 유난히 좋았던 주말 하루가 있어요?" },
    { id: 60, context: "부부", category: "감사", question: "같이 산다는 게 실감 났던 사소한 장면이 있어요?" },
    { id: 61, context: "육아", category: "추억", question: "아픈 {babyName}를 번갈아 안고 버틴 밤, 기억나요?",
      from: 6, pre: "{babyName}가 유난히 보채던 밤, 우리는 어떻게 번갈아 버텼어요?" },   // 빌드 328 — 아직 안 아팠을 수 있다
    { id: 62, context: "부부", category: "성장", question: "요즘 서로 닮아간다고 느낀 점은?" },
    { id: 63, context: "육아", category: "사랑", question: "{babyName}와 놀다가 짝꿍이 더 신나 보였던 순간은?" },
    { id: 64, context: "부부", category: "위로", question: "우리 가족을 지키려고 요즘 서로 애쓰는 것 하나는?" },
    { id: 65, context: "육아", category: "미래", question: "{babyName}가 좀 더 크면, 가족이 같이 해보고 싶은 첫 번째 일은?" },
    { id: 66, context: "부부", category: "일상", question: "요즘 우리 밥상에서 제일 자주 나오는 얘기는?" },
    { id: 67, context: "육아", category: "감사", question: "{babyName}가 무사히 잠든 것만으로도 고마웠던 날이 있어요?" },
    { id: 68, context: "부부", category: "추억", question: "들으면 연애 시절이 떠오르는 우리 노래는?" },
    { id: 69, context: "육아", category: "사랑", question: "품에 안긴 {babyName}의 숨소리를 듣고 있으면 어떤 기분이에요?" },
    { id: 70, context: "부부", category: "성장", question: "막막할 때 우리를 붙잡아 주는 약속이 있다면?" },
    { id: 71, context: "육아", category: "미래", question: "{babyName}가 어떤 친구들을 만나면 좋겠어요?" },
    { id: 72, context: "부부", category: "일상", question: "오늘 가장 나다웠던 순간은 언제였어요?" },
    { id: 73, context: "육아", category: "위로", question: "아기띠 메고 걸었던 산책길, 그때 무슨 생각을 했어요?" },
    { id: 74, context: "부부", category: "사랑", question: "결혼을 결심하게 만든 짝꿍의 모습, 지금도 그대로예요?" },
    { id: 75, context: "육아", category: "감사", question: "요즘 우리 육아를 도와준 고마운 사람은 누구예요?" },
    { id: 76, context: "부부", category: "추억", question: "결혼 준비하며 다퉜는데 지금은 웃긴 일이 있어요?" },
    { id: 77, context: "육아", category: "성장", question: "요즘 {babyName}가 마음으로 자랐다고 느낀 순간은?" },
    { id: 78, context: "부부", category: "위로", question: "일과 육아를 같이 해내는 서로에게, 오늘 한 줄 응원을 보낸다면?" },
    { id: 79, context: "육아", category: "미래", question: "{babyName}와 단둘이 데이트한다면 어디서 무슨 얘기를 하고 싶어요?" },
    { id: 80, context: "부부", category: "일상", question: "바쁜 와중에 둘만의 시간이 가장 필요한 때는 언제예요?" },
    { id: 81, context: "육아", category: "감동", question: "주말 아침, 옆에서 자는 {babyName}를 보며 행복했던 순간이 있어요?" },
    { id: 82, context: "부부", category: "사랑", question: "연애와 결혼을 통틀어, 다시 펼쳐보고 싶은 한 장면은?" },
    { id: 83, context: "육아", category: "추억", question: "{babyName}가 처음 우리를 보고 웃어준 날, 기억나요?" },
    { id: 84, context: "부부", category: "감사", question: "외출하고 돌아와 '역시 집이 최고다' 싶었던 날이 있어요?" },
    { id: 85, context: "육아", category: "성장", question: "부모가 되면서 나도 자라고 있다고 느낀 때는 언제예요?" },
    { id: 86, context: "부부", category: "미래", question: "주말 아침에 편하게 가는 가족 단골집이 생긴다면, 어떤 곳이면 좋겠어요?" },
    { id: 87, context: "육아", category: "일상", question: "{babyName}와 숨바꼭질하며 둘이 웃었던 순간이 있어요?",
      from: 12, pre: "{babyName}와 까꿍 놀이하며 둘이 웃었던 순간이 있어요?" },   // 빌드 328 — 숨바꼭질은 걸을 무렵부터
    { id: 88, context: "부부", category: "위로", question: "오늘 하루 잘 버틴 서로에게, 고마운 점 하나씩 적어볼까요?" },
    { id: 89, context: "육아", category: "사랑", question: "짝꿍이 {babyName}에게 책 읽어주는 목소리를 들으면 어떤 기분이에요?" },
    { id: 90, context: "부부", category: "감사", question: "오늘 '이 사람이라 다행이다' 싶었던 순간은?" },
    { id: 91, context: "육아", category: "추억", question: "처음 가족 여행 가던 날, 기억에 남는 장면은?",
      from: 12, pre: "{babyName}와 첫 가족 여행을 간다면, 어디서 뭘 하고 싶어요?" },   // 빌드 328
    { id: 92, context: "부부", category: "성장", question: "연애 때보다 느려졌지만 더 단단해진 게 있다면?" },
    { id: 93, context: "육아", category: "위로", question: "육아가 뜻대로 안 될 때, 짝꿍의 어떤 말이 힘이 돼요?" },
    { id: 94, context: "부부", category: "사랑", question: "먼저 잠든 짝꿍을 보고 있으면 어떤 마음이 들어요?" },
    { id: 95, context: "육아", category: "미래", question: "우리 가족을 색 하나로 칠한다면 무슨 색일까요?" },
    { id: 96, context: "부부", category: "일상", question: "나중에 {babyName}와 맞춰 입고 싶은 옷이 있어요?" },
    { id: 97, context: "육아", category: "감동", question: "{babyName}의 첫 신발을 샀을 때, 어떤 마음이었어요?",
      from: 12, pre: "{babyName}의 첫 신발은 어떤 걸로 골라 주고 싶어요?" },   // 빌드 328 — 첫 신발은 걸음마 무렵
    { id: 98, context: "부부", category: "추억", question: "연애할 때 처음 같이 본 영화나 드라마는 뭐였어요?" },
    { id: 99, context: "육아", category: "감사", question: "아무 일 없는 하루가 고맙게 느껴졌던 날이 있어요?" },
    { id: 100, context: "부부", category: "사랑", question: "{day}번째 문답이에요. 지금까지 서로에게 가장 하고 싶었던 말은?" }
];

/* ============================================================
   질문 꺼내는 창구 — 문답·책장·배냇함·포토북이 전부 이것 하나를 쓴다

   ⚠️ const 는 window 에 안 붙는다.
      bookshelf.js 가 window.questionDB 로 찾다가 못 찾아서
      책을 펼치면 질문 없이 답만 나왔다.

   ⚠️ 이름 뒤 조사를 받침에 맞춘다.
      "{babyName}가" 를 그냥 바꾸면 "서준가 처음으로…" 가 된다.
      받침이 있으면 '이' 를 붙인다  →  서준이가 · 지우가

   ⚠️ 100일이 지나면 질문이 처음부터 다시 돈다.
      100번 질문에 "100번째 일기" 가 박혀 있어서
      200일째에도 "100번째" 라고 나왔다. {day} 로 바꿨다.
   ============================================================ */
window.questionDB = questionDB;

/* 바꾼 질문 — 코인으로 '다른 질문으로 바꾸기' 를 하면 여기서 꺼낸다 (qacore.js QA.swapQuestion).
   100개 차례와 겹치지 않게 따로 둔다. 차례 질문에서 꺼내 오면 며칠 뒤 같은 질문을 또 만난다.
   위와 같은 말투 — 짧게, 하나만 묻는다. 번호는 1001 부터 (차례 질문 번호와 안 섞이게). */
const swapDB = [
    { id: 1001, context: "부부", category: "일상", question: "요즘 하루 중에 제일 좋아하는 시간은 언제예요?" },
    { id: 1002, context: "육아", category: "일상", question: "{babyName}가 요즘 제일 좋아하는 놀이는 뭐예요?" },
    { id: 1003, context: "부부", category: "추억", question: "처음 만난 날, 서로의 첫인상은 어땠어요?" },
    { id: 1004, context: "육아", category: "사랑", question: "{babyName}의 어떤 표정을 오래 기억하고 싶어요?" },
    { id: 1005, context: "부부", category: "감사", question: "이번 주에 짝꿍이 해 준 일 중에 제일 고마웠던 건요?" },
    { id: 1006, context: "부부", category: "미래", question: "아이가 크면 둘이 다시 가 보고 싶은 곳이 있어요?" },
    { id: 1007, context: "육아", category: "성장", question: "{babyName}에게 물려주고 싶은 우리 집 습관이 있어요?" },
    { id: 1008, context: "부부", category: "일상", question: "요즘 제일 먹고 싶은 음식은 뭐예요?" },
    { id: 1009, context: "육아", category: "추억", question: "{babyName}의 첫 목욕 날, 누가 더 긴장했어요?" },
    { id: 1010, context: "부부", category: "위로", question: "요즘 마음이 제일 지칠 때는 언제예요?" },
    { id: 1011, context: "육아", category: "미래", question: "{babyName}가 글자를 읽게 되면 같이 읽고 싶은 책이 있어요?" },
    { id: 1012, context: "부부", category: "사랑", question: "짝꿍이 제일 크게 웃는 건 어떤 때예요?" },
    { id: 1013, context: "육아", category: "일상", question: "{babyName}를 재울 때 우리만 아는 방법이 있어요?" },
    { id: 1014, context: "부부", category: "추억", question: "결혼식 날, 지금도 떠오르는 장면 하나는?" },
    { id: 1015, context: "육아", category: "감사", question: "{babyName}가 생기고 나서 좋아진 동네 장소가 있어요?" },
    { id: 1016, context: "부부", category: "미래", question: "10년 뒤 오늘, 우리는 어디서 뭘 하고 있을까요?" },
    { id: 1017, context: "육아", category: "사랑", question: "{babyName}를 부르는 우리만의 별명이 있어요? 어쩌다 생겼어요?" },
    { id: 1018, context: "부부", category: "일상", question: "요즘 듣는 노래 중에 짝꿍에게 들려주고 싶은 곡은요?" },
    { id: 1019, context: "육아", category: "성장", question: "{babyName}가 커서 힘든 일을 만나면, 어떤 말을 해 주고 싶어요?" },
    { id: 1020, context: "부부", category: "감사", question: "짝꿍이 아니었으면 못 버텼을 것 같은 날이 있어요?" },
    { id: 1021, context: "육아", category: "일상", question: "{babyName}가 요즘 제일 자주 내는 소리는 뭐예요?" },
    { id: 1022, context: "부부", category: "추억", question: "둘이 처음 같이 간 여행에서 기억나는 거 하나만 꼽아 볼까요?" },
    { id: 1023, context: "육아", category: "미래", question: "{babyName}의 첫 용돈, 얼마로 시작할까요?" },
    { id: 1024, context: "부부", category: "위로", question: "힘든 날엔 옆에 조용히 있어 주는 것과 얘기를 들어 주는 것, 어느 쪽이 좋아요?" },
    { id: 1025, context: "육아", category: "일상", question: "{babyName}의 물건 중에 제일 귀여운 건 뭐예요?" },
    { id: 1026, context: "부부", category: "사랑", question: "요즘 짝꿍에게 제일 듣고 싶은 말은요?" },
    { id: 1027, context: "육아", category: "추억", question: "{babyName}와 처음 밖에 나갔던 날, 기억나요?" },
    { id: 1028, context: "부부", category: "일상", question: "요즘 우리 집에서 제일 자주 하는 말은 뭐예요?" },
    { id: 1029, context: "육아", category: "감사", question: "오늘 {babyName}에게 고맙다고 하고 싶은 일이 있어요?" },
    { id: 1030, context: "육아", category: "성장", question: "{babyName}가 뭘 할 때 제일 신나 보여요?" },
    { id: 1031, context: "부부", category: "추억", question: "연애할 때 제일 자주 먹었던 음식은 뭐였어요?" },
    { id: 1032, context: "육아", category: "미래", question: "{babyName}가 사춘기가 오면, 우리는 어떤 부모로 곁에 있을까요?" },
    { id: 1033, context: "부부", category: "감사", question: "짝꿍한테 배운 것 중에 지금도 쓰는 게 있어요?" },
    { id: 1034, context: "육아", category: "일상", question: "{babyName}가 제일 좋아하는 노래는 뭐예요? 누가 불러 줄 때 더 좋아해요?" },
    { id: 1035, context: "부부", category: "사랑", question: "짝꿍을 처음 좋아하게 된 순간, 기억나요?" },
    { id: 1036, context: "육아", category: "사랑", question: "하루 중에 {babyName}가 제일 예뻐 보이는 때는 언제예요?" },
    { id: 1037, context: "부부", category: "미래", question: "올해가 가기 전에 둘이 꼭 해 보고 싶은 작은 일 하나는?" },
    { id: 1038, context: "부부", category: "위로", question: "육아 말고, 요즘 나를 위해 하고 싶은 일이 있어요?" },
    { id: 1039, context: "부부", category: "일상", question: "오늘 하루를 한 단어로 하면 뭐예요?" },
    { id: 1040, context: "육아", category: "미래", question: "{babyName}가 처음 자전거를 타는 날, 누가 뒤를 잡아 줄까요?" }
];
window.swapDB = swapDB;

(function () {
    function rawName() {
        return (localStorage.getItem("tosil_babyName") || "").trim() || "우리 아기";
    }
    function hasJong(s) {
        var c = s.charCodeAt(s.length - 1);
        return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0;
    }
    /* 성까지 쓴 이름 — 세 글자인데 첫 글자가 흔한 성이거나, 네 글자인데 앞 두 글자가 두 글자 성.
       ⚠️ '김서준' 을 '김서준이의' · '김서준이가' 로 불렀다. 성까지 쓰면 '이' 를 붙이지 않고 조사를 받침 꼴로 (김서준의 · 김서준이 · 김서준은) */
    var SUR1 = "김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄변채원천방공현함염여추도소석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용예경봉사부";
    var SUR2 = ["남궁", "황보", "제갈", "선우", "독고", "사공", "서문", "동방"];
    function fullName(n) {
        if (!/^[가-힣]+$/.test(n)) return false;
        if (n.length === 3) return SUR1.indexOf(n.charAt(0)) > -1;
        if (n.length === 4) return SUR2.indexOf(n.slice(0, 2)) > -1;
        return false;
    }
    var FULL_J = { "가": "이", "는": "은", "를": "을", "와": "과", "야": "아", "라": "이라", "랑": "이랑", "나": "이나", "여": "이여" };
    /* 조사는 받침 없는 꼴로 받는다. 받침 있는 이름엔 '이' 가 앞에 붙는다.
       babyCall("가") → 서준이가 / 지우가 / 김서준이      babyCall("") → 서준이 / 지우 / 김서준 */
    /* 아무 이름에나 같은 셈 — 처음 시작에서 방금 적은 이름(아직 저장 전) · 지우는 아기 이름처럼
       지금 아기가 아닌 이름에도 쓴다.  nameCall("서준", "의") → 서준이의 · nameCall("김서준", "의") → 김서준의 */
    window.nameCall = window.nameCall || function (name, josa) {
        var n = String(name == null ? "" : name).trim() || "우리 아기", j = josa || "";
        if (n === "우리 아기") return n + j;
        if (hasJong(n) && fullName(n)) return n + (FULL_J.hasOwnProperty(j) ? FULL_J[j] : j);
        return n + (hasJong(n) ? "이" : "") + j;
    };
    window.babyCall = window.babyCall || function (josa) {
        try { if (typeof window.babyNm === "function") return window.babyNm(josa || ""); } catch (e) {}
        return window.nameCall(rawName(), josa);
    };

    var SOFT = { "이가": "가", "가": "가", "은": "는", "는": "는", "을": "를", "를": "를",
                 "과": "와", "와": "와", "이라": "라", "라": "라", "아": "야", "야": "야", "의": "의" };

    /* ── 내가 고른 질문 ──────────────────────────────────────────────
       코인으로 '내가 묻고 싶은 질문' 을 다음 새 쪽에 넣는다 (qacore.js QA.sendQuestion).
       그 쪽에 cq(질문) · cqBy(husband/wife)가 남고 짝꿍 폰에도 같이 간다 — 홈 카드 · 책장 · 미리보기 · 내보내기가 같은 질문을 본다.
       쓴 그대로 보여 준다. {babyName} 같은 칸을 바꾸지 않는다 (사람이 쓴 글이다). */

    /* ⚠️ 사람이 쓴 글이라 화면에 그대로 꽂히면 안 된다. 꺾쇠 · 따옴표를 글자로 바꿔 둔다 —
          어느 화면이 esc 를 빼먹어도 태그나 속성이 되지 못한다. 한 줄 · 60자. 보낼 때도, 읽을 때도 거친다. */
    window.diaryCleanQuestion = function (t) {
        return String(t == null ? "" : t)
            .replace(/[\u0000-\u001F\u007F\u2028\u2029]+/g, " ")
            .replace(/</g, "‹").replace(/>/g, "›")
            .replace(/(^|[\s(\[‹“‘])"/g, "$1“").replace(/"/g, "”")
            .replace(/(^|[\s(\[‹“‘])'/g, "$1‘").replace(/'/g, "’")
            .replace(/\s+/g, " ").trim().slice(0, 60);
    };
    window.diaryCustomOf = function (day) {
        day = parseInt(day, 10) || 0;
        if (day < 1) return null;
        var d = {}; try { d = JSON.parse(localStorage.getItem("day_" + day + "_data")) || {}; } catch (e) {}
        var q = window.diaryCleanQuestion(d.cq);
        if (!q) return null;
        return { q: q, by: (d.cqBy === "husband" || d.cqBy === "wife") ? d.cqBy : "" };
    };

    /* ── 바꾼 질문 ──────────────────────────────────────────────
       그 쪽에 sq(바꾼 질문 번호 · swapDB) · sqBy(바꾼 사람)가 남고 짝꿍 폰에도 같이 간다. 번호로 두는 건
       {babyName} 을 그때그때 이름으로 바꿔 넣기 위해서다. */
    window.diarySwapOf = function (day) {
        day = parseInt(day, 10) || 0;
        if (day < 1) return null;
        var d = {}; try { d = JSON.parse(localStorage.getItem("day_" + day + "_data")) || {}; } catch (e) {}
        var id = parseInt(d.sq, 10) || 0;
        if (!id) return null;
        for (var i = 0; i < swapDB.length; i++) if (swapDB[i].id === id) return swapDB[i];
        return null;
    };

    window.diaryQuestion = function (day) {
        var list = questionDB;
        if (!list || !list.length) return "";
        day = Math.max(1, parseInt(day, 10) || 1);
        var cq = window.diaryCustomOf(day);
        if (cq) return cq.q;
        var sw = window.diarySwapOf(day);
        var sp = sw ? "" : window.diarySpecialOf(day);
        var it = sw ? sw : (sp ? { question: specialText(sp) } : list[(day - 1) % list.length]);
        if (!it) return "";
        var q = (!sw && !sp && altOn(day, it)) ? it.alt                 // 빌드 313 — 지나간 일을 앞날처럼 묻지 않는다
              : (!sw && !sp && preOn(day, it)) ? it.pre                      // 빌드 328 — 아직 안 겪었을 일을 겪은 일처럼 묻지 않는다
              : it.question;
        var named = rawName() !== "우리 아기";
        return String(q)
            // 이름을 아직 안 정했으면 "아기 이름(우리 아기)을" 이 된다 → 괄호째 뺀다
            .replace(/\(\{babyName\}\)/g, named ? "(" + rawName() + ")" : "")
            .replace(/\{babyName\}(이가|이라|가|은|는|을|를|과|와|라|아|야|의)?/g, function (m, j) {
                return j ? window.babyCall(SOFT[j] || j) : rawName();
            })
            .replace(/\{day\}/g, String(day));
    };

    /* 같은 질문을 다시 만나는 날인가 (101일째 = 1일째 질문) */
    window.diaryEchoDay = function (day) {
        var n = questionDB.length;
        day = parseInt(day, 10) || 0;
        if (day <= n) return 0;
        // 특별한 날의 질문은 다시 만나는 질문이 아니다 — 이 쪽이든 그때 쪽이든
        if (window.diarySpecialOf(day) || window.diarySpecialOf(day - n)) return 0;
        // 엄마 · 아빠가 고른 질문도 그렇다 — 그 쪽은 100개 차례의 질문이 아니었다
        if (window.diaryCustomOf(day) || window.diaryCustomOf(day - n)) return 0;
        // 바꾼 질문도 그렇다
        if (window.diarySwapOf(day) || window.diarySwapOf(day - n)) return 0;
        // 지나간 일로 바꿔 묻는 질문(빌드 313)이 한쪽만 바뀌었으면 같은 질문이 아니다
        var it = questionDB[(day - 1) % n];
        if (it && it.alt && altOn(day, it) !== altOn(day - n, it)) return 0;
        if (it && it.pre && preOn(day, it) !== preOn(day - n, it)) return 0;
        return day - n;
    };

    /* ── 특별한 날의 질문 ──────────────────────────────────────────────
       열 달의 문답은 주수마다 그 주에 맞는 걸 묻는다. 우리의 문답은 100개를 차례로 돌기만 해서,
       백일에도 돌에도 '오늘 고생한 서로에게…' 를 물었다. 아기가 자라는 날엔 그날에 맞는 질문을 묻는다.
       · 날짜는 기념일(anniversaries.js)과 같은 셈 — 백일 = 태어난 날 + 99일, 개월 · 생일은 만으로.
       · 그날 '아직 아무도 답하지 않은 새 쪽' 에만 들어간다. 쓰고 있던 질문을 바꾸지 않는다.
       · 누가 먼저 답하면 그 쪽에 sp(날 이름)가 남고 짝꿍 폰에도 같이 간다(qacore.js) — 다음 날 열어도 그 질문 그대로.
         그날 아무도 안 쓰면 다음 날엔 원래 차례의 질문으로 돌아간다.
       · 태어나기 전(임신 단계)에는 묻지 않는다 — 그때는 열 달의 문답이 있다. */
    var SPECIAL = {
        "오십일": "{babyName}의 오십일이에요. 쉰 밤 동안 {babyName}에게 제일 많이 한 말은 뭐였어요?",
        "백일": "오늘은 {babyName}의 백일이에요. 처음 안았던 날과 지금, 제일 달라진 건 뭐예요?",
        "이백일": "이백일이에요. 요즘 {babyName}의 어떤 모습이 제일 사랑스러워요?",
        "삼백일": "삼백일이에요. 지난 삼백 밤 가운데 꼭 기억하고 싶은 밤이 있어요?",
        "오백일": "오백일이에요. {babyName}에게 배운 게 있다면 하나만 꼽아 볼까요?",
        "천일": "천일이에요. 천 밤을 함께 건넌 서로에게, 지금 꼭 하고 싶은 말은요?",
        "첫 번째 생일": "{babyName}의 첫 생일이에요. 1년 전 오늘, 우리는 어떤 마음이었어요?",
        "첫 설날": "{babyName}와 맞는 첫 설이에요. 우리 집 설날이 어떤 풍경이었으면 좋겠어요?",
        "첫 추석": "{babyName}와 맞는 첫 추석이에요. 보름달에 {babyName}를 위해 빌고 싶은 건요?",
        "첫 크리스마스": "{babyName}의 첫 크리스마스예요. {babyName}에게 주고 싶은 선물은요? 물건이 아니어도 좋아요",
        "첫 어린이날": "{babyName}의 첫 어린이날이에요. {babyName}가 어떤 어린이로 자랐으면 좋겠어요?"
    };
    /* 빌드 313 — 달마다 다른 질문. 예전엔 몇 개월이든 '지난 한 달 사이 제일 많이 달라진 건 뭐예요?' 하나였다.
       그 달 아기의 하루에서 나온 걸 묻는다. ⚠️ 견주지 않는다 — '했어요?' 대신 '요즘 뭐예요?' 로 묻는다
       (아직 안 한 아기의 부모가 불안해지지 않게). 12개월은 첫 생일 질문이 대신한다.
       ⚠️ 예전에 '생후 N개월' 이름표로 답한 쪽은 그때 질문 그대로 보여야 한다 — 새 질문은 새 이름표('개월|N')로만 남긴다. */
    var MONTH_Q = {
        1: "{babyName}와 보낸 첫 한 달, 제일 길었던 밤은 언제였어요?",
        2: "요즘 {babyName}가 제일 오래 쳐다보는 건 뭐예요?",
        3: "{babyName}가 내는 소리 중에 제일 좋아하는 소리는요?",
        4: "{babyName}를 웃게 하는 우리만의 방법이 있어요?",
        5: "요즘 {babyName}가 손에 쥐면 안 놓는 건 뭐예요?",
        6: "{babyName}가 태어난 지 반년이에요. 지난 여섯 달, 서로에게 제일 고마웠던 순간은요?",
        7: "{babyName}가 뭘 먹을 때 제일 웃긴 표정이 나와요?",
        8: "{babyName}는 처음 보는 사람 앞에서 어떤 얼굴을 해요?",
        9: "요즘 {babyName}가 집에서 제일 가고 싶어 하는 곳은 어디예요?",
        10: "{babyName}가 우리를 따라 하는 것 중에 제일 귀여운 건 뭐예요?",
        11: "요즘 {babyName}가 손가락으로 제일 많이 가리키는 건 뭐예요?",
        13: "돌이 지나고 {babyName}가 제일 많이 달라진 건 뭐예요?",
        14: "{babyName}가 알아듣는 말 중에 제일 신기했던 말은요?",
        15: "{babyName}가 고집부릴 때, 우리 둘은 어떻게 다르게 달래요?",
        16: "엄마랑 놀 때와 아빠랑 놀 때, {babyName} 얼굴이 어떻게 달라요?",
        17: "{babyName}를 재우는 우리 집만의 방법이 있어요?",
        18: "요즘 {babyName}가 제일 자주 하는 말이나 소리는 뭐예요?",
        19: "{babyName}가 우리 흉내를 낸 것 중에 제일 웃겼던 건요?",
        20: "{babyName}가 '내가 할래' 하는 일이 생겼어요?",
        21: "다른 아이를 만났을 때, {babyName}에게서 처음 본 모습이 있었어요?",
        22: "{babyName}가 기분 좋을 때 꼭 하는 행동이 있어요?",
        23: "두 돌을 앞두고, 지난 2년 중에 다시 가 보고 싶은 하루는 언제예요?"
    };
    var DAY_MS = 86400000;
    function kDate(k) { var p = String(k).split("-"); return (+p[1]) + "월 " + (+p[2]) + "일"; }
    /* 기록이 묻는 질문의 이름표 — 'ms|아이디|날짜|도감 이름' · 'w|말|날짜' */
    function eventOf(label) {
        var p = String(label || "").split("|"), day = /^\d{4}-\d{2}-\d{2}$/;
        if (p[0] === "ms" && p.length >= 4 && day.test(p[2])) return { kind: "ms", id: p[1], date: p[2], title: window.diaryCleanQuestion(p.slice(3).join(" ")) };
        if (p[0] === "w" && p.length >= 3 && day.test(p[p.length - 1])) return { kind: "w", word: window.diaryCleanQuestion(p.slice(1, -1).join(" ")), date: p[p.length - 1] };
        return null;
    }
    function specialText(label) {
        label = String(label || "");
        if (SPECIAL[label]) return SPECIAL[label];
        var m = /^개월\|(\d+)$/.exec(label);
        if (m) return MONTH_Q[+m[1]] || "";
        m = /^생후 (\d+)개월$/.exec(label);
        if (m) return +m[1] === 6
            ? "{babyName}가 태어난 지 반년이에요. 지난 여섯 달, 서로에게 제일 고마웠던 순간은요?"
            : "{babyName}가 생후 " + m[1] + "개월이 됐어요. 지난 한 달 사이 제일 많이 달라진 건 뭐예요?";
        m = /^(\d+)번째 생일$/.exec(label);
        if (m) return "{babyName}의 " + m[1] + "번째 생일이에요. 올해 {babyName}에게 꼭 해 주고 싶은 말은요?";
        var e = eventOf(label);
        // ⚠️ '「옹알이 시작」. 그날' — 꺾쇠 바로 뒤 마침표가 떨어져 보였다 (명조 꺾쇠는 폭이 넓다). 쉼표 한 번으로 잇는다
        if (e && e.kind === "ms" && e.title) return kDate(e.date) + " {babyName}의 「" + e.title + "」, 그날 무슨 생각이 들었어요?";
        if (e && e.kind === "w" && e.word) return "{babyName}가 새로 한 말 「" + e.word + "」, 처음 들었을 때 어땠어요?";
        return "";
    }
    /* 쪽 이름표를 사람이 읽는 이름으로 — 홈 카드 · 문답 화면의 금빛 꼬리, 배냇함 연대기 (qacore spTag · diary.js tagOf) */
    window.diarySpecialName = function (label) {
        var s = String(label || ""), m = /^개월\|(\d+)$/.exec(s);
        if (m) return "생후 " + m[1] + "개월";
        var e = eventOf(s);
        if (e) return e.kind === "ms" ? "처음 해낸 날" : "새로 한 말";
        return s;
    };

    /* ── 기록이 묻는 질문 (빌드 313) ──────────────────────────────────
       도감에 새로 찍힌 첫 순간 · 첫 단어 사전에 새로 담은 말 (요 7일 안). 가까운 것부터, 같은 일은 한 번만 (이름표가 쪽에 남는다).
       ⚠️ 옛날 날짜로 뒤늦게 찍은 도감(석 달 전 뒤집기)은 묻지 않는다 — 한꺼번에 채우면 질문이 쏟아진다.
       ⚠️ 도감 목록(MILESTONE_DATA)은 앱 본체(script.js)에만 있다. 문답 화면(diary.html)에선 본체가 오늘 적어 둔 목록을 쓴다
          (안 그러면 홈 카드와 문답 화면이 같은 새 쪽에 다른 질문을 보인다). */
    var EV_KEY = "tosil_qa_events", EV_DAYS = 7;
    function msList() {
        var l = null;
        try { if (typeof MILESTONE_DATA !== "undefined" && MILESTONE_DATA) l = MILESTONE_DATA; } catch (e) {}
        return l || window.MILESTONE_DATA || [];
    }
    function dayKeyOf(v) {
        if (v == null || v === "") return "";
        var t = String(v).trim(), m = t.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        if (m) return m[1] + "-" + pad2(+m[2]) + "-" + pad2(+m[3]);
        var n = Number(t);
        if (n > 946684800000) { var d = new Date(n); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
        return "";
    }
    function recentEvents() {
        var now = new Date(), today = now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
        var t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        var fresh = function (k) { var p = k.split("-"), t = new Date(+p[0], +p[1] - 1, +p[2]).getTime(); return t <= t0 && t0 - t <= EV_DAYS * DAY_MS; };
        var list = msList(), out = [];
        if (list.length) {
            var ms = [], alt = {};
            try { ms = JSON.parse(localStorage.getItem("tosil_milestones")) || []; } catch (e) {}
            try { alt = JSON.parse(localStorage.getItem("tosil_milestone_dates")) || {}; } catch (e) {}
            (Array.isArray(ms) ? ms : []).forEach(function (a) {
                var id = typeof a === "string" ? a : (a && a.id);
                if (!id) return;
                var k = dayKeyOf(a && a.date) || dayKeyOf(alt && alt[id]);
                if (!k || !fresh(k)) return;
                var m = list.filter(function (x) { return x.id === id; })[0];
                if (!m || !m.title || m.title === "백일" || m.title === "첫돌") return;   // 그날 질문(백일 · 첫 생일)이 따로 있다
                out.push({ k: k, label: "ms|" + id + "|" + k + "|" + String(m.title).replace(/\|/g, " ") });
            });
            try {
                var keep = JSON.stringify({ day: today, ms: out.slice() });
                if (localStorage.getItem(EV_KEY) !== keep) localStorage.setItem(EV_KEY, keep);
            } catch (e) {}
        } else {
            var c = null; try { c = JSON.parse(localStorage.getItem(EV_KEY) || "null"); } catch (e) {}
            if (c && c.day === today && Array.isArray(c.ms)) c.ms.forEach(function (x) { if (x && x.k && x.label) out.push(x); });
        }
        var ws = []; try { ws = JSON.parse(localStorage.getItem("tosil_first_words")) || []; } catch (e) {}
        (Array.isArray(ws) ? ws : []).forEach(function (w) {
            var k = dayKeyOf(w && w.date);
            if (!k || !fresh(k)) return;
            var word = window.diaryCleanQuestion(w.word).replace(/\|/g, " ").trim().slice(0, 20);
            if (word) out.push({ k: k, label: "w|" + word + "|" + k });
        });
        out.sort(function (a, b) { return a.k < b.k ? 1 : a.k > b.k ? -1 : 0; });
        return out.map(function (x) { return x.label; });
    }

    /* ── 지나간 일을 앞날처럼 묻지 않기 (빌드 313) ──────────────────────
       '걷게 되면 …' 을 두 돌에 물었다. until 개월을 넘은 쪽은 alt 로 묻는다.
       ⚠️ 그 쪽에 답한 날로 잰다 — 다섯 달에 답한 쪽을 두 돌에 다시 열어도 그때 질문 그대로 보인다. 안 쓴 쪽은 오늘. */
    function monthsAt(t) {
        var b = localStorage.getItem("tosil_startDate");
        var p = String(b || "").split("-");
        if (p.length < 3) return -1;
        var d = new Date(t);
        if (isNaN(d.getTime())) return -1;
        var m = (d.getFullYear() - +p[0]) * 12 + (d.getMonth() + 1 - +p[1]);
        if (d.getDate() < +p[2]) m--;
        return m;
    }
    function altOn(day, it) {
        if (!it || !it.alt || !(it.until >= 0)) return false;
        var d = {}; try { d = JSON.parse(localStorage.getItem("day_" + day + "_data")) || {}; } catch (e) {}
        var t = Date.parse(d.date || d.wifeAt || d.husbandAt || "");
        return monthsAt(isNaN(t) ? Date.now() : t) > it.until;
    }
    /* ── 아직 안 겪었을 일을 겪은 일처럼 묻지 않기 (빌드 328) ──────────────
       '첫 신발을 샀을 때 어땠어요?' 를 넉 달 아기 부모에게 물었다. from 개월 전인 쪽은 pre 로 묻는다.
       잰 날은 altOn 과 같다 (답한 날 · 안 쓴 쪽은 오늘). 생일을 모르면 원래 질문.
       ⚠️ 이 판 전에 이미 답한 쪽은 그때 질문 그대로 — 답만 남고 질문이 바뀌면 안 된다 */
    var PRE_SINCE = Date.UTC(2026, 11, 28, 15, 0, 0);      // 2026-12-29 0시 (한국)
    function preOn(day, it) {
        if (!it || !it.pre || !(it.from >= 0)) return false;
        var d = {}; try { d = JSON.parse(localStorage.getItem("day_" + day + "_data")) || {}; } catch (e) {}
        var t = Date.parse(d.date || d.wifeAt || d.husbandAt || "");
        if (!isNaN(t) && t < PRE_SINCE) return false;
        var m = monthsAt(isNaN(t) ? Date.now() : t);
        return m >= 0 && m < it.from;
    }
    // 같은 날 둘이 겹치면 (예: 첫 생일 = 생후 12개월은 이미 빠짐, 백일과 생후 3개월) 앞의 것
    var RANK = ["첫 번째 생일", "백일", "천일", "오백일", "첫 크리스마스", "첫 어린이날", "첫 설날", "첫 추석", "이백일", "삼백일", "오십일"];
    function rank(l) { var i = RANK.indexOf(l); return i > -1 ? i : (/번째 생일$/.test(l) ? 0 : 50); }
    function pad2(n) { return (n < 10 ? "0" : "") + n; }
    window.diarySpecialToday = function () {
        try {
            var st = localStorage.getItem("tosil_stage");
            if (st && st !== "born") return "";
            if (typeof window.anniversariesOn !== "function") return "";
            var t = new Date(), key = t.getFullYear() + "-" + pad2(t.getMonth() + 1) + "-" + pad2(t.getDate());
            var labels = (window.anniversariesOn(key) || []).map(function (a) { return a && a.label; })
                .filter(function (l) { return !!specialText(l); });
            labels.sort(function (a, b) { return rank(a) - rank(b); });
            var top = labels[0] || "";
            var mm = /^생후 (\d+)개월$/.exec(top);
            if (mm && MONTH_Q[+mm[1]]) top = "개월|" + (+mm[1]);     // 빌드 313 — 달마다 다른 질문 (새 이름표)
            return top;
        } catch (e) { return ""; }
    };
    /* 새 쪽에 들어갈 수 있는 질문 — 그날의 날짜 질문, 그다음 요 며칠 사이 기록이 묻는 질문 (가까운 것부터) */
    var candMemo = null;
    window.diarySpecialCands = function () {
        if (candMemo) return candMemo.slice();
        var out = [];
        try {
            var st = localStorage.getItem("tosil_stage");
            if (!st || st === "born") {
                var top = window.diarySpecialToday();
                if (top) out.push(top);
                out = out.concat(recentEvents());
            }
        } catch (e) {}
        candMemo = out; setTimeout(function () { candMemo = null; }, 0);
        return out.slice();
    };
    var memo = null;
    function pages() {      // 아직 아무도 답하지 않은 첫 쪽 + 이미 쓴 특별한 날 이름들 (이번 차례 동안만 기억)
        if (memo) return memo;
        var last = 0, used = {}, asked = {};
        for (var i = 1; i <= 2000; i++) {
            var raw = null; try { raw = localStorage.getItem("day_" + i + "_data"); } catch (e) {}
            if (!raw) continue;
            try { var d = JSON.parse(raw) || {}; if (d.husbandAns || d.wifeAns) last = i; if (d.sp) used[d.sp] = i; if (d.cq || d.sq) asked[i] = 1; } catch (e) {}
        }
        // 고른 질문이 먼저 들어가 있는 쪽은 건너뛴다 — 그날의 질문은 그다음 새 쪽에 들어간다
        var fresh = last + 1; while (asked[fresh]) fresh++;
        memo = { fresh: fresh, used: used }; setTimeout(function () { memo = null; }, 0);
        return memo;
    }
    /* 이 쪽이 특별한 날의 질문이면 그 날 이름('백일' · '생후 7개월' …), 아니면 '' */
    window.diarySpecialOf = function (day) {
        day = parseInt(day, 10) || 0;
        if (day < 1) return "";
        var d = {}; try { d = JSON.parse(localStorage.getItem("day_" + day + "_data")) || {}; } catch (e) {}
        if (d.cq) return "";                                   // 고른 질문이 들어간 쪽
        if (d.sq) return "";                                   // 바꾼 질문이 들어간 쪽
        if (d.sp) return specialText(d.sp) ? d.sp : "";
        if (d.husbandAns || d.wifeAns) return "";
        var pg = pages();
        if (day !== pg.fresh) return "";
        // ⚠️ 백일 질문에 답하고 나면 그다음 새 쪽도 '새 쪽' 이라 또 백일 질문이 됐다. 같은 이름표는 한 번만 —
        //    그날 질문을 쓴 뒤의 새 쪽엔 요 며칠 사이 기록이 묻는 질문이 온다 (빌드 313)
        var c = window.diarySpecialCands();
        for (var i = 0; i < c.length; i++) if (!pg.used[c[i]]) return c[i];
        return "";
    };
})();