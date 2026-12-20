"""
나들이 장소 시험 수집 — 앱은 건드리지 않는다 (.github/workflows/place_probe.yml 이 돌린다)

왜: 나들이 장소(places.json)가 120곳뿐이라 지역을 고르면 갈 곳이 몇 군데 없다.
    한국관광공사 국문 관광정보(KorService2 — 주말 행사 로봇과 같은 서비스 · 같은 키)로
    '아기랑 갈 만한 곳' 이 지역마다 몇 곳이나 나오는지 먼저 센다.

무엇을:
  1) areaBasedList2 — 관광지(12) · 문화시설(14) · 레포츠(28) · 쇼핑(38) 전국 목록
  2) 이름 · 분류로 후보를 고른다 (박물관 · 과학관 · 수목원 · 공원 · 백화점 · 키즈 …)
  3) 권역마다 고르게 표본을 뽑아 detailIntro2(유모차 대여 · 체험 가능 연령 · 쉬는 날)와
     detailInfo2(이용 가능 시설 — 수유실 · 유아휴게실)를 받아, 공식 자료에 아기 편의가 적힌 비율을 본다
  4) 수유실 공공데이터(nursing.json, 2023)와 120m 안에 겹치는 곳도 센다 (호출 없음)

결과는 out/ 폴더(report.md · probe.json)에만 쓰고 Actions 산출물로 올린다. places.json 은 그대로다.

⚠️ 개발 계정은 하루 1,000번이다. 이 시험은 PROBE_BUDGET(기본 900)번에서 멈춘다.
⚠️ 인증키는 코드에 적지 않는다. 저장소 Actions Secret(DATA_GO_KR_KEY)에서 읽고, 로그에 주소를 찍지 않는다.
"""
import collections
import html
import json
import math
import os
import random
import re
import sys
import time

import requests

BASE = "https://apis.data.go.kr/B551011/KorService2/"
APP = {"MobileOS": "ETC", "MobileApp": "Baenaet", "_type": "json"}
BUDGET = int(os.environ.get("PROBE_BUDGET", "900"))
SLEEP = float(os.environ.get("PROBE_SLEEP", "0.25"))
used = 0
fails = collections.Counter()


class OutOfBudget(Exception):
    pass


