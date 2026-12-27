# 한국 성씨·역사 미스터리 퀴즈 (史 역사탐구)

유튜브 `역사탐구`(@allodium_history) 채널 홍보용 정적 페이지입니다.
공개 주소: **https://allodium196hyomin.github.io/history-quiz/**

- 빌드 도구 없음. `index.html` + `assets/` + `data/` 만 올리면 그대로 동작합니다.
- **내 성씨·본관 찾기**: 성씨(`박`)나 본관(`밀양 박씨`, `청해 이씨`)을 넣으면 그 가문의 미스터리 요약과
  `[▶ 이 성씨 영상 보러 가기]` 유튜브 버튼이 나옵니다. 아직 영상이 없는 성씨는
  "아직 영상 준비 중이에요 — 대신 이런 한국 성씨 미스터리도 있어요!"와 함께 대표 영상 2개를 보여 줍니다.
- 퀴즈는 **177문항 문제은행(하 57 · 중 61 · 상 59)**, 4지선다, 한 판에 10문제. 대문에서 **난이도(하·중·상)**를 고르고 바로 시작하며,
  처음 들어온 사람은 **하(입문)**가 기본으로 선택돼 있습니다.
  - 하(입문, 기본): 하 난이도 57문항에서 10문제 · 중(일반): 중 난이도 61문항에서 10문제 · 상(심화): 상 난이도 59문항에서 10문제
  - 문항마다 `difficulty`(easy/medium/hard)가 있고, 비율은 `data/questions.json`의 `levels`에 있습니다.
- `다른 문제 풀기`는 같은 난이도 비율을 유지하면서 **아직 안 푼 문항을 먼저** 냅니다.
  답한 문항은 `localStorage`(`hq_asked_v3`)에 남겨 새로고침·재방문에도 이어지고, 한 난이도를 다 풀면 가장 적게 푼 문항부터 다시 순환합니다.
  하 57문항이면 다섯 판, 상 59문항이면 다섯 판 넘게 겹치지 않습니다.
- 풀이 중에는 정답·해설을 공개하지 않고, 막힐 때 **💡 힌트 — 관련 영상 보기**로 배경 영상을 봅니다. 점수·문항별 정답/오답·해설·영상은 마지막 결과 화면에서 한꺼번에 나옵니다.
- 모바일 우선(카톡·네이버 카페 링크용), 큰 글씨·넓은 터치 영역, Open Graph 미리보기, 라이트/다크 자동.

## 대문(첫 화면) 구성 — 위에서부터 고정 순서

검색 결과가 아무리 길어도 위 두 블록은 밀리지 않습니다. 영상 목록·카드는 항상 아래(스크롤 영역)에만 둡니다.

1. **퀴즈 풀기** (`#screen-start .hero-cta`) — 제목 + `총 10문제·약 2분·4지선다` 칩 + `퀴즈 시작하기` 버튼.
   스크롤로 이 카드가 화면을 벗어나면 하단 고정 바(`#quiz-dock`)에 같은 버튼이 떠서 언제든 시작할 수 있습니다.
2. **내 성씨·본관 찾기** (`#find`) — 검색창 + 인기 성씨 칩까지만. 검색 결과(인구·계통 요약, 가문 카드, 관련 영상)는
   이 아래 별도 판(`#find-results`)에 펼쳐지고 `접기`로 닫습니다.
3. **영상 보기** (`#videos-home`) — 추천 영상 4편(`surnames.json`의 `recommend`) + 채널 링크. 대문의 영상은 항상 맨 아래.

결과 화면에서도 영상으로 이어지도록, 틀린 문제의 영상을 `틀린 N문제의 이야기` 묶음으로 위에 두고 맞힌 문제를 아래에 이어 붙입니다.
탭 이름·id를 바꿀 때는 `assets/app.js`의 `initDock()`·`runFind()`·`finish()`가 참조하는 셀렉터를 함께 고치세요.

## 설날 퍼널 — 성씨 퀴즈 → 1분 영상 → 유튜브 구독 → 가족 단톡방 공유

