#!/usr/bin/env python3
"""data/questions.json 을 검사하고 data/questions.js 를 다시 만든다.

사용:
    python3 tools/sync_questions.py

검사 항목
  - 필수 필드(id, theme, question, options, answer, explanation, video)
  - 보기 4개, answer 범위
  - 유튜브 링크 형식, 중복 링크 없음
  - 개인정보로 보이는 문자열(이름·전화번호·주소) 없는지 간단 점검
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "questions.json"
JS_PATH = ROOT / "data" / "questions.js"

YT = re.compile(r"^https://youtube\.com/shorts/[A-Za-z0-9_-]{11}$")
FORBIDDEN = ["박효민", "06566", "서초대로", "6258-5072", "allodium196@gmail"]


def main():
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    qs = data.get("questions", [])
    errors = []
    urls = set()

    if not qs:
        errors.append("questions 가 비어 있습니다.")

    for i, q in enumerate(qs, 1):
        tag = q.get("id", f"#{i}")
        for key in ("id", "theme", "question", "options", "answer", "explanation", "video"):
            if key not in q:
                errors.append(f"{tag}: '{key}' 없음")
        opts = q.get("options", [])
        if len(opts) != 4:
            errors.append(f"{tag}: 보기가 4개가 아닙니다({len(opts)}개)")
        if not isinstance(q.get("answer"), int) or not (0 <= q.get("answer", -1) < len(opts)):
            errors.append(f"{tag}: answer 범위 오류")
        if len(set(opts)) != len(opts):
            errors.append(f"{tag}: 보기 중복")
        v = q.get("video", {})
        url = v.get("url", "")
        if not YT.match(url):
            errors.append(f"{tag}: 유튜브 링크 형식 오류 {url!r}")
        if url in urls:
            errors.append(f"{tag}: 영상 링크 중복 {url}")
        urls.add(url)
        if not v.get("title"):
            errors.append(f"{tag}: 영상 제목 없음")
        if len(q.get("explanation", "")) < 40:
            errors.append(f"{tag}: 해설이 너무 짧습니다")

    blob = json.dumps(data, ensure_ascii=False)
    for word in FORBIDDEN:
        if word in blob:
            errors.append(f"개인정보로 보이는 문자열 발견: {word}")

    if errors:
        print("검사 실패:")
        for e in errors:
            print("  -", e)
        return 1

    js = (
        "/* 자동 생성 파일 — 직접 고치지 말고 data/questions.json 을 고친 뒤\n"
        "   python3 tools/sync_questions.py 를 실행하세요. */\n"
        "window.QUIZ_DATA = "
        + json.dumps(data, ensure_ascii=False, indent=2)
        + ";\n"
    )
    JS_PATH.write_text(js, encoding="utf-8")
    print(f"OK — {len(qs)}문항, data/questions.js 갱신 완료")
    return 0


if __name__ == "__main__":
    sys.exit(main())
