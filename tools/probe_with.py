"""
아기 편의 시험 수집 — 관광공사 무장애 여행 정보(KorWithService2) · 앱은 건드리지 않는다
(.github/workflows/with_probe.yml 이 돌린다)

왜: 국문 관광정보(KorService2)로 전국 후보는 1만 2천 곳 넘게 나오지만,
    상세(detailIntro2 · detailInfo2)에 유모차 · 수유실이 적힌 곳은 표본 426곳 중 3곳뿐이었다 (12-25 시험).
    무장애 여행 정보의 무장애정보조회(detailWithTour2)에는 영유아가족 칸(유모차 · 수유실 · 유아용 의자 · 기타)이
    따로 있다고 해서, 이 칸이 지역마다 몇 곳이나 채워져 있는지 센다.

무엇을:
  0) 권한 점검 — KorWithService2 13개 기능
  1) areaBasedList2 — 관광지(12) · 문화시설(14) · 레포츠(28) · 쇼핑(38) 전국 목록, 음식점(39)은 몇 쪽만
  2) 우리 places.json 119곳과 이름 · 거리로 맞춰 보고, 맞는 곳은 먼저 detailWithTour2 를 받는다
     (우리 시트에 적힌 수유실 · 유모차 이야기와 공식 자료가 같은지 보려고)
  3) 남은 한도로 권역마다 고르게 표본을 뽑아 detailWithTour2 를 받는다
  4) 응답에 실제로 오는 칸 이름을 모두 센다 — 공공데이터포털 문서에 칸 이름이 안 나와서

결과는 out/ 폴더(with_report.md · with.json)에만 쓰고 Actions 산출물로 올린다. places.json 은 그대로다.

⚠️ 개발 계정은 기능 묶음(서비스)마다 하루 1,000번이다. 국문 관광정보와 한도가 따로라 주말 행사 로봇에는 영향이 없다.
   이 시험은 PROBE_BUDGET(기본 900)번에서 멈춘다.
⚠️ 인증키는 코드에 적지 않는다. 저장소 Actions Secret(DATA_GO_KR_KEY)에서 읽고, 로그에 주소를 찍지 않는다.
   공공데이터포털 인증키는 계정마다 하나라, 국문 관광정보에 쓰던 키를 그대로 쓴다.
"""
import collections
import difflib
import json
import math
import os
import random
import re
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe_places import (GROUP_NAME, body_of, city_of, clean, group_of, items_of, km, pick)  # noqa: E402

BASE = "https://apis.data.go.kr/B551011/KorWithService2/"
APP = {"MobileOS": "ETC", "MobileApp": "Baenaet", "_type": "json"}
BUDGET = int(os.environ.get("PROBE_BUDGET", "900"))
SLEEP = float(os.environ.get("PROBE_SLEEP", "0.25"))
used = 0
fails = collections.Counter()
SESSION = requests.Session()

PLACE_TYPES = {"12": "관광지", "14": "문화시설", "28": "레포츠", "38": "쇼핑"}
FOOD_TYPE = "39"
FOOD_PAGES = 8            # 음식점은 목록이 커서 몇 쪽만 (1쪽 + 아무 쪽 7개)
FOOD_PER_GROUP = 10       # 권역마다 음식점 표본 수 — 아기 의자 칸이 얼마나 차 있나만 본다


class OutOfBudget(Exception):
    pass


class QuotaHit(OutOfBudget):
    """공공데이터포털 하루 한도 초과(22) · 429 — 더 불러도 소용없다"""
    pass


EMPTY = {"response": {"header": {"resultCode": "0000"}, "body": {"items": "", "totalCount": 0}}}


