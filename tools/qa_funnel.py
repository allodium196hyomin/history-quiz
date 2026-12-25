#!/usr/bin/env python3
"""설날 퍼널 화면 QA — 로컬 서버 + 모바일 375×667 Playwright 검증.

실행: python3 work/history-quiz/tools/qa_funnel.py
- 시작 화면 문항 수 표기가 실제 데이터와 맞는지
- 퀴즈 완주 후 결과 화면: 첫 화면(375×667) 안에 성씨 이름 + 1분 영상 버튼이 들어오는지
- 성씨 검색(연안 인씨·다른 성씨) 카드의 리포트 버튼/준비 중 안내
- reports/yeonan-in.html: 첫 화면에 성씨 이름 + 세 버튼이 보이는지
- 콘솔 오류 0
"""
import json
import os
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
OUT = ROOT / "work" / "history-quiz" / "tools" / "_qa"
OUT.mkdir(parents=True, exist_ok=True)

LIBS = str(ROOT / "work" / "surname-report-sample" / "libs" / "root" / "usr" / "lib" / "x86_64-linux-gnu")
EXE = "/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + (":" + os.environ["LD_LIBRARY_PATH"] if os.environ.get("LD_LIBRARY_PATH") else "")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve(directory):
    handler = partial(QuietHandler, directory=str(directory))
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def rect(pg, sel):
    return pg.evaluate(
        """(sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect();
        return {top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), text: (e.textContent||'').trim().slice(0,60), href: e.href||null}; }""",
        sel,
    )


