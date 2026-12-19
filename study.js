/* Gemeinsame Lernwerkzeuge: Quiz, Karteikarten, Rechen-Übungen, Fortschritt.
   Alles läuft im Browser, ohne Server. Gespeichert wird nur lokal (localStorage). */
(function () {
  "use strict";

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privat / gesperrt */ } }
  };
  var PAGE = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "");

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "cls") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function $(sel) { return typeof sel === "string" ? document.querySelector(sel) : sel; }

  /* ---------- Quiz ---------- */
  function quiz(el, questions, opts) {
    el = $(el); if (!el) return;
    opts = opts || {};
    var id = opts.id || PAGE + ":" + (el.id || "quiz");
    var current = questions.map(function (q, i) { q._i = i; return q; });
    var state;

    var bar = h("div", { cls: "quiz-bar" });
    var score = h("span", null, "");
    var best = h("span", { cls: "small" }, "");
    var bShuffle = h("button", { cls: "btn", type: "button" }, "خلط وإعادة");
    var bWrong = h("button", { cls: "btn", type: "button" }, "الأخطاء فقط");
    var bAr = h("button", { cls: "btn", type: "button" }, "");
    var tools = h("span", { cls: "row", style: "margin:0" });
    tools.appendChild(bShuffle); tools.appendChild(bWrong); tools.appendChild(bAr);
    var left = h("span"); left.appendChild(score); left.appendChild(document.createTextNode(" ")); left.appendChild(best);
    bar.appendChild(left); bar.appendChild(tools);
    var list = h("div");
    el.innerHTML = ""; el.appendChild(bar); el.appendChild(list);

    /* Übersetzung standardmäßig VOR der Antwort zeigen; die Wahl wird gemerkt */
    var showAll = store.get("showAr", true);
    function paintAr() { bAr.textContent = showAll ? "إخفاء الترجمة (تدرّب على الألمانية)" : "إظهار الترجمة العربية"; }
    paintAr();
    bAr.onclick = function () {
      showAll = !showAll;
      store.set("showAr", showAll);
      paintAr();
      list.querySelectorAll(".q").forEach(function (q) { q.classList.toggle("show-ar", showAll); });
    };
    bShuffle.onclick = function () { current = shuffle(questions); render(); };
    bWrong.onclick = function () {
      var wrong = questions.filter(function (q) { return state.wrong.indexOf(q._i) >= 0; });
      if (!wrong.length) { alert("لا توجد أخطاء حالياً 👍  (أجب على الأسئلة أولاً)"); return; }
      current = wrong; render();
    };

    function updScore() {
      score.innerHTML = "<b>" + state.right + "</b> صحيح من <b>" + state.done + "</b> · المجموع " + current.length;
      var b = store.get("best:" + id, null);
      best.textContent = b ? "(أفضل نتيجة: " + b + ")" : "";
      if (state.done === current.length && current.length === questions.length) {
        var pct = Math.round(state.right / current.length * 100);
        var prev = store.get("bestpct:" + id, -1);
        if (pct > prev) { store.set("bestpct:" + id, pct); store.set("best:" + id, state.right + "/" + current.length + " = " + pct + "%"); }
        best.textContent = "انتهيت: " + pct + "% " + (pct >= 70 ? "✓ ناجح (70% أو أكثر)" : "— أعد الأخطاء فقط");
      }
    }

    function render() {
      state = { right: 0, done: 0, wrong: state ? state.wrong.filter(function () { return false; }) : [] };
      list.innerHTML = "";
      current.forEach(function (q, n) { list.appendChild(card(q, n)); });
      updScore();
    }

    function card(q, n) {
      var multi = Array.isArray(q.c);
      var correct = multi ? q.c : [q.c];
      var c = h("div", { cls: "q" + (showAll ? " show-ar" : "") });
      c.appendChild(h("div", { cls: "qn" }, "سؤال " + (n + 1) + (q.tag ? " · " + q.tag : "")));
      c.appendChild(h("div", { cls: "qde" }, q.de));
      if (multi) c.appendChild(h("div", { cls: "hint" }, "Wählen Sie " + (correct.length === 2 ? "zwei" : correct.length === 3 ? "drei" : correct.length) + " Antworten. <span dir=\"rtl\">(اختر " + correct.length + " إجابات)</span>"));
      if (q.ar) c.appendChild(h("div", { cls: "qar" }, q.ar));
      var box = h("div", { cls: "opts" });
      var order = opts.keepOrder || q.keep ? q.o.map(function (_, i) { return i; }) : shuffle(q.o.map(function (_, i) { return i; }));
      var buttons = [];
      var picked = [];
      order.forEach(function (oi) {
        var b = h("button", { cls: "opt", type: "button" }, q.o[oi] + (q.oar && q.oar[oi] ? '<span class="oar">' + q.oar[oi] + "</span>" : ""));
        b._oi = oi;
        b.onclick = function () {
          if (c.classList.contains("answered")) return;
          if (!multi) { picked = [oi]; finish(); return; }
          var k = picked.indexOf(oi);
          if (k >= 0) { picked.splice(k, 1); b.classList.remove("sel"); } else { picked.push(oi); b.classList.add("sel"); }
          if (picked.length === correct.length) finish();
        };
        buttons.push(b); box.appendChild(b);
      });
      c.appendChild(box);
      var tools = h("div", { cls: "tools" });
      var tb = h("button", { type: "button" }, "ترجمة عربية");
      tb.onclick = function () { c.classList.toggle("show-ar"); };
      tools.appendChild(tb); c.appendChild(tools);
      var why = h("div", { cls: "why" });
      c.appendChild(why);

      function finish() {
        var ok = picked.length === correct.length && picked.every(function (p) { return correct.indexOf(p) >= 0; });
        c.classList.add("answered", ok ? "ok" : "bad");
        buttons.forEach(function (b) {
          b.classList.remove("sel");
          if (correct.indexOf(b._oi) >= 0) b.classList.add("right");
          else if (picked.indexOf(b._oi) >= 0) b.classList.add("wrong");
        });
        var sol = correct.map(function (i) { return "<bdi>" + q.o[i] + "</bdi>"; }).join(" + ");
        why.innerHTML = (ok ? '<b class="res">✓ صحيح</b>' : '<b class="res">✗ خطأ — الصحيح: ' + sol + "</b>") + (q.why ? q.why : "");
        state.done++; if (ok) state.right++; else if (state.wrong.indexOf(q._i) < 0) state.wrong.push(q._i);
        if (ok) { var k = state.wrong.indexOf(q._i); if (k >= 0 && current.length !== questions.length) state.wrong.splice(k, 1); }
        updScore();
      }
      return c;
    }
    render();
  }

  /* ---------- Prüfungssimulation (Zeit, keine Hilfe, Auswertung am Ende) ---------- */
  function exam(el, questions, opts) {
    el = $(el); if (!el) return;
    opts = opts || {};
    var minutes = opts.minutes || 22, count = Math.min(opts.count || 30, questions.length), pass = opts.pass || 70;
    var id = opts.id || PAGE + ":exam";
    var timer = null;

    function intro() {
      clearInterval(timer);
      var last = store.get("exam:" + id, null);
      el.innerHTML = "";
      var box = h("div", { cls: "box idea" },
        '<span class="lbl">مثل الامتحان الحقيقي</span>' +
        "<p><b>" + count + " سؤالاً عشوائياً</b> في <b>" + minutes + " دقيقة</b>. لا ترى إن كان جوابك صحيحاً إلا في النهاية. اضغط «سلّم الامتحان» عندما تنتهي، أو يُسلَّم وحده عند انتهاء الوقت.</p>" +
        "<p><b>اختر الطريقة:</b></p><ul>" +
        "<li><b>مع الترجمة العربية</b>: للتعلّم. ابدأ بها.</li>" +
        "<li><b>مثل الامتحان الحقيقي</b>: بالألمانية فقط، بدون ترجمة، لأن يوم الاثنين لا يوجد مترجم. افعلها مساء الأحد وصباح الاثنين.</li></ul>" +
        "<p>النجاح هنا: <b>" + pass + "% أو أكثر</b>. الهدف: أن تنجح <b>مرتين متتاليتين بدون ترجمة</b>.</p>" +
        (last ? '<p class="small">آخر نتيجة: ' + last + "</p>" : ""));
      var row = h("div", { cls: "row" });
      var bAr = h("button", { cls: "btn pri", type: "button" }, "ابدأ مع الترجمة العربية ⏱");
      var bDe = h("button", { cls: "btn", type: "button" }, "ابدأ مثل الامتحان الحقيقي (بدون ترجمة) ⏱");
      bAr.onclick = function () { start(true); };
      bDe.onclick = function () { start(false); };
      row.appendChild(bAr); row.appendChild(bDe);
      box.appendChild(row);
      el.appendChild(box);
    }

    function start(withAr) {
      var set = shuffle(questions).slice(0, count);
      var answers = set.map(function () { return []; });
      var end = Date.now() + minutes * 60000;
      el.innerHTML = "";
      var bar = h("div", { cls: "quiz-bar exam-bar" });
      var clock = h("b", { cls: "clock" }, "");
      var prog = h("span", { cls: "small" }, "");
      var bSubmit = h("button", { cls: "btn pri", type: "button" }, "سلّم الامتحان");
      var left = h("span"); left.appendChild(clock); left.appendChild(document.createTextNode("  ")); left.appendChild(prog);
      bar.appendChild(left); bar.appendChild(bSubmit);
      el.appendChild(bar);
      var list = h("div");
      el.appendChild(list);
      var cards = [];

      function updProg() {
        var n = answers.filter(function (a) { return a.length; }).length;
        prog.textContent = "أجبت على " + n + " من " + set.length;
      }
      set.forEach(function (q, n) {
        var multi = Array.isArray(q.c), need = multi ? q.c.length : 1;
        var c = h("div", { cls: "q" + (withAr ? " show-ar" : "") });
        c.appendChild(h("div", { cls: "qn" }, "Frage " + (n + 1) + " / " + set.length));
        c.appendChild(h("div", { cls: "qde" }, q.de));
        if (multi) c.appendChild(h("div", { cls: "hint" }, "Wählen Sie " + (need === 2 ? "zwei" : need === 3 ? "drei" : need) + " Antworten."));
        if (q.ar) c.appendChild(h("div", { cls: "qar" }, q.ar));
        var box = h("div", { cls: "opts" });
        var order = q.keep ? q.o.map(function (_, i) { return i; }) : shuffle(q.o.map(function (_, i) { return i; }));
        var btns = [];
        order.forEach(function (oi) {
          var b = h("button", { cls: "opt", type: "button" }, q.o[oi] + (q.oar && q.oar[oi] ? '<span class="oar">' + q.oar[oi] + "</span>" : ""));
          b._oi = oi;
          b.onclick = function () {
            if (c.classList.contains("answered")) return;
            var a = answers[n], k = a.indexOf(oi);
            if (!multi) { a.length = 0; a.push(oi); }
            else if (k >= 0) a.splice(k, 1);
            else { if (a.length >= need) a.shift(); a.push(oi); }
            btns.forEach(function (x) { x.classList.toggle("sel", a.indexOf(x._oi) >= 0); });
            updProg();
          };
          btns.push(b); box.appendChild(b);
        });
        c.appendChild(box);
        var why = h("div", { cls: "why" });
        c.appendChild(why);
        cards.push({ c: c, btns: btns, why: why, q: q });
        list.appendChild(c);
      });

      function tick() {
        var ms = end - Date.now();
        if (ms <= 0) { finish(true); return; }
        var s = Math.ceil(ms / 1000);
        clock.textContent = "⏱ " + Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
        clock.style.color = s <= 120 ? "var(--no)" : "";
      }
      function finish(timeout) {
        clearInterval(timer);
        var right = 0;
        cards.forEach(function (x, n) {
          var correct = Array.isArray(x.q.c) ? x.q.c : [x.q.c], a = answers[n];
          var ok = a.length === correct.length && a.every(function (p) { return correct.indexOf(p) >= 0; });
          if (ok) right++;
          x.c.classList.add("answered", ok ? "ok" : "bad");
          x.btns.forEach(function (b) {
            b.classList.remove("sel");
            if (correct.indexOf(b._oi) >= 0) b.classList.add("right");
            else if (a.indexOf(b._oi) >= 0) b.classList.add("wrong");
          });
          var sol = correct.map(function (i) { return "<bdi>" + x.q.o[i] + "</bdi>"; }).join(" + ");
          x.why.innerHTML = (ok ? '<b class="res">✓ صحيح</b>' : '<b class="res">' + (a.length ? "✗ خطأ" : "✗ بدون جواب") + " — الصحيح: " + sol + "</b>") + (x.q.why || "");
        });
        var pct = Math.round(right / set.length * 100);
        var res = right + "/" + set.length + " = " + pct + "%";
        store.set("exam:" + id, res + (pct >= pass ? " ✓" : " ✗") + (withAr ? " (مع ترجمة)" : " (بدون ترجمة)"));
        bar.innerHTML = "";
        var msg = h("span", null, (timeout ? "⏱ انتهى الوقت. " : "") + "<b>" + res + "</b> " + (pct >= pass ? '<span class="tag ok">ناجح</span>' : '<span class="tag no">أقل من ' + pass + "%</span>"));
        var again = h("button", { cls: "btn pri", type: "button" }, "امتحان جديد");
        again.onclick = function () { intro(); el.scrollIntoView(); };
        bar.appendChild(msg); bar.appendChild(again);
        var sum = h("div", { cls: "box " + (pct >= pass ? "idea" : "trap") },
          '<span class="lbl">النتيجة</span><p>' + (pct >= pass
            ? "ممتاز! أنت جاهز تقريباً. أعد المحاكاة مرة أخرى لتتأكد، ثم راجع الأسئلة الحمراء أدناه."
            : "اقرأ الأسئلة الحمراء أدناه مع الشرح العربي، ثم ارجع إلى الدرس المناسب (الرقم في الأعلى: M4، M5، M6، M7)، وأعد المحاكاة.") + "</p>");
        el.insertBefore(sum, list);
        el.scrollIntoView();
      }
      bSubmit.onclick = function () {
        var open = answers.filter(function (a) { return !a.length; }).length;
        if (open && !confirm("لم تجب على " + open + " سؤالاً. هل تريد التسليم الآن؟")) return;
        finish(false);
      };
      updProg(); tick();
      timer = setInterval(tick, 1000);
      el.scrollIntoView();
    }
    intro();
  }

  /* ---------- Karteikarten ---------- */
  function cards(el, deck, opts) {
    el = $(el); if (!el) return;
    opts = opts || {};
    var order = deck.slice(), i = 0, reverse = false;
    el.innerHTML = "";
    el.classList.add("fc");
    var cardEl = h("div", { cls: "fc-card", tabindex: "0", role: "button", "aria-label": "Karte umdrehen" });
    var count = h("div", { cls: "fc-count" });
    var nav = h("div", { cls: "fc-nav" });
    var bPrev = h("button", { cls: "btn", type: "button" }, "→ السابق");
    var bFlip = h("button", { cls: "btn pri", type: "button" }, "اقلب البطاقة");
    var bNext = h("button", { cls: "btn", type: "button" }, "التالي ←");
    var bMix = h("button", { cls: "btn", type: "button" }, "خلط");
    var bRev = h("button", { cls: "btn", type: "button" }, "عربي ← ألماني");
    [bPrev, bFlip, bNext, bMix, bRev].forEach(function (b) { nav.appendChild(b); });
    el.appendChild(cardEl); el.appendChild(nav); el.appendChild(count);

    function show() {
      var c = order[i];
      var de = '<div class="fc-de">' + c.de + "</div>" + (c.art ? '<div class="fc-art">' + c.art + "</div>" : "");
      var ar = '<div class="fc-ar">' + c.ar + "</div>" + (c.en ? '<div class="fc-en">' + c.en + "</div>" : "");
      var ex = c.ex ? '<div class="fc-ex">' + c.ex + "</div>" : "";
      cardEl.className = "fc-card";
      cardEl.innerHTML = (reverse ? ar : de) + '<div class="fc-back">' + (reverse ? de : ar) + ex + "</div>" + '<span class="fc-tap">اضغط على البطاقة لقلبها</span>';
      count.textContent = (i + 1) + " / " + order.length;
    }
    function flip() { cardEl.classList.toggle("flip"); }
    cardEl.onclick = flip;
    cardEl.onkeydown = function (e) { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } };
    bFlip.onclick = flip;
    bNext.onclick = function () { i = (i + 1) % order.length; show(); };
    bPrev.onclick = function () { i = (i - 1 + order.length) % order.length; show(); };
    bMix.onclick = function () { order = shuffle(deck); i = 0; show(); };
    bRev.onclick = function () { reverse = !reverse; bRev.textContent = reverse ? "ألماني ← عربي" : "عربي ← ألماني"; show(); };
    show();
  }

  /* ---------- Rechen-Übungen ---------- */
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function bin8(n) { return ("00000000" + n.toString(2)).slice(-8); }
  function hex2(n) { return ("0" + n.toString(16).toUpperCase()).slice(-2); }
  var PV = [128, 64, 32, 16, 8, 4, 2, 1];
  function steps(n) {
    var b = bin8(n), parts = [];
    for (var k = 0; k < 8; k++) if (b[k] === "1") parts.push(PV[k]);
    function pad(x) { x = String(x); while (x.length < 4) x = " " + x; return x; }
    return "Stellen:" + PV.map(pad).join("") + "\nBits:   " + b.split("").map(pad).join("") + "\n" + (parts.length ? parts.join(" + ") + " = " + n : "0");
  }
  var GEN = {
    dec2bin: function () { var n = rnd(1, 255); return { task: "Dezimal → Binär:  " + n, ar: "حوّل العدد العشري إلى ثنائي (8 بت)", ok: function (v) { v = v.replace(/\s/g, ""); return /^[01]+$/.test(v) && parseInt(v, 2) === n; }, sol: bin8(n) + "\n" + steps(n) }; },
    bin2dec: function () { var n = rnd(1, 255); return { task: "Binär → Dezimal:  " + bin8(n), ar: "حوّل العدد الثنائي إلى عشري", ok: function (v) { return parseInt(v, 10) === n; }, sol: n + "\n" + steps(n) }; },
    dec2hex: function () { var n = rnd(1, 255); return { task: "Dezimal → Hex:  " + n, ar: "حوّل العدد العشري إلى سداسي عشر (Hex)", ok: function (v) { v = v.replace(/^0x/i, "").trim(); return /^[0-9a-f]+$/i.test(v) && parseInt(v, 16) === n; }, sol: hex2(n) + "\n" + n + " = " + Math.floor(n / 16) + "·16 + " + (n % 16) + "  →  " + hex2(n) + "\nBinär: " + bin8(n).slice(0, 4) + " " + bin8(n).slice(4) + " = " + hex2(n)[0] + " " + hex2(n)[1] }; },
    hex2dec: function () { var n = rnd(1, 255); return { task: "Hex → Dezimal:  " + hex2(n), ar: "حوّل العدد السداسي عشر إلى عشري", ok: function (v) { return parseInt(v, 10) === n; }, sol: n + "\n" + parseInt(hex2(n)[0], 16) + "·16 + " + parseInt(hex2(n)[1], 16) + " = " + n }; },
    hex2bin: function () { var n = rnd(1, 255); return { task: "Hex → Binär:  " + hex2(n), ar: "حوّل Hex إلى ثنائي (كل رقم Hex = 4 بت)", ok: function (v) { v = v.replace(/\s/g, ""); return /^[01]+$/.test(v) && parseInt(v, 2) === n; }, sol: bin8(n).slice(0, 4) + " " + bin8(n).slice(4) + "\n" + hex2(n)[0] + " = " + bin8(n).slice(0, 4) + ",  " + hex2(n)[1] + " = " + bin8(n).slice(4) }; },
    mac: function () {
      var b = []; for (var k = 0; k < 6; k++) b.push(hex2(rnd(0, 255)));
      var win = Math.random() < .5, src = win ? b.join("-") : b.join(":");
      var cis = (b[0] + b[1] + "." + b[2] + b[3] + "." + b[4] + b[5]).toLowerCase();
      return { task: "Cisco-Schreibweise von  " + src + "  ?", ar: "اكتب عنوان MAC بطريقة سيسكو (3 مجموعات × 4، أحرف صغيرة، نقاط)", ok: function (v) { return v.trim().toLowerCase() === cis; }, sol: cis + "\n1) Trennzeichen weg  2) klein schreiben  3) 4er-Gruppen mit Punkt" };
    },
    ttime: function () {
      var mb = [5, 10, 20, 25, 30, 40, 45, 50, 60, 75, 80, 100, 125, 200, 250, 500][rnd(0, 15)];
      var sp = [10, 100, 1000][rnd(0, 2)];
      var t = mb * 8 / sp;
      return { task: mb + " MB bei " + sp + " Mbit/s = ? s", ar: "كم ثانية يحتاج نقل الملف؟ (MB × 8 ÷ السرعة)", ok: function (v) { var x = parseFloat(v.replace(",", ".")); return !isNaN(x) && Math.abs(x - t) < 0.011; }, sol: String(t).replace(".", ",") + " s\n" + mb + " MB · 8 = " + (mb * 8) + " Mbit\n" + (mb * 8) + " Mbit : " + sp + " Mbit/s = " + String(t).replace(".", ",") + " s" };
    }
  };
  function drill(el, kinds, opts) {
    el = $(el); if (!el) return;
    opts = opts || {};
    kinds = kinds || ["dec2bin"];
    var right = 0, total = 0, cur, answered;
    el.classList.add("drill");
    el.innerHTML = "";
    var task = h("div", { cls: "task" }), tar = h("div", { cls: "task-ar" });
    var row = h("div", { cls: "row" });
    var inp = h("input", { type: "text", inputmode: opts.inputmode || "text", autocomplete: "off", spellcheck: "false", "aria-label": "Antwort" });
    var bCheck = h("button", { cls: "btn pri", type: "button" }, "تحقق");
    var bNew = h("button", { cls: "btn", type: "button" }, "مسألة جديدة");
    var bSol = h("button", { cls: "btn", type: "button" }, "أرني الحل");
    [inp, bCheck, bNew, bSol].forEach(function (x) { row.appendChild(x); });
    var fb = h("div", { cls: "fb" }), stat = h("div", { cls: "stat" });
    [task, tar, row, fb, stat].forEach(function (x) { el.appendChild(x); });
    function next() {
      cur = GEN[kinds[rnd(0, kinds.length - 1)]]();
      answered = false;
      task.textContent = cur.task; tar.textContent = cur.ar;
      inp.value = ""; fb.className = "fb"; fb.innerHTML = "";
    }
    function show(ok) {
      fb.className = "fb " + (ok ? "ok" : "no");
      fb.innerHTML = (ok ? "✓ صحيح" : "✗ ليس صحيحاً — الحل:") + "<pre>" + cur.sol + "</pre>";
    }
    function check() {
      if (!inp.value.trim()) { inp.focus(); return; }
      var ok = cur.ok(inp.value);
      if (!answered) { total++; if (ok) right++; answered = true; }
      show(ok);
      stat.textContent = "النتيجة: " + right + " من " + total;
    }
    bCheck.onclick = check;
    inp.onkeydown = function (e) { if (e.key === "Enter") { if (answered && fb.className.indexOf("ok") > 0) next(); else check(); } };
    bNew.onclick = next;
    bSol.onclick = function () { if (!answered) { total++; answered = true; stat.textContent = "النتيجة: " + right + " من " + total; } show(false); };
    next();
  }

  /* ---------- Lektion erledigt + Fortschritt ---------- */
  function progress() {
    var btns = document.querySelectorAll(".done-btn[data-id]");
    if (!btns.length) return;
    var bar = document.querySelector(".prog>i"), lab = document.querySelector(".prog-l");
    function upd() {
      var n = 0; btns.forEach(function (b) { if (b.classList.contains("on")) n++; });
      if (bar) bar.style.width = Math.round(n / btns.length * 100) + "%";
      if (lab) lab.textContent = "تقدّمك: " + n + " من " + btns.length + " دروس";
    }
    btns.forEach(function (b) {
      var key = "done:" + PAGE + ":" + b.dataset.id;
      function paint() { var on = b.classList.contains("on"); b.textContent = on ? "✓ فهمت هذا الدرس" : "علّم الدرس: فهمته"; }
      if (store.get(key, false)) b.classList.add("on");
      paint();
      b.onclick = function () { b.classList.toggle("on"); store.set(key, b.classList.contains("on")); paint(); upd(); };
    });
    upd();
  }

  window.Study = { quiz: quiz, exam: exam, cards: cards, drill: drill, progress: progress, shuffle: shuffle };
  document.addEventListener("DOMContentLoaded", progress);
})();
