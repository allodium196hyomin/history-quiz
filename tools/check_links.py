#!/usr/bin/env python3
"""링크 점검 — data/questions.json·data/surnames.json 의 유튜브 링크가 실제로 열리는지 확인한다.

사용:
    python3 tools/check_links.py

영상별로 oEmbed(https://www.youtube.com/oembed)를 한 번씩 호출해
HTTP 200 과 제목을 확인한다. 공개되지 않은 영상은 401/404 가 나온다.
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def urls():
    out = []

    def add(url, label):
        if url and url not in [u for u, _ in out]:
            out.append((url, label))

    q = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))
    for item in q["questions"]:
        add(item["video"]["url"], f"{item['id']} {item['video']['episode']}")
    s = json.loads((ROOT / "data" / "surnames.json").read_text(encoding="utf-8"))
    for e in s["entries"]:
        add((e.get("video") or {}).get("url"), e["id"])
    for r in s.get("recommend") or []:
        add(r.get("url"), "recommend")
    return out


def main():
    bad = 0
    for url, label in urls():
        api = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe="")
        try:
            with urllib.request.urlopen(api, timeout=15) as res:
                code = res.status
                body = res.read().decode("utf-8")
        except Exception as exc:  # HTTPError 포함
            code = getattr(exc, "code", 0)
            body = ""
        title = json.loads(body).get("title", "") if body else ""
        mark = "OK " if code == 200 else "BAD"
        if code != 200:
            bad += 1
        print(f"{mark} {code} {label} {url} {title[:48]}")
        time.sleep(0.4)
    print(f"\n총 {len(urls())}개 링크 · 실패 {bad}개")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
