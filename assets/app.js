/* 한국 성씨·역사 미스터리 퀴즈 — 史 역사탐구
   문제 데이터는 data/questions.js (또는 data/questions.json)에서 읽습니다.
   새 편이 공개되면 data/questions.json에 한 항목만 추가하면 됩니다. */

(function () {
  "use strict";

  var FALLBACK_URL = "https://allodium196hyomin.github.io/history-quiz/";
  var MARKS = ["①", "②", "③", "④"];

  var GRADES = [
    { min: 1.0, title: "사료 마스터", msg: "10문제를 모두 맞혔습니다. 족보와 사료를 스스로 읽는 사람, 이 정도면 역사 탐구 채널 하나쯤은 만들 수 있겠는데요." },
    { min: 0.8, title: "숨은 역사 탐구가", msg: "웬만한 이야기는 다 꿰고 있습니다. 마지막 한두 문제만 다시 보면 만점입니다." },
    { min: 0.6, title: "성씨 박사 지망생", msg: "기본이 단단합니다. 아래 영상으로 한 바퀴 돌고 다시 풀면 단번에 올라갑니다." },
    { min: 0.4, title: "역사 산책자", msg: "절반은 맞혔습니다. 오늘 나온 이야기만 봐도 다음엔 훨씬 쉬워집니다." },
    { min: 0, title: "이제 시작하는 탐구자", msg: "괜찮습니다. 여기 나온 영상 열 편이면 다음엔 여덟 문제가 쉽게 넘어갑니다." }
  ];

  var data = null;
  var state = { index: 0, answers: [], locked: false };

  var el = {};
  var toastTimer = null;

  /* ---------- data ---------- */

  function loadData() {
    // questions.json 이 원본이다. 새 편을 추가할 때 JSON만 고쳐도 바로 반영되고,
    // 파일을 읽지 못하는 상황(로컬 file:// 등)에서만 questions.js 사본을 쓴다.
    return fetch("data/questions.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .catch(function (err) {
        if (window.QUIZ_DATA && window.QUIZ_DATA.questions && window.QUIZ_DATA.questions.length) {
          return window.QUIZ_DATA;
        }
        throw err;
      });
  }

  function total() { return data.questions.length; }

  /* ---------- helpers ---------- */

  function show(screenId) {
    ["screen-start", "screen-quiz", "screen-result"].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.classList.toggle("is-active", id === screenId);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add("is-show");
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.toast.classList.remove("is-show");
    }, 2800);
  }

  function shareUrl() {
    if (location.protocol === "http:" || location.protocol === "https:") {
      return location.origin + location.pathname.replace(/index\.html$/, "");
    }
    return FALLBACK_URL;
  }

  /* ---------- start ---------- */

  function renderStart() {
    var count = document.getElementById("chip-count");
    if (count) count.textContent = String(total());
    var sub = document.getElementById("start-sub");
    if (sub && data.subtitle) sub.textContent = data.subtitle;
  }

  function startQuiz() {
    state.index = 0;
    state.answers = new Array(total()).fill(null);
    state.locked = false;
    renderQuestion();
    show("screen-quiz");
  }

  /* ---------- question ---------- */

  function renderQuestion() {
    var q = data.questions[state.index];
    state.locked = false;

    el.progressLabel.textContent = "문제 " + (state.index + 1) + " / " + total();
    el.qTheme.textContent = q.theme || "역사 미스터리";
    el.qNo.textContent = "Q" + (state.index + 1);
    el.qText.textContent = q.question;

    el.options.innerHTML = "";
    q.options.forEach(function (text, i) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option";
      btn.setAttribute("data-index", String(i));

      var mark = document.createElement("span");
      mark.className = "opt-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = MARKS[i] || String(i + 1);

      var label = document.createElement("span");
      label.className = "opt-text";
      label.textContent = text;

      var flag = document.createElement("span");
      flag.className = "opt-flag";

      btn.appendChild(mark);
      btn.appendChild(label);
      btn.appendChild(flag);
      btn.addEventListener("click", function () { select(i); });

      li.appendChild(btn);
      el.options.appendChild(li);
    });

    el.feedbackSlot.innerHTML = "";
    updateProgress();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateProgress() {
    var answered = 0;
    for (var i = 0; i < state.answers.length; i++) {
      if (state.answers[i] !== null) answered++;
    }
    var filled = state.index + (state.locked ? 1 : 0);
    var percent = Math.round((filled / total()) * 100);
    el.progressFill.style.width = percent + "%";
    el.progressCount.textContent = percent + "%";
    el.progressBar.setAttribute("aria-valuemax", String(total()));
    el.progressBar.setAttribute("aria-valuenow", String(answered));
  }

  function correctCount() {
    return state.answers.reduce(function (acc, value, i) {
      return acc + (value === data.questions[i].answer ? 1 : 0);
    }, 0);
  }

  function select(choice) {
    if (state.locked) return;
    state.locked = true;
    state.answers[state.index] = choice;

    var q = data.questions[state.index];
    var isRight = choice === q.answer;

    Array.prototype.forEach.call(el.options.querySelectorAll(".option"), function (btn, i) {
      btn.disabled = true;
      if (i === q.answer) {
        btn.classList.add("is-correct");
        btn.querySelector(".opt-flag").textContent = "정답";
      } else if (i === choice) {
        btn.classList.add("is-wrong");
        btn.querySelector(".opt-flag").textContent = "내 선택";
      } else {
        btn.classList.add("is-dim");
      }
    });

    renderFeedback(q, isRight, choice);
    updateProgress();
  }

  function renderFeedback(q, isRight, choice) {
    var box = document.createElement("div");
    box.className = "feedback " + (isRight ? "ok" : "no");

    var head = document.createElement("p");
    head.className = "feedback-head";
    var mark = document.createElement("span");
    mark.className = "mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = isRight ? "✓" : "✕";
    var headText = document.createElement("span");
    headText.textContent = isRight
      ? "정답입니다!"
      : "아쉽습니다. 정답은 " + (MARKS[q.answer] || String(q.answer + 1)) + "번";
    head.appendChild(mark);
    head.appendChild(headText);

    var exp = document.createElement("p");
    exp.className = "exp";
    exp.textContent = q.explanation;

    var video = document.createElement("a");
    video.className = "btn btn-video";
    video.href = q.video.url;
    video.target = "_blank";
    video.rel = "noopener";
    video.textContent = "▶ 이 이야기 영상으로 보기";
    video.setAttribute("aria-label", "유튜브 영상으로 보기: " + q.video.title);

    var next = document.createElement("button");
    next.type = "button";
    next.className = "btn btn-primary";
    next.id = "btn-next";
    var last = state.index === total() - 1;
    next.textContent = last ? "결과 보기" : "다음 문제";
    next.addEventListener("click", function () {
      if (last) finish();
      else { state.index += 1; renderQuestion(); }
    });

    box.appendChild(head);
    box.appendChild(exp);
    box.appendChild(video);
    box.appendChild(next);

    el.feedbackSlot.innerHTML = "";
    el.feedbackSlot.appendChild(box);

    window.requestAnimationFrame(function () {
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  /* ---------- result ---------- */

  function finish() {
    var score = correctCount();
    var ratio = score / total();
    var grade = GRADES[GRADES.length - 1];
    for (var i = 0; i < GRADES.length; i++) {
      if (ratio >= GRADES[i].min) { grade = GRADES[i]; break; }
    }

    el.scoreValue.textContent = String(score);
    el.scoreTotal.textContent = "/ " + total();
    el.scoreBox.style.setProperty("--p", String(Math.round(ratio * 100)));
    el.resultTitle.textContent = grade.title;
    el.gradeMsg.textContent = grade.msg;

    el.videoList.innerHTML = "";
    data.questions.forEach(function (q, i) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.className = "video-item";
      a.href = q.video.url;
      a.target = "_blank";
      a.rel = "noopener";

      var ep = document.createElement("span");
      ep.className = "ep";
      ep.textContent = q.video.episode || "영상";

      var vt = document.createElement("span");
      vt.className = "vt";
      vt.textContent = q.video.title;

      var vs = document.createElement("span");
      vs.className = "vs " + (state.answers[i] === q.answer ? "ok" : "no");
      vs.setAttribute("aria-label", state.answers[i] === q.answer ? "맞힌 문제" : "틀린 문제");

      a.appendChild(ep);
      a.appendChild(vt);
      a.appendChild(vs);
      li.appendChild(a);
      el.videoList.appendChild(li);
    });

    el.shareFallback.classList.remove("is-open");
    show("screen-result");
  }

  /* ---------- share ---------- */

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function onShare() {
    var url = shareUrl();
    var text = "한국 성씨·역사 미스터리 퀴즈 (" + total() + "문제·2분)\n" + url;

    copyText(text).then(function (ok) {
      if (ok) {
        toast("퀴즈 링크를 복사했습니다. 카톡·카페에 붙여넣어 보세요!");
      } else {
        el.shareUrl.value = url;
        el.shareFallback.classList.add("is-open");
        el.shareUrl.focus();
        el.shareUrl.select();
        toast("주소를 길게 눌러 복사해 주세요.");
      }
    });
  }

  /* ---------- init ---------- */

  function init() {
    el.progressLabel = document.getElementById("progress-label");
    el.progressCount = document.getElementById("progress-count");
    el.progressFill = document.getElementById("progress-fill");
    el.progressBar = document.getElementById("progress-bar");
    el.qTheme = document.getElementById("q-theme");
    el.qNo = document.getElementById("q-no");
    el.qText = document.getElementById("q-text");
    el.options = document.getElementById("options");
    el.feedbackSlot = document.getElementById("feedback-slot");
    el.scoreBox = document.getElementById("score-box");
    el.scoreValue = document.getElementById("score-value");
    el.scoreTotal = document.getElementById("score-total");
    el.resultTitle = document.getElementById("result-title");
    el.gradeMsg = document.getElementById("grade-msg");
    el.videoList = document.getElementById("video-list");
    el.shareFallback = document.getElementById("share-fallback");
    el.shareUrl = document.getElementById("share-url");
    el.toast = document.getElementById("toast");

    document.getElementById("btn-start").addEventListener("click", startQuiz);
    document.getElementById("btn-again").addEventListener("click", startQuiz);
    document.getElementById("btn-share").addEventListener("click", onShare);

    document.addEventListener("keydown", function (e) {
      var active = document.getElementById("screen-quiz").classList.contains("is-active");
      if (!active) return;
      if (!state.locked && /^[1-4]$/.test(e.key)) {
        var idx = parseInt(e.key, 10) - 1;
        if (idx < data.questions[state.index].options.length) {
          e.preventDefault();
          select(idx);
        }
        return;
      }
      if (state.locked && (e.key === "Enter" || e.key === " ")) {
        var nextBtn = document.getElementById("btn-next");
        if (nextBtn && document.activeElement === document.body) {
          e.preventDefault();
          nextBtn.click();
        }
      }
    });

    loadData().then(function (loaded) {
      data = loaded;
      if (!data.questions || !data.questions.length) throw new Error("문제 데이터가 비어 있습니다.");
      renderStart();
    }).catch(function (err) {
      var sub = document.getElementById("start-sub");
      if (sub) sub.textContent = "문제를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
      if (window.console) console.error("quiz data load failed:", err);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