def call(key, op, **params):
    """실패하면 쉬었다가 다시 — 네 번까지. 이유만 남긴다 (주소 · 키는 찍지 않는다)."""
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
                    data = r.json()
                except ValueError:
                    last = "%s 응답이 JSON 이 아님: %s" % (op, " ".join(r.text.split())[:160])
                else:
                    head = (data.get("response", {}).get("header", {}) or {})
                    code = str(head.get("resultCode", ""))
                    if code in ("0000", "00", ""):
                        return data
                    if code in ("03", "3") or "NODATA" in str(head.get("resultMsg", "")):
                        return EMPTY                      # 자료 없음 — 다시 물어도 같다
                    if code == "22" or "LIMITED" in str(head.get("resultMsg", "")):
                        raise QuotaHit()
                    last = "%s 결과코드 %s %s" % (op, code, head.get("resultMsg", ""))
            else:
                txt = " ".join(r.text.split())
                if r.status_code == 429 or "LIMITED_NUMBER" in txt:
                    raise QuotaHit()
                last = "%s HTTP %s: %s" % (op, r.status_code, txt[:160])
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


OPS_KO = {"areaCode2": "지역코드조회", "categoryCode2": "서비스분류코드조회", "areaBasedList2": "지역기반 관광정보조회",
          "locationBasedList2": "위치기반 관광정보조회", "searchKeyword2": "키워드조회", "detailCommon2": "공통정보조회",
          "detailIntro2": "소개정보조회", "detailInfo2": "반복정보조회", "detailImage2": "이미지정보조회",
          "detailWithTour2": "무장애정보조회", "areaBasedSyncList2": "무장애 여행정보 동기화 목록 조회",
          "ldongCode2": "법정동코드조회", "lclsSystmCode2": "분류체계 코드조회"}


