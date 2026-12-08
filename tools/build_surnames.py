#!/usr/bin/env python3
"""data/clans.json + 통계청 원자료 → data/surnames.json · data/surnames.js

사용:
    python3 tools/build_surnames.py [성씨본관_CSV경로]

CSV는 통계청 「성씨·본관별 인구(5인 이상) - 2015」 원자료
(`101_DT_1IN15SD_F_2015.csv`, EUC-KR)입니다. 경로를 주지 않으면
KOSIS에서 내려받아 둔 기본 경로를 씁니다.

하는 일
  1) 성씨별(한글 음 기준) 인구 합계와 본관별 인구(3,000명 이상 + 지정 본관)를 뽑는다.
  2) clans.json의 각 항목에 통계 문장(stats)을 붙인다.
  3) 검사: 필수 필드, 유튜브 링크 형식, 중복 링크, 개인정보 문자열.
  4) data/surnames.json 을 쓰고, file:// 에서도 동작하도록 data/surnames.js 사본을 만든다.
"""
import csv
import io
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLANS = ROOT / "data" / "clans.json"
OUT_JSON = ROOT / "data" / "surnames.json"
OUT_JS = ROOT / "data" / "surnames.js"

DEFAULT_CSV = Path("/workspace/downloads/history/kosis/101_DT_1IN15SD_F_2015.csv")

YT = re.compile(r"^https://youtube\.com/shorts/[A-Za-z0-9_-]{11}$")
FORBIDDEN = ["박효민", "06566", "서초대로", "6258-5072", "allodium196@"]
BG_MIN = 3000
BG_ALWAYS = {"우록", "화산", "서촉", "광동", "번시"}


def load_stats(path: Path):
    text = path.read_bytes().decode("euc-kr")
    rows = list(csv.reader(io.StringIO(text)))
    total = None
    surnames = {}
    bgs = []
    cur = None
    for r in rows:
        if not r or not r[0].startswith("'"):
            continue
        code, name = r[0], r[1].strip()
        try:
            value = int(float(r[3]))
        except (IndexError, ValueError):
            continue
        if len(code) == 5:
            if name == "전국":
                total = value
                cur = None
            elif "(" in name and name != "기타":
                cur = name.split("(")[0].strip()
                surnames[cur] = surnames.get(cur, 0) + value
            else:
                cur = None
        elif len(code) == 9 and cur:
            bgs.append((name.replace(" ", ""), cur, value))
    if not total:
        raise SystemExit("원자료에서 전국 인구를 찾지 못했습니다.")
    index = {}
    full = {}
    for bg, surname, value in bgs:
        full.setdefault(bg, {})[surname] = full.setdefault(bg, {}).get(surname, 0) + value
        if value >= BG_MIN or bg in BG_ALWAYS:
            index.setdefault(bg, []).append([surname, value])
    for bg in index:
        index[bg].sort(key=lambda x: -x[1])
    return {"total": total, "surnames": surnames, "bonGwan": index, "bonGwanAll": full}


def comma(n):
    return format(n, ",")


def pct(part, whole):
    share = part / whole * 100 if whole else 0
    return f"{share:.1f}%" if share >= 0.5 else None


def with_pct(base, part, whole):
    share = pct(part, whole)
    return f"{base} · 인구의 {share}" if share else base


def stats_for(entry, stats):
    total = stats["total"]
    sur = stats["surnames"]
    out = []
    names = entry.get("surnameAll") or [entry["surname"]]
    if entry.get("surnameAll"):
        out.append(" · ".join(f"{s}씨 {comma(sur.get(s, 0))}명" for s in names))
        s = sum(sur.get(n, 0) for n in names)
        out.append(with_pct(f"합계 {comma(s)}명", s, total))
    else:
        s = sur.get(entry["surname"], 0)
        out.append(with_pct(f"{entry["surname"]}씨 {comma(s)}명", s, total))
    bgs = entry.get("bonGwan") or []
    value = sum(
        (stats["bonGwanAll"].get(bg) or {}).get(entry["surname"], 0) for bg in bgs
    )
    if value:
        label = "·".join(bgs)
        share = value / s * 100 if s else 0
        tail = f" · {entry["surname"]}씨의 {share:.1f}%" if share >= 0.5 else ""
        out.append(f"{label} {entry["surname"]}씨 {comma(value)}명{tail}")
    return out


def main():
    csv_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_CSV
    stats = load_stats(csv_path)
    clans = json.loads(CLANS.read_text(encoding="utf-8"))
    errors = []
    seen = set()
    for e in clans["entries"]:
        tag = e.get("id", "?")
        for key in ("id", "surname", "name", "hook", "facts", "video"):
            if not e.get(key):
                errors.append(f"{tag}: '{key}' 없음")
        if e.get("surname") and e["surname"] not in stats["surnames"] and not e.get("surnameAll"):
            errors.append(f"{tag}: 통계에 없는 성씨 {e['surname']!r}")
        facts = e.get("facts") or []
        if not (2 <= len(facts) <= 3):
            errors.append(f"{tag}: facts 는 2~3개여야 합니다({len(facts)}개)")
        v = e.get("video") or {}
        if not YT.match(v.get("url", "")):
            errors.append(f"{tag}: 유튜브 링크 형식 오류 {v.get('url')!r}")
        if v.get("url") in seen:
            errors.append(f"{tag}: 영상 링크 중복 {v.get('url')}")
        seen.add(v.get("url"))
        if not v.get("title") or not v.get("episode"):
            errors.append(f"{tag}: 영상 제목/편 표기 없음")
        keys = [e["name"], e["surname"]] + (e.get("keys") or []) + (e.get("bonGwan") or [])
        if len(keys) > 12:
            errors.append(f"{tag}: 검색어가 너무 많습니다")
    for r in clans.get("recommend", []):
        if not YT.match(r.get("url", "")):
            errors.append(f"recommend: 링크 형식 오류 {r.get('url')!r}")

    blob = json.dumps(clans, ensure_ascii=False)
    for word in FORBIDDEN:
        if word in blob:
            errors.append(f"개인정보로 보이는 문자열 발견: {word}")

    if errors:
        print("검사 실패:")
        for e in errors:
            print("  -", e)
        return 1

    entries = []
    for e in clans["entries"]:
        item = dict(e)
        item["stats"] = stats_for(e, stats)
        entries.append(item)

    data = {
        "version": clans["version"],
        "source": "통계청 2015년 인구주택총조사(성씨·본관별 인구, 5인 이상)",
        "title": clans["title"],
        "chips": clans["chips"],
        "note": clans["note"],
        "total": stats["total"],
        "surnames": stats["surnames"],
        "bonGwan": stats["bonGwan"],
        "entries": entries,
        "recommend": clans["recommend"],
    }
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_JS.write_text(
        "/* 자동 생성 파일 — 직접 고치지 말고 data/clans.json 을 고친 뒤\n"
        "   python3 tools/build_surnames.py 를 실행하세요. */\n"
        "window.SURNAME_DATA = "
        + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(
        f"OK — 성씨 {len(stats['surnames'])}종 · 본관 {len(stats['bonGwan'])}종 · "
        f"가문 항목 {len(entries)}개 → data/surnames.json ({OUT_JSON.stat().st_size // 1024}KB)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
