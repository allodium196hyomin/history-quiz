/* 한국 성씨·역사 미스터리 퀴즈 — 史 역사탐구
   문제 데이터는 data/questions.json, 성씨·본관 검색 데이터는 data/surnames.json 에서 읽습니다.
   새 편이 공개되면 JSON만 고치면 됩니다(문제는 tools/sync_questions.py, 검색은 tools/build_surnames.py). */

(function () {
  "use strict";

  var FALLBACK_URL = "https://allodium196hyomin.github.io/history-quiz/";
  var SUB_URL = "https://www.youtube.com/@allodium_history?sub_confirmation=1";
  // 설날 퍼널 기본값 — 아직 내 성씨를 찾지 않은 사람에게 보여 줄 대표 가문(연안 인씨)
  var FEATURED = {
    id: "yeonan-in",
    kicker: "설날 특집 · 연안 인씨",
    name: "연안 인씨",
    videoUrl: "https://www.youtube.com/shorts/-3C4CItgjPo",
    reportUrl: "reports/yeonan-in.html"
  };
  var MARKS = ["①", "②", "③", "④"];

  var GRADES = [
    { min: 1.0, title: "사료 마스터", msg: "전부 맞혔습니다. 족보와 사료를 스스로 읽는 사람, 이 정도면 역사 탐구 채널 하나쯤은 만들 수 있겠는데요." },
    { min: 0.8, title: "숨은 역사 탐구가", msg: "웬만한 이야기는 다 꿰고 있습니다. 마지막 한두 문제만 다시 보면 만점입니다." },
    { min: 0.6, title: "성씨 박사 지망생", msg: "기본이 단단합니다. 아래 영상으로 한 바퀴 돌고 다시 풀면 단번에 올라갑니다." },
    { min: 0.4, title: "역사 산책자", msg: "절반은 맞혔습니다. 오늘 나온 이야기만 봐도 다음엔 훨씬 쉬워집니다." },
    { min: 0, title: "이제 시작하는 탐구자", msg: "괜찮습니다. 여기 나온 영상 몇 편이면 다음엔 여덟 문제가 쉽게 넘어갑니다." }
  ];

  var data = null;
  var sdata = null;
  var state = {
    index: 0,
    answers: [],
    round: [],
    level: "easy",
    askedCount: {},
    counted: {},
    locked: false,
    finished: false,
    score: 0,
    gradeTitle: "",
    heroVisible: true,
    myClan: null
  };

  var el = {};
  var toastTimer = null;

  /* ---------- GA4 측정 ----------
     측정 ID는 index.html의 gtag 설정에 있다. 스크립트가 차단되었거나 아직 로드되지
     않았으면 조용히 넘어가서 퀴즈 동작에는 영향을 주지 않는다. */

  function track(name, params) {
    if (typeof window.gtag !== "function") return;
    try { window.gtag("event", name, params || {}); } catch (e) {}
  }

  function youtubeLocation(a) {
    if (a.id === "q-hint") return "quiz_hint";
    if (a.id === "btn-channel") return "result_channel";
    if (a.id === "btn-funnel-video") return "funnel_video";
    if (a.id === "btn-funnel-sub") return "funnel_subscribe";
    if (a.id === "btn-channel-2") return "review_channel";
    if (a.classList && a.classList.contains("rev-video")) return "review_video";
    if (a.closest && a.closest("#home-videos")) return "home_video";
    if (a.closest && a.closest("#find-out")) return "clan_result";
    if (a.closest && a.closest(".site-foot")) return "footer";
    return "other";
  }

  /* ---------- data ---------- */

  function loadQuestions() {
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

  function loadSurnames() {
    return fetch("data/surnames.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .catch(function (err) {
        if (window.SURNAME_DATA && window.SURNAME_DATA.entries) return window.SURNAME_DATA;
        throw err;
      });
  }

  function roundSize() {
    return (data && data.roundSize) || 10;
  }

  function total() { return state.round.length || roundSize(); }

  function levels() { return (data && data.levels) || {}; }

  function levelInfo(key) {
    var conf = levels()[key];
    if (conf) return conf;
    var first = Object.keys(levels())[0];
    return first ? levels()[first] : { label: "하", name: "입문", mix: { easy: 10 }, note: "" };
  }

  function levelText(key) {
    var conf = levelInfo(key);
    return conf.label + "(" + conf.name + ")";
  }

  function shuffle(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function timesAsked(q) {
    return state.askedCount[q.id] || 0;
  }

  /* ---------- 푼 문제 기록 ----------
     148문항 문제은행에서 '아직 안 푼 문제'를 먼저 내려면, 한 번이라도 답한 문항을
     기억해야 한다. 새로고침·재방문에도 이어지도록 localStorage에 남기고,
     문제 목록에 없는 옛 id는 버린다. 답을 고른 순간에만 한 번 센다. */

  var ASKED_STORE = "hq_asked_v3";

  function loadAsked() {
    try {
      var raw = window.localStorage.getItem(ASKED_STORE);
      if (!raw) return {};
      var saved = JSON.parse(raw);
      var ids = {};
      data.questions.forEach(function (q) { ids[q.id] = true; });
      var out = {};
      Object.keys(saved).forEach(function (id) {
        var n = saved[id];
        if (ids[id] && typeof n === "number" && n > 0) out[id] = Math.min(n, 9);
      });
      return out;
    } catch (e) { return {}; }
  }

  function saveAsked() {
    try { window.localStorage.setItem(ASKED_STORE, JSON.stringify(state.askedCount)); } catch (e) {}
  }

  function countAsked(q) {
    if (!q || state.counted[q.id]) return;
    state.counted[q.id] = true;
    state.askedCount[q.id] = timesAsked(q) + 1;
    saveAsked();
  }

  /* 정답 번호가 연달아 나오지 않도록 순서를 섞는다.
     남은 문항이 가장 많은 번호부터, 바로 앞 번호만 피해서 집어 간다. 한 판에 같은 번호는 3개까지라 항상 가능하다. */
  function spreadAnswers(list) {
    var byAns = [[], [], [], []];
    shuffle(list).forEach(function (q) { byAns[q.answer].push(q); });
    var out = [];
    var last = -1;
    while (out.length < list.length) {
      var order = shuffle([0, 1, 2, 3]);
      var pick = -1;
      for (var i = 0; i < order.length; i++) {
        var a = order[i];
        if (a === last || !byAns[a].length) continue;
        if (pick < 0 || byAns[a].length > byAns[pick].length) pick = a;
      }
      if (pick < 0) {
        for (var j = 0; j < 4; j++) { if (byAns[j].length) { pick = j; break; } }
      }
      out.push(byAns[pick].pop());
      last = pick;
    }
    return out;
  }

  /* 난이도 비율대로 한 판(10문항)을 고른다.
     - 아직 안 푼(적게 푼) 문항을 먼저: 후보 중 '가장 적게 푼 횟수'인 문항만 남기고 고른다.
     - 그 안에서 정답 번호가 지금까지 가장 적게 나온 것을 골라 ①~④를 고르게 퍼뜨린다.
     - 정답 번호를 맞추려고 이미 푼 문항을 앞세우지 않는다(2026-12-09 수정). */
  function buildRound(levelKey) {
    var mix = levelInfo(levelKey).mix;
    var picked = [];
    var usedByAnswer = [0, 0, 0, 0];

    Object.keys(mix).forEach(function (tier) {
      var pool = shuffle(
        data.questions.filter(function (q) {
          return q.difficulty === tier && picked.indexOf(q) < 0;
        })
      ).sort(function (a, b) {
        return timesAsked(a) - timesAsked(b);
      });

      for (var n = 0; n < mix[tier] && pool.length; n++) {
        var fewest = Infinity;
        for (var t = 0; t < pool.length; t++) {
          fewest = Math.min(fewest, timesAsked(pool[t]));
        }
        var pickAt = 0;
        var bestUsed = Infinity;
        for (var i = 0; i < pool.length; i++) {
          if (timesAsked(pool[i]) !== fewest) continue;
          if (usedByAnswer[pool[i].answer] < bestUsed) {
            bestUsed = usedByAnswer[pool[i].answer];
            pickAt = i;
          }
        }
        var q = pool.splice(pickAt, 1)[0];
        usedByAnswer[q.answer] += 1;
        picked.push(q);
      }
    });

    // 아직 자리가 남았으면(난이도 풀이 모자랄 때) 나머지에서 채운다.
    if (picked.length < roundSize()) {
      var rest = shuffle(data.questions.filter(function (q) { return picked.indexOf(q) < 0; }))
        .sort(function (a, b) { return timesAsked(a) - timesAsked(b); });
      while (picked.length < roundSize() && rest.length) picked.push(rest.shift());
    }

    return spreadAnswers(picked);
  }

  function unseenCount() {
    var mix = levelInfo(state.level).mix;
    var n = 0;
    data.questions.forEach(function (q) {
      if (mix[q.difficulty] && !state.askedCount[q.id]) n++;
    });
    return n;
  }

  /* ---------- helpers ---------- */

  function show(screenId) {
    ["screen-start", "screen-quiz", "screen-result"].forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.classList.toggle("is-active", id === screenId);
    });
    syncDock();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- 하단 고정 CTA ----------
     대문 맨 위의 퀴즈 카드가 스크롤로 화면을 벗어나면, 하단에 같은 버튼을 띄워
     검색 결과를 보는 중에도 퀴즈를 바로 시작할 수 있게 한다. */

  function syncDock() {
    if (!el.dock) return;
    var onStart = document.getElementById("screen-start").classList.contains("is-active");
    var show = onStart && state.heroVisible === false;
    el.dock.hidden = !show;
    document.body.classList.toggle("has-dock", show);
  }

  function initDock() {
    el.dock = document.getElementById("quiz-dock");
    if (!el.dock) return;
    var dockBtn = document.getElementById("btn-start-dock");
    if (dockBtn) dockBtn.addEventListener("click", startQuiz);

    var cta = document.querySelector("#screen-start .hero-cta");
    if (!cta || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(
      function (entries) {
        state.heroVisible = entries[0].isIntersecting;
        syncDock();
      },
      { threshold: 0, rootMargin: "-8px 0px 0px 0px" }
    );
    io.observe(cta);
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

  function num(n) {
    try { return Number(n).toLocaleString("ko-KR"); }
    catch (e) { return String(n); }
  }

  function node(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- start ---------- */

  function renderStart() {
    var count = document.getElementById("chip-count");
    if (count) count.textContent = String(roundSize());
    var bank = document.getElementById("chip-bank");
    if (bank && data.questions) bank.textContent = String(data.questions.length);
    var kicker = document.getElementById("kicker");
    if (kicker) kicker.textContent = "史 역사탐구 · " + roundSize() + "문 " + roundSize() + "답";
    renderHomeVideos();
  }

  /* ---------- 난이도(하·중·상) ---------- */

  var LEVEL_STORE = "hq_level2";

  function setLevel(key, persist) {
    var conf = levels()[key];
    if (!conf) return;
    state.level = key;

    Array.prototype.forEach.call(document.querySelectorAll(".level-opt"), function (btn) {
      var on = btn.getAttribute("data-level") === key;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });

    var note = document.getElementById("level-note");
    if (note) note.textContent = conf.label + "(" + conf.name + ") · " + conf.note;

    var dockMeta = document.getElementById("dock-meta");
    if (dockMeta) dockMeta.textContent = conf.label + " 난이도 · 총 " + roundSize() + "문제";

    if (persist) {
      try { window.localStorage.setItem(LEVEL_STORE, key); } catch (e) {}
    }
  }

  function initLevel() {
    var box = document.getElementById("level-pick");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll(".level-opt"), function (btn) {
      btn.addEventListener("click", function () {
        setLevel(btn.getAttribute("data-level"), true);
      });
    });
    var saved = "";
    try { saved = window.localStorage.getItem(LEVEL_STORE) || ""; } catch (e) { saved = ""; }
    setLevel(levels()[saved] ? saved : (data.defaultLevel || "easy"), false);
  }

  /* 대문 하단 ‘3) 영상 보기’ — 추천 영상 목록 */
  function renderHomeVideos() {
    if (!el.homeVideos || !sdata || !sdata.recommend || !sdata.recommend.length) return;
    el.homeVideos.innerHTML = "";
    sdata.recommend.slice(0, 4).forEach(function (r) {
      var li = document.createElement("li");
      var a = node("a", "video-item");
      a.href = r.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.appendChild(node("span", "ep", r.episode || "영상"));
      var t = node("span", "vt");
      t.appendChild(node("b", null, r.title));
      if (r.why) t.appendChild(node("small", null, r.why));
      a.appendChild(t);
      a.appendChild(node("span", "vs-arrow", "▶"));
      li.appendChild(a);
      el.homeVideos.appendChild(li);
    });
  }

  function startQuiz() {
    if (!data || !data.questions || !data.questions.length) return;
    var round = buildRound(state.level);
    if (!round.length) round = data.questions.slice(0, roundSize());

    state.round = round;
    state.index = 0;
    state.answers = new Array(round.length).fill(null);
    state.locked = false;
    state.finished = false;
    state.score = 0;
    state.gradeTitle = "";
    state.counted = {};
    track("quiz_start", { level: state.level, question_count: round.length });
    if (state.advanceTimer) { window.clearTimeout(state.advanceTimer); state.advanceTimer = null; }
    renderQuestion();
    show("screen-quiz");
  }

  /* ---------- question ----------
     풀이 중에는 정답·해설을 보여 주지 않는다. 답을 고르면 바로 다음 문제로 넘어가고,
     정답 공개는 마지막 결과 화면에서 한꺼번에 한다. */

  function renderQuestion() {
    var q = state.round[state.index];
    var picked = state.answers[state.index];
    var last = state.index === total() - 1;

    el.progressLabel.textContent = "문제 " + (state.index + 1) + " / " + total();
    el.qTheme.textContent = q.theme || "역사 미스터리";
    el.qNo.textContent = "Q" + (state.index + 1);
    el.qText.textContent = q.question;

    // 힌트: 정답 대신 그 이야기를 다룬 영상으로 연결
    if (el.qHint) {
      el.qHint.href = q.video.url;
      el.qHint.setAttribute("aria-label", "힌트 영상 보기: " + q.video.title);
    }
    if (el.qHintTitle) {
      el.qHintTitle.textContent = (q.video.episode ? q.video.episode + " " : "") + q.video.title;
    }

    el.options.innerHTML = "";
    q.options.forEach(function (text, i) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option" + (picked === i ? " is-picked" : "");
      btn.setAttribute("data-index", String(i));
      btn.setAttribute("aria-pressed", picked === i ? "true" : "false");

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
      btn.addEventListener("click", function () { pick(i); });

      li.appendChild(btn);
      el.options.appendChild(li);
    });

    if (el.btnPrev) el.btnPrev.disabled = state.index === 0;
    if (el.btnNext) {
      el.btnNext.textContent = last ? "결과 보기" : "다음 →";
      el.btnNext.disabled = picked == null;
    }
    if (el.lastNote) el.lastNote.hidden = !(last && picked == null);

    updateProgress();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateProgress() {
    var answered = 0;
    for (var i = 0; i < state.answers.length; i++) {
      if (state.answers[i] !== null) answered++;
    }
    var percent = Math.round((answered / total()) * 100);
    el.progressFill.style.width = percent + "%";
    el.progressCount.textContent = answered + " / " + total();
    el.progressBar.setAttribute("aria-valuemax", String(total()));
    el.progressBar.setAttribute("aria-valuenow", String(answered));
    el.progressBar.setAttribute("aria-valuetext", total() + "문제 중 " + answered + "문제 답함");
  }

  function correctCount() {
    return state.answers.reduce(function (acc, value, i) {
      return acc + (value === state.round[i].answer ? 1 : 0);
    }, 0);
  }

  // 보기를 고른다 = 답만 기록하고 바로 다음 문제로 넘어간다.
  function pick(choice) {
    state.answers[state.index] = choice;
    // '다른 문제 풀기'가 안 푼 문제를 먼저 내도록, 답한 문항만 기록한다.
    countAsked(state.round[state.index]);

    Array.prototype.forEach.call(el.options.querySelectorAll(".option"), function (btn, i) {
      var on = i === choice;
      btn.classList.toggle("is-picked", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });

    updateProgress();
    if (el.btnNext) el.btnNext.disabled = false;
    if (el.lastNote) el.lastNote.hidden = true;

    var at = state.index;
    if (at < total() - 1) {
      if (state.advanceTimer) window.clearTimeout(state.advanceTimer);
      state.advanceTimer = window.setTimeout(function () {
        state.advanceTimer = null;
        if (state.index === at) goTo(at + 1);
      }, 280);
    }
  }

  function goTo(index) {
    if (state.advanceTimer) { window.clearTimeout(state.advanceTimer); state.advanceTimer = null; }
    if (index < 0 || index >= total()) return;
    state.index = index;
    renderQuestion();
  }

  function nextStep() {
    if (state.answers[state.index] == null) return;
    if (state.index === total() - 1) finish();
    else goTo(state.index + 1);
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
    state.finished = true;
    state.score = score;
    state.gradeTitle = grade.title;
    track("quiz_complete", {
      level: state.level,
      score: score,
      total_questions: total(),
      percent: Math.round(ratio * 100),
      grade: grade.title
    });
    el.scoreBox.style.setProperty("--p", String(Math.round(ratio * 100)));
    el.resultTitle.textContent = grade.title;
    el.gradeMsg.textContent = grade.msg;

    var missed = [];
    var hit = [];
    state.round.forEach(function (q, i) {
      (state.answers[i] === q.answer ? hit : missed).push(i);
    });

    // 문항별 정답·오답·해설·영상을 마지막에 한꺼번에 공개한다.
    el.reviewList.innerHTML = "";

    var addReview = function (i) {
      var q = state.round[i];
      var mine = state.answers[i];
      var ok = mine === q.answer;

      var li = document.createElement("li");
      li.className = "review-item " + (ok ? "is-ok" : "is-no");

      var head = node("div", "review-head");
      head.appendChild(node("span", "rev-no", "Q" + (i + 1)));
      if (q.theme) head.appendChild(node("span", "rev-theme", q.theme));
      head.appendChild(node("span", "rev-flag", ok ? "정답" : "오답"));
      li.appendChild(head);

      li.appendChild(node("p", "rev-q", q.question));

      var mineLine = node("p", "rev-pick");
      mineLine.appendChild(node("b", null, "내 답 "));
      mineLine.appendChild(
        node("span", null, mine == null ? "고르지 않음" : (MARKS[mine] || String(mine + 1)) + " " + q.options[mine])
      );
      li.appendChild(mineLine);

      if (!ok) {
        var right = node("p", "rev-correct");
        right.appendChild(node("b", null, "정답 "));
        right.appendChild(node("span", null, (MARKS[q.answer] || String(q.answer + 1)) + " " + q.options[q.answer]));
        li.appendChild(right);
      }

      li.appendChild(node("p", "rev-exp", q.explanation));

      var a = node("a", "rev-video");
      a.href = q.video.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("aria-label", "유튜브 영상으로 보기: " + q.video.title);
      a.appendChild(node("span", "rev-ep", q.video.episode || "영상"));
      a.appendChild(node("span", "rev-vt", q.video.title));
      a.appendChild(node("span", "rev-play", "▶"));
      li.appendChild(a);

      el.reviewList.appendChild(li);
    };

    var addDivider = function (text) {
      var li = document.createElement("li");
      li.className = "review-divider";
      li.textContent = text;
      el.reviewList.appendChild(li);
    };

    if (missed.length && hit.length) addDivider("틀린 " + missed.length + "문제의 이야기");
    missed.forEach(addReview);
    if (missed.length && hit.length) addDivider("맞힌 " + hit.length + "문제의 이야기");
    hit.forEach(addReview);

    if (el.reviewTitle) {
      el.reviewTitle.textContent = missed.length
        ? "틀린 " + missed.length + "문제부터 확인하세요"
        : total() + "문제 전부 정답입니다";
    }
    if (el.reviewHint) {
      el.reviewHint.textContent = missed.length
        ? "문항별 내 답·정답·해설과 관련 영상입니다. 틀린 문제 영상부터 보면 다음엔 훨씬 쉽습니다."
        : "문항별 해설과 관련 영상입니다. 영상으로 한 번 더 보면 오래 남습니다.";
    }

    if (el.resultLevel) {
      el.resultLevel.textContent = "난이도 " + levelText(state.level) + "로 풀었습니다";
    }

    if (el.nextNote) {
      var unseen = unseenCount();
      el.nextNote.textContent = unseen
        ? "같은 난이도로 새 " + roundSize() + "문제가 나옵니다. 아직 안 푼 " + unseen + "문항을 먼저 냅니다."
        : "이 난이도의 문제를 한 번씩 다 풀었습니다. 다시 섞어 새 " + roundSize() + "문제가 나옵니다.";
    }

    renderFunnel();
    el.shareFallback.classList.remove("is-open");
    show("screen-result");
  }

  /* ---------- 내 성씨·본관 찾기 ---------- */

  function normalize(raw) {
    return String(raw == null ? "" : raw)
      .replace(/[\s\u3000]+/g, "")
      .replace(/(씨|가)$/, "");
  }

  function entryKeys(entry) {
    var keys = [entry.name, entry.surname].concat(entry.keys || [], entry.bonGwan || []);
    return keys.map(normalize);
  }

  function matchEntry(entry, q) {
    var keys = entryKeys(entry);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!k) continue;
      if (k === q) return true;
      if (k.length >= 2 && q.indexOf(k) === 0) return true;   // "밀양박씨" → "밀양박"
      if (q.length >= 2 && k.indexOf(q) === 0 && q.length >= 2) return true;
    }
    return false;
  }

  function search(raw) {
    var q = normalize(raw);
    if (!q) return { kind: "empty" };

    // 1) 성씨 하나 (김, 이, 박 …)
    if (sdata.surnames && sdata.surnames[q] != null) {
      var entries = sdata.entries.filter(function (e) {
        return e.surname === q || (e.surnameAll && e.surnameAll.indexOf(q) >= 0);
      });
      var exact = entries.filter(function (e) { return e.surname === q; });
      if (exact.length >= 2) entries = exact;   // 박씨처럼 영상이 여럿이면 전체 성씨 항목은 접는다
      return { kind: "surname", ch: q, count: sdata.surnames[q], entries: entries };
    }

    // 2) 가문 검색어 (밀양 박씨, 화산 이씨, 진린 …)
    var hits = sdata.entries.filter(function (e) { return matchEntry(e, q); });
    if (hits.length) return { kind: "clan", entries: hits };

    // 3) 본관 하나 (밀양, 청해 …)
    var bg = sdata.bonGwan && sdata.bonGwan[q];
    if (bg) return { kind: "bonGwan", bg: q, rows: bg };

    // 4) 본관+성씨 (청해이)
    var last = q.slice(-1);
    if (q.length > 1 && sdata.surnames && sdata.surnames[last] != null) {
      var rows = (sdata.bonGwan || {})[q.slice(0, -1)];
      if (rows) {
        for (var i = 0; i < rows.length; i++) {
          if (rows[i][0] === last) return { kind: "bonGwan", bg: q.slice(0, -1), rows: [rows[i]] };
        }
      }
    }

    return { kind: "none", q: q };
  }

  function recoCards(seed) {
    var pool = (sdata.recommend || []).slice();
    var wrap = node("div", "reco");
    if (!pool.length) return wrap;
    var start = Math.abs(seed) % pool.length;
    for (var i = 0; i < 2 && i < pool.length; i++) {
      var r = pool[(start + i) % pool.length];
      var a = node("a", "reco-item");
      a.href = r.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.appendChild(node("span", "ep", r.episode || "영상"));
      var t = node("span", "reco-text");
      t.appendChild(node("b", null, r.title));
      if (r.why) t.appendChild(node("small", null, r.why));
      a.appendChild(t);
      wrap.appendChild(a);
    }
    return wrap;
  }

  function topBonGwan(surname, limit) {
    var out = [];
    var map = sdata.bonGwan || {};
    Object.keys(map).forEach(function (bg) {
      map[bg].forEach(function (row) {
        if (row[0] === surname) out.push([bg, row[1]]);
      });
    });
    out.sort(function (a, b) { return b[1] - a[1]; });
    return out.slice(0, limit || 3);
  }

  function findHead(ch, count) {
    var box = node("div", "find-head");
    var line = node("p", "find-ch");
    line.appendChild(node("b", null, ch + "씨"));
    line.appendChild(node("span", null, num(count) + "명"));
    box.appendChild(line);

    var tops = topBonGwan(ch, 3);
    if (tops.length) {
      var names = tops.map(function (t) {
        return t[0] + " " + ch + "씨 " + num(t[1]) + "명";
      });
      box.appendChild(node("p", "find-bg", "대표 본관 · " + names.join(" · ")));
      box.appendChild(
        node("p", "find-caveat", "같은 성씨라도 본관과 계통이 다르면 조상이 다릅니다. 내 본관까지 넣으면(예: " + tops[0][0] + " " + ch + "씨) 더 정확합니다.")
      );
    }
    return box;
  }

  function clanCard(entry, opts) {
    var skipSurnameStat = !!(opts && opts.skipSurnameStat);
    var card = node("article", "clan");
    var head = node("div", "clan-head");
    head.appendChild(node("span", "clan-surname", entry.surname));
    var titles = node("div", "clan-titles");
    titles.appendChild(node("h3", "clan-name", entry.name));
    var stats = (entry.stats || []).slice(skipSurnameStat ? 1 : 0);
    stats.forEach(function (s) {
      titles.appendChild(node("p", "clan-stat", s));
    });
    head.appendChild(titles);

    card.appendChild(head);
    if (entry.hook) card.appendChild(node("p", "clan-hook", entry.hook));
    if (entry.facts && entry.facts.length) {
      var ul = node("ul", "clan-facts");
      entry.facts.forEach(function (f) { ul.appendChild(node("li", null, f)); });
      card.appendChild(ul);
    }
    if (entry.video) {
      var vt = node("p", "clan-vt");
      vt.appendChild(node("span", "clan-ep", entry.video.episode || "영상"));
      vt.appendChild(node("span", null, entry.video.title));
      card.appendChild(vt);

      var a = node("a", "btn btn-video");
      a.href = entry.video.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "▶ 이 성씨 영상 보러 가기";
      card.appendChild(a);
    }
    if (entry.note) card.appendChild(node("p", "clan-note", entry.note));

    // 설날 퍼널: 1장 리포트가 있는 가문은 바로 열기, 아직 없으면 준비 중 안내
    if (entry.report) {
      var rep = node("a", "btn btn-report", "🧧 설날 무료 1장 리포트 보기");
      rep.href = entry.report;
      card.appendChild(rep);
    } else {
      card.appendChild(reportSoon());
    }
    // history-cards에 웹 가문 카드가 있는 성씨는 카드로 바로 이동
    if (entry.card) {
      var cdl = node("a", "btn btn-card", "🃏 가문 카드 보기 →");
      cdl.href = entry.card;
      card.appendChild(cdl);
    }
    return card;
  }

  function reportSoon() {
    var soon = node("p", "clan-report-soon");
    soon.appendChild(document.createTextNode("다른 성씨 설날 리포트도 준비 중 — "));
    var sa = node("a", null, "구독하고 먼저 받아보세요");
    sa.href = SUB_URL;
    sa.target = "_blank";
    sa.rel = "noopener";
    soon.appendChild(sa);
    return soon;
  }

  function emptyCard(title, lines, seed) {
    var card = node("div", "clan is-empty");
    card.appendChild(node("p", "clan-hook", title));
    (lines || []).forEach(function (l) { card.appendChild(node("p", "clan-stat", l)); });
    card.appendChild(recoCards(seed));
    card.appendChild(reportSoon());
    return card;
  }

  function renderFind(result) {
    var out = el.findOut;
    out.innerHTML = "";
    if (!sdata) return;

    if (result.kind === "empty") {
      out.appendChild(node("p", "find-hint", "성씨 한 글자(예: 박)나 본관(예: 밀양)을 넣어 보세요."));
      return;
    }

    if (result.kind === "clan") {
      result.entries.forEach(function (e) { out.appendChild(clanCard(e)); });
      return;
    }

    if (result.kind === "surname") {
      out.appendChild(findHead(result.ch, result.count));
      if (result.entries.length) {
        result.entries.forEach(function (e) { out.appendChild(clanCard(e, { skipSurnameStat: true })); });
      } else {
        var seed = result.ch.charCodeAt(0) || 0;
        out.appendChild(
          emptyCard(
            "‘" + result.ch + "’씨 — 아직 영상 준비 중이에요. 대신 이런 한국 성씨 미스터리도 있어요!",
            [],
            seed
          )
        );
      }
      return;
    }

    if (result.kind === "bonGwan") {
      var row = result.rows[0];
      var surname = row[0], count = row[1];
      var card = node("div", "clan is-empty");
      card.appendChild(
        node("p", "clan-hook",
          "‘" + result.bg + " " + surname + "씨’ — 아직 영상 준비 중이에요. 대신 이런 한국 성씨 미스터리도 있어요!")
      );
      card.appendChild(node("p", "clan-stat", result.bg + " " + surname + "씨 " + num(count) + "명 (2015년 통계청)"));
      if (result.rows.length > 1) {
        var others = result.rows.slice(1, 4).map(function (r) { return r[0] + "씨 " + num(r[1]) + "명"; });
        card.appendChild(node("p", "clan-stat", "같은 본관 다른 성씨 · " + others.join(" · ")));
      }
      card.appendChild(recoCards(result.bg.charCodeAt(0) || 0));
      out.appendChild(card);
      return;
    }

    out.appendChild(
      emptyCard(
        "‘" + result.q + "’에 맞는 성씨·본관을 찾지 못했어요. 성씨 한 글자(예: 박)나 본관(예: 밀양)으로 다시 넣어 주세요.",
        [],
        result.q.charCodeAt(0) || 0
      )
    );
  }

  function resultTitle(result) {
    if (result.kind === "surname") return "‘" + result.ch + "’씨 — 인구·본관·영상";
    if (result.kind === "clan") {
      var first = result.entries[0];
      return result.entries.length > 1 ? first.name + " 외 " + (result.entries.length - 1) + "건" : first.name;
    }
    if (result.kind === "bonGwan") return "‘" + result.bg + "’ 본관 검색 결과";
    return "검색 결과";
  }

  function runFind(raw, scroll) {
    if (!el.findOut) return;
    var result = search(raw);

    // 빈 입력: 결과판을 열지 않고 입력칸 아래에 한 줄 안내만 보여 준다.
    if (result.kind === "empty") {
      if (el.findResults) el.findResults.hidden = true;
      if (el.findHint) el.findHint.hidden = false;
      el.findOut.innerHTML = "";
      return;
    }

    if (el.findHint) el.findHint.hidden = true;
    rememberFind(result);
    track("clan_search", {
      search_term: String(raw || "").replace(/\s+/g, " ").trim().slice(0, 40),
      result_type: result.kind,
      result_count: (result.entries ? result.entries.length : (result.rows ? result.rows.length : 0))
    });
    renderFind(result);

    if (el.findResults) {
      if (el.findResultsTitle) el.findResultsTitle.textContent = resultTitle(result);
      el.findResults.hidden = false;
    }

    if (scroll && el.findResults && el.findResults.firstChild) {
      window.requestAnimationFrame(function () {
        el.findResults.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function initFindPanel() {
    el.findResults = document.getElementById("find-results");
    el.findResultsTitle = document.getElementById("find-results-title");
    el.findResultsClose = document.getElementById("find-results-close");
    el.findHint = document.getElementById("find-hint");
    if (el.findResultsClose) {
      el.findResultsClose.addEventListener("click", function () {
        if (el.findResults) el.findResults.hidden = true;
        var box = document.getElementById("find");
        if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function initFind() {
    var box = document.getElementById("find");
    if (!box) return;
    if (!sdata || !sdata.entries || !sdata.entries.length) {
      box.hidden = true;
      return;
    }

    el.findOut = document.getElementById("find-out");
    el.findInput = document.getElementById("find-input");

    var chips = document.getElementById("find-chips");
    (sdata.chips || []).forEach(function (ch) {
      var b = node("button", "chip chip-btn", ch);
      b.type = "button";
      b.addEventListener("click", function () {
        el.findInput.value = ch;
        runFind(ch, true);
      });
      chips.appendChild(b);
    });

    var form = document.getElementById("find-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      runFind(el.findInput.value, true);
    });

    var btnFind = document.getElementById("btn-find");
    if (btnFind) {
      btnFind.addEventListener("click", function () {
        show("screen-start");
        window.setTimeout(function () {
          el.findInput.focus();
          if (el.findInput.value) runFind(el.findInput.value, true);
          else box.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 320);
      });
    }

    var preset = "";
    try {
      preset = new URLSearchParams(location.search).get("s") || "";
    } catch (e) { preset = ""; }
    if (preset) {
      el.findInput.value = preset;
      runFind(preset, false);
    }
  }

  /* ---------- 내 성씨 기억(설날 퍼널 개인화) ----------
     성씨·본관을 검색하면 그 가문을 기억해 두었다가, 결과 화면의
     ‘우리 집안 1분 영상 보기’ 버튼이 그 가문의 영상으로 연결되게 한다. */

  var MY_CLAN_STORE = "hq_myclan_v1";

  function loadMyClan() {
    try {
      var raw = window.localStorage.getItem(MY_CLAN_STORE);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (!saved || !saved.name) return null;
      return saved;
    } catch (e) { return null; }
  }

  function saveMyClan(clan) {
    if (!clan || !clan.name) return;
    state.myClan = clan;
    try { window.localStorage.setItem(MY_CLAN_STORE, JSON.stringify(clan)); } catch (e) {}
  }

  function clanFromEntry(entry, label) {
    if (!entry) return null;
    return {
      id: entry.id || null,
      name: label || entry.name,
      videoUrl: (entry.video && entry.video.url) || null,
      report: entry.report || null
    };
  }

  function rememberFind(result) {
    if (!result) return;
    if (result.kind === "clan" && result.entries && result.entries.length) {
      saveMyClan(clanFromEntry(result.entries[0]));
      return;
    }
    if (result.kind === "surname" && result.entries && result.entries.length) {
      var one = result.entries.length === 1 ? result.entries[0] : null;
      var c = clanFromEntry(result.entries[0], result.ch + "씨");
      if (!one) { c.id = null; c.report = null; }
      saveMyClan(c);
      return;
    }
    if (result.kind === "bonGwan" && result.rows && result.rows.length) {
      var surname = result.rows[0][0];
      var bg = result.bg;
      var hit = null;
      (sdata.entries || []).forEach(function (e) {
        if (e.surname === surname && (e.bonGwan || []).indexOf(bg) >= 0) hit = e;
      });
      if (hit) saveMyClan(clanFromEntry(hit));
    }
  }

  function renderFunnel() {
    var kicker = document.getElementById("funnel-kicker");
    var video = document.getElementById("btn-funnel-video");
    var report = document.getElementById("funnel-report");
    var note = document.getElementById("funnel-note");
    if (!video) return;

    var my = state.myClan;
    if (my && my.videoUrl) {
      if (kicker) kicker.textContent = "내 성씨 · " + my.name;
      video.href = my.videoUrl;
    } else {
      if (kicker) kicker.textContent = FEATURED.kicker;
      video.href = FEATURED.videoUrl;
    }
    if (report) {
      if (my && my.report) {
        report.href = my.report;
        report.textContent = "설날 무료 1장 리포트 ‘" + my.name + "’ 보기 →";
      } else {
        report.href = FEATURED.reportUrl;
        report.textContent = "설날 무료 1장 리포트 ‘연안 인씨’ 보기 →";
      }
    }
    if (note) {
      note.textContent = "다른 성씨 설날 리포트도 준비 중 — 구독하면 먼저 받아볼 수 있어요.";
    }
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

  function shareMessage(withUrl) {
    var url = shareUrl();
    var text;
    if (state.finished) {
      // 결과 화면에서는 점수·등급을 앞세운 문구를 공유한다(2026-12-09 요청).
      text =
        "史 한국 성씨·역사 미스터리 퀴즈 " +
        state.score +
        "점(" +
        state.gradeTitle +
        ")! 너도 몇 문제 맞히는지 풀어봐";
    } else {
      text = "史 한국 성씨·역사 미스터리 퀴즈 " + total() + "문제·2분";
    }
    return withUrl ? text + " 👉 " + url : text;
  }

  function copyShare(text) {
    copyText(text).then(function (ok) {
      if (ok) {
        toast(state.finished
          ? "점수와 공유 문구를 복사했습니다. 카톡에 붙여넣어 보세요!"
          : "퀴즈 링크를 복사했습니다. 카톡·카페에 붙여넣어 보세요!");
      } else {
        el.shareUrl.value = shareUrl();
        el.shareFallback.classList.add("is-open");
        el.shareUrl.focus();
        el.shareUrl.select();
        toast("주소를 길게 눌러 복사해 주세요.");
      }
    });
  }

  function onShare() {
    var url = shareUrl();

    // 1순위: 모바일 공유 시트(카톡·문자·SNS) — 지원하지 않거나 실패하면 복사로 이어진다.
    if (navigator.share) {
      navigator
        .share({
          title: "史 한국 성씨·역사 미스터리 퀴즈",
          text: shareMessage(false),
          url: url
        })
        .catch(function (err) {
          if (err && err.name === "AbortError") return; // 사용자가 공유를 취소한 경우
          copyShare(shareMessage(true));
        });
      return;
    }

    copyShare(shareMessage(true));
  }

  function onShareUrlOnly() {
    var url = shareUrl();
    copyText(url).then(function (ok) {
      if (ok) {
        toast("퀴즈 주소만 복사했습니다.");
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
    el.qHint = document.getElementById("q-hint");
    el.qHintTitle = document.getElementById("q-hint-title");
    el.btnPrev = document.getElementById("btn-prev");
    el.btnNext = document.getElementById("btn-next");
    el.lastNote = document.getElementById("q-last-note");
    el.scoreBox = document.getElementById("score-box");
    el.scoreValue = document.getElementById("score-value");
    el.scoreTotal = document.getElementById("score-total");
    el.resultTitle = document.getElementById("result-title");
    el.gradeMsg = document.getElementById("grade-msg");
    el.resultLevel = document.getElementById("result-level");
    el.reviewList = document.getElementById("review-list");
    el.reviewTitle = document.getElementById("review-title");
    el.reviewHint = document.getElementById("review-hint");
    el.nextNote = document.getElementById("next-set-note");
    el.homeVideos = document.getElementById("home-videos");
    el.shareFallback = document.getElementById("share-fallback");
    el.shareUrl = document.getElementById("share-url");
    el.toast = document.getElementById("toast");

    initDock();
    initFindPanel();

    document.getElementById("btn-start").addEventListener("click", startQuiz);
    document.getElementById("btn-again").addEventListener("click", startQuiz);

    // 유튜브로 나가는 모든 클릭(힌트·해설·채널 버튼·하단 추천)을 위치와 함께 기록
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a[href*='youtube.com'], a[href*='youtu.be']") : null;
      if (!a) return;
      track("youtube_click", {
        link_location: youtubeLocation(a),
        link_url: a.href,
        link_text: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80)
      });
    });
    var btnFunnelShare = document.getElementById("btn-funnel-share");
    if (btnFunnelShare) btnFunnelShare.addEventListener("click", onShare);
    if (el.btnPrev) el.btnPrev.addEventListener("click", function () { goTo(state.index - 1); });
    if (el.btnNext) el.btnNext.addEventListener("click", nextStep);
    var btnShareUrl = document.getElementById("btn-share-url");
    if (btnShareUrl) btnShareUrl.addEventListener("click", onShareUrlOnly);

    document.addEventListener("keydown", function (e) {
      var active = document.getElementById("screen-quiz").classList.contains("is-active");
      if (!active) return;
      if (/^[1-4]$/.test(e.key)) {
        var idx = parseInt(e.key, 10) - 1;
        if (idx < state.round[state.index].options.length) {
          e.preventDefault();
          pick(idx);
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(state.index - 1);
        return;
      }
      if ((e.key === "Enter" || e.key === "ArrowRight") && document.activeElement === document.body) {
        e.preventDefault();
        nextStep();
      }
    });

    Promise.all([
      loadQuestions(),
      loadSurnames().catch(function (err) {
        if (window.console) console.warn("surname data load failed:", err);
        return null;
      })
    ]).then(function (loaded) {
      data = loaded[0];
      sdata = loaded[1];
      if (!data.questions || !data.questions.length) throw new Error("문제 데이터가 비어 있습니다.");
      state.askedCount = loadAsked();
      state.myClan = loadMyClan();
      renderStart();
      initLevel();
      initFind();
    }).catch(function (err) {
      var sub = document.getElementById("start-sub");
      if (sub) {
        sub.hidden = false;
        sub.textContent = "문제를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
      }
      if (window.console) console.error("quiz data load failed:", err);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
