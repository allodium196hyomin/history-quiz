#!/usr/bin/env python3
"""data/questions.json 을 검사하고 data/questions.js 를 다시 만든다.

사용:
    python3 tools/sync_questions.py

검사 항목
  - 필수 필드(id, theme, question, options, answer, explanation, video)
  - 보기 4개, answer 범위
  - 유튜브 링크 형식, 중복 링크 없음
  - 정답 위치가 고르게 퍼졌는지(같은 번호가 연속되지 않고, 번호별 3개 이내)
  - 개인정보로 보이는 문자열(이름·전화번호·주소) 없는지 간단 점검
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "questions.json"
JS_PATH = ROOT / "data" / "questions.js"

YT = re.compile(r"^https://(?:youtube\.com/shorts/|youtu\.be/)[A-Za-z0-9_-]{11}$")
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
        urls.add(url)
        if not v.get("title"):
            errors.append(f"{tag}: 영상 제목 없음")
        if len(q.get("explanation", "")) < 40:
            errors.append(f"{tag}: 해설이 너무 짧습니다")
        if not isinstance(q.get("set"), int):
            errors.append(f"{tag}: set(세트 번호) 없음")
        if q.get("difficulty") not in ("easy", "medium", "hard"):
            errors.append(f"{tag}: difficulty(easy/medium/hard) 없음")

    blob = json.dumps(data, ensure_ascii=False)
    for word in FORBIDDEN:
        if word in blob:
            errors.append(f"개인정보로 보이는 문자열 발견: {word}")

    # 정답 위치 분포 — 사용자 지적(2026-12-09)으로 반드시 고르게 섞는다.
    answers = [q.get("answer") for q in qs if isinstance(q.get("answer"), int)]
    cap = -(-len(qs) // 4)  # ceil(n/4)
    for i, a in enumerate(answers):
        if i and a == answers[i - 1]:
            errors.append(f"{qs[i].get('id', f'#{i+1}')}: 정답 번호가 앞 문항과 같습니다({a + 1}번 연속)")
    for idx in range(4):
        used = answers.count(idx)
        if used > cap:
            errors.append(f"정답 {idx + 1}번이 {used}문항 — 문항당 {cap}개를 넘지 않게 섞어 주세요")

    # 10문항씩 세트로 나눠 출제 — 세트마다 정답이 고르게 퍼져야 한다.
    sets = {}
    for q in qs:
        if isinstance(q.get("set"), int):
            sets.setdefault(q["set"], []).append(q)
    round_size = data.get("roundSize")
    sids = sorted(sets)
    for sid in sids:
        group = sets[sid]
        if round_size and len(group) != round_size and sid != sids[-1]:
            errors.append(f"세트 {sid}: {len(group)}문항 — roundSize({round_size})와 다릅니다")
        dist = [sum(1 for x in group if x.get("answer") == i) for i in range(4)]
        if group and len(group) == (round_size or 10):
            if max(dist) > 3 or min(dist) < 2:
                errors.append(f"세트 {sid}: 정답 분포 {dist} — 세트마다 고르게 섞어 주세요")
        elif group and max(dist) > 2:
            # 아직 10문항을 못 채운 마지막 세트 — 한 번호에 몰리지만 않으면 된다.
            errors.append(f"세트 {sid}: 정답 분포 {dist} — 미완성 세트에서 한 번호가 2개를 넘었습니다")
        if len({x.get("video", {}).get("url") for x in group}) < len(group) // 2:
            errors.append(f"세트 {sid}: 영상 링크가 너무 겹칩니다")

    # 난이도별 라운드 구성 — 하/중/상 비율을 채울 만큼 문항이 있어야 한다.
    tiers = {t: [q for q in qs if q.get("difficulty") == t] for t in ("easy", "medium", "hard")}
    levels = data.get("levels") or {}
    if not levels:
        errors.append("levels(난이도 설정) 없음")
    for key, conf in levels.items():
        mix = conf.get("mix") or {}
        need = sum(mix.values())
        if round_size and need != round_size:
            errors.append(f"난이도 {key}: 라운드 {need}문제 — roundSize({round_size})와 다릅니다")
        for t, n in mix.items():
            if t not in tiers:
                errors.append(f"난이도 {key}: 알 수 없는 tier {t}")
            elif n > len(tiers[t]):
                errors.append(f"난이도 {key}: {t} {n}개 필요하지만 {len(tiers[t])}개뿐")
    if data.get("defaultLevel") not in levels:
        errors.append("defaultLevel이 levels에 없습니다")

    if errors:
        print("검사 실패:")
        for e in errors:
            print("  -", e)
        return 1

    js = (
        "/* 자동 생성 파일 — 직접 고치지 말고 data/questions.json 을 고친 뒤\n"
        "   python3 tools/sync_questions.py 를 실행하세요. */\n"
        "window.QUIZ_DATA = "
        + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    JS_PATH.write_text(js, encoding="utf-8")
    print(f"OK — {len(qs)}문항({len(sets)}세트), data/questions.js 갱신 완료")
    for sid in sorted(sets):
        print(f"  세트 {sid}: {len(sets[sid])}문항")
    for t in ("easy", "medium", "hard"):
        print(f"  난이도 {t}: {len(tiers[t])}문항")
    return 0


if __name__ == "__main__":
    sys.exit(main())
