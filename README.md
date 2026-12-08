# 한국 성씨·역사 미스터리 퀴즈 (史 역사탐구)

유튜브 `역사탐구`(@allodium_history) 채널 홍보용 정적 퀴즈 페이지입니다.
공개 주소: **https://allodium196hyomin.github.io/history-quiz/**

- 빌드 도구 없음. `index.html` + `assets/` + `data/` 만 올리면 그대로 동작합니다.
- 문제 10개, 4지선다, 정답을 고르면 즉시 해설 + 관련 유튜브 영상 버튼.
- 모바일 우선(카톡·네이버 카페 링크용), 큰 글씨·넓은 터치 영역, Open Graph 미리보기 지원.

## 파일 구조

```
index.html                화면 뼈대 (시작 / 문제 / 결과)
assets/style.css          한지·먹·인장 톤 스타일 (라이트/다크 자동)
assets/app.js             퀴즈 진행 로직
assets/og.png             카톡·카페 미리보기 이미지 (1200×630)
assets/favicon.png        파비콘
assets/apple-touch-icon.png
data/questions.json       ★ 문제 원본 (여기만 고치면 됩니다)
data/questions.js         questions.json을 읽지 못할 때 쓰는 예비 사본 (sync_questions.py가 생성)
tools/sync_questions.py   검사 + questions.js 재생성
tools/make_images.py      og.png·아이콘 재생성
```

## 새 편이 공개되면 문제 추가하는 법

1. `data/questions.json`의 `questions` 배열 끝에 한 항목을 추가합니다.

```json
{
  "id": "q11",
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
페이지는 항상 `data/questions.json`을 먼저 읽으므로, JSON만 고쳐서 push해도 바로 반영됩니다(questions.js는 예비 사본).

## 지켜야 할 것

- **공개된 영상만** 링크합니다. 업로드 예약·미공개 영상 URL은 넣지 않습니다.
- 해설은 채널 영상에서 검증한 사료 범위를 넘지 않습니다. 가설·전승은 "가설", "전승", "~라고 전합니다"로 표시합니다.
- 개인정보(이름·주소·전화번호·계정·수익·조회수)는 넣지 않습니다. 순수한 `史 역사탐구` 페이지입니다.
- 영상 링크는 `https://youtube.com/shorts/{영상ID}` 형식만 사용합니다(검사 스크립트가 확인).

## 배포

- 저장소: `allodium196hyomin/history-quiz` (Public)
- 브랜치: `main`, 게시 경로: `/` (GitHub Pages)
- 배포 확인:

```bash
curl -sI https://allodium196hyomin.github.io/history-quiz/ | head -1
```
