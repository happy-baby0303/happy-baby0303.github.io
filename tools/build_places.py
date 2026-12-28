"""
나들이 — 로봇이 모은 공식 자료를 앱 자료로 (tools/build_places.py)

왜: 나들이 장소가 손으로 고른 139곳뿐이라 지역을 고르면 갈 곳이 몇 군데 없었다 (대전 4 · 광주 4 · 경상도 전체 6).
    나들이 장소 모으기 로봇(collect_places.py)이 한국관광공사 무장애 여행 정보에서
    유모차 대여 · 수유실 · 유아용 의자 같은 영유아가족 칸이 찬 곳을 매일 모은다 (robot-data 가지 kto_places.json).
    그걸 앱이 바로 쓰는 모양으로 바꾼다.

    python tools/build_places.py <kto_places.json> <places.json> <places_kto.json> <places_kto 폴더> [nursing_kto.json]

내는 것
  places_kto.json            목록 — 카드에 필요한 것만 (이름 · 지역 · 좌표 · 전화 · 운영시간 한 줄 · 편의 태그 · 한 줄 요약)
  places_kto/<지역>.json      자세히 — 장소 창을 열 때 그 지역 것만 받는다 (공사 소개 글 · 이용시간 · 쉬는 날 · 요금 · 주차 · 편의 원문)
  nursing_kto.json           수유실 지도 — 수유실이 있다고 적힌 곳 (빌드 325 · 2023년 공공데이터의 같은 곳을 이 줄로 바꿔 보인다)

지키는 것
  · 손으로 고른 곳(places.json)과 같은 곳은 뺀다 (공사 번호가 같거나, 이름이 닮고 1km 안)
  · 아기 편의 칸은 '있다' 고 적힌 것만 (probe_with.verdict) — '없음 · 불가' 는 안 붙인다
  · 공사 소개 글(overview)은 고치지 않는다 (줄이지도 않는다) — 자세히 파일에 그대로 두고 화면에서 접어 보인다
  · 우리가 지어 붙이는 말은 공사 칸에서 바로 나온 사실뿐 (수유실 · 유모차 대여 · 주차 가능 · 무료 · 체험 연령)
  · 추모 · 형무소 · 성지 · 생가 · 고택 같은 곳은 아기랑 나들이 갈 곳이 아니라서 뺀다
  · 결과가 지금 파일보다 30% 넘게 줄면 쓰지 않는다 (로봇 자료가 깨졌을 수 있다)
"""
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe_with import core, verdict  # noqa: E402

# 주소 첫 낱말 → 앱의 지역 (script.js 의 region 값)
SIDO = [
    ("서울", "seoul"), ("인천", "incheon"), ("경기", "gyeonggi"),
    ("부산", "busan"), ("대구", "daegu"), ("울산", "ulsan"), ("경상", "gyeongsang"), ("경북", "gyeongsang"), ("경남", "gyeongsang"),
    ("대전", "daejeon"), ("세종", "chungcheong"), ("충청", "chungcheong"), ("충북", "chungcheong"), ("충남", "chungcheong"),
    ("광주", "gwangju"), ("전라", "jeolla"), ("전북", "jeolla"), ("전남", "jeolla"),
    ("강원", "gangwon"), ("제주", "jeju"),
]
METRO_NAME = {"incheon": "인천", "busan": "부산", "daegu": "대구", "ulsan": "울산", "gwangju": "광주", "daejeon": "대전"}

# 아기랑 나들이 갈 곳이 아닌 곳 (추모 · 형무소 · 성지 · 생가 · 고택 · 재실)
NOT_OUTING = re.compile(r"형무소|교도소|포로수용소|추념|추모|위령|학살|순국|의거|순교|성지(?!.{0,3}국악)|생가|고택|재실|사당|묘역|묘소|납골|장례|"
                        r"(동상|선생상|흉상|좌상|기념비|기념탑|공적비|송덕비|비석)$|반려동물|애견|반려견|펫\s*(파크|놀이터)|"
                        r"컨벤션|역\s*[동서남북]?광장|[456]\s*[·.]\s*(3|18|25)|궁\s+\S+문$|동상(\)|$)")
