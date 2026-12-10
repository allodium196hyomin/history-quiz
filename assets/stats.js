/* 역사 퀴즈 — 방문자 성·본관 누적 통계 (가볍게: CSS 막대만, 차트 라이브러리 없음)
   같은 화면에서 바로 보여주는 구조.
   연동 방법 (구글 시트 연결 후 실제 누적 수가 바로 보여요):
   1) 구글 폼 2문항(성, 본관) → 응답을 구글 시트에 연결
   2) 시트: 파일 → 공유 → 웹에 게시 → CSV 링크 복사
   3) 아래 STATS_CSV_URL에 그 링크를 넣고, FORM_URL에 폼 링크를 넣으면 끝.
   시트를 아직 안 만들었으면, 이 파일은 예시 데이터 + 내 브라우저에만 쌓이는
   localStorage 모드로 돌아가서 화면 구조를 바로 보여줘요. */
(function () {
  "use strict";
  var STATS_CSV_URL = ""; // 예: https://docs.google.com/spreadsheets/d/시트ID/gviz/tq?tqx=out:csv&sheet=시트명
  var FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSc5s8m9-0cehvjAWWGurXaftWbRyF1CAIfVnVmOsCNORy9qww/viewform";      // 예: https://forms.gle/xxxx
  var STORE_KEY = "hq_clan_stats_v1";
  var SAMPLE = [["김해 김씨", 3], ["밀양 박씨", 3], ["경주 최씨", 2], ["제주 부씨", 2], ["남양 제갈씨", 2]];

  function $(id) { return document.getElementById(id); }
  function loadLocal() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || "[]"); }
    catch (e) { return []; }
  }
  function saveLocal(rows) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(rows)); } catch (e) {}
  }
  function render(rows, total, isSample) {
    var bars = $("clan-bars"), totalEl = $("clan-stats-total"), note = $("clan-stats-note");
    if (!bars) return;
    // 예전 저장값 "박 함양"처럼 성+본관 순서로 저장된 건 "함양 박씨"로 바로잡기
    rows = rows.map(function (r) {
      var parts = String(r[0]).split(" ");
      if (parts.length === 2 && r[0].indexOf("씨") === -1) return [parts[1] + " " + parts[0] + "씨", r[1]];
      return r;
    });
    // 바로잡은 뒤 같은 가문은 합치기 (예전 "박 함양" + 새 "함양 박씨")
    var merged = {};
    rows.forEach(function (r) { merged[r[0]] = (merged[r[0]] || 0) + r[1]; });
    rows = Object.keys(merged).map(function (k) { return [k, merged[k]]; });
    var top = rows.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    var max = top.length ? top[0][1] : 1;
    var mine = "";
    try { mine = window.localStorage.getItem("hq_clan_mine") || ""; } catch (e) {}
    bars.innerHTML = top.map(function (r, i) {
      var pct = Math.round((r[1] / max) * 100);
      var cls = i === 0 ? " is-top" : "";
      if (r[0] === mine) cls += " is-mine";
      return '<li class="clan-bar-item' + cls + '"><div class="clan-bar-row"><span><b class="clan-rank">' + (i + 1) + '</b> ' + r[0] + (r[0] === mine ? ' · 내 가문' : '') + '</span><span class="clan-count">' + r[1] + '명</span></div>' +
        '<div class="clan-bar-track"><div class="clan-bar-fill" style="width:' + pct + '%"></div></div></li>';
    }).join("");
    totalEl.textContent = "총 " + total + "명 참여 · 가장 많은 본관 top 5";
    note.textContent = isSample
      ? "미리보기 예시예요. 구글 시트를 연결하면 실제 방문자 누적 수가 바로 보여요. 성·본관만 익명으로 모아요."
      : "성·본관만 익명으로 모아요. 이름·연락처는 받지 않아요.";
  }
  function loadSheet() {
    // 실제 누적: 퀴즈에 같이 올라가는 stats-data.json을 읽는다 (폼 응답을 모아둔 파일).
    return fetch("assets/stats-data.json?t=" + Date.now()).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (data) {
      if (data && data.rows && data.rows.length) return { rows: data.rows, total: data.total || 0 };
      return null;
    }).catch(function () {
      if (!STATS_CSV_URL) return null;
      return fetch(STATS_CSV_URL).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      }).then(function (text) {
        var counts = {};
        text.trim().split("\n").slice(1).forEach(function (line) {
          var c = line.split(",");
          var clan = ((c[2] || "").trim() + " " + (c[1] || "").trim() + "씨").trim();
          if (clan) counts[clan] = (counts[clan] || 0) + 1;
        });
        var rows = Object.keys(counts).map(function (k) { return [k, counts[k]]; });
        return { rows: rows, total: rows.reduce(function (s, r) { return s + r[1]; }, 0) };
      }).catch(function () { return null; });
    });
  }
  function init() {
    var chips = document.querySelectorAll(".clan-chips button");
    chips.forEach(function (btn) {
      btn.addEventListener("click", function () {
        $("clan-surname").value = btn.getAttribute("data-surname") || "";
        $("clan-bon").value = btn.getAttribute("data-bon") || "";
        var form = $("clan-add-form");
        if (form) form.requestSubmit();
      });
    });
    var form = $("clan-add-form");
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      var s = ($("clan-surname").value || "").trim();
      var b = ($("clan-bon").value || "").trim();
      if (!s || !b) { $("clan-add-msg").textContent = "성과 본관을 모두 넣어주세요."; return; }
      // 화면 안에서 바로 결과 보여주기: 폼으로 안 넘어감. 백그라운드로만 폼에 전송 시도.
      if (FORM_URL) {
        try {
          var fd = new FormData();
          fd.append("entry.1557582492", s); fd.append("entry.566152732", b);
          fd.append("fvv", "1"); fd.append("pageHistory", "0");
          fetch(FORM_URL.replace("/viewform", "/formResponse"), { method: "POST", mode: "no-cors", body: fd }).catch(function () {});
        } catch (e) {}
      }
      var rows = loadLocal();
      var clan = b + " " + s + "씨";
      var found = null;
      rows.forEach(function (r) { if (r[0] === clan) found = r; });
      if (found) found[1] += 1; else rows.push([clan, 1]);
      saveLocal(rows);
      var total = SAMPLE.reduce(function (x, r) { return x + r[1]; }, 0) + rows.length;
      render(SAMPLE.concat(rows), total, true);
      var n = 0; SAMPLE.concat(rows).forEach(function (r) { if (r[0] === clan) n = r[1]; });
      try { window.localStorage.setItem("hq_clan_mine", clan); } catch (e) {}
      var rank = 0; SAMPLE.concat(rows).slice().sort(function (a, b) { return b[1] - a[1]; }).forEach(function (r, i) { if (r[0] === clan) rank = i + 1; });
      $("clan-add-msg").textContent = clan + " " + n + "번째 방문자예요 · 지금 " + rank + "위!";
      $("clan-surname").value = ""; $("clan-bon").value = "";
    });
    function refresh() {
      loadSheet().then(function (data) {
        if (data) render(data.rows, data.total, false);
        else render(SAMPLE, SAMPLE.reduce(function (s, r) { return s + r[1]; }, 0), true);
      });
    }
    refresh();
    // 실시간: 30초마다 최신 누적 다시 읽기 (페이지 열어둔 채로 숫자가 늘어남)
    setInterval(refresh, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
