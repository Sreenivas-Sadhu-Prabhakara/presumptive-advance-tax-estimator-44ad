/* Presumptive advance-tax estimator — DOM wiring. All arithmetic lives in advtax.js. No network. */
(function () {
  "use strict";
  var A = window.AdvTax;
  var $ = function (id) { return document.getElementById(id); };
  var FMT = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
  function money(paise) { return FMT.format(paise / 100); } // display only; arithmetic stays in paise
  var FMT0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
  function rupeesUp(paise) { return FMT0.format(Math.ceil(paise / 100)); } // installment table: whole rupees, rounded up
  function pctText(bp) { return (bp / 100) + "%"; }
  function longDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return m ? Number(m[3]) + " " + MON[Number(m[2]) - 1] + " " + m[1] : iso;
  }

  var state = { entity: "individual", regime: "new", scheme: "44AD" };

  // Worked example 1 from the README: a trader, new regime, dated in the chosen year.
  var EXAMPLE = { digital: "24000000", other: "1000000", declared: "", otherIncome: "80000", deductions: "", tds: "20000",
    vehicles: [["heavy", "25", "12"], ["other", "", "12"]] };
  var MONEY_IDS = ["digital", "other", "declared", "otherIncome", "deductions", "tds"];

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function fy() { return Number($("fy").value); }
  function yearText(y) { return A.names(y).year + " " + y + "-" + String(y + 1).slice(2); }

  // Followed by the section for the chosen year, from A.names().
  var HINTS = {
    "44AD": "Eligible business of a resident individual, HUF or partnership firm (not an LLP). Advance tax may be paid in one installment by 15 March.",
    "44ADA": "Specified professions — legal, medical, engineering, architecture, accountancy, technical consultancy, interior decoration and other notified professions. One installment by 15 March.",
    "44AE": "Plying, hiring or leasing goods carriages, owning no more than ten at any time in the year. Normal quarterly installments apply."
  };

  // ---- rules panel -------------------------------------------------------
  var RULE_FIELDS = [
    ["p-cessPct", "cessPct"], ["p-firmRatePct", "firmRatePct"], ["p-floor", "advanceTaxFloor"],
    ["p-int", "interestPctPerMonth"], ["p-234b", "s234BPaidPct"],
    ["p-ad-digitalPct", "s44AD.digitalPct"], ["p-ad-otherPct", "s44AD.otherPct"], ["p-ad-limit", "s44AD.limit"],
    ["p-ad-limitLowCash", "s44AD.limitLowCash"], ["p-ad-cashCapPct", "s44AD.cashCapPct"],
    ["p-ada-pct", "s44ADA.pct"], ["p-ada-limit", "s44ADA.limit"], ["p-ada-limitLowCash", "s44ADA.limitLowCash"], ["p-ada-cashCapPct", "s44ADA.cashCapPct"],
    ["p-ae-heavy", "s44AE.heavyPerTonMonth"], ["p-ae-other", "s44AE.otherPerMonth"]
  ];
  function getPath(o, path) { return path.split(".").reduce(function (x, k) { return x[k]; }, o); }
  function setPath(o, path, v) { var ks = path.split("."), last = ks.pop(); ks.reduce(function (x, k) { return x[k]; }, o)[last] = v; }

  // Slabs, surcharge and rebate follow the year/regime/entity/age; the rest keep whatever the user typed.
  function loadRegimeRules() {
    var d = A.defaultRules(fy(), state.entity, state.regime, $("age").value);
    $("p-slabs").value = d.slabs; $("p-surcharge").value = d.surcharge;
    $("p-rebateLimit").value = d.rebateLimit; $("p-rebateMax").value = d.rebateMax; $("p-rebateMarginal").checked = d.rebateMarginal;
  }
  function loadAllRules() {
    var d = A.defaultRules(fy(), state.entity, state.regime, $("age").value);
    RULE_FIELDS.forEach(function (f) { $(f[0]).value = getPath(d, f[1]); });
    loadRegimeRules();
  }
  function readRules() {
    var t = A.defaultRules(fy(), state.entity, state.regime, $("age").value);
    t.slabs = $("p-slabs").value; t.surcharge = $("p-surcharge").value;
    t.rebateLimit = $("p-rebateLimit").value.trim(); t.rebateMax = $("p-rebateMax").value.trim(); t.rebateMarginal = $("p-rebateMarginal").checked;
    RULE_FIELDS.forEach(function (f) { setPath(t, f[1], $(f[0]).value.trim()); });
    return A.resolveRules(t);
  }

  // ---- row tables --------------------------------------------------------
  function cellInput(type, value, label, attrs) {
    var i = document.createElement("input");
    i.type = type; i.value = value || ""; i.setAttribute("aria-label", label);
    Object.keys(attrs || {}).forEach(function (k) { i.setAttribute(k, attrs[k]); });
    i.addEventListener("input", render);
    return i;
  }
  function removeBtn(tr, label) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "rm"; b.textContent = "×"; b.setAttribute("aria-label", label);
    b.addEventListener("click", function () { tr.remove(); renumber(); render(); });
    return b;
  }
  function td(child) { var c = document.createElement("td"); if (child) c.appendChild(child); return c; }

  function addPayment(date, amount) {
    var tr = document.createElement("tr");
    tr.appendChild(td(cellInput("date", date, "Payment date")));
    tr.appendChild(td(cellInput("text", amount, "Payment amount in rupees", { inputmode: "decimal", autocomplete: "off" })));
    tr.appendChild(td(removeBtn(tr, "Remove payment")));
    $("payments").tBodies[0].appendChild(tr);
  }
  function addVehicle(kind, tonnes, months) {
    var tr = document.createElement("tr");
    tr.appendChild(td());
    var sel = document.createElement("select");
    sel.setAttribute("aria-label", "Vehicle class");
    [["heavy", "Heavy"], ["other", "Other"]].forEach(function (o) {
      var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
    });
    sel.value = kind || "other";
    sel.addEventListener("change", render);
    tr.appendChild(td(sel));
    tr.appendChild(td(cellInput("text", tonnes, "Gross vehicle weight in tonnes", { inputmode: "decimal", autocomplete: "off" })));
    tr.appendChild(td(cellInput("number", months, "Months owned", { min: "1", max: "12", step: "1", inputmode: "numeric" })));
    tr.appendChild(td(removeBtn(tr, "Remove vehicle")));
    $("vehicles").tBodies[0].appendChild(tr);
    renumber();
  }
  function renumber() {
    Array.prototype.forEach.call($("vehicles").tBodies[0].rows, function (tr, i) { tr.cells[0].textContent = String(i + 1); });
  }

  // ---- read inputs -------------------------------------------------------
  var errors;
  function amt(text, what) {
    var t = String(text || "").trim();
    if (t === "") return 0;
    var n = A.rupees(t);
    if (isNaN(n)) { errors.push(what + ": enter a plain amount in rupees (up to 2 decimals)."); return 0; }
    return n;
  }
  function readInput() {
    var inp = { fy: fy(), entity: state.entity, regime: state.entity === "firm" ? "new" : state.regime, scheme: state.scheme,
      settleDate: $("settleDate").value };
    var LABEL = { digital: "Digital receipts", other: "Cash receipts", declared: "Declared income", otherIncome: "Other income", deductions: "Deductions", tds: "TDS / TCS" };
    MONEY_IDS.forEach(function (id) { inp[id] = amt($(id).value, LABEL[id]); });
    if (state.entity === "firm") inp.deductions = 0;
    inp.payments = Array.prototype.map.call($("payments").tBodies[0].rows, function (tr, i) {
      var ins = tr.querySelectorAll("input");
      var a = amt(ins[1].value, "Payment " + (i + 1));
      if (a > 0 && !ins[0].value) errors.push("Payment " + (i + 1) + ": add the date it was paid.");
      return { date: ins[0].value, amount: a };
    });
    if (state.scheme !== "44AE") { inp.vehicles = []; return inp; }
    inp.vehicles = Array.prototype.map.call($("vehicles").tBodies[0].rows, function (tr, i) {
      var heavy = tr.querySelector("select").value === "heavy";
      var ins = tr.querySelectorAll("input");
      var kg = 0;
      if (heavy) {
        kg = A.parseDecimal(ins[0].value.trim(), 3);
        if (isNaN(kg) || kg <= 0) { errors.push("Vehicle " + (i + 1) + ": enter the gross vehicle weight in tonnes (up to 3 decimals)."); kg = 0; }
      }
      var m = Number(ins[1].value);
      if (ins[1].value !== "" && !(Number.isInteger(m) && m >= 1 && m <= 12)) { errors.push("Vehicle " + (i + 1) + ": months owned must be a whole number from 1 to 12."); m = 0; }
      return { heavy: heavy, kg: kg, months: m || 0 };
    });
    return inp;
  }

  // ---- render ------------------------------------------------------------
  function row(tbody, label, value, cls) {
    var tr = document.createElement("tr");
    if (cls) tr.className = cls;
    var a = document.createElement("td"); a.textContent = label;
    var b = document.createElement("td"); b.className = "num"; b.textContent = value;
    tr.appendChild(a); tr.appendChild(b); tbody.appendChild(tr);
  }
  function note(box, level, text) {
    var d = document.createElement("div");
    d.className = "note" + (level === "bad" ? " bad" : "");
    d.textContent = text;
    box.appendChild(d);
  }
  function clearOut() {
    $("main").textContent = "—"; $("main-sub").textContent = "Fix the inputs to see the estimate.";
    $("sched").tBodies[0].textContent = ""; $("calc").textContent = ""; $("sched-note").textContent = "";
    ["r-234c", "r-234b", "r-int"].forEach(function (id) { $(id).textContent = "—"; });
  }

  function render() {
    errors = [];
    var box = $("warnings");
    box.textContent = "";
    var inp = readInput(), r = null, e = null;
    try { r = readRules(); } catch (err) { errors.push("Rules panel: " + err.message); }
    if (r && !errors.length) {
      try { e = A.estimate(inp, r); } catch (err2) { errors.push(err2.message); }
    }
    if (!e) { errors.forEach(function (t) { note(box, "bad", t); }); clearOut(); return; }

    var law = A.names(inp.fy);
    if (inp.fy > A.PRESETS.lastKnownFy) note(box, "bad", "Rates for " + yearText(inp.fy) + " were not set when this tool was last checked (22 December 2026). It starts from the " + yearText(A.PRESETS.lastKnownFy) + " rates — update the rules panel before relying on this estimate.");
    e.warnings.forEach(function (w) { note(box, w.level, w.text); });

    $("main").textContent = money(e.netTax);
    if (!e.liable) {
      $("main-sub").textContent = "Below " + money(r.floor) + " after TDS — no advance tax is required (" + law.floor + "). Pay it as self-assessment tax before filing.";
    } else {
      $("main-sub").textContent = e.totalInterest > 0
        ? "Interest on the payments entered: " + money(e.totalInterest) + ". Balance after 31 March: " + money(e.balance) + "."
        : "No " + law.default + " / " + law.deferment + " interest on the payments entered.";
    }

    var sb = $("sched").tBodies[0];
    sb.textContent = "";
    e.rows.forEach(function (x) {
      var tr = document.createElement("tr");
      if (x.interest > 0) tr.className = "short";
      [longDate(x.due), rupeesUp(x.required), rupeesUp(x.paid), rupeesUp(x.toPay), x.interest > 0 ? rupeesUp(x.interest) : "—"].forEach(function (v, i) {
        var c = document.createElement("td"); c.textContent = v; tr.appendChild(c);
        if (i > 0) { c.className = "num"; c.setAttribute("data-label", ["Due", "Paid", "To pay", law.deferment + " interest"][i - 1]); }
      });
      var cum = document.createElement("span"); cum.className = "cum"; cum.textContent = pctText(x.cumBp) + " cumulative";
      tr.cells[0].appendChild(cum);
      sb.appendChild(tr);
    });
    $("sched-note").textContent = "Due and Paid are cumulative up to each date, shown in whole rupees rounded up. " + (e.single
      ? law.business + " / " + law.profession + ": the whole advance tax is due by 15 March. Paying earlier is allowed and attracts no interest."
      : "June and September count as met if at least 12% and 36% was paid by then.");

    $("r-234c").textContent = money(e.i234C);
    $("r-234b-label").textContent = law.default + " interest (default)" + (e.i234B.applies ? " · " + e.i234B.months + " mo on " + money(A.floor100(e.i234B.shortfall)) : "");
    $("r-234b").textContent = money(e.i234B.interest);
    $("r-int").textContent = money(e.totalInterest);

    var cb = $("calc");
    cb.textContent = "";
    e.presumptive.lines.forEach(function (l) { row(cb, l.label, money(l.amount)); });
    row(cb, "Business / profession income", money(e.presumptive.income), "sub");
    if (inp.otherIncome) row(cb, "Other income", money(inp.otherIncome));
    if (e.deductions) row(cb, "Less deductions", "− " + money(e.deductions));
    row(cb, "Total income (rounded, " + law.roundIncome + ")", money(e.totalIncome), "sub");
    row(cb, inp.entity === "firm" ? "Tax at " + pctText(r.firmBp) : "Tax on slabs", money(e.tax.slabTax));
    if (e.tax.rebate) row(cb, "Less " + law.rebate + " rebate", "− " + money(e.tax.rebate));
    if (e.tax.surcharge || e.tax.surchargeRelief) row(cb, "Surcharge" + (e.tax.surchargeRelief ? " (after marginal relief " + money(e.tax.surchargeRelief) + ")" : ""), money(e.tax.surcharge));
    row(cb, "Health & education cess " + pctText(r.cessBp), money(e.tax.cess));
    row(cb, "Tax for the year (rounded, " + law.roundTax + ")", money(e.tax.tax), "sub");
    if (e.tds) row(cb, "Less TDS / TCS", "− " + money(e.tds));
    row(cb, "Advance tax due", money(e.netTax), "total");
    if (e.paidInYear) row(cb, "Advance tax paid by 31 March", money(e.paidInYear));
  }

  // ---- controls ----------------------------------------------------------
  function press(attr, value) {
    Array.prototype.forEach.call(document.querySelectorAll("[" + attr + "]"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute(attr) === value ? "true" : "false");
    });
  }
  function syncVisibility() {
    var firm = state.entity === "firm", law = A.names(fy());
    Array.prototype.forEach.call(document.querySelectorAll("[data-law]"), function (n) { n.textContent = law[n.getAttribute("data-law")]; });
    $("indiv-only").hidden = firm;
    $("age-field").hidden = state.regime !== "old" || state.entity !== "individual";
    $("ded-field").hidden = firm || state.regime !== "old";
    $("receipts-block").hidden = state.scheme === "44AE";
    $("vehicles-block").hidden = state.scheme !== "44AE";
    $("scheme-hint").textContent = { "44AD": law.business, "44ADA": law.profession, "44AE": law.goods }[state.scheme] + ", " + law.act + ". " + HINTS[state.scheme];
  }
  function bindSeg(attr, key, reloadRules) {
    Array.prototype.forEach.call(document.querySelectorAll("[" + attr + "]"), function (b) {
      b.addEventListener("click", function () {
        state[key] = b.getAttribute(attr);
        press(attr, state[key]);
        if (reloadRules) loadRegimeRules();
        syncVisibility(); render();
      });
    });
  }

  function reset() {
    state = { entity: "individual", regime: "new", scheme: "44AD" };
    press("data-entity", "individual"); press("data-regime", "new"); press("data-scheme", "44AD");
    var opts = $("fy").options, y = A.fyOn(today(), Number(opts[0].value), Number(opts[opts.length - 1].value));
    $("fy").value = String(y); $("age").value = "below60"; $("settleDate").value = (y + 1) + "-07-31";
    MONEY_IDS.forEach(function (id) { $(id).value = EXAMPLE[id]; });
    $("payments").tBodies[0].textContent = ""; $("vehicles").tBodies[0].textContent = "";
    addPayment(y + "-12-10", "50000"); addPayment((y + 1) + "-03-14", "30000");
    EXAMPLE.vehicles.forEach(function (v) { addVehicle(v[0], v[1], v[2]); });
    loadAllRules(); syncVisibility(); render();
  }

  bindSeg("data-entity", "entity", true);
  bindSeg("data-regime", "regime", true);
  bindSeg("data-scheme", "scheme", false);
  $("age").addEventListener("change", function () { loadRegimeRules(); render(); });
  $("fy").addEventListener("change", function () {
    $("settleDate").value = (fy() + 1) + "-07-31"; // a balance date from another year would give the wrong number of months
    loadRegimeRules(); syncVisibility(); render();
  });
  $("settleDate").addEventListener("input", render);
  MONEY_IDS.forEach(function (id) { $(id).addEventListener("input", render); });
  Array.prototype.forEach.call(document.querySelectorAll("#rules input"), function (i) {
    i.addEventListener(i.type === "checkbox" ? "change" : "input", render);
  });
  $("add-payment").addEventListener("click", function () { addPayment("", ""); render(); });
  $("add-vehicle").addEventListener("click", function () { addVehicle("other", "", "12"); render(); });
  $("restore").addEventListener("click", function () { loadAllRules(); render(); });
  $("print").addEventListener("click", function () { window.print(); });
  $("reset").addEventListener("click", reset);

  reset();
})();