수익화·유료 링크·스마트스토어 없이 **무료 리포트 → 카톡 공유 → 구독**으로만 이어지는 동선입니다(2026-12-26).
버튼은 화면마다 큰 버튼 3개만 둡니다: `▶ 우리 집안 1분 영상 보기` → `🔔 유튜브 ‘역사탐구’ 구독하기`
(`https://www.youtube.com/@allodium_history?sub_confirmation=1`) → `💬 가족 단톡방에 공유하기`.

- **결과 화면**(`#result-funnel`): 점수·등급 아래, 375×667 첫 화면 안에 성씨 이름(칩) + 제목 + 세 버튼이 들어옵니다.
  - 성씨를 검색한 적이 있으면(`localStorage` `hq_myclan_v1`) 그 가문의 영상으로 연결되고 칩이 `내 성씨 · ○○씨`로 바뀝니다.
  - 처음이면 설날 특집 대표 가문 `연안 인씨`(쇼츠 `-3C4CItgjPo`)로 연결됩니다.
  - `가족 단톡방에 공유하기`는 점수 문구 + 퀴즈 주소를 `navigator.share`로 넘기고, 안 되면 클립보드 복사 + 토스트.
- **가문 카드**(성씨 검색 결과): `clans.json`에 `report`가 있는 가문(현재 `연안 인씨` → `reports/yeonan-in.html`)은
  `🧧 설날 무료 1장 리포트 보기` 버튼이 붙고, 없는 가문에는 "다른 성씨 설날 리포트도 준비 중 — 구독하고 먼저 받아보세요" 안내가 붙습니다.
- **history-cards 상호 링크**: `clans.json` 항목에 `card`(예: `https://allodium196hyomin.github.io/history-cards/gimhae-heo/`)가 있으면
  검색 결과 가문 카드에 `🃏 가문 카드 보기 →` 버튼이 붙습니다(2026-12-27: 밀양 박·우록 김·연안 인·김해 허·남양 제갈·곡부 공 6개).
  `report`가 있으면 리포트 버튼 아래에 나옵니다. `reports/yeonan-in.html` 하단 인쇄 버튼 밑에도 연안 인씨 가문 카드 링크를 둡니다.
- **리포트 페이지** `reports/yeonan-in.html`: 첫 화면에 `연안 인씨` + `▶ 우리 집안 1분 영상 보기`(쇼츠 직행, 가장 큰 빨간 버튼)
  → `🔔 구독하기` → `💬 가족 단톡방에 공유하기`(리포트 페이지 URL 공유). 아래에 1장 리포트 내용, 인쇄용 PDF·이미지 버튼,
  맨 아래에 작은 `다른 성씨 퀴즈도 풀어보기 →` 링크만 둡니다. 퀴즈를 거치지 않고 쇼츠로 바로 갑니다.
- **대문 배너** `#start-report-banner`: 퀴즈 카드 바로 아래 `설날 특집 · 연안 인씨 무료 1장 가문 리포트 보기 →`.
- GA4 이벤트: `youtube_click`(`funnel_video`·`funnel_subscribe`·`report_video`·`report_subscribe`), `share_click`, `report_view`, `report_pdf_click`.

## 파일 구조

```
index.html                화면 뼈대 (시작 / 문제 / 결과)
assets/style.css          한지·먹·인장 톤 스타일 (라이트/다크 자동)
assets/app.js             퀴즈 진행 + 성씨·본관 검색 로직
assets/og.png             카톡·카페 미리보기 이미지 (1200×630)
assets/favicon.png        파비콘
assets/apple-touch-icon.png
data/questions.json       ★ 문제 원본
data/questions.js         questions.json을 읽지 못할 때 쓰는 예비 사본 (sync_questions.py가 생성)
data/clans.json           ★ 성씨·본관 검색 항목 원본 (사람이 쓰는 글)
data/surnames.json        검색 데이터 (clans.json + 통계청 인구 → build_surnames.py가 생성)
data/surnames.js          같은 내용의 예비 사본
tools/build_questions.py      177문항 원본(난이도·정답 분포 검사 포함) 생성
tools/sync_questions.py   문제 검사(세트별 정답 분포·링크 형식) + questions.js 재생성
tools/build_surnames.py   검색 데이터 생성 (통계청 CSV 필요)
tools/check_links.py      모든 유튜브 링크 oEmbed 200 확인
tools/make_images.py      og.png·아이콘 재생성
tools/qa_funnel.py        375×667 모바일 화면 QA(퍼널·리포트 첫 화면·성씨 카드)
reports/yeonan-in.html    설날 특집 「연안 인씨」 무료 1장 리포트 (모바일 카드 뷰)
reports/surname-report-yeonan-in-sample.pdf   같은 내용 인쇄용 A4 1장 PDF
reports/yeonan-in-card.png                    같은 내용 카톡 공유용 이미지(300dpi)
```

