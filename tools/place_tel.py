"""
우리 장소 전화번호 — 한국관광공사 국문 관광정보 공통정보(detailCommon2)의 전화를 받아 로그에 찍는다 (앱은 그대로).

왜: 장소 창 맨 아래 단추가 모든 장소에서 '번호 없음' 이었다. 그런데 바로 위 안내는
    '특히 멀리 가시는 길이면 전화로 한 번 확인하고 출발하세요' 라고 한다. places.json 에 전화 칸이 없었다.

하는 일
  1) kto.id 가 있는 곳 (12-25 무장애 여행 정보에서 맞춘 78곳) — detailCommon2 로 전화 · 공식 이름 · 주소
  2) 없는 곳 — searchKeyword2 로 이름을 찾아, 좌표 0.7km 안 · 이름이 닮은 곳만 (probe_with 의 맞추기와 같은 기준)
  결과는 'TEL {json}' 줄로 로그에만 찍는다. 사람이 보고 places.json 에 넣는다 (틀리게 맞은 곳을 걸러야 한다).

⚠️ 인증키는 Actions Secret DATA_GO_KR_KEY. 국문 관광정보 하루 1,000번 중 TEL_BUDGET(기본 300)번까지만 쓴다.
⚠️ 장소 모으기 로봇(새벽 1시 17분)과 겹치지 않게 손으로만 돌린다.
"""
import difflib
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collect_places import KOR, Client, OutOfBudget  # noqa: E402
from probe_places import clean, items_of, km  # noqa: E402
from probe_with import core, norm  # noqa: E402

BUDGET = int(os.environ.get("TEL_BUDGET", "300"))
SLEEP = float(os.environ.get("PROBE_SLEEP", "0.25"))
# 관광공사 자료에서 본 번호 — 이름 · 주소가 맞는지 로그로 다시 본다
EXTRA = {"아르티스 테마파크": "3075594"}


def detail(cli, cid):
    its = items_of(cli.call("detailCommon2", contentId=cid))
    return its[0] if its else None


def intro(cli, cid, ctype):
    """소개정보의 '문의 및 안내' 칸 (관광지 infocenter · 문화시설 infocenterculture · 쇼핑 infocentershopping …)
    ⚠️ 첫 시험에서 공통정보(detailCommon2)의 tel 이 95곳 모두 비어 있었다. 관광공사 화면의 '문의' 는 이 칸이다"""
    if not ctype:
        return ""
    its = items_of(cli.call("detailIntro2", contentId=cid, contentTypeId=ctype))
    it = its[0] if its else {}
    for k in sorted(it):
        if k.startswith("infocenter") and clean(it.get(k)):
            return clean(it.get(k))
    return ""


def keyword_of(title):
    t = re.sub(r"\(.*?\)", "", title)
    t = t.split("&")[0].strip()
    return t or title


def search(cli, p):
    """이름으로 찾아 좌표 0.7km 안 · 이름이 닮은 곳 하나 (없으면 None)"""
    its = items_of(cli.call("searchKeyword2", keyword=keyword_of(p["title"]), numOfRows=30, pageNo=1, arrange="A"))
    a = core(p["title"])
    best = None
    for it in its:
        try:
            la, lo = float(it.get("mapy") or 0), float(it.get("mapx") or 0)
        except ValueError:
            continue
        if not (la and lo and p.get("lat") and p.get("lng")):
            continue
        d = km(la, lo, p["lat"], p["lng"])
        if d > 0.7:
            continue
        b = core(clean(it.get("title")))
        if not b:
            continue
        # ⚠️ '델보 롯데백화점 동탄점' · '구찌 현대백화점 판교점' 처럼 백화점 안 매장이 맞았다 — 앞에 다른 이름이 붙은 곳은 뺀다
        if not norm(clean(it.get("title"))).startswith(norm(p["title"])[:2]):
            continue
        sim = difflib.SequenceMatcher(None, a, b).ratio()
        contains = (len(a) >= 3 and a in b) or (len(b) >= 3 and b in a)
        if sim < 0.6 and not contains:
            continue
        score = sim + (0.3 if contains else 0) - d
        if best is None or score > best[0]:
            best = (score, it, d, sim)
    return best


def main():
    key = os.environ.get("DATA_GO_KR_KEY", "").strip()
    if not key:
        print("DATA_GO_KR_KEY 없음")
        sys.exit(1)
    here = os.path.dirname(os.path.abspath(__file__))
    places = json.load(open(os.path.join(here, "..", "places.json"), encoding="utf-8"))
    cli = Client(KOR, BUDGET, key)
    n = {"kto": 0, "extra": 0, "search": 0, "none": 0, "tel": 0}
    for p in places:
        if p.get("isEvent"):
            continue
        row = {"title": p["title"]}
        try:
            cid, how, extra = None, None, {}
            if (p.get("kto") or {}).get("id"):
                cid, how = str(p["kto"]["id"]), "kto"
            elif p["title"] in EXTRA:
                cid, how = EXTRA[p["title"]], "extra"
            else:
                hit = search(cli, p)
                time.sleep(SLEEP)
                if hit:
                    _, it, d, sim = hit
                    cid, how = str(it.get("contentid")), "search"
                    extra = {"km": round(d, 3), "sim": round(sim, 2)}
            if not cid:
                n["none"] += 1
                row["how"] = "none"
                print("TEL " + json.dumps(row, ensure_ascii=False))
                continue
            it = detail(cli, cid) or {}
            time.sleep(SLEEP)
            n[how] += 1
            ctype = str(it.get("contenttypeid") or "")
            info = intro(cli, cid, ctype)
            time.sleep(SLEEP)
            tel = clean(it.get("tel"))
            if tel or info:
                n["tel"] += 1
            row.update({"how": how, "id": cid, "type": ctype, "theirs": clean(it.get("title")), "tel": tel,
                        "info": info, "addr": clean(it.get("addr1"))})
            row.update(extra)
            print("TEL " + json.dumps(row, ensure_ascii=False))
        except OutOfBudget:
            print("한도에 닿아서 멈춤 (%d번)" % cli.used)
            break
        except Exception as e:  # 한 곳이 틀려도 나머지는 계속
            row.update({"how": "error", "err": str(e)[:160]})
            print("TEL " + json.dumps(row, ensure_ascii=False))
    print("합계 %s · 호출 %d번" % (json.dumps(n, ensure_ascii=False), cli.used))


if __name__ == "__main__":
    main()