def preflight(key):
    """이 키로 KorWithService2 의 어떤 기능이 되는지 하나씩 불러 본다. 상세 기능은 목록에서 받은 첫 곳으로."""
    res = {}
    ok, msg, data = try_once(key, "areaBasedList2", contentTypeId="12", numOfRows="1", pageNo="1")
    if not ok:   # 문서에 법정동 시도코드가 '필수' 로 적혀 있어서 — 없이 안 되면 서울(11)로 한 번 더
        ok2, msg2, data2 = try_once(key, "areaBasedList2", contentTypeId="12", lDongRegnCd="11", numOfRows="1", pageNo="1")
        if ok2:
            ok, msg, data = True, msg2 + " · 법정동 시도코드를 넣어야 됨", data2
    res["areaBasedList2"] = (ok, msg)
    its = items_of(data) if ok else []
    cid = str(its[0].get("contentid") or "") if its else ""
    ctype = str(its[0].get("contenttypeid") or "12") if its else "12"
    cid = cid or "988449"   # 공공데이터포털 문서의 무장애정보조회 예시 번호
    tests = [
        ("areaCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("categoryCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("locationBasedList2", {"mapX": "126.9780", "mapY": "37.5665", "radius": "2000", "numOfRows": "1", "pageNo": "1"}),
        ("searchKeyword2", {"keyword": "박물관", "numOfRows": "1", "pageNo": "1"}),
        ("detailCommon2", {"contentId": cid}),
        ("detailIntro2", {"contentId": cid, "contentTypeId": ctype}),
        ("detailInfo2", {"contentId": cid, "contentTypeId": ctype}),
        ("detailImage2", {"contentId": cid}),
        ("detailWithTour2", {"contentId": cid}),
        ("areaBasedSyncList2", {"numOfRows": "1", "pageNo": "1"}),
        ("ldongCode2", {"numOfRows": "1", "pageNo": "1"}),
        ("lclsSystmCode2", {"numOfRows": "1", "pageNo": "1"}),
    ]
    for op, params in tests:
        ok, msg, _ = try_once(key, op, **params)
        res[op] = (ok, msg)
        time.sleep(SLEEP)
    print("===== 권한 점검 =====")
    for op, (ok, msg) in res.items():
        print("WCHECK|%s|%s|%s|%s" % (op, OPS_KO.get(op, ""), "O" if ok else "X", msg))
    return res


# ---------------------------------------------------------------- 목록
REGN_CODES = ["11", "26", "27", "28", "29", "30", "31", "36", "41", "43", "44", "46", "47", "48", "50", "51", "52"]


def class_names(key):
    names = {}
    try:
        for it in items_of(call(key, "lclsSystmCode2", lclsSystmListYn="Y", numOfRows="3000", pageNo="1")):
            for k, v in it.items():
                if k.endswith("Cd") and v and it.get(k[:-2] + "Nm"):
                    names[str(v)] = clean(it[k[:-2] + "Nm"])
    except OutOfBudget:
        raise
    except Exception as e:
        print("분류 이름 못 받음 — 제목으로만 고릅니다:", e)
    print("분류 이름 %d개" % len(names))
    return names


def fetch_pages(key, ctype, extra, pages=None, rows=1000):
    """한 종류 목록. pages 를 주면 그 쪽만, 아니면 끝까지 (80쪽까지)."""
    out, total = [], None
    todo = list(pages) if pages else None
    page = todo.pop(0) if todo else 1
    while True:
        try:
            data = call(key, "areaBasedList2", contentTypeId=ctype, numOfRows=str(rows), pageNo=str(page), arrange="A", **extra)
        except RuntimeError as e:
            if page == 1 and rows == 1000 and not out:
                print("1000개씩은 안 돼서 200개씩 받습니다:", e)
                rows = 200
                continue
            print("목록 %s %d쪽 실패: %s" % (ctype, page, e))
            if todo:
                page = todo.pop(0)
                continue
            break
        if total is None:
            try:
                total = int(body_of(data).get("totalCount") or 0)
            except ValueError:
                total = 0
        its = items_of(data)
        out.extend(its)
        if todo is not None:
            if not todo:
                break
            page = todo.pop(0)
        else:
            if not its or len(its) < rows or (total and len(out) >= total) or page >= 80:
                break
            page += 1
        time.sleep(SLEEP)
    return out, total or len(out), rows


def fetch_type(key, ctype, need_regn, food=False):
    """need_regn: 법정동 시도코드 없이는 목록이 안 나오는 경우 — 시도마다 따로 받는다."""
    areas = REGN_CODES if need_regn else [None]
    out, total = [], 0
    for code in areas:
        extra = {"lDongRegnCd": code} if code else {}
        if food:
            first, t, rows = fetch_pages(key, ctype, extra, pages=[1])
            n = max(1, math.ceil(t / rows))
            want = 1 if need_regn else FOOD_PAGES
            rest = sorted(random.Random(39).sample(range(2, n + 1), min(want - 1, n - 1))) if n > 1 else []
            more, _, _ = fetch_pages(key, ctype, extra, pages=rest, rows=rows) if rest else ([], 0, rows)
            its = first + more
        else:
            its, t, _ = fetch_pages(key, ctype, extra)
        out.extend(its)
        total += t
    print("%s: 전국 %s곳 중 %d곳 받음" % ({**PLACE_TYPES, FOOD_TYPE: "음식점"}[ctype], total, len(out)))
    return out, total


# ---------------------------------------------------------------- 무장애정보조회 읽기
# 영유아가족 칸 — 예전 KorWithService1 의 이름. 실제 응답에 어떤 이름이 오는지는 KEYS 로 다시 센다.
INFANT = {"stroller": "유모차", "lactationroom": "수유실", "babysparechair": "유아용 의자", "infantsfamilyetc": "영유아가족 기타"}
INFANT_LIKE = re.compile(r"stroller|lactation|baby|infant|kid|child|nursing|diaper", re.I)
NEG = re.compile(r"불가능|불가|없음|미운영|미대여|미설치|미비치|미보유|해당\s*없음?|^\s*[xXN]\s*$")
AFFIRM = re.compile(r"(?<!불)가능|있음|있습니다|무료|유료|^\s*[oOY]\s*$|○|\d+\s*(층|개|대|실)")
NOUN = re.compile(r"대여|운영|설치|비치|구비|보유")   # '대여 불가' 처럼 뒤에 부정어가 오면 없다는 뜻


def verdict(v):
    """yes: 있다고 적힘 · yes?: 글은 있는데 있다/없다 말이 없음(예: '수유실', '안내데스크') · no: 없다고 적힘"""
    if not v:
        return ""
    neg = NEG.search(v)
    if AFFIRM.search(NEG.sub(" ", v)):
        return "yes"
    if neg:
        return "no"
    return "yes" if NOUN.search(v) else "yes?"


def with_tour(key, cid):
    its = items_of(call(key, "detailWithTour2", contentId=str(cid)))
    time.sleep(SLEEP)
    if not its:
        return None
    return {k: clean(v)[:300] for k, v in its[0].items() if k != "contentid"}


def infant_of(d):
    """{칸: 글} — 영유아가족 칸 중 값이 있는 것"""
    if not d:
        return {}
    return {k: v for k, v in d.items() if v and (k in INFANT or INFANT_LIKE.search(k))}


# ---------------------------------------------------------------- 우리 장소와 맞추기
def norm(t):
    t = re.sub(r"\(.*?\)|\[.*?\]", "", t or "")
    t = re.sub(r"[\s·&,.\-'’:~!]", "", t)
    return t.lower()


# '코엑스 아쿠아리움' 과 '유성구 아쿠아리움' 이 '아쿠아리움' 만으로 맞지 않게 — 흔한 말은 빼고 견준다
GENERIC = sorted(["테마파크", "아쿠아리움", "키즈카페", "쇼핑몰", "박물관", "미술관", "과학관", "수족관", "수목원", "식물원",
                  "도서관", "백화점", "아울렛", "체험관", "전시관", "기념관", "놀이터", "공원", "카페", "센터", "본관", "본점",
                  "랜드", "파크", "몰", "점"], key=len, reverse=True)


def core(t):
    c = norm(t)
    for w in GENERIC:
        c = c.replace(w, "")
    return c if len(c) >= 2 else norm(t)


def match_ours(ours, items):
    pts = []
    for it in items:
        try:
            la, lo = float(it.get("mapy") or 0), float(it.get("mapx") or 0)
        except ValueError:
            continue
        if la and lo:
            pts.append((la, lo, it))
    res = []
    for o in ours:
        if not (o.get("lat") and o.get("lng")):
            continue
        a = core(o["title"])
        best = None
        for la, lo, it in pts:
            if abs(la - o["lat"]) > 0.008 or abs(lo - o["lng"]) > 0.01:
                continue
            d = km(la, lo, o["lat"], o["lng"])
            if d > 0.7:
                continue
            b = core(clean(it.get("title")))
            if not b:
                continue
            sim = difflib.SequenceMatcher(None, a, b).ratio()
            contains = (len(a) >= 3 and a in b) or (len(b) >= 3 and b in a)
            if sim < 0.6 and not contains:
                continue
            score = sim + (0.3 if contains else 0) - d
            if best is None or score > best[0]:
                best = (score, it, d, sim)
        if best:
            _, it, d, sim = best
            res.append({"ours": o["title"], "theirs": clean(it.get("title")), "id": str(it.get("contentid")),
                        "type": str(it.get("contenttypeid")), "km": round(d, 3), "sim": round(sim, 2),
                        "our_tags": [t["t"] for t in o.get("tags", []) if re.search(r"수유|유모차|기저귀|휴게|유아", t["t"])]})
    return res


# ---------------------------------------------------------------- 실행
def main():
    outdir = sys.argv[1] if len(sys.argv) > 1 else "out"
    os.makedirs(outdir, exist_ok=True)
    key = os.environ.get("DATA_GO_KR_KEY", "").strip()
    if not key:
        print("DATA_GO_KR_KEY 가 없어서 시험을 못 합니다.")
        sys.exit(1)

    pre = preflight(key)
    if not pre["areaBasedList2"][0] or not pre["detailWithTour2"][0]:
        why = ("무장애 여행 정보 목록(areaBasedList2)이 안 돼요 — 승인 직후면 한두 시간 뒤 다시 돌려요"
               if not pre["areaBasedList2"][0] else "무장애정보조회(detailWithTour2)가 안 돼요 — 활용신청 범위를 확인해야 해요")
        print("멈춤:", why)
        with open(os.path.join(outdir, "with_report.md"), "w", encoding="utf-8") as f:
            f.write("# 아기 편의 시험 수집 — 멈춤\n\n%s\n\n%s\n" % (why, json.dumps(pre, ensure_ascii=False)))
        sys.exit(0)
    need_regn = "법정동" in pre["areaBasedList2"][1]

    raw, totals = [], {}
    try:
        cls_names = class_names(key)
        for ctype in PLACE_TYPES:
            its, total = fetch_type(key, ctype, need_regn)
            totals[PLACE_TYPES[ctype]] = total
            raw.extend(its)
        food_raw, food_total = fetch_type(key, FOOD_TYPE, need_regn, food=True)
        totals["음식점"] = food_total
    except OutOfBudget as e:
        why = "목록을 받다가 %s에 걸렸어요 (%d번째 호출) — 내일 다시 돌려요" % (
            "공공데이터포털 하루 한도" if isinstance(e, QuotaHit) else "이 시험의 호출 한도", used)
        print("멈춤:", why)
        with open(os.path.join(outdir, "with_report.md"), "w", encoding="utf-8") as f:
            f.write("# 아기 편의 시험 수집 — 멈춤\n\n%s\n\n%s\n" % (why, json.dumps(totals, ensure_ascii=False)))
        sys.exit(0)
    print("목록 호출 끝 — 지금까지 %d번" % used)

    # 후보 (국문 관광정보 시험과 같은 규칙)
    cands, seen = [], set()
    for it in raw:
        cid = str(it.get("contentid") or "")
        if not cid or cid in seen:
            continue
        seen.add(cid)
        k, g = pick(it, cls_names), group_of(it)
        if k and g:
            cands.append({"id": cid, "ctype": str(it.get("contenttypeid") or ""), "title": clean(it.get("title")),
                          "addr": clean(it.get("addr1")), "group": g, "city": city_of(it), "kind": k})
    foods = []
    for it in food_raw:
        cid = str(it.get("contentid") or "")
        g = group_of(it)
        if cid and g and cid not in seen:
            seen.add(cid)
            foods.append({"id": cid, "ctype": FOOD_TYPE, "title": clean(it.get("title")), "addr": clean(it.get("addr1")),
                          "group": g, "city": city_of(it), "kind": "음식점"})
    print("후보 %d곳 · 음식점 %d곳" % (len(cands), len(foods)))

    keys_all, keys_filled = collections.Counter(), collections.Counter()
    examples = []
    stop_reason = ""

    def why(e):
        return "공공데이터포털 하루 한도(22)" if isinstance(e, QuotaHit) else "호출 한도"

    def fetch_detail(c):
        d = with_tour(key, c["id"])
        if d is not None:
            for k, v in d.items():
                keys_all[k] += 1
                if v:
                    keys_filled[k] += 1
        inf = infant_of(d)
        c["got"] = d is not None
        c["infant"] = inf
        c["verdict"] = {k: verdict(v) for k, v in inf.items()}
        c["any_yes"] = any(v.startswith("yes") for v in c["verdict"].values())
        if inf and len(examples) < 6:
            examples.append({"title": c["title"], "fields": d})
        return c

    # 1) 우리 장소
    try:
        ours_src = json.load(open("places.json", encoding="utf-8"))
    except Exception as e:
        print("places.json 못 읽음:", e)
        ours_src = []
    matched = match_ours(ours_src, raw + food_raw)
    print("우리 %d곳 중 %d곳이 무장애 목록에 있음" % (len(ours_src), len(matched)))
    ours_done = []
    for m in matched:
        try:
            ours_done.append(fetch_detail(dict(m, title=m["theirs"])))
        except OutOfBudget as e:
            stop_reason = why(e)
            break
        except Exception as e:
            print("상세 실패 %s: %s" % (m["ours"], e))
    ours_ids = {m["id"] for m in matched}

    # 2) 음식점 표본 (권역마다 FOOD_PER_GROUP 곳)
    rnd = random.Random(286)
    food_done = []
    if not stop_reason:
        by_g = collections.defaultdict(list)
        for c in foods:
            by_g[c["group"]].append(c)
        for g in GROUP_NAME:
            rnd.shuffle(by_g[g])
            for c in by_g[g][:FOOD_PER_GROUP]:
                if BUDGET - used < 2:
                    stop_reason = "호출 한도"
                    break
                try:
                    food_done.append(fetch_detail(c))
                except OutOfBudget as e:
                    stop_reason = why(e)
                    break
                except Exception as e:
                    print("상세 실패 %s: %s" % (c["title"], e))
            if stop_reason:
                break

    # 3) 장소 표본 — 권역마다 돌아가며 하나씩 (같은 결과가 나오게 씨앗 고정)
    by_g = collections.defaultdict(list)
    for c in cands:
        if c["id"] not in ours_ids:
            by_g[c["group"]].append(c)
    for g in by_g:
        rnd.shuffle(by_g[g])
    order, idx = [], {g: 0 for g in by_g}
    while any(idx[g] < len(by_g[g]) for g in by_g):
        for g in GROUP_NAME:
            if g in by_g and idx[g] < len(by_g[g]):
                order.append(by_g[g][idx[g]])
                idx[g] += 1
    sampled, in_row = [], 0
    for c in order:
        if stop_reason:
            break
        if BUDGET - used < 2:
            stop_reason = "호출 한도"
            break
        try:
            sampled.append(fetch_detail(c))
            in_row = 0
        except OutOfBudget as e:
            stop_reason = why(e)
            break
        except Exception as e:
            in_row += 1
            print("상세 실패 %s: %s" % (c["title"], e))
            if in_row >= 8:
                stop_reason = "상세가 여덟 번 연달아 실패 (신청 · 한도 확인)"
                break
    print("표본 %d곳 · 음식점 %d곳 · 우리 %d곳 상세 받음 (멈춘 이유: %s) — 호출 %d번"
          % (len(sampled), len(food_done), len(ours_done), stop_reason or "다 받음", used))

    # ---------------- 보고서
    def rate_row(label, ss, n_cands=None):
        n = len(ss)
        got = sum(1 for c in ss if c["got"])
        cnt = {k: sum(1 for c in ss if c["verdict"].get(k, "").startswith("yes")) for k in INFANT}
        anyy = sum(1 for c in ss if c["any_yes"])
        rate = anyy / n if n else 0
        est = ("약 %d곳" % round(n_cands * rate)) if n_cands is not None else "-"
        return "| %s | %d | %d | %s | %d (%.0f%%) | %s |" % (label, n, got, " | ".join(str(cnt[k]) for k in INFANT),
                                                          anyy, rate * 100, est)

    head = "| 묶음 | 표본 | 무장애 자료 옴 | " + " | ".join(INFANT.values()) + " | 하나라도 있음 | 후보 × 비율 (어림) |"
    line = "|---" * (len(INFANT) + 5) + "|"
    L = ["# 아기 편의 시험 수집 결과 (무장애 여행 정보)\n",
         "관광공사 무장애 여행 정보(KorWithService2) · 호출 %d번 (한도 %d) · 실패 %s\n" % (used, BUDGET, dict(fails) or "없음"),
         "## 받은 목록 (전국)\n"]
    for k, v in totals.items():
        L.append("- %s: %s곳" % (k, v))
    L.append("\n후보(국문 관광정보 시험과 같은 규칙) %d곳 · 음식점 목록 %d곳 받음\n" % (len(cands), len(foods)))

    L.append("## 응답에 온 칸 이름 (값이 찬 곳 / 응답 수)\n")
    for k, n in keys_all.most_common():
        L.append("- %s%s: %d / %d" % (k, " (영유아가족)" if (k in INFANT or INFANT_LIKE.search(k)) else "", keys_filled[k], n))

    L.append("\n## 권역별 — 장소 표본\n")
    L.append(head)
    L.append(line)
    cg = collections.Counter(c["group"] for c in cands)
    for g, gn in GROUP_NAME.items():
        L.append(rate_row(gn, [c for c in sampled if c["group"] == g], cg.get(g, 0)))
    L.append(rate_row("전체", sampled, len(cands)))

    L.append("\n## 갈래별 — 장소 표본\n")
    L.append(head)
    L.append(line)
    ck = collections.Counter(c["kind"] for c in cands)
    for k in sorted(ck, key=lambda x: -ck[x]):
        L.append(rate_row(k, [c for c in sampled if c["kind"] == k], ck[k]))

    L.append("\n## 음식점 표본 (권역마다 %d곳)\n" % FOOD_PER_GROUP)
    L.append(head)
    L.append(line)
    L.append(rate_row("음식점", food_done))

    L.append("\n## 우리 장소 %d곳 중 무장애 목록과 맞은 %d곳\n" % (len(ours_src), len(matched)))
    L.append("| 우리 이름 | 공식 이름 | 거리 | 우리 시트 | 공식 영유아가족 칸 |")
    L.append("|---|---|---|---|---|")
    for c in ours_done:
        inf = " / ".join("%s: %s" % (INFANT.get(k, k), v[:50]) for k, v in c["infant"].items()) or (
            "칸 비어 있음" if c["got"] else "무장애 자료 없음")
        L.append("| %s | %s | %.2fkm | %s | %s |" % (c["ours"], c["theirs"], c["km"], " · ".join(c["our_tags"]) or "-", inf))

    L.append("\n## 예시 — 표본 중 영유아가족 칸이 찬 곳\n")
    for g, gn in GROUP_NAME.items():
        ok = [c for c in sampled if c["group"] == g and c["any_yes"]]
        L.append("\n### %s (%d곳)\n" % (gn, len(ok)))
        for c in ok[:12]:
            L.append("- %s (%s · %s) — %s" % (c["title"], c["city"], c["kind"],
                                              " / ".join("%s: %s" % (INFANT.get(k, k), v[:60]) for k, v in c["infant"].items())))
    L.append("\n## 응답 원본 예시\n")
    for e in examples:
        L.append("- **%s**: `%s`" % (e["title"], json.dumps(e["fields"], ensure_ascii=False)[:900]))

    with open(os.path.join(outdir, "with_report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    with open(os.path.join(outdir, "with.json"), "w", encoding="utf-8") as f:
        json.dump({"used": used, "budget": BUDGET, "totals": totals, "fails": dict(fails),
                   "keys_all": dict(keys_all), "keys_filled": dict(keys_filled),
                   "cands": cands, "matched": matched, "ours": ours_done, "food": food_done, "sampled": sampled},
                  f, ensure_ascii=False, indent=1)
    print("===== REPORT =====")
    print("\n".join(L))
    print("===== OURS =====")
    for c in ours_done:
        print("OURS|" + json.dumps({k: c.get(k) for k in ("ours", "theirs", "id", "km", "sim", "our_tags", "got", "infant")},
                                   ensure_ascii=False))
    print("===== SAMPLE =====")
    for c in sampled + food_done:
        if c.get("infant"):
            print("WPROBE|" + json.dumps({k: c.get(k) for k in ("title", "group", "city", "kind", "id", "infant", "verdict")},
                                         ensure_ascii=False))
    print("out/with_report.md · out/with.json 저장")


if __name__ == "__main__":
    main()
