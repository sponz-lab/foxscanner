/* 수급 확인 — 매장요청RT(stk22) 화면에서 쓰는 북마크릿
 *
 * 한 번 눌러 다섯 단계를 끝낸다.
 *   1 매장 재고 시트를 읽는다
 *   2 지금 계절에 해당하는 것만 남긴다
 *   3 사이즈 사다리 가운데가 빈 것(= 결손)을 추린다
 *   4 결손마다 창고재고와 타매장재고를 조회한다
 *   5 요청할 수 있는 것만 내놓는다
 *
 * 이 화면 위에서 도는 덕분에 두 곳에 동시에 말을 걸 수 있다 —
 * 전산 서버는 같은 출처라 그냥 부르고, 구글 시트는 바깥이지만 읽기를 허용한다.
 * 전산이 바깥 주소를 막아 두었으면 시트를 못 읽으므로, 그때는 결손찾기에서
 * 복사해 온 바코드를 붙여 넣는 길로 돌아간다.
 *
 * 창고재고는 실재고(storage_qty)만 본다. 보유재고는 들어올 예정·나갈 예정이
 * 섞인 숫자라 '지금 보낼 수 있나' 와 다르다.
 *
 * 읽기만 한다. RT 등록도, 저장도 하지 않는다.
 */
(function () {
  "use strict";

  var ID = "sg-panel";
  var old = document.getElementById(ID);
  if (old) { old.remove(); return; }

  var KEY_URL = "sgSheetUrl";
  var APP = ["X3S", "X2S", "XS", "0S", "0M", "0L", "XL", "X2", "X3", "X4"];
  var PN = /^([A-Z]+)(\d{2})(\d)/;      /* 브랜드 · 연식 · 계절 */
  var SEASON_NM = { "1": "봄", "2": "여름", "3": "가을", "4": "겨울", "5": "연중" };

  /* 10월~3월은 가을·겨울, 4월~9월은 봄·여름. 연중(악세서리)은 늘 본다. */
  function nowSeasons() {
    var m = new Date().getMonth() + 1;
    return (m >= 4 && m <= 9) ? ["1", "2", "5"] : ["3", "4", "5"];
  }

  var MY = (function () {
    var m = /\bstore_cd=([A-Z0-9]+)/.exec(document.body.innerHTML || "");
    return m ? m[1] : "";
  })();

  /* ================= 화면 ================= */
  var css = [
    "#" + ID + "{position:fixed;right:16px;top:16px;width:450px;max-height:90vh;z-index:2147483647;",
    "background:#fff;border:1px solid #cfcfcf;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.18);",
    "font:14px/1.5 -apple-system,'Malgun Gothic',sans-serif;color:#1b1b1a;display:flex;flex-direction:column}",
    "#" + ID + " .h{display:flex;align-items:center;gap:8px;padding:11px 13px;border-bottom:1px solid #eee}",
    "#" + ID + " .h b{flex:1;font-size:15px}",
    "#" + ID + " .b{padding:12px 13px;overflow:auto}",
    "#" + ID + " input[type=text]{width:100%;padding:7px 9px;border:1px solid #d5d5d5;border-radius:8px;",
    "font-size:12.5px;box-sizing:border-box}",
    "#" + ID + " textarea{width:100%;height:84px;padding:8px;border:1px solid #d5d5d5;border-radius:8px;",
    "font:12px/1.45 ui-monospace,monospace;box-sizing:border-box;margin-top:7px}",
    "#" + ID + " button{padding:7px 13px;border:1px solid #cfcfcf;border-radius:8px;background:#fff;cursor:pointer;font-size:13px}",
    "#" + ID + " button.go{background:#2f6f4e;border-color:#2f6f4e;color:#fff;font-weight:600}",
    "#" + ID + " button:disabled{opacity:.5;cursor:default}",
    "#" + ID + " .row{display:flex;gap:7px;align-items:center;margin-top:9px;flex-wrap:wrap}",
    "#" + ID + " .msg{font-size:12.5px;color:#6b6b66}",
    "#" + ID + " .msg.err{color:#a8442a}",
    "#" + ID + " label.ck{font-size:12.5px;display:inline-flex;align-items:center;gap:3px;cursor:pointer}",
    "#" + ID + " .grp{margin-top:14px}",
    "#" + ID + " .grp h4{margin:0 0 6px;font-size:13px;display:flex;align-items:center;gap:7px}",
    "#" + ID + " .grp h4 span{flex:1}",
    "#" + ID + " .it{padding:6px 8px;border:1px solid #eee;border-radius:7px;margin-bottom:5px;font-size:12.5px}",
    "#" + ID + " .it .q{float:right;font-weight:700;margin-left:8px}",
    "#" + ID + " .ok{color:#2f6f4e} #" + ID + " .rt{color:#8a6d1f} #" + ID + " .no{color:#a8442a}",
    "#" + ID + " .sub{color:#777;font-size:11.5px}",
    "#" + ID + " .bcline{display:flex;align-items:center;gap:7px;margin-top:2px}",
    "#" + ID + " .bcline .sub{flex:1;font-family:ui-monospace,monospace}",
    "#" + ID + " button.mini{padding:2px 9px;font-size:11.5px;border-radius:6px;white-space:nowrap}",
    "#" + ID + " .fold{margin-top:12px;border-top:1px solid #eee;padding-top:9px}",
    "#" + ID + " .fold summary{cursor:pointer;font-size:12.5px;color:#6b6b66}"
  ].join("");
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  var seasons = nowSeasons();
  var box = document.createElement("div");
  box.id = ID;
  box.innerHTML =
    '<div class="h"><b>수급 확인</b><span class="msg" id="sg-my"></span><button id="sg-x">닫기</button></div>' +
    '<div class="b">' +
      '<div class="msg">재고 시트 주소 — 결손찾기·FoxScanner 에 넣으신 것과 같은 주소</div>' +
      '<input id="sg-url" type="text" spellcheck="false" placeholder="https://docs.google.com/spreadsheets/d/...">' +
      '<div class="row" id="sg-seasons"></div>' +
      '<div class="row"><button class="go" id="sg-run">결손 찾아 조회</button>' +
        '<span class="msg" id="sg-s"></span></div>' +
      '<div id="sg-out"></div>' +
      '<details class="fold"><summary>시트를 못 읽을 때 — 바코드 직접 붙여넣기</summary>' +
        '<div class="msg" style="margin-top:7px">결손찾기에서 <b>창고 확인용 바코드 복사</b> 한 것을 넣으세요.</div>' +
        '<textarea id="sg-in" placeholder="F263WFE06CTF60L&#10;..."></textarea>' +
        '<div class="row"><button id="sg-run2">붙여넣은 것으로 조회</button></div>' +
      '</details>' +
    '</div>';
  document.body.appendChild(box);

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;";
    });
  }

  $("sg-my").textContent = MY ? "매장 " + MY : "";
  $("sg-x").onclick = function () { box.remove(); st.remove(); };
  try { $("sg-url").value = localStorage.getItem(KEY_URL) || ""; } catch (e) {}

  $("sg-seasons").innerHTML = '<span class="msg">계절</span>' +
    ["1", "2", "3", "4", "5"].map(function (k) {
      return '<label class="ck"><input type="checkbox" data-s="' + k + '"' +
             (seasons.indexOf(k) >= 0 ? " checked" : "") + '>' + SEASON_NM[k] + '</label>';
    }).join("");

  function pickedSeasons() {
    var out = [];
    Array.prototype.forEach.call($("sg-seasons").querySelectorAll("input"), function (i) {
      if (i.checked) out.push(i.getAttribute("data-s"));
    });
    return out;
  }

  function say(t, bad) {
    $("sg-s").textContent = t;
    $("sg-s").className = bad ? "msg err" : "msg";
  }

  /* ================= 시트 읽기 ================= */
  function csvUrl(u) {
    var m = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(u);
    if (!m) return u;
    var gid = (/[#&?]gid=(\d+)/.exec(u) || [])[1] || "0";
    return "https://docs.google.com/spreadsheets/d/" + m[1] + "/gviz/tq?tqx=out:csv&gid=" + gid;
  }

  function parseCsv(t) {
    t = t.replace(/^﻿/, "");
    var first = t.split("\n")[0];
    var sep = first.split("\t").length > first.split(",").length ? "\t" : ",";
    var rows = [], row = [], cell = "", q = false, i = 0;
    while (i < t.length) {
      var c = t.charAt(i);
      if (q) {
        if (c === '"') { if (t.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
      i++;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function lane(sz) {
    var i = APP.indexOf(sz);
    if (i >= 0) return ["APP", i];
    var m = /^(\d+(?:\.\d+)?)([A-Z])$/.exec(sz);
    if (m) return [m[2], parseFloat(m[1])];
    if (sz !== "" && !isNaN(Number(sz))) return ["NUM", Number(sz)];
    return ["ETC", sz];
  }

  /* 결손 = 사이즈 사다리에서 가운데가 빈 자리.
     끝이 빠진 것은 그냥 다 팔린 것이라 세지 않는다 — 전부 세면 수백 건이 되어 못 쓴다. */
  function findGaps(rows, keep) {
    var head = rows[0] || [], at = {};
    var want = { nm: "상품명", pn: "품번", cl: "컬러", cn: "컬러명", sz: "사이즈", q: "실재고" };
    head.forEach(function (h, i) {
      var t = String(h).trim();
      for (var k in want) if (want[k] === t && at[k] === undefined) at[k] = i;
    });
    ["pn", "cl", "sz"].forEach(function (k) {
      if (at[k] === undefined) throw new Error("시트에서 '" + want[k] + "' 열을 못 찾았습니다");
    });

    var grp = {}, fam = {}, meta = {};
    for (var r = 1; r < rows.length; r++) {
      var v = rows[r];
      if (!v || !v.length) continue;
      var pn = (v[at.pn] || "").trim(), cl = (v[at.cl] || "").trim(), sz = (v[at.sz] || "").trim();
      if (!pn || !sz || sz === "99") continue;
      var m = PN.exec(pn);
      if (!m || keep.indexOf(m[3]) < 0) continue;          /* 계절로 거른다 — 연식은 보지 않는다 */
      var L = lane(sz), gk = pn + "\u0000" + cl + "\u0000" + L[0], fk = pn + "\u0000" + L[0];
      (grp[gk] = grp[gk] || {})[sz] = 1;
      (fam[fk] = fam[fk] || {})[sz] = L[1];
      meta[pn + "\u0000" + cl] = {
        nm: at.nm !== undefined ? (v[at.nm] || "").trim() : pn,
        cn: at.cn !== undefined ? (v[at.cn] || "").trim() : cl
      };
    }

    var out = [];
    Object.keys(grp).forEach(function (gk) {
      var p = gk.split("\u0000"), pn = p[0], cl = p[1], ln = p[2];
      var have = grp[gk], f = fam[pn + "\u0000" + ln];
      var lad = Object.keys(f).sort(function (a, b) {
        return (typeof f[a] === "number" && typeof f[b] === "number") ? f[a] - f[b]
             : (String(f[a]) > String(f[b]) ? 1 : -1);
      });
      if (lad.length < 3) return;
      var pos = [];
      lad.forEach(function (s, i) { if (have[s]) pos.push(i); });
      if (pos.length < 2) return;
      for (var i = pos[0]; i <= pos[pos.length - 1]; i++) {
        if (!have[lad[i]]) {
          var mm = meta[pn + "\u0000" + cl] || { nm: pn, cn: cl };
          out.push({ bc: pn + cl + lad[i], nm: mm.nm, cn: mm.cn, sz: lad[i] });
        }
      }
    });
    return out;
  }

  /* ================= 전산 조회 ================= */
  function ask(bc) {
    var u = "/shop/stock/stk22/search-stock?prd_cd=" + encodeURIComponent(bc) +
            "&store_channel=&store_channel_kind=&page=-1&total=0";
    return fetch(u, { credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (t) {
        var j;
        try { j = JSON.parse(t); } catch (e) { throw new Error("응답을 읽지 못했습니다"); }
        var rows = pick(j);
        if (!rows) return { bc: bc, warehouse: 0, stores: [] };
        var wh = 0, stores = [];
        rows.forEach(function (r) {
          if (r.storage_qty != null) wh = Math.max(wh, Number(r.storage_qty) || 0);
          var q = Number(r.qty) || 0, cd = String(r.dep_store_cd || "");
          if (q > 0 && cd && cd !== MY) stores.push({ nm: String(r.dep_store_nm || cd), q: q });
        });
        stores.sort(function (a, b) { return b.q - a.q; });
        return { bc: bc, warehouse: wh, stores: stores };
      });
  }
  function pick(j) {
    if (Array.isArray(j)) return has(j) ? j : null;
    if (!j || typeof j !== "object") return null;
    for (var k in j) {
      if (Array.isArray(j[k]) && has(j[k])) return j[k];
      if (j[k] && typeof j[k] === "object") { var d = pick(j[k]); if (d) return d; }
    }
    return null;
  }
  function has(a) {
    return a.length > 0 && a[0] && typeof a[0] === "object" &&
           ("storage_qty" in a[0] || "dep_store_cd" in a[0]);
  }

  /* ================= 돌리기 ================= */
  var results = [], names = {};

  function sweep(list) {
    if (!list.length) { say("결손이 없습니다", 1); return; }
    $("sg-run").disabled = $("sg-run2").disabled = true;
    results = [];
    var i = 0, bad = 0;
    (function step() {
      if (i >= list.length) {
        $("sg-run").disabled = $("sg-run2").disabled = false;
        say("끝났습니다 · " + results.length + "건" + (bad ? " (실패 " + bad + ")" : ""));
        draw();
        return;
      }
      var bc = list[i++];
      say("조회 중 " + i + " / " + list.length);
      ask(bc).then(function (r) { results.push(r); })
        .catch(function (e) { bad++; results.push({ bc: bc, err: e.message || "실패" }); })
        .then(function () { setTimeout(step, 250); });   /* 매장 업무용 시스템이다. 몰아치지 않는다 */
    })();
  }

  $("sg-run").onclick = function () {
    var u = ($("sg-url").value || "").trim();
    if (!u) { say("시트 주소를 넣어 주세요", 1); return; }
    try { localStorage.setItem(KEY_URL, u); } catch (e) {}
    var keep = pickedSeasons();
    if (!keep.length) { say("계절을 하나는 고르세요", 1); return; }

    say("시트 읽는 중…");
    fetch(csvUrl(u) + "&_=" + Date.now())
      .then(function (r) { if (!r.ok) throw new Error("시트를 읽지 못했습니다 (" + r.status + ")"); return r.text(); })
      .then(function (t) {
        if (/^\s*</.test(t)) throw new Error("시트가 비공개입니다");
        var gaps = findGaps(parseCsv(t), keep);
        names = {};
        gaps.forEach(function (g) { names[g.bc] = g.nm + " · " + g.cn + " · " + g.sz; });
        say("결손 " + gaps.length + "건 — 조회를 시작합니다");
        sweep(gaps.map(function (g) { return g.bc; }));
      })
      .catch(function (e) {
        say((e.message || "시트를 읽지 못했습니다") + " — 아래 '바코드 직접 붙여넣기' 를 쓰세요", 1);
        var d = box.querySelector("details");
        if (d) d.open = true;
      });
  };

  $("sg-run2").onclick = function () {
    var list = [];
    names = {};
    ($("sg-in").value || "").split("\n").forEach(function (ln) {
      var c = ln.split("\t"), bc = (c[0] || "").trim().toUpperCase();
      if (!/^[A-Z0-9.]{8,}$/.test(bc) || list.indexOf(bc) >= 0) return;
      list.push(bc);
      if (c.length > 1) names[bc] = c.slice(1).join(" · ");
    });
    if (!list.length) { say("바코드를 찾지 못했습니다", 1); return; }
    sweep(list);
  };

  /* ================= 결과 ================= */

  /* 본사에 메일로 보내는 묶음에는 인사말을 앞에 붙인다. 매번 손으로 쓰실 일이 없게.
     혼자 확인하실 묶음(요청 불가·조회 실패)에는 붙이지 않는다 — 수급 요청이 아니다. */
  var GREET = [
    "안녕하세요. 저희 매장 빠진 컬러와 사이즈 수급 요청드립니다.",
    "항상 도움 주셔서 감사합니다.",
    "좋은 하루 되세요~!",
    "==============================="
  ].join("\n");
  var MAILED = { can: 1, rt: 1 };

  /* 전산도 메일도 붙여넣기로 쓰신다. 그래서 복사되는 것은 바코드뿐이다 —
     상품명이나 매장 이름이 섞이면 지우는 품이 더 든다. */
  function copyText(t, btn, doneWord) {
    function flash() {
      var was = btn.textContent;
      btn.textContent = doneWord || "복사됨";
      setTimeout(function () { btn.textContent = was; }, 1400);
    }
    try {
      navigator.clipboard.writeText(t).then(flash, manual);
    } catch (e) { manual(); }
    function manual() {
      var ta = document.createElement("textarea");
      ta.value = t;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); flash(); } catch (e2) {}
      ta.remove();
    }
  }

  function draw() {
    var can = results.filter(function (r) { return !r.err && r.warehouse > 0; });
    var rt  = results.filter(function (r) { return !r.err && !r.warehouse && r.stores.length; });
    var no  = results.filter(function (r) { return !r.err && !r.warehouse && !r.stores.length; });
    var er  = results.filter(function (r) { return r.err; });

    function item(r, kind) {
      var tag = kind === "can" ? '<span class="q ok">창고 ' + r.warehouse + '</span>'
              : kind === "rt" ? '<span class="q rt">' + r.stores.length + '개 매장</span>'
              : kind === "er" ? '<span class="q no">' + esc(r.err) + '</span>' : "";
      var tail = kind === "rt"
        ? '<div class="sub">' + r.stores.slice(0, 4).map(function (s) { return esc(s.nm) + " " + s.q; }).join(" · ") +
          (r.stores.length > 4 ? " 외 " + (r.stores.length - 4) : "") + '</div>'
        : "";
      return '<div class="it">' + tag +
             (names[r.bc] ? '<div>' + esc(names[r.bc]) + '</div>' : "") +
             '<div class="bcline"><span class="sub">' + esc(r.bc) + '</span>' +
             '<button class="mini" data-bc="' + esc(r.bc) + '">복사</button></div>' +
             tail + '</div>';
    }

    function grp(id, title, arr, kind, cls) {
      if (!arr.length) return "";
      return '<div class="grp"><h4 class="' + cls + '"><span>' + esc(title) + ' (' + arr.length + ')</span>' +
             '<button class="mini" data-all="' + id + '">바코드 모두 복사</button></h4>' +
             arr.map(function (r) { return item(r, kind); }).join("") + '</div>';
    }

    var groups = { can: can, rt: rt, no: no, er: er };
    $("sg-out").innerHTML =
      grp("can", "요청 가능 — 본사에 수급 요청", can, "can", "ok") +
      grp("rt",  "타매장에만 있음 — RT 로 끌어오기", rt, "rt", "rt") +
      grp("no",  "요청 불가 — 창고·타매장 모두 없음", no, "no", "no") +
      grp("er",  "조회 실패", er, "er", "no");

    /* 한 건씩 — 전산에 하나하나 넣으실 때 */
    Array.prototype.forEach.call($("sg-out").querySelectorAll("button[data-bc]"), function (b) {
      b.onclick = function () { copyText(b.getAttribute("data-bc"), b); };
    });

    /* 통째로 — 메일에 그대로 붙이실 때. 한 줄에 바코드 하나 */
    Array.prototype.forEach.call($("sg-out").querySelectorAll("button[data-all]"), function (b) {
      b.onclick = function () {
        var g = b.getAttribute("data-all");
        var arr = groups[g] || [];
        var t = arr.map(function (r) { return r.bc; }).join("\n");
        if (MAILED[g]) t = GREET + "\n" + t;
        copyText(t, b, arr.length + "건 복사됨");
      };
    });
  }
})();