# 문 닫은 곳
CLOSED = re.compile(r"폐관|폐장|운영\s*(을\s*)?(중단|종료)|장기\s*휴관|휴관\s*중|임시\s*휴관|리모델링|공사\s*중")

PHONE = re.compile(r"(?<!\d)((?:02|0[3-6][1-5]|070|010)[-\s)]?\d{3,4}-\d{4}|1[5-9]\d{2}-\d{4})(?!\d)")


def clean(s):
    s = unicodedata.normalize("NFKC", str(s or ""))      # '1８:30' 같은 전각 숫자
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
    return re.sub(r"[ \t]+", " ", s).strip()


def one_line(s):
    """줄 · 목록 표시를 ' · ' 로 — 화면 한 줄용. 글자는 그대로 둔다"""
    s = clean(s)
    s = re.sub(r"\s*\n\s*", " · ", s)
    s = re.sub(r"\]\s*-\s*", "] ", s)                  # '[3월~4월]- 평일' 의 목록 표시
    s = re.sub(r"(^|\s)-\s*", r"\1", s)               # '- 평일 10:00' 의 목록 표시
    s = re.sub(r"(\d)\s*-\s*(?=[가-힣\[])", r"\1 · ", s)   # '17:30- 주말' 처럼 붙어 온 목록
    s = re.sub(r"\)\s*-\s*(?=[\d가-힣\[])", ") · ", s)          # '(입장 마감 18:30)- 11월~2월
    s = re.sub(r"\s*·\s*(·\s*)+", " · ", s)
    return s.strip(" ·")


GWANGJU_GU = ("동구", "서구", "남구", "북구", "광산구")


def region_of(addr):
    a = str(addr or "").strip()
    parts = a.split()
    # 2026 전남광주통합특별시 — 옛 광주광역시 다섯 구는 앱의 '광주' (전라 칩 줄의 광주) 로, 나머지는 전라로
    if parts and parts[0].startswith("전남광주"):
        return "gwangju" if len(parts) > 1 and parts[1] in GWANGJU_GU else "jeolla"
    for k, v in SIDO:
        if a.startswith(k):
            return v
    return ""


def loc_of(addr, region):
    """'경기도 수원시 팔달구 …' → 수원 · '서울특별시 광진구' → 광진 · '대전광역시 서구' → 대전 서구"""
    parts = str(addr or "").split()
    if len(parts) < 2:
        return METRO_NAME.get(region, "")
    if region == "chungcheong" and parts[0].startswith("세종"):
        return "세종"
    if region == "gwangju" and parts[0].startswith("전남광주"):          # 2026 통합 — 광주 다섯 구
        return "광주 " + (parts[1][:-1] if len(parts[1]) > 2 else parts[1])
    w = parts[1]
    if len(w) > 2 and w[-1] in "시군구":
        w = w[:-1]
    if region in METRO_NAME and len(w) <= 2:
        return METRO_NAME[region] + " " + w
    return w


def first(i, *names):
    for n in names:
        v = clean(i.get(n))
        if v:
            return v
    return ""


WEEK = "월화수목금토일"


