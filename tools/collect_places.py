"""
나들이 장소 모으기 로봇 — 앱은 건드리지 않는다 (.github/workflows/place_collect.yml 이 매일 돌린다)

왜: 나들이 장소가 119곳뿐이라 지역을 고르면 갈 곳이 몇 군데 없다.
    12-25 시험에서 무장애 여행 정보(KorWithService2)의 후보 4,902곳 중 표본 712곳의 30%에
    유모차 대여 · 수유실 · 유아용 의자 같은 영유아가족 칸이 차 있었다 (전국 어림 1,470곳).
    하루 호출 한도(서비스마다 1,000번) 때문에 한 번에 다 못 받는다 — 매일 조금씩 모아 둔다.

하루에 하는 일
  1) 목록 (KorWithService2 areaBasedList2 · 관광지 · 문화시설 · 레포츠 · 쇼핑) — 14일에 한 번만 다시 받는다
  2) 아직 안 받은 후보의 무장애정보조회(detailWithTour2) — 아기와 가까운 갈래부터, 권역을 돌아가며
  3) 영유아가족 칸이 찬 곳만 국문 관광정보(KorService2)의 소개(detailIntro2: 이용시간 · 쉬는 날 · 요금 · 주차)와
     공통(detailCommon2: 전화 · 누리집)을 받는다
  4) 우리 장소(places.json) 중 공식 자료와 아직 못 맞춘 곳 — 가까운 목록 세 곳을 적어 둔다 (사람이 보고 맞춘다)

모은 자료는 robot-data 가지의 kto_places.json · report.md 에만 쓴다 (main 은 그대로, 매일 한 커밋으로 덮어쓴다).

⚠️ 주말 행사 로봇(update_events.py)도 국문 관광정보를 쓴다. 이 로봇은 국문 쪽을 하루 KOR_BUDGET(기본 700)번까지만 쓰고,
   행사 로봇이 도는 목요일 밤(한국 시간)과 겹치지 않게 새벽 1시대에 돈다.
⚠️ 인증키는 코드에 적지 않는다 (Actions Secret DATA_GO_KR_KEY · 계정마다 하나라 두 서비스에 같이 쓴다).
"""
import collections
import datetime
import difflib
import json
import os
import random
import re
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe_places import GROUP_NAME, body_of, city_of, clean, group_of, items_of, km, pick  # noqa: E402
from probe_with import core, verdict  # noqa: E402

WITH = "https://apis.data.go.kr/B551011/KorWithService2/"
KOR = "https://apis.data.go.kr/B551011/KorService2/"
APP = {"MobileOS": "ETC", "MobileApp": "Baenaet", "_type": "json"}
SLEEP = float(os.environ.get("PROBE_SLEEP", "0.25"))
WITH_BUDGET = int(os.environ.get("WITH_BUDGET", "900"))
KOR_BUDGET = int(os.environ.get("KOR_BUDGET", "700"))
LIST_EVERY = 14          # 목록은 14일에 한 번
TYPES = ["12", "14", "28", "38"]
KIND_ORDER = ["박물관·과학관", "테마파크·놀이", "동물원·아쿠아리움", "수목원·공원", "도서관", "백화점·몰", "문화시설(기타)"]
BABY_WORDS = re.compile(r"어린이|키즈|유아|아기|가족|과학관|아쿠아|동물|수목원|식물원|놀이")
FIELD = {"stroller": "stroller", "lactationroom": "nursing", "babysparechair": "chair", "infantsfamilyetc": "etc"}


class OutOfBudget(Exception):
    pass


class QuotaHit(OutOfBudget):
    pass


EMPTY = {"response": {"header": {"resultCode": "0000"}, "body": {"items": "", "totalCount": 0}}}


class Client:
    """서비스 하나 — 한도 · 다시 묻기 · '자료 없음(03)' · '하루 한도(22)' 를 다룬다. 주소 · 키는 찍지 않는다."""

    def __init__(self, base, budget, key, session=None):
        self.base, self.budget, self.key, self.used = base, budget, key, 0
        self.session = session or requests.Session()
        self.fails = collections.Counter()

    def call(self, op, **params):
        p = dict(APP)
        p.update(params)
        p["serviceKey"] = self.key
        last = None
        for attempt in range(4):
            if self.used >= self.budget:
                raise OutOfBudget()
            self.used += 1
            try:
                r = self.session.get(self.base + op, params=p, timeout=30)
            except requests.RequestException as e:
                last = "%s 연결 실패: %s" % (op, type(e).__name__)
            else:
                txt = r.text if isinstance(getattr(r, "text", ""), str) else ""
                if r.status_code == 200:
                    try:
                        data = r.json()
                    except ValueError:
                        last = "%s 응답이 JSON 이 아님: %s" % (op, " ".join(txt.split())[:160])
                    else:
                        head = (data.get("response", {}).get("header", {}) or {})
                        code, msg = str(head.get("resultCode", "")), str(head.get("resultMsg", ""))
                        if code in ("0000", "00", ""):
                            return data
                        if code in ("03", "3") or "NODATA" in msg:
                            return EMPTY
                        if code == "22" or "LIMITED" in msg:
                            raise QuotaHit()
                        last = "%s 결과코드 %s %s" % (op, code, msg)
                else:
                    if r.status_code == 429 or "LIMITED_NUMBER" in txt:
                        raise QuotaHit()
                    last = "%s HTTP %s: %s" % (op, r.status_code, " ".join(txt.split())[:160])
            time.sleep(2.0 * (attempt + 1))
        self.fails[op] += 1
        raise RuntimeError(last)