def clean(text):
    if not text:
        return ""
    t = str(text)
    t = re.sub(r"(?i)<br\s*/?>", "\n", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = html.unescape(t).replace("\xa0", " ")
    t = re.sub(r"[ \t]+", " ", t)
    return t.strip()


def body_of(data):
    return (data or {}).get("response", {}).get("body", {}) or {}


def items_of(data):
    box = body_of(data).get("items", "")
    if not isinstance(box, dict):
        return []
    its = box.get("item", [])
    if isinstance(its, dict):
        its = [its]
    return its or []


SESSION = requests.Session()


def call(key, op, **params):
    """실패하면 쉬었다가 다시 — 네 번까지. 이유만 남긴다 (주소 · 키는 찍지 않는다).
       ⚠️ 깃허브에서 관광공사 서버로 가는 연결이 자주 끊긴다 (주말 행사 로봇 로그에도 ConnectionError 가 줄줄이 있다).
          첫 시험(12-20)에서는 '등록되지 않은 서비스키' 도 섞여 왔다 — 같은 키로 행사 로봇은 잘 돈다."""
    global used
    p = dict(APP)
    p.update(params)
    p["serviceKey"] = key
    last = None
    for attempt in range(4):
        if used >= BUDGET:
            raise OutOfBudget()
        used += 1
        try:
            r = SESSION.get(BASE + op, params=p, timeout=30)
        except requests.RequestException as e:
            last = "%s 연결 실패: %s" % (op, type(e).__name__)
        else:
            if r.status_code == 200:
                try:
                    return r.json()
                except ValueError:
                    last = "%s 응답이 JSON 이 아님: %s" % (op, " ".join(r.text.split())[:160])
            else:
                last = "%s HTTP %s: %s" % (op, r.status_code, " ".join(r.text.split())[:160])
        time.sleep(2.0 * (attempt + 1))
    fails[op] += 1
    raise RuntimeError(last)


def try_once(key, op, **params):
    """권한 점검용 — 두 번까지만 묻는다. (됨?, 한 줄 설명, 받은 자료)"""
    global used
    p = dict(APP)
    p.update(params)
    p["serviceKey"] = key
    last = ""
    for attempt in range(2):
        used += 1
        try:
            r = SESSION.get(BASE + op, params=p, timeout=30)
        except requests.RequestException as e:
            last = "연결 실패 %s" % type(e).__name__
        else:
            txt = " ".join(r.text.split())
            if r.status_code == 200:
                try:
                    data = r.json()
                except ValueError:
                    last = "JSON 아님: " + txt[:120]
                else:
                    head = (data.get("response", {}).get("header", {}) or {})
                    code = str(head.get("resultCode", ""))
                    if code in ("0000", "00", ""):
                        return True, "됨 (전체 %s)" % body_of(data).get("totalCount"), data
                    last = "결과코드 %s %s" % (code, head.get("resultMsg", ""))
            else:
                m = re.search(r"returnAuthMsg\W+([^\"]+)", txt) or re.search(r"errMsg\W+([^\"]+)", txt)
                last = "HTTP %s %s" % (r.status_code, m.group(1).strip() if m else txt[:100])
                if "NOT_REGISTERED" in txt or "등록되지 않은" in txt:
                    if attempt == 0:
                        time.sleep(2.0)
                        continue
                    return False, last, None
        time.sleep(2.0 * (attempt + 1))
    return False, last, None


OPS_KO = {"searchFestival2": "행사정보조회", "areaBasedList2": "지역기반 관광정보조회", "locationBasedList2": "위치기반 관광정보조회",
          "searchKeyword2": "키워드 검색 조회", "detailCommon2": "공통정보조회", "detailIntro2": "소개정보조회",
          "detailInfo2": "반복정보조회", "detailImage2": "이미지정보조회", "areaCode2": "지역코드조회",
          "ldongCode2": "법정동코드조회", "lclsSystmCode2": "분류체계 코드조회", "areaBasedSyncList2": "관광정보 동기화 목록 조회"}


def preflight(key):
    """이 키로 KorService2 의 어떤 기능이 되는지 하나씩 불러 본다 (행사 로봇이 쓰는 셋은 된다)."""
    today = time.strftime("%Y%m%d")
    res = {}
    ok, msg, data = try_once(key, "searchFestival2", eventStartDate=today, numOfRows="1", pageNo="1")
    res["searchFestival2"] = (ok, msg)
    fid = (items_of(data)[0].get("contentid") if (ok and items_of(data)) else "") or "141375"
    tests = [
        ("areaBasedList2", {"contentTypeId": "12", "numOfRows": "1", "pageNo": "1"}),
        ("locationBasedList2", {"mapX": "126.9780", "mapY": "37.5665", "radius": "2000", "numOfRows": "1", "pageNo": "1"}),
        ("searchKeyword2", {"keyword": "박물관", "numOfRows": "1", "pageNo": "1"}),
        ("detailCommon2", {"contentId": fid}),
        ("detailIntro2", {"contentId": fid, "contentTypeId": "15"}),
        ("detailInfo2", {"contentId": fid, "contentTypeId": "15"}),
        ("detailImage2", {"contentId": fid}),
        ("areaCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("ldongCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("lclsSystmCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("areaBasedSyncList2", {"numOfRows": "1", "pageNo": "1"}),
    ]
    for op, params in tests:
        ok, msg, _ = try_once(key, op, **params)
        res[op] = (ok, msg)
        time.sleep(SLEEP)
    print("===== 권한 점검 =====")
    for op, (ok, msg) in res.items():
        print("CHECK|%s|%s|%s|%s" % (op, OPS_KO.get(op, ""), "O" if ok else "X", msg))
    return res


# ---------------------------------------------------------------- 지역
# 앱 나들이 탭의 권역 7개 (script.js FEST_FIELD_GROUP 와 같게)
GROUP_NAME = {"seoul": "서울", "gyeonggi": "경기·인천", "chungcheong": "충청·대전·세종", "gangwon": "강원",
              "jeolla": "전라·광주", "gyeongsang": "경상·부산·대구·울산", "jeju": "제주"}
GROUP_BY_CODE = {"11": "seoul", "26": "gyeongsang", "27": "gyeongsang", "28": "gyeonggi", "29": "jeolla",
                 "30": "chungcheong", "31": "gyeongsang", "36": "chungcheong", "41": "gyeonggi", "42": "gangwon",
                 "43": "chungcheong", "44": "chungcheong", "45": "jeolla", "46": "jeolla", "47": "gyeongsang",
                 "48": "gyeongsang", "50": "jeju", "51": "gangwon", "52": "jeolla"}
GROUP_BY_WORD = [("서울", "seoul"), ("인천", "gyeonggi"), ("경기", "gyeonggi"), ("세종", "chungcheong"),
                 ("대전", "chungcheong"), ("충청", "chungcheong"), ("충북", "chungcheong"), ("충남", "chungcheong"),
                 ("강원", "gangwon"), ("광주", "jeolla"), ("전라", "jeolla"), ("전북", "jeolla"), ("전남", "jeolla"),
                 ("부산", "gyeongsang"), ("대구", "gyeongsang"), ("울산", "gyeongsang"), ("경상", "gyeongsang"),
                 ("경북", "gyeongsang"), ("경남", "gyeongsang"), ("제주", "jeju")]


def group_of(it):
    g = GROUP_BY_CODE.get(str(it.get("lDongRegnCd") or "").strip())
    if g:
        return g
    first = (it.get("addr1") or "").split(" ")[0]
    for w, gg in GROUP_BY_WORD:
        if first.startswith(w):
            return gg
    return ""


def city_of(it):
    """'경기도 용인시 수지구 …' → '용인' · '서울특별시 종로구 …' → '종로' · 세종은 '세종'"""
    parts = (it.get("addr1") or "").split()
    if not parts:
        return ""
    if parts[0].startswith("세종"):
        return "세종"
    for p in parts[1:3]:
        if re.search(r"[시군구]$", p):
            return re.sub(r"(특별자치시|특례시|시|군|구)$", "", p) or p
    return ""


# ---------------------------------------------------------------- 후보 고르기
KIND_RULES = [
    ("박물관·과학관", r"박물관|과학관|미술관|전시관|기념관|체험관|홍보관|천문|역사관|미디어"),
    ("도서관", r"도서관|북카페|책마을"),
    ("수목원·공원", r"수목원|식물원|정원|공원|숲|생태|습지|호수|둘레길|산책|휴양림"),
    ("동물원·아쿠아리움", r"동물원|아쿠아|수족관|목장|농장|생태원"),
    ("테마파크·놀이", r"테마파크|놀이|랜드|월드|키즈|어린이|썰매|물놀이|워터"),
    ("백화점·몰", r"백화점|아울렛|스타필드|쇼핑몰|타임스퀘어|코엑스|롯데몰|현대|신세계|갤러리아|\b몰\b|몰$"),
]
DROP = re.compile(r"골프|카지노|경마|경륜|경정|사격|번지|래프팅|패러|서핑|요트|낚시|스쿠버|다이빙|승마|"
                  r"클럽|나이트|주점|포차|모텔|호텔|면세|시장|상가|공구|등산|암벽|계곡|폭포|해수욕장|"
                  r"추모|묘지|봉안|납골|군부대|사격장|오토바이|카트장|서바이벌|ATV|짚라인|집라인|번지")
SHOP_KEEP = re.compile(r"백화점|아울렛|스타필드|쇼핑몰|타임스퀘어|코엑스|롯데몰|몰$|\b몰\b|현대시티|신세계|갤러리아|AK")
LEPORTS_KEEP = re.compile(r"키즈|어린이|놀이|썰매|물놀이|워터파크|테마파크|레일바이크|동물|아쿠아")
TYPE_NAME = {"12": "관광지", "14": "문화시설", "28": "레포츠", "38": "쇼핑"}


def kind_of(text):
    for name, pat in KIND_RULES:
        if re.search(pat, text):
            return name
    return ""


def pick(it, cls_names):
    """후보면 갈래 이름, 아니면 ''"""
    title = clean(it.get("title"))
    cls = " ".join(cls_names.get(str(it.get(k) or ""), "") for k in ("lclsSystm1", "lclsSystm2", "lclsSystm3"))
    text = title + " " + cls
    if DROP.search(text):
        return ""
    t = str(it.get("contenttypeid") or "")
    if t == "38":
        return "백화점·몰" if SHOP_KEEP.search(title) else ""
    if t == "28":
        return kind_of(text) or "테마파크·놀이" if LEPORTS_KEEP.search(text) else ""
    if t == "14":
        return kind_of(text) or "문화시설(기타)"
    return kind_of(text)


# ---------------------------------------------------------------- 상세에서 읽는 것
CARRIAGE = ["chkbabycarriage", "chkbabycarriageculture", "chkbabycarriageleports", "chkbabycarriageshopping"]
AGE = ["expagerange", "expagerangeleports"]
REST = ["restdate", "restdateculture", "restdateleports", "restdateshopping"]
USETIME = ["usetime", "usetimeculture", "usetimeleports", "opentime"]
NO = re.compile(r"불가|없음|불가능|안\s*됨|미운영|미대여|^x$|^X$|해당\s*없")
YES = re.compile(r"가능|있음|대여|무료|유료|운영|^o$|^O$|○")
# ⚠️ '수유' 만 찾으면 서울 강북구 수유동 · 수유역이 걸린다
NURSE = re.compile(r"수유\s*실|수유\s*공간|수유\s*방|모유\s*수유|유아\s*휴게|기저귀|베이비\s*룸|아기\s*쉼터|가족\s*화장실|영유아\s*휴게")


def first_of(d, keys):
    for k in keys:
        v = clean(d.get(k))
        if v:
            return v
    return ""


def carriage_yes(v):
    return bool(v) and not NO.search(v) and bool(YES.search(v))


def km(a, b, c, d):
    R = 6371.0
    dla, dlo = math.radians(c - a), math.radians(d - b)
    x = math.sin(dla / 2) ** 2 + math.cos(math.radians(a)) * math.cos(math.radians(c)) * math.sin(dlo / 2) ** 2
    return 2 * R * math.asin(min(1, math.sqrt(x)))


# ---------------------------------------------------------------- 수집
def class_names(key):
    """분류체계 코드 → 이름 (lclsSystmCode2). 실패하면 빈 표 — 이름 없이 제목으로만 고른다."""
    names, sample = {}, []
    try:
        data = call(key, "lclsSystmCode2", lclsSystmListYn="Y", numOfRows="3000", pageNo="1")
        its = items_of(data)
        sample = its[:3]
        for it in its:
            if "code" in it and "name" in it:
                names[str(it["code"])] = clean(it["name"])
            for k, v in it.items():
                if k.endswith("Cd") and v:
                    nm = it.get(k[:-2] + "Nm")
                    if nm:
                        names[str(v)] = clean(nm)
    except OutOfBudget:
        raise
    except Exception as e:
        print("분류 이름 못 받음 — 제목으로만 고릅니다:", e)
    print("분류 이름 %d개" % len(names))
    return names, sample


def fetch_type(key, ctype):
    out, page, total, rows = [], 1, None, 1000
    while True:
        try:
            data = call(key, "areaBasedList2", contentTypeId=ctype, numOfRows=str(rows), pageNo=str(page), arrange="A")
        except RuntimeError as e:
            if page == 1 and rows == 1000:
                print("1000개씩은 안 돼서 200개씩 받습니다:", e)
                rows = 200
                continue
            print("목록 %s %d쪽 실패: %s" % (TYPE_NAME[ctype], page, e))
            break
        if total is None:
            try:
                total = int(body_of(data).get("totalCount") or 0)
            except ValueError:
                total = 0
        its = items_of(data)
        out.extend(its)
        if not its or len(its) < rows or (total and len(out) >= total) or page >= 80:
            break
        page += 1
        time.sleep(SLEEP)
    print("%s: 전국 %s곳 중 %d곳 받음 (%d쪽)" % (TYPE_NAME[ctype], total, len(out), page))
    return out, total or len(out)


def details(key, it):
    cid, ctype = it.get("contentid"), str(it.get("contenttypeid") or "12")
    res = {"intro": {}, "info": []}
    intro = items_of(call(key, "detailIntro2", contentId=cid, contentTypeId=ctype))
    if intro:
        res["intro"] = {k: clean(v) for k, v in intro[0].items() if v}
    time.sleep(SLEEP)
    info = items_of(call(key, "detailInfo2", contentId=cid, contentTypeId=ctype))
    res["info"] = [{"n": clean(x.get("infoname")), "t": clean(x.get("infotext"))[:300]} for x in info if x.get("infotext")]
    time.sleep(SLEEP)
    return res


def main():
    outdir = sys.argv[1] if len(sys.argv) > 1 else "out"
    os.makedirs(outdir, exist_ok=True)
    key = os.environ.get("DATA_GO_KR_KEY", "").strip()
    if not key:
        print("DATA_GO_KR_KEY 가 없어서 시험을 못 합니다.")
        sys.exit(1)

    pre = preflight(key)
    if not pre["areaBasedList2"][0]:
        why = ("행사 기능은 되는데 장소 목록(areaBasedList2)만 안 돼요 — 활용신청 범위를 확인해야 해요"
               if pre["searchFestival2"][0] else "관광공사 서버 연결이 안 돼요 — 잠시 뒤 다시 돌려요")
        print("멈춤:", why)
        with open(os.path.join(outdir, "report.md"), "w", encoding="utf-8") as f:
            f.write("# 나들이 장소 시험 수집 — 멈춤\n\n%s\n\n%s\n" % (why, json.dumps(pre, ensure_ascii=False)))
        sys.exit(0)

    cls_names, cls_sample = class_names(key)

    raw, totals = [], {}
    for ctype in TYPE_NAME:
        its, total = fetch_type(key, ctype)
        totals[TYPE_NAME[ctype]] = total
        raw.extend(its)
    print("목록 호출 끝 — 지금까지 %d번" % used)

    # 후보
    cands = []
    for it in raw:
        k = pick(it, cls_names)
        if not k:
            continue
        g = group_of(it)
        if not g:
            continue
        try:
            la, lo = float(it.get("mapy") or 0), float(it.get("mapx") or 0)
        except ValueError:
            la, lo = 0.0, 0.0
        cands.append({"id": it.get("contentid"), "type": TYPE_NAME.get(str(it.get("contenttypeid")), "?"),
                      "title": clean(it.get("title")), "addr": clean(it.get("addr1")), "group": g, "city": city_of(it),
                      "kind": k, "la": la, "lo": lo, "img": bool(it.get("firstimage")),
                      "cls": " > ".join(x for x in (cls_names.get(str(it.get("lclsSystm1") or ""), ""),
                                                    cls_names.get(str(it.get("lclsSystm2") or ""), ""),
                                                    cls_names.get(str(it.get("lclsSystm3") or ""), "")) if x)})
    print("후보 %d곳" % len(cands))

    # 수유실 공공데이터(2023)와 120m 안에서 겹치는 곳
    try:
        nurse = json.load(open("nursing.json", encoding="utf-8"))
        npts = [(float(n["lat"]), float(n["lng"]), n.get("title", "")) for n in nurse if n.get("lat") and n.get("lng")]
    except Exception as e:
        print("nursing.json 못 읽음:", e)
        npts = []
    for c in cands:
        c["nurse2023"] = ""
        if not (c["la"] and c["lo"]):
            continue
        for la, lo, t in npts:
            if abs(la - c["la"]) < 0.002 and abs(lo - c["lo"]) < 0.0025 and km(la, lo, c["la"], c["lo"]) <= 0.12:
                c["nurse2023"] = t
                break

    # 표본 — 권역마다 돌아가며 하나씩 (같은 결과가 나오게 씨앗 고정)
    rnd = random.Random(285)
    by_g = collections.defaultdict(list)
    for c in cands:
        by_g[c["group"]].append(c)
    for g in by_g:
        rnd.shuffle(by_g[g])
    order, idx = [], {g: 0 for g in by_g}
    while any(idx[g] < len(by_g[g]) for g in by_g):
        for g in GROUP_NAME:
            if g in by_g and idx[g] < len(by_g[g]):
                order.append(by_g[g][idx[g]])
                idx[g] += 1
    sampled, stop_reason, in_row = [], "", 0
    for c in order:
        if BUDGET - used < 3:
            stop_reason = "호출 한도"
            break
        try:
            d = details(key, {"contentid": c["id"], "contenttypeid": [k for k, v in TYPE_NAME.items() if v == c["type"]][0]})
            in_row = 0
        except OutOfBudget:
            stop_reason = "호출 한도"
            break
        except Exception as e:
            in_row += 1
            print("상세 실패 %s: %s" % (c["title"], e))
            if in_row >= 8:
                stop_reason = "상세가 여덟 번 연달아 실패 (신청 · 한도 확인)"
                break
            continue
        intro = d["intro"]
        car = first_of(intro, CARRIAGE)
        infos = " / ".join("%s: %s" % (x["n"], x["t"]) for x in d["info"])
        nurse_txt = ""
        m = NURSE.search(infos) or NURSE.search(" ".join(intro.values()))
        if m:
            src = infos if NURSE.search(infos) else " ".join(intro.values())
            i = src.find(m.group(0))
            nurse_txt = src[max(0, i - 25): i + 35].replace("\n", " ")
        c.update({"carriage": car, "carriage_yes": carriage_yes(car), "age": first_of(intro, AGE),
                  "rest": first_of(intro, REST), "time": first_of(intro, USETIME), "nurse_txt": nurse_txt,
                  "info_names": sorted({x["n"] for x in d["info"] if x["n"]})})
        sampled.append(c)
    print("표본 %d곳 상세 받음 (멈춘 이유: %s) — 호출 %d번" % (len(sampled), stop_reason or "다 받음", used))

    # ---------------- 보고서
    L = []
    L.append("# 나들이 장소 시험 수집 결과\n")
    L.append("관광공사 국문 관광정보(KorService2) · 호출 %d번 (한도 %d) · 실패 %s\n" % (used, BUDGET, dict(fails) or "없음"))
    L.append("## 받은 목록 (전국)\n")
    for k, v in totals.items():
        L.append("- %s: %s곳" % (k, v))
    L.append("\n분류 이름 %d개 받음 · 예: %s\n" % (len(cls_names), json.dumps(cls_sample[:2], ensure_ascii=False)[:300]))

    L.append("## 권역별 후보\n")
    kinds = [k for k, _ in KIND_RULES] + ["문화시설(기타)"]
    L.append("| 권역 | 후보 | " + " | ".join(kinds) + " | 수유실 공공데이터와 겹침 |")
    L.append("|---" * (len(kinds) + 3) + "|")
    for g, gn in GROUP_NAME.items():
        cs = by_g.get(g, [])
        kc = collections.Counter(c["kind"] for c in cs)
        L.append("| %s | %d | %s | %d |" % (gn, len(cs), " | ".join(str(kc.get(k, 0)) for k in kinds),
                                           sum(1 for c in cs if c["nurse2023"])))

    L.append("\n## 표본 상세 — 공식 자료에 아기 편의가 적힌 비율\n")
    L.append("| 권역 | 표본 | 유모차 대여 가능 | 수유실·유아휴게실 언급 | 둘 중 하나 | 후보 × 비율 (어림) |")
    L.append("|---|---|---|---|---|---|")
    est = {}
    for g, gn in GROUP_NAME.items():
        ss = [c for c in sampled if c["group"] == g]
        n = len(ss)
        a = sum(1 for c in ss if c["carriage_yes"])
        b = sum(1 for c in ss if c["nurse_txt"])
        e = sum(1 for c in ss if c["carriage_yes"] or c["nurse_txt"])
        rate = (e / n) if n else 0
        est[g] = round(len(by_g.get(g, [])) * rate)
        L.append("| %s | %d | %d | %d | %d (%.0f%%) | 약 %d곳 |" % (gn, n, a, b, e, rate * 100, est[g]))

    L.append("\n## 권역별 후보가 많은 시군구\n")
    for g, gn in GROUP_NAME.items():
        cc = collections.Counter(c["city"] for c in by_g.get(g, []) if c["city"])
        L.append("- **%s**: %s" % (gn, " · ".join("%s %d" % (k, v) for k, v in cc.most_common(10))))

    L.append("\n## 예시 — 표본 중 아기 편의가 적힌 곳\n")
    for g, gn in GROUP_NAME.items():
        ok = [c for c in sampled if c["group"] == g and (c["carriage_yes"] or c["nurse_txt"])]
        L.append("\n### %s (%d곳)\n" % (gn, len(ok)))
        for c in ok[:15]:
            sig = []
            if c["carriage_yes"]:
                sig.append("유모차 대여: " + c["carriage"][:30])
            if c["nurse_txt"]:
                sig.append("수유: …" + c["nurse_txt"][:60] + "…")
            L.append("- %s (%s · %s · %s) — %s%s" % (c["title"], c["city"], c["kind"], c["type"], " / ".join(sig),
                                                  (" · 쉬는 날 " + c["rest"][:30]) if c["rest"] else ""))

    L.append("\n## 표본 중 '불가 · 없음' 이거나 비어 있던 비율\n")
    for g, gn in GROUP_NAME.items():
        ss = [c for c in sampled if c["group"] == g]
        empty = sum(1 for c in ss if not c["carriage"])
        no = sum(1 for c in ss if c["carriage"] and not c["carriage_yes"])
        L.append("- %s: 유모차 칸 비어 있음 %d · 불가/없음 %d / 표본 %d" % (gn, empty, no, len(ss)))

    with open(os.path.join(outdir, "report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    with open(os.path.join(outdir, "probe.json"), "w", encoding="utf-8") as f:
        json.dump({"used": used, "budget": BUDGET, "totals": totals, "fails": dict(fails),
                   "cls_sample": cls_sample, "cands": cands, "sampled": sampled}, f, ensure_ascii=False, indent=1)
    print("===== REPORT =====")
    print("\n".join(L))
    print("===== SAMPLE =====")
    for c in sampled:
        print("PROBE|" + json.dumps({k: c.get(k) for k in ("title", "group", "city", "kind", "type", "carriage", "carriage_yes",
                                                         "nurse_txt", "rest", "time", "age", "nurse2023", "info_names")},
                                    ensure_ascii=False))
    print("===== CITY =====")
    for g in GROUP_NAME:
        cc = collections.Counter((c["city"], c["kind"]) for c in by_g.get(g, []) if c["city"])
        print("CITY|" + json.dumps({"group": g, "rows": [[k[0], k[1], v] for k, v in cc.most_common()]}, ensure_ascii=False))
    print("out/report.md · out/probe.json 저장")


if __name__ == "__main__":
    main()