def rest_short(rest):
    """쉬는 날 칸 → 운영시간 한 줄에 붙일 말 (openhours.js 가 읽는 꼴). 모르면 '' """
    r = clean(rest)
    if not r:
        return ""
    if re.search(r"연중\s*무휴|휴무\s*없음|휴관\s*없음|없음$", r):
        return "연중무휴"
    body = re.split(r"\(|※|단,", r)[0]              # '(단, 공휴일이면 다음 날)' 같은 덧붙임은 앞에서 자른다
    days = []
    for m in re.finditer(r"매주\s*((?:[월화수목금토일](?:요일)?\s*[,·/및]?\s*)+)", body):
        for ch in re.findall(r"[월화수목금토일]", m.group(1).replace("요일", "")):   # '월요일' 의 '일' 을 일요일로 읽지 않게
            if ch not in days:
                days.append(ch)
    if days:
        days.sort(key=WEEK.index)
        return ("요일, ".join(days)) + "요일 휴관"
    # 요일 말 없이 명절 · 1월 1일만 쉰다 → 그 밖의 날은 연다
    if re.search(r"(설|추석|명절|1월\s*1일|신정|공휴일|당일|연휴)", r) and not re.search(r"요일|격주|둘째|셋째|넷째|마지막|첫째|홈페이지|참조|확인|시즌|동절기|하절기", r):
        return "매일 · " + one_line(r) + " 휴관"
    return ""


SEASON = re.compile(r"(\d{1,2})~(\d{1,2})월\s*(\d{1,2}):(\d{2})\s*~\s*(\d{1,2}):(\d{2})")


def season_norm(s):
    """철마다 다른 시각을 openhours.js 가 읽는 꼴('3~10월 09:00~18:00')로.
       '3월~10월' → '3~10월' · '하절기(3~10월)' · '[6월~8월]' 의 괄호를 뗀다 · '1~2월/11~12월 09:00~17:00' 은 철마다 따로"""
    s = re.sub(r"(\d{1,2})\s*월\s*~\s*(\d{1,2})\s*월", r"\1~\2월", s)
    for _ in range(2):
        s = re.sub(r"[\[(]\s*([^\[\]()]*?\d{1,2}~\d{1,2}월[^\[\]()]*?)\s*[\])]", r" \1 ", s)
    s = re.sub(r"(\d{1,2}~\d{1,2}월)\s*/\s*(\d{1,2}~\d{1,2}월)\s*(\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2})", r"\1 \3 · \2 \3", s)
    return re.sub(r"\s{2,}", " ", s).strip()


def season_mark(s):
    """열두 달을 다 못 덮으면 '(계절마다 달라요)' — 그 말이 있으면 openhours.js 가 '지금 여는지' 를 안 붙인다
       (철을 잘못 골라 12월에 여름 시각을 말하느니 안 말한다).
       '11~2월은 17:00까지' · '11~2월은 1시간 일찍 닫아요' 는 openhours.js 가 읽는다 — 그대로 둔다"""
    found = SEASON.findall(s)
    if found:
        months = set()
        for a, b2, *_ in found:
            m, b2 = int(a), int(b2)
            for _ in range(12):
                months.add(m)
                if m == b2:
                    break
                m = m % 12 + 1
        return s if len(months) >= 12 else s + " (계절마다 달라요)"
    if re.search(r"\d{1,2}~\d{1,2}월|하절기|동절기|성수기|비수기", s) and re.search(r"\d{1,2}:\d{2}", s) and \
            not re.search(r"\d{1,2}~\d{1,2}월\s*(?:은|엔|에는)?\s*(?:\d{1,2}:\d{2}(?!\s*~)|\d+\s*시간\s*일찍)", s):
        return s + " (계절마다 달라요)"
    return s


def time_short(t):
    """이용시간 칸 → 한 줄. '※ 자세한 사항은 …' 같은 덧붙임은 뗀다 (자세히 칸에는 원문 그대로).
       너무 길면 ' · ' 마디에서 끊는다 — 글자 중간('16:3')에서 자르지 않는다"""
    s = one_line(re.split(r"※", clean(t))[0])
    s = re.sub(r"(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})", r"\1~\2", s)   # '10:00-17:00' → openhours.js 가 읽는 '~'
    s = season_norm(s)
    if len(s) > 110:
        cut = s.rfind(" · ", 0, 110)
        s = (s[:cut] if cut > 20 else s[:110].rsplit(" ", 1)[0]) + " …"
    return season_mark(s)


MONTHS = re.compile(r"(\d{1,2})\s*개월\s*(?:이상|부터)")
YEARS = re.compile(r"(?:만\s*)?(\d{1,2})\s*세\s*(?:이상|부터)")