## 새 편이 공개되면 문제 추가하는 법

1. `data/questions.json`의 `questions` 배열에 항목을 추가합니다.

```json
{
  "id": "q31",
  "set": 1,
  "theme": "제주 부씨",
  "question": "문제 문장",
  "options": ["보기1", "보기2", "보기3", "보기4"],
  "answer": 0,
  "explanation": "핵심 해설 2~3줄. 사료와 가설을 구분해서 씁니다.",
  "video": {
    "episode": "㉒",
    "title": "유튜브에 실제로 올라간 영상 제목",
    "url": "https://youtube.com/shorts/XXXXXXXXXXX"
  }
}
```

   `set`은 1~10 가운데 하나(세트마다 10문항), `difficulty`는 easy/medium/hard 가운데 하나입니다. 난이도별 문항 수와
   `levels`의 비율(합계 10)이 맞아야 하며, 정답 ①~④는 한 판에서 3/3/2/2로 퍼지고 같은 번호가 연달아 나오지 않게 앱이 골라 냅니다.
   문항을 여러 개 바꿀 때는 `tools/build_questions.py`의 `SPECS`를 고쳐 다시 만드는 편이 빠릅니다.

2. 검사 + 반영:

```bash
python3 tools/sync_questions.py
```

3. 커밋·푸시 (GitHub Pages가 1분 안에 자동 반영):

```bash
git add -A && git commit -m "퀴즈: ㉒편 추가" && git push
```

`answer`는 0부터 시작합니다(0=①, 1=②, 2=③, 3=④).
문항 수를 바꾸면 화면의 "총 10문제"·진행률·등급이 자동으로 따라갑니다.

## 성씨·본관 검색 항목 추가/수정

1. `data/clans.json`의 `entries`에 항목을 추가합니다(`surname`, `name`, `bonGwan`, `keys`, `hook`, `facts` 2~3개, `note`, `video`, 선택 `report`·`card`).
2. 검색 데이터를 다시 만듭니다(인구 수는 스크립트가 통계청 원자료에서 계산합니다).

```bash
python3 tools/build_surnames.py [101_DT_1IN15SD_F_2015.csv 경로]
```

원자료는 통계청 「성씨·본관별 인구(5인 이상) - 2015」 CSV(EUC-KR)입니다.
경로를 주지 않으면 `downloads/history/kosis/101_DT_1IN15SD_F_2015.csv`를 씁니다.

## 지켜야 할 것

- **공개된 영상만** 링크합니다. 업로드 예약·미공개 영상 URL은 넣지 않습니다(`python3 tools/check_links.py`로 확인).
- 해설은 채널 영상에서 검증한 사료 범위를 넘지 않습니다. 가설·전승은 "가설", "전승", "~라고 전합니다"로 표시합니다.
- 성씨가 같다고 같은 조상이 아니라는 점(본관·계통 구분)을 화면에 늘 적습니다.
- 개인정보(이름·주소·전화번호·계정·수익·조회수)는 넣지 않습니다. 순수한 `史 역사탐구` 페이지입니다.
- **정답 번호를 고르게 섞습니다.** `sync_questions.py`가 ①~④ 각 `ceil(n/4)`개 이하, 같은 번호 연속 금지를 검사합니다(2026-12-09 사용자 지적).
- **오답 보기도 그럴듯하게** 씁니다. 숫자는 비슷한 범위, 인물·지명·국가는 같은 범주의 실제 후보로 채웁니다.

## 배포

- 저장소: `allodium196hyomin/history-quiz` (Public)
- 브랜치: `main`, 게시 경로: `/` (GitHub Pages)
- 배포 확인:

```bash
curl -sI https://allodium196hyomin.github.io/history-quiz/ | head -1
```