def today():
    return (datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")


def days_since(s):
    try:
        d = datetime.datetime.strptime(s, "%Y-%m-%d")
    except (TypeError, ValueError):
        return 10 ** 6
    return (datetime.datetime.strptime(today(), "%Y-%m-%d") - d).days


def load_state(path):
    try:
        st = json.load(open(path, encoding="utf-8"))
        if isinstance(st, dict) and isinstance(st.get("items"), dict):
            return st
    except Exception:
        pass
    return {"list_at": "", "items": {}, "runs": []}


def save_state(path, st):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    os.replace(tmp, path)


# ---------------------------------------------------------------- 1. 목록
def class_names(cli):
    names = {}
    try:
        for it in items_of(cli.call("lclsSystmCode2", lclsSystmListYn="Y", numOfRows="3000", pageNo="1")):
            for k, v in it.items():
                if k.endswith("Cd") and v and it.get(k[:-2] + "Nm"):
                    names[str(v)] = clean(it[k[:-2] + "Nm"])
    except OutOfBudget:
        raise
    except Exception as e:
        print("분류 이름 못 받음:", e)
    return names


def fetch_list(cli, ctype):
    out, page, rows = [], 1, 1000
    while True:
        try:
            data = cli.call("areaBasedList2", contentTypeId=ctype, numOfRows=str(rows), pageNo=str(page), arrange="A")
        except RuntimeError as e:
            if page == 1 and rows == 1000:
                rows = 200
                continue
            print("목록 %s %d쪽 실패: %s" % (ctype, page, e))
            break
        its = items_of(data)
        out.extend(its)
        try:
            total = int(body_of(data).get("totalCount") or 0)
        except ValueError:
            total = 0
        if not its or len(its) < rows or (total and len(out) >= total) or page >= 80:
            break
        page += 1
        time.sleep(SLEEP)
    return out


def refresh_list(cli, st):
    names = class_names(cli)
    seen = set()
    for ctype in TYPES:
        for it in fetch_list(cli, ctype):
            cid = str(it.get("contentid") or "")
            if not cid:
                continue
            seen.add(cid)
            k, g = pick(it, names), group_of(it)
            try:
                la, lo = round(float(it.get("mapy") or 0), 6), round(float(it.get("mapx") or 0), 6)
            except ValueError:
                la, lo = 0.0, 0.0
            rec = st["items"].setdefault(cid, {})
            rec.update({"t": clean(it.get("title")), "a": clean(it.get("addr1")), "ty": str(it.get("contenttypeid") or ctype),
                        "g": g, "c": city_of(it), "k": k, "la": la, "lo": lo, "img": 1 if it.get("firstimage") else 0})
    gone = [cid for cid in st["items"] if cid not in seen]
    for cid in gone:            # 목록에서 빠진 곳은 표시만 (자료는 남긴다)
        st["items"][cid]["gone"] = today()
    for cid in seen:
        st["items"][cid].pop("gone", None)
    st["list_at"] = today()
    print("목록: %d곳 (빠진 곳 %d)" % (len(seen), len(gone)))


# ---------------------------------------------------------------- 2. 무장애정보조회
def infant_of(fields):
    out = {}
    for k, v in fields.items():
        if k in FIELD and v:
            out[FIELD[k]] = v
    return out


def positive(w):
    return any(verdict(v).startswith("yes") for v in (w or {}).values())


def with_order(st):
    """아직 안 받은 후보 — 아기와 가까운 갈래 · 이름부터, 권역을 돌아가며 (같은 결과가 나오게 씨앗 고정)"""
    todo = [(cid, r) for cid, r in st["items"].items() if r.get("k") and r.get("g") and "wat" not in r and not r.get("gone")]
    rnd = random.Random(290)
    rnd.shuffle(todo)
    # 이름에 아기와 가까운 말(어린이 · 키즈 · 과학관 · 수목원 …)이 있는 곳을 갈래와 상관없이 먼저 — 그다음 갈래 순
    #  (갈래 순서만 따르면 '박물관·과학관'(기념관 · 전시관 포함, 가장 많다)을 다 받기 전에는 공원 · 동물원이 하나도 안 나왔다)
    todo.sort(key=lambda x: (0 if BABY_WORDS.search(x[1].get("t", "")) else 1,
                             KIND_ORDER.index(x[1]["k"]) if x[1]["k"] in KIND_ORDER else 99))
    by_g = collections.defaultdict(list)
    for x in todo:
        by_g[x[1]["g"]].append(x)
    order, idx = [], {g: 0 for g in by_g}
    while any(idx[g] < len(by_g[g]) for g in by_g):
        for g in GROUP_NAME:
            if g in by_g and idx[g] < len(by_g[g]):
                order.append(by_g[g][idx[g]])
                idx[g] += 1
    return order


def collect_with(cli, st):
    got = pos = 0
    stop = ""
    in_row = 0
    for cid, r in with_order(st):
        if cli.budget - cli.used < 2:
            stop = "호출 한도"
            break
        try:
            its = items_of(cli.call("detailWithTour2", contentId=cid))
            in_row = 0
        except QuotaHit:
            stop = "공공데이터포털 하루 한도(22)"
            break
        except OutOfBudget:
            stop = "호출 한도"
            break
        except Exception as e:
            in_row += 1
            print("무장애 상세 실패 %s: %s" % (r.get("t"), e))
            if in_row >= 8:
                stop = "여덟 번 연달아 실패"
                break
            continue
        fields = {k: clean(v)[:300] for k, v in (its[0].items() if its else []) if k != "contentid"}
        r["w"] = infant_of(fields)
        r["wat"] = today()
        got += 1
        if positive(r["w"]):
            pos += 1
        time.sleep(SLEEP)
    return got, pos, stop


# ---------------------------------------------------------------- 3. 국문 소개 · 공통
def homepage_of(v):
    m = re.search(r"https?://[^\s\"'<>]+", v or "")
    return m.group(0).rstrip(").,") if m else ""


def collect_kor(cli, st):
    todo = [(cid, r) for cid, r in st["items"].items() if positive(r.get("w")) and "iat" not in r and not r.get("gone")]
    todo.sort(key=lambda x: (KIND_ORDER.index(x[1]["k"]) if x[1].get("k") in KIND_ORDER else 99))
    got, stop, in_row = 0, "", 0
    for cid, r in todo:
        if cli.budget - cli.used < 3:
            stop = "호출 한도"
            break
        try:
            intro = items_of(cli.call("detailIntro2", contentId=cid, contentTypeId=r.get("ty") or "12"))
            time.sleep(SLEEP)
            com = items_of(cli.call("detailCommon2", contentId=cid))
            in_row = 0
        except QuotaHit:
            stop = "공공데이터포털 하루 한도(22)"
            break
        except OutOfBudget:
            stop = "호출 한도"
            break
        except Exception as e:
            in_row += 1
            print("국문 상세 실패 %s: %s" % (r.get("t"), e))
            if in_row >= 8:
                stop = "여덟 번 연달아 실패"
                break
            continue
        r["i"] = {k: clean(v)[:200] for k, v in (intro[0].items() if intro else []) if v and k not in ("contentid", "contenttypeid")}
        c = com[0] if com else {}
        r["cm"] = {"tel": clean(c.get("tel"))[:40], "home": homepage_of(c.get("homepage") or "")[:200],
                   "ov": clean(c.get("overview"))[:500]}
        r["iat"] = today()
        got += 1
        time.sleep(SLEEP)
    return got, stop


# ---------------------------------------------------------------- 4. 우리 장소와 맞추기 (적어 두기만)
def ours_report(st, places_path):
    try:
        ours = json.load(open(places_path, encoding="utf-8"))
    except Exception as e:
        return ["places.json 못 읽음: %s" % e]
    pts = [(r["la"], r["lo"], cid, r) for cid, r in st["items"].items() if r.get("la") and r.get("lo")]
    lines = []
    for o in ours:
        if o.get("isEvent") or o.get("kto") or not (o.get("lat") and o.get("lng")):
            continue
        a = core(o["title"])
        near = []
        for la, lo, cid, r in pts:
            if abs(la - o["lat"]) > 0.015 or abs(lo - o["lng"]) > 0.018:
                continue
            d = km(la, lo, o["lat"], o["lng"])
            if d <= 1.5:
                sim = difflib.SequenceMatcher(None, a, core(r.get("t", ""))).ratio()
                near.append((round(sim - d / 3, 3), round(d, 2), round(sim, 2), cid, r.get("t", ""), positive(r.get("w")) if "wat" in r else None))
        near.sort(reverse=True)
        lines.append("- %s → %s" % (o["title"], " / ".join("%s(%s · %.2fkm · 닮음 %.2f · 아기편의 %s)" % (t, cid, d, s, {True: "O", False: "X", None: "?"}[p])
                                                       for _, d, s, cid, t, p in near[:3]) or "1.5km 안에 없음"))
    return lines


# ---------------------------------------------------------------- 실행
def main():
    state_path = sys.argv[1] if len(sys.argv) > 1 else "rd/kto_places.json"
    places_path = sys.argv[2] if len(sys.argv) > 2 else "places.json"
    key = os.environ.get("DATA_GO_KR_KEY", "").strip()
    if not key:
        print("DATA_GO_KR_KEY 가 없어서 못 돌아요.")
        sys.exit(1)
    os.makedirs(os.path.dirname(state_path) or ".", exist_ok=True)
    st = load_state(state_path)
    dry = "--dry" in sys.argv          # 가지 올리기 · 보고서만 시험 (호출 0번)
    kst = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None) + datetime.timedelta(hours=9)
    kor_budget = KOR_BUDGET
    note = []
    if kst.weekday() == 3:             # 목요일 밤 11시에 주말 행사 로봇이 국문 관광정보를 쓴다 (같은 날 한도)
        kor_budget = 0
        note.append("목요일 — 국문은 행사 로봇 몫이라 쉼")
    wc, kc = Client(WITH, 0 if dry else WITH_BUDGET, key), Client(KOR, 0 if dry else kor_budget, key)
    if dry:
        note.append("시험 (호출 안 함)")
    try:
        if not dry and (not st["items"] or days_since(st.get("list_at")) >= LIST_EVERY):
            refresh_list(wc, st)
            save_state(state_path, st)
    except OutOfBudget as e:
        note.append("목록에서 멈춤: %s" % ("하루 한도" if isinstance(e, QuotaHit) else "호출 한도"))
    wgot, wpos, wstop = collect_with(wc, st)
    save_state(state_path, st)
    kgot, kstop = collect_kor(kc, st)

    items = st["items"]
    cand = [r for r in items.values() if r.get("k") and r.get("g") and not r.get("gone")]
    done = [r for r in cand if "wat" in r]
    pos = [r for r in done if positive(r.get("w"))]
    det = [r for r in pos if "iat" in r]
    st.setdefault("runs", []).append({"d": today(), "with": wc.used, "kor": kc.used, "w_got": wgot, "w_pos": wpos, "k_got": kgot,
                                      "stop": [wstop, kstop] + note})
    st["runs"] = st["runs"][-30:]
    save_state(state_path, st)

    L = ["# 나들이 장소 모으기 — %s" % today(), "",
         "- 오늘 호출: 무장애 %d번 (한도 %d · 멈춘 이유 %s) · 국문 %d번 (한도 %d · 멈춘 이유 %s)%s" % (
             wc.used, wc.budget, wstop or "다 받음", kc.used, kc.budget, kstop or "다 받음",
             (" · " + " · ".join(note)) if note else ""),
         "- 오늘 받은 것: 무장애정보 %d곳 (아기 편의 있음 %d) · 국문 소개 %d곳" % (wgot, wpos, kgot),
         "- 지금까지: 후보 %d곳 중 무장애정보 %d곳 받음 → 아기 편의 있음 %d곳 → 국문 소개까지 %d곳" % (len(cand), len(done), len(pos), len(det)),
         "- 남은 날 어림: 무장애 %d일 · 국문 %d일" % (-(-(len(cand) - len(done)) // max(1, WITH_BUDGET - 40)),
                                                -(-(len(pos) - len(det)) // max(1, KOR_BUDGET // 2))), "",
         "## 권역별 (아기 편의 있음 / 받은 곳 / 후보)", ""]
    for g, gn in GROUP_NAME.items():
        c = [r for r in cand if r.get("g") == g]
        d = [r for r in c if "wat" in r]
        p = [r for r in d if positive(r.get("w"))]
        L.append("- %s: %d / %d / %d" % (gn, len(p), len(d), len(c)))
    L += ["", "## 갈래별 (아기 편의 있음 / 받은 곳)", ""]
    for k in KIND_ORDER:
        d = [r for r in done if r.get("k") == k]
        L.append("- %s: %d / %d" % (k, sum(1 for r in d if positive(r.get("w"))), len(d)))
    L += ["", "## 우리 장소 중 아직 공식 자료와 못 맞춘 곳 (가까운 목록 세 곳)", ""] + ours_report(st, places_path)
    with open(os.path.join(os.path.dirname(state_path) or ".", "report.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    print("\n".join(L))
    print("실패:", dict(wc.fails), dict(kc.fails))


if __name__ == "__main__":
    main()