def min_months(age):
    a = clean(age)
    if not a:
        return None
    m = MONTHS.search(a)
    if m:
        return int(m.group(1))
    y = YEARS.search(a)
    if y:
        return int(y.group(1)) * 12
    return None


def kind_word(title, kind):
    """카드의 종류 말 (outingsmart.js catOf 가 공식 자료는 이 말을 이름보다 먼저 본다). 이름에 분명한 말이 있으면 그걸로.
       ⚠️ 로봇의 갈래(박물관·과학관 · 테마파크·놀이 …)는 넓다 — 남산서울타워 · 출렁다리 · 경복궁이 '놀이' · '박물관' 이었다"""
    t = title
    if re.search(r"아쿠아리움|아쿠아플라넷|수족관|씨라이프", t):
        return "아쿠아리움"
    if re.search(r"워터파크|아쿠아나|아쿠아필드|오션플레이|오션월드|캐니언|물놀이|워터|스파", t):
        return "워터파크"
    if re.search(r"동물원|동물농장|목장|생태원|곤충|나비|버드|사파리|알파카", t):
        return "동물원"
    if re.search(r"도서관", t) and not re.search(r"장난감", t):
        return "도서관"
    if re.search(r"키즈|장난감|놀이|테마파크|랜드|썰매|어린이\s*(회관|세상|공원|체험|비전|문화|꿈|상상)|꿈누리|상상나라", t):
        return "놀이"
    if re.search(r"과학|천문대|천문과학|천문관|우주|항공", t):
        return "과학관"
    if re.search(r"미술관|갤러리|아트센터", t):
        return "미술관"
    if re.search(r"박물관|기념관|전시관|체험관|역사관|생태관|학습관|자료관|문화관", t):
        return "박물관"
    if re.search(r"수목원|식물원", t):
        return "수목원"
    if re.search(r"공원|숲|정원|가든|습지|늪|호수", t):
        return "공원"
    if re.search(r"(?<!고)궁$|궁궐|[가-힣]궁\b|(?<!강)릉(?!별)|산성|읍성", t):   # '강릉' · '무릉별유천지' 는 왕릉이 아니다
        return "고궁"
    # ⚠️ 로봇 갈래 '박물관·과학관' 에는 종묘 · 민속촌 · 루지 · 절 · 성문도 들어 있다 — 이름에 박물관 말이 없으면 '명소'
    if kind == "수목원·공원":
        return "공원"
    if kind == "도서관":
        return "도서관"
    if kind in ("테마파크·놀이", "박물관·과학관"):
        return "명소"
    return "문화공간"


IN_T = re.compile(r"박물관|미술관|과학관|도서관|아쿠아리움|아쿠아플라넷|수족관|기념관|전시관|체험관|역사관|생태관|학습관|자료관|문화관|"
                  r"회관|센터|키즈카페|장난감|실내")
OUT_T = re.compile(r"공원|수목원|식물원|숲|정원|가든|목장|사파리|궁$|궁궐|(?<!강)릉(?!별)|산성|읍성|성곽|길$|섬$|해변|해수욕|호수|습지|늪|다리|교$|교\(|"
                   r"타워|탑$|분수|광장|마을|폭포|계곡|스카이워크|케이블카|레일바이크|출렁|등대|전망대|유적")


def indoor_of(title, word):
    """실내 · 실외를 분명히 알 때만 (outingsmart.js indoorOf 가 p.indoor 를 먼저 본다 — 비 오는 날 추천)"""
    if word == "놀이":                                   # 테마파크는 밖 · 어린이 회관은 안 — 이름에 안이라는 말이 있을 때만
        return True if IN_T.search(title) else None
    if word in ("공원", "수목원", "고궁", "동물원") and not re.search(r"곤충|생태관|박물관|체험관", title):
        return False
    if OUT_T.search(title) and not IN_T.search(title):
        return False
    if word in ("박물관", "미술관", "과학관", "도서관", "아쿠아리움") or IN_T.search(title):
        return True
    return None