def main():
    os.chdir(ROOT)
    srv, base = serve(HERE / ".." / "..")  # /workspace 기준으로 history-quiz 하위 서빙
    base = base + "/work/history-quiz/"
    from playwright.sync_api import sync_playwright

    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=EXE, args=["--no-sandbox", "--disable-gpu"])
        ctx = b.new_context(viewport={"width": 375, "height": 667}, device_scale_factor=2.0, locale="ko-KR", is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        pg.on("console", lambda m: errs.append(("console", m.type, m.text)) if m.type in ("error",) else None)
        pg.on("pageerror", lambda e: errs.append(("pageerror", str(e))))

        # 1) start
        pg.goto(base, wait_until="networkidle")
        pg.wait_for_timeout(600)
        start = pg.evaluate("""() => ({
          bank: document.getElementById('chip-bank').textContent,
          count: document.getElementById('chip-count').textContent,
          level: document.getElementById('level-note').textContent,
          chips: document.querySelectorAll('#find-chips .chip').length,
          banner: (document.getElementById('start-report-banner')||{}).textContent,
          data: window.QUIZ_DATA ? window.QUIZ_DATA.questions.length : null,
          desc: document.querySelector('meta[name=description]').content
        })""")
        print("START:", json.dumps(start, ensure_ascii=False))
        pg.screenshot(path=str(OUT / "01_start_375.png"))

        # 2) 설날 배너 → 리포트 페이지
        pg.click("#start-report-banner")
        pg.wait_for_load_state("networkidle")
        pg.wait_for_timeout(500)
        rep = pg.evaluate("""() => {
          const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return {top:Math.round(r.top), bottom:Math.round(r.bottom), h:Math.round(r.height), href:e.href||null, text:(e.textContent||'').trim()}; };
          return {url: location.pathname, h1: q('h1'), deck: q('.deck'), video: q('#btn-video'), sub: q('#btn-sub'), share: q('#btn-share'),
                  pdf: q('#dl-pdf'), quiz: q('#mini-quiz'), vw: innerWidth, vh: innerHeight,
                  scrollW: document.documentElement.scrollWidth};
        }""")
        print("REPORT:", json.dumps(rep, ensure_ascii=False, indent=1))
        pg.screenshot(path=str(OUT / "02_report_fold_375.png"))
        pg.screenshot(path=str(OUT / "03_report_full_375.png"), full_page=True)

        # share 버튼 (navigator.share 없음 → 복사)
        pg.click("#btn-share")
        pg.wait_for_timeout(400)
        print("SHARE toast:", pg.text_content("#toast"))

        # 3) 퀴즈 화면 → 완주 → 결과 화면 퍼널
        pg.goto(base, wait_until="networkidle")
        pg.wait_for_timeout(500)
        pg.click("#btn-start")
        pg.wait_for_timeout(400)
        for i in range(10):
            pg.click(".option[data-index='0']")
            pg.wait_for_timeout(340)
        pg.click("#btn-next")   # 마지막 문제는 '결과 보기'를 눌러야 결과 화면으로 간다
        pg.wait_for_timeout(1500)
        pg.evaluate("window.scrollTo(0, 0)")
        pg.wait_for_timeout(300)
        res = pg.evaluate("""() => {
          const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return {top:Math.round(r.top), bottom:Math.round(r.bottom), h:Math.round(r.height), href:e.href||null, text:(e.textContent||'').trim()}; };
          return {screen: document.querySelector('.screen.is-active').id, scrollY: window.scrollY, kicker: q('#funnel-kicker'), title: q('#funnel-title'),
                  video: q('#btn-funnel-video'), sub: q('#btn-funnel-sub'), share: q('#btn-funnel-share'), report: q('#funnel-report'),
                  score: q('#score-box'), grade: q('#result-title')};
        }""")
        print("RESULT (no clan):", json.dumps(res, ensure_ascii=False, indent=1))
        pg.screenshot(path=str(OUT / "04_result_fold_375.png"))

        # 4) 성씨 검색: 인 → 연안 인씨 카드
        pg.evaluate("document.getElementById('btn-find').click()")
        pg.wait_for_timeout(700)
        pg.fill("#find-input", "인")
        pg.press("#find-input", "Enter")
        pg.wait_for_timeout(700)
        card = pg.evaluate("""() => {
          const c = document.querySelector('#find-out .clan'); if (!c) return null;
          const btn = c.querySelector('.btn-report'); const v = c.querySelector('.btn-video');
          return {name: (c.querySelector('.clan-name')||{}).textContent, stats: [...c.querySelectorAll('.clan-stat')].map(x=>x.textContent),
                  video: v ? v.href : null, report: btn ? btn.href : null, reportText: btn ? btn.textContent : null};
        }""")
        print("CLAN 인:", json.dumps(card, ensure_ascii=False))
        pg.screenshot(path=str(OUT / "05_clan_yeonanin_375.png"), full_page=False)
        els = pg.evaluate("""() => { const r = document.querySelector('#find-out .btn-report')?.getBoundingClientRect(); return r ? {top:Math.round(r.top), bottom:Math.round(r.bottom)} : null; }""")
        print("report btn rect:", els)

        # 다른 성씨(김) → 준비 중 안내
        pg.fill("#find-input", "김")
        pg.press("#find-input", "Enter")
        pg.wait_for_timeout(600)
        soon = pg.evaluate("""() => { const s = document.querySelector('#find-out .clan-report-soon'); return s ? s.textContent : null; }""")
        print("CLAN 김 soon:", soon)

        # 5) 순흥 안씨 검색 → 결과 화면 퍼널이 그 가문 영상으로 바뀌는지
        pg.fill("#find-input", "순흥")
        pg.press("#find-input", "Enter")
        pg.wait_for_timeout(600)
        pg.evaluate("document.getElementById('btn-start').click()")
        pg.wait_for_timeout(400)
        for i in range(10):
            pg.click(".option[data-index='0']")
            pg.wait_for_timeout(340)
        pg.click("#btn-next")   # 마지막 문제는 '결과 보기'를 눌러야 결과 화면으로 간다
        pg.wait_for_timeout(1500)
        pg.evaluate("window.scrollTo(0, 0)")
        pg.wait_for_timeout(300)
        res2 = pg.evaluate("""() => ({kicker: document.getElementById('funnel-kicker').textContent,
            video: document.getElementById('btn-funnel-video').href, report: document.getElementById('funnel-report').href,
            reportText: document.getElementById('funnel-report').textContent})""")
        print("RESULT (my clan 순흥 안씨):", json.dumps(res2, ensure_ascii=False))
        pg.screenshot(path=str(OUT / "06_result_personalized_375.png"))

        b.close()
    srv.shutdown()
    print("ERRORS:", errs if errs else "none")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
