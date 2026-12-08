/* 한국 성씨·역사 미스터리 퀴즈 — 史 역사탐구
   문제 데이터는 data/questions.json, 성씨·본관 검색 데이터는 data/surnames.json 에서 읽습니다.
   새 편이 공개되면 JSON만 고치면 됩니다(문제는 tools/sync_questions.py, 검색은 tools/build_surnames.py). */

(function () {
  "use strict";

  var FALLBACK_URL = "https://allodium196hyomin.github.io/history-quiz/";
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
  var state = { index: 0, answers: [], locked: false, finished: false, score: 0, gradeTitle: "", heroVisible: true };

  var el = {};
  var toastTimer = null;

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

  function total() { return data.questions.length; }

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
    if (count) count.textContent = String(total());
    var sub = document.getElementById("start-sub");
    if (sub && data.subtitle) sub.textContent = data.subtitle;
    var kicker = document.getElementById("kicker");
    if (kicker) kicker.textContent = "史 역사탐구 · " + total() + "문 " + total() + "답";
    var howtoCount = document.getElementById("howto-count");
    if (howtoCount) howtoCount.textContent = String(total());
    var dockMeta = document.getElementById("dock-meta");
    if (dockMeta) dockMeta.textContent = "총 " + total() + "문제 · 약 2분";
    var listTitle = document.getElementById("video-list-title");
    if (listTitle) listTitle.textContent = "이번에 나온 " + total() + "개의 이야기";
    renderHomeVideos();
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
    state.index = 0;
    state.answers = new Array(total()).fill(null);
    state.locked = false;
    state.finished = false;
    state.score = 0;
    state.gradeTitle = "";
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
    state.finished = true;
    state.score = score;
    state.gradeTitle = grade.title;
    el.scoreBox.style.setProperty("--p", String(Math.round(ratio * 100)));
    el.resultTitle.textContent = grade.title;
    el.gradeMsg.textContent = grade.msg;

    var missed = [];
    var hit = [];
    data.questions.forEach(function (q, i) {
      (state.answers[i] === q.answer ? hit : missed).push(i);
    });

    el.videoList.innerHTML = "";

    var addRow = function (i) {
      var q = data.questions[i];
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
    };

    var addDivider = function (text) {
      var li = document.createElement("li");
      li.className = "video-divider";
      li.textContent = text;
      el.videoList.appendChild(li);
    };

    // 틀린 문제의 영상부터 — 결과 화면에서 자연스럽게 영상으로 이어지게 한다.
    if (missed.length && hit.length) addDivider("틀린 " + missed.length + "문제의 이야기");
    missed.forEach(addRow);
    if (missed.length && hit.length) addDivider("맞힌 " + hit.length + "문제의 이야기");
    hit.forEach(addRow);

    if (el.videoListTitle) {
      el.videoListTitle.textContent = missed.length
        ? "틀린 " + missed.length + "문제, 이 영상부터"
        : total() + "문제 전부, 이 이야기들에서 나왔습니다";
    }
    if (el.videoListHint) {
      el.videoListHint.textContent = missed.length
        ? "틀린 문제의 영상부터 보면 다음엔 훨씬 쉬워집니다. 맞힌 문제 영상은 아래에 이어집니다."
        : "전부 맞혔습니다. 영상으로 한 번 더 보면 오래 남습니다.";
    }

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
    return card;
  }

  function emptyCard(title, lines, seed) {
    var card = node("div", "clan is-empty");
    card.appendChild(node("p", "clan-hook", title));
    (lines || []).forEach(function (l) { card.appendChild(node("p", "clan-stat", l)); });
    card.appendChild(recoCards(seed));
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
    el.feedbackSlot = document.getElementById("feedback-slot");
    el.scoreBox = document.getElementById("score-box");
    el.scoreValue = document.getElementById("score-value");
    el.scoreTotal = document.getElementById("score-total");
    el.resultTitle = document.getElementById("result-title");
    el.gradeMsg = document.getElementById("grade-msg");
    el.videoList = document.getElementById("video-list");
    el.videoListTitle = document.getElementById("video-list-title");
    el.videoListHint = document.getElementById("video-list-hint");
    el.homeVideos = document.getElementById("home-videos");
    el.shareFallback = document.getElementById("share-fallback");
    el.shareUrl = document.getElementById("share-url");
    el.toast = document.getElementById("toast");

    initDock();
    initFindPanel();

    document.getElementById("btn-start").addEventListener("click", startQuiz);
    document.getElementById("btn-again").addEventListener("click", startQuiz);
    document.getElementById("btn-share").addEventListener("click", onShare);
    var btnShareUrl = document.getElementById("btn-share-url");
    if (btnShareUrl) btnShareUrl.addEventListener("click", onShareUrlOnly);

    document.addEventListener("keydown", function (e) {
      var active = document.getElementById("screen-quiz").classList.contains("is-active");      if (!active) return;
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
      renderStart();
      initFind();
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