def score(v, w):
    t = v["t"]
    s = 0
    if re.search(r"어린이|키즈|유아|아이|꿈|놀이|상상", t):
        s += 5
    s += {"테마파크·놀이": 4, "수목원·공원": 2, "도서관": 2, "박물관·과학관": 1}.get(v.get("k"), 0)
    if re.search(r"과학|아쿠아|동물|생태|곤충|자연사|천문|우주|공룡", t):
        s += 3
    s += 2 * bool(w.get("nursing")) + bool(w.get("stroller")) + bool(w.get("chair")) + bool(w.get("diaper"))
    return s


def amenities(v):
    """있다고 적힌 칸만 · 'etc' 는 기저귀 교환대 얘기면 따로 꺼낸다"""
    raw = {k: clean(x) for k, x in (v.get("w") or {}).items() if verdict(clean(x)).startswith("yes")}
    i = v.get("i") or {}
    car = first(i, "chkbabycarriage", "chkbabycarriageculture")
    if not raw.get("stroller") and car and verdict(car) == "yes" and not re.search(r"불가|없음|반입", car):
        raw["stroller"] = car
    nursing = raw.get("nursing", "")
    if nursing and not re.search(r"수유", nursing) and re.search(r"기저귀", nursing):   # '수유실' 칸에 기저귀 교환대 얘기만
        raw["etc"] = (nursing + "\n" + raw.get("etc", "")).strip()
        raw.pop("nursing")
    flags = {}
    if raw.get("nursing"):
        flags["nursing"] = True
    if raw.get("stroller") and re.search(r"대여|빌|렌탈|가능|무료|유료|\d\s*대", raw["stroller"]):
        flags["stroller"] = True
    if raw.get("chair"):
        flags["chair"] = True
    allt = " ".join(raw.values())
    if re.search(r"기저귀\s*(교환대|갈이|교환)", allt) and not re.search(r"기저귀[^.\n]{0,12}(없음|미설치|불가)", allt):
        flags["diaper"] = True
    return raw, flags


def build(robot, ours, old_count=0):
    items = robot.get("items") or {}
    at = str(max((v.get("iat") or "") for v in items.values()) or "")[:7]
    taken_ids = {str((p.get("kto") or {}).get("id") or "") for p in ours}
    ours_pts = [(core(p.get("title", "")), p.get("lat"), p.get("lng")) for p in ours if p.get("lat") and p.get("lng")]

    def near_ours(v):
        a = core(v.get("t", ""))
        for b, la, lo in ours_pts:
            if abs(la - v["la"]) > 0.012 or abs(lo - v["lo"]) > 0.015:
                continue
            if a and b and (a == b or (len(a) >= 3 and a in b) or (len(b) >= 3 and b in a)):
                return True
        return False

    out, detail, seen = [], {}, set()
    for cid, v in items.items():
        if not v.get("i") or not v.get("la") or not v.get("lo"):
            continue
        raw, flags = amenities(v)
        if not flags:
            continue
        title = clean(v.get("t"))
        if not title or NOT_OUTING.search(title) or cid in taken_ids or near_ours(v):
            continue
        i = v["i"]
        ut, rd = first(i, "usetime", "usetimeculture", "usetimeleports"), first(i, "restdate", "restdateculture", "restdateleports")
        if CLOSED.search(title + " " + ut + " " + rd):
            continue
        region = region_of(v.get("a"))
        if not region:
            continue
        key = (core(title), round(v["la"], 3), round(v["lo"], 3))
        if key in seen:
            continue
        seen.add(key)

        fee, park = first(i, "usefee", "usefeeleports"), first(i, "parking", "parkingculture", "parkingleports")
        age = first(i, "expagerange")
        cm = v.get("cm") or {}
        tel = ""
        for src in (cm.get("tel"), i.get("infocenter"), i.get("infocenterculture"), i.get("infocenterleports")):
            m = PHONE.search(clean(src))
            if m:
                tel = m.group(1).replace(")", "-").replace(" ", "-")
                break
        home = ""
        hm = re.search(r"https?://[^\s\"'<>]+", str(cm.get("home") or ""))
        if hm:
            home = hm.group(0).rstrip(".,)")

        tags = []
        if flags.get("nursing"):
            tags.append({"t": "수유실"})
        if flags.get("stroller"):
            tags.append({"t": "유모차 대여"})
        if flags.get("diaper"):
            tags.append({"t": "기저귀 교환대"})
        if flags.get("chair"):
            tags.append({"t": "아기 의자"})
        if re.match(r"\s*무료", fee) and not re.search(r"유료\s*(입장|관람)", fee):
            tags.append({"t": "무료"})
        if park and re.match(r"\s*(가능|있음|무료|유료|\d)", park) and not re.search(r"불가", park):
            tags.append({"t": "주차 가능"})

        names = [x["t"] for x in tags if x["t"] in ("수유실", "유모차 대여", "기저귀 교환대", "아기 의자")]
        word = kind_word(title, v.get("k"))
        dt = time_short(ut)
        rs = rest_short(rd)
        if dt and rs:
            dt = dt + " · " + rs
        p = {
            "src": "kto", "id": str(cid), "isEvent": False,
            "title": title, "region": region, "locText": loc_of(v.get("a"), region),
            "addr": clean(v.get("a")), "lat": round(float(v["la"]), 6), "lng": round(float(v["lo"]), 6),
            "desc": word, "tags": tags, "ageNote": " · ".join(names),
            "query": title, "s": score(v, flags),
        }
        if tel:
            p["tel"] = tel
        if dt:
            p["datetime"] = dt
        mm = min_months(age)
        if mm:
            p["minMonths"] = mm
        ind = indoor_of(title, word)
        if ind is not None:
            p["indoor"] = ind
        out.append(p)
        detail.setdefault(region, {})[str(cid)] = {
            "ov": clean(cm.get("ov")), "time": clean(ut), "rest": clean(rd), "fee": clean(fee), "park": clean(park),
            "age": clean(age), "home": home, "w": {k: raw[k] for k in ("stroller", "nursing", "chair", "etc") if raw.get(k)}, "at": at,
        }

    out.sort(key=lambda p: (-p["s"], p["title"]))
    for p in out:
        p.pop("s")
    if old_count and len(out) < old_count * 0.7:
        raise SystemExit("자료가 %d곳 → %d곳으로 30%% 넘게 줄었다 — 쓰지 않는다" % (old_count, len(out)))
    return out, detail, at


def km(a, b, c, d):
    import math
    r, p = 6371.0, math.pi / 180
    x = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def build_nursing(robot, old):
    """수유실 지도 — 관광공사 무장애 여행 정보에 수유실이 '있다' 고 적힌 곳 (손으로 고른 곳과 겹쳐도 넣는다 · 지도는 따로다).
       2023년 공공데이터(nursing.json)에서 같은 곳(500m 안 · 이름이 닮음)을 찾아 'same' 에 적는다 — 앱이 그 옛 줄을 이 줄로 바꿔 보인다.
       ⚠️ '수유실' 칸 글은 고치지 않는다 (줄만 · 화면에서)"""
    import difflib
    items = robot.get("items") or {}
    at = str(max((v.get("iat") or "") for v in items.values()) or "")[:7]
    out, seen = [], set()
    for cid, v in items.items():
        if not v.get("i") or not v.get("la") or not v.get("lo"):
            continue
        raw, flags = amenities(v)
        if not flags.get("nursing"):
            continue
        title = clean(v.get("t"))
        i = v["i"]
        ut, rd = first(i, "usetime", "usetimeculture", "usetimeleports"), first(i, "restdate", "restdateculture", "restdateleports")
        if not title or NOT_OUTING.search(title) or CLOSED.search(title + " " + ut + " " + rd):
            continue
        key = (core(title), round(v["la"], 3), round(v["lo"], 3))
        if key in seen:
            continue
        seen.add(key)
        cm = v.get("cm") or {}
        tel = ""
        for src in (cm.get("tel"), i.get("infocenter"), i.get("infocenterculture"), i.get("infocenterleports")):
            m = PHONE.search(clean(src))
            if m:
                tel = m.group(1).replace(")", "-").replace(" ", "-")
                break
        dt, rs = time_short(ut), rest_short(rd)
        a = core(title)
        same = []
        for o in old:
            try:
                ola, olo = float(o.get("lat")), float(o.get("lng"))
            except (TypeError, ValueError):
                continue
            if abs(ola - v["la"]) > 0.006 or abs(olo - v["lo"]) > 0.008 or km(v["la"], v["lo"], ola, olo) > 0.5:
                continue
            b = core(o.get("title", ""))
            if difflib.SequenceMatcher(None, a, b).ratio() >= 0.6 or (len(a) >= 2 and a in b) or (len(b) >= 2 and b in a):
                same.append("%s|%.3f,%.3f" % (o.get("title", ""), ola, olo))   # 이름이 같은 다른 곳을 지우지 않게 자리까지
        p = {"src": "kto", "id": str(cid), "title": title, "lat": round(float(v["la"]), 6), "lng": round(float(v["lo"]), 6),
             "review": clean(v.get("a")), "kind": kind_word(title, v.get("k")), "nursing": raw.get("nursing", ""), "at": at}
        if dt:
            p["datetime"] = dt + (" · " + rs if rs else "")
        if tel:
            p["tel"] = tel
        if raw.get("stroller"):
            p["stroller"] = raw["stroller"]
        if raw.get("etc"):
            p["etc"] = raw["etc"]
        if same:
            p["same"] = sorted(set(same))
        out.append(p)
    out.sort(key=lambda p: p["title"])
    return out


def main():
    src, ours_path, out_path, out_dir = sys.argv[1:5]
    nursing_out = sys.argv[5] if len(sys.argv) > 5 else ""
    robot = json.load(open(src, encoding="utf-8"))
    ours = [p for p in json.load(open(ours_path, encoding="utf-8")) if not p.get("isEvent")]
    old = 0
    if os.path.exists(out_path):
        try:
            old = len(json.load(open(out_path, encoding="utf-8")))
        except Exception:
            old = 0
    out, detail, at = build(robot, ours, old)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.makedirs(out_dir, exist_ok=True)
    for region, d in detail.items():
        with open(os.path.join(out_dir, region + ".json"), "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    by = {}
    for p in out:
        by[p["region"]] = by.get(p["region"], 0) + 1
    print("공식 자료 %d곳 (%s) · %s" % (len(out), at, " ".join("%s %d" % kv for kv in sorted(by.items(), key=lambda x: -x[1]))))
    # 수유실 지도 — nursing.json(2023)이 places.json 옆에 있다
    if nursing_out:
        old_path = os.path.join(os.path.dirname(os.path.abspath(ours_path)), "nursing.json")
        old_n = json.load(open(old_path, encoding="utf-8")) if os.path.exists(old_path) else []
        prev = 0
        if os.path.exists(nursing_out):
            try:
                prev = len(json.load(open(nursing_out, encoding="utf-8")))
            except Exception:
                prev = 0
        nur = build_nursing(robot, old_n)
        if prev and len(nur) < prev * 0.7:
            raise SystemExit("수유실이 %d곳 → %d곳으로 30%% 넘게 줄었다 — 쓰지 않는다" % (prev, len(nur)))
        with open(nursing_out, "w", encoding="utf-8") as f:
            json.dump(nur, f, ensure_ascii=False, separators=(",", ":"))
        print("수유실 %d곳 (2023년 자료와 같은 곳 %d)" % (len(nur), sum(1 for p in nur if p.get("same"))))


if __name__ == "__main__":
    main()
