/* Presumptive advance-tax estimator — pure arithmetic. No DOM, no network.
   Loaded as a browser global (window.AdvTax) and as a CommonJS module for node --test.

   Units: every money amount is an integer number of PAISE; every rate is an integer number of
   BASIS POINTS (1% = 100 bp). Dates are ISO "YYYY-MM-DD" strings, compared as text, so no Date
   objects or time zones are involved. All statutory figures live in PRESETS and are passed in as
   parameters, so the page can let the user overwrite every one of them ("check current rules"). */
(function (root) {
  "use strict";

  var RUPEE = 100;      // paise per rupee
  var LAKH = 100000 * RUPEE;
  var CRORE = 100 * LAKH;

  /* Starting values. The page labels all of these "check current rules" and lets the user change them.
     Years are named by the calendar year they start in: 2025 = 1 April 2025 to 31 March 2026. */
  var PRESETS = {
    lastKnownFy: 2026, // checked 22 Dec 2026; no Finance Act has set rates for a later year
    // New-regime slabs and rebate (resident individuals only), by first year they apply to. Each stays until the next.
    // 2024: Finance (No. 2) Act, 2024 - static.pib.gov.in/WriteReadData/specificdocs/documents/2024/jul/doc2024723352501.pdf
    // 2025: Finance Act, 2025, also for 2026-27 - taxsummaries.pwc.com/india/individual/taxes-on-personal-income
    newRegime: [
      { fromFy: 2024, slabs: "0:0, 300000:5, 700000:10, 1000000:15, 1200000:20, 1500000:30",
        rebate: { limit: "700000", max: "25000", marginal: true } },
      { fromFy: 2025, slabs: "0:0, 400000:5, 800000:10, 1200000:15, 1600000:20, 2000000:25, 2400000:30",
        rebate: { limit: "1200000", max: "60000", marginal: true } }
    ],
    slabs: { // old regime, the same in every year offered
      "old-below60": "0:0, 250000:5, 500000:20, 1000000:30",
      "old-60to80": "0:0, 300000:5, 500000:20, 1000000:30",
      "old-80plus": "0:0, 500000:20, 1000000:30"
    },
    oldRebate: { limit: "500000", max: "12500", marginal: false }, // resident individuals only
    surcharge: {
      "new": "5000000:10, 10000000:15, 20000000:25",
      "old": "5000000:10, 10000000:15, 20000000:25, 50000000:37",
      "firm": "10000000:12"
    },
    firmRatePct: "30",
    cessPct: "4",
    s44AD: { digitalPct: "6", otherPct: "8", limit: "20000000", limitLowCash: "30000000", cashCapPct: "5" },
    s44ADA: { pct: "50", limit: "5000000", limitLowCash: "7500000", cashCapPct: "5" },
    s44AE: { heavyPerTonMonth: "1000", otherPerMonth: "7500", maxVehicles: 10, heavyAboveKg: 12000 },
    advanceTaxFloor: "10000",   // no advance tax below this liability
    interestPctPerMonth: "1",   // default and deferment
    s234BPaidPct: "90"
  };

  /* What each provision is called. Income-tax Act, 1961 for years to 2025-26; Income-tax Act, 2025 from tax year 2026-27.
     58(2) and rebate: aubsp.com/income-tax-act-2025-section-58, -156, -516. Advance tax and interest:
     taxmann.com/post/blog/advance-tax-income-tax-act-2025. Rule 269: taxclue.in. All read 22 Dec 2026. */
  var NEW_ACT_FROM = 2026;
  var NAMES = {
    old: { act: "Income-tax Act, 1961", year: "FY", business: "§44AD", profession: "§44ADA", goods: "§44AE",
      floor: "§208", default: "§234B", deferment: "§234C", rebate: "§87A", roundIncome: "§288A", roundTax: "§288B", statement: "Form 26AS / AIS" },
    new: { act: "Income-tax Act, 2025", year: "tax year", business: "§58(2) Table Sl. 1", profession: "§58(2) Table Sl. 3", goods: "§58(2) Table Sl. 2",
      floor: "§404", default: "§424", deferment: "§425", rebate: "§156", roundIncome: "§516", roundTax: "§516", statement: "Form 168, old Form 26AS" }
  };
  function names(fy) { return fy >= NEW_ACT_FROM ? NAMES.new : NAMES.old; }

  // The year running on an ISO date (April to March), kept within the years the page offers.
  function fyOn(iso, first, last) {
    var y = Number(iso.slice(0, 4)) - (iso.slice(5, 7) < "04" ? 1 : 0);
    return Math.min(last, Math.max(first, y));
  }

  /* "1,25,000.50" -> 12500050 at scale 2. Exact (string based, no float multiply). NaN when the text
     is not a plain non-negative decimal with at most `scale` fraction digits. Commas/spaces ignored. */
  function parseDecimal(text, scale) {
    if (typeof text === "number") text = String(text);
    if (typeof text !== "string") return NaN;
    var s = text.replace(/[,\s_]/g, "");
    var m = /^(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || (m[1] === "" && (m[2] === undefined || m[2] === ""))) return NaN;
    var frac = m[2] || "";
    if (frac.length > scale) return NaN;
    while (frac.length < scale) frac += "0";
    var n = Number((m[1] || "0") + frac);
    return Number.isSafeInteger(n) ? n : NaN;
  }
  function rupees(text) { return parseDecimal(text, 2); }   // rupees text -> paise
  function bp(text) { return parseDecimal(text, 2); }       // percent text -> basis points

  // amount x rate, rounded half up. Inputs are non-negative safe integers.
  function pct(amount, rateBp) { return Math.floor((amount * rateBp + 5000) / 10000); }

  /* Section 288A / 288B (section 516 from 2026-27): drop the paise, then round to the nearest multiple of ten rupees (5 up). */
  function round10(paise) {
    var r = Math.floor(paise / RUPEE);
    var last = r % 10;
    r = last >= 5 ? r - last + 10 : r - last;
    return r * RUPEE;
  }
  /* Rule 119A (Rule 269 from 1 April 2026): interest is computed on the amount rounded DOWN to a multiple of one hundred rupees. */
  function floor100(paise) { return paise <= 0 ? 0 : Math.floor(paise / (100 * RUPEE)) * 100 * RUPEE; }

  /* "0:0, 400000:5, ..." -> [{from: paise, bp}] ascending. Slabs must start at 0.
     Surcharge tiers use the same text (may be empty). Throws on bad text. */
  function parseBands(text, isSlab) {
    var out = [];
    var parts = String(text || "").split(/[;,\n]/); // thresholds are written without digit-group commas
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      var kv = p.split(":");
      if (kv.length !== 2) throw new Error("Use threshold:rate pairs, e.g. 400000:5 — got \"" + p + "\"");
      var from = rupees(kv[0].trim()), rate = bp(kv[1].trim());
      if (isNaN(from) || isNaN(rate)) throw new Error("Not a number in \"" + p + "\"");
      if (rate > 10000) throw new Error("Rate above 100% in \"" + p + "\"");
      if (out.length && from <= out[out.length - 1].from) throw new Error("Thresholds must increase");
      out.push({ from: from, bp: rate });
    }
    if (isSlab && (!out.length || out[0].from !== 0)) throw new Error("Slabs must start at 0");
    return out;
  }

  // Progressive tax on `income` (paise) over slab list.
  function slabTax(income, slabs) {
    var tax = 0;
    for (var i = 0; i < slabs.length; i++) {
      var lo = slabs[i].from, hi = i + 1 < slabs.length ? slabs[i + 1].from : Infinity;
      if (income <= lo) break;
      tax += pct(Math.min(income, hi) - lo, slabs[i].bp);
    }
    return tax;
  }

  /* Tax on total income for one entity, before TDS. p = {entity ("individual", "huf" or "firm"), slabs, firmBp, rebateLimit,
     rebateMax, rebateMarginal, surcharge (tiers), cessBp}. Returns each step for the breakdown. */
  function incomeTax(totalIncome, p) {
    function beforeSurcharge(inc) {
      if (p.entity === "firm") return { base: pct(inc, p.firmBp), rebate: 0 };
      var t = slabTax(inc, p.slabs), reb = 0;
      if (p.rebateLimit > 0) {
        if (inc <= p.rebateLimit) reb = Math.min(t, p.rebateMax);
        // marginal relief on the rebate: tax may not exceed the income above the rebate limit
        else if (p.rebateMarginal && t > inc - p.rebateLimit) reb = t - (inc - p.rebateLimit);
      }
      return { base: t - reb, rebate: reb, slab: t };
    }
    var b = beforeSurcharge(totalIncome);
    var tiers = p.surcharge || [], tier = -1;
    for (var i = 0; i < tiers.length; i++) if (totalIncome > tiers[i].from) tier = i;
    var sur = 0, relief = 0;
    if (tier >= 0) {
      sur = pct(b.base, tiers[tier].bp);
      // marginal relief: tax + surcharge may not exceed tax at the threshold + income above it
      var T = tiers[tier].from, atT = beforeSurcharge(T).base;
      var cap = atT + (tier > 0 ? pct(atT, tiers[tier - 1].bp) : 0) + (totalIncome - T);
      if (b.base + sur > cap) { relief = b.base + sur - cap; sur = Math.max(0, sur - relief); }
    }
    var cess = pct(b.base + sur, p.cessBp);
    var exact = b.base + sur + cess;
    return {
      slabTax: p.entity === "firm" ? b.base : b.slab, rebate: b.rebate, afterRebate: b.base,
      surcharge: sur, surchargeRelief: relief, cess: cess, exact: exact, tax: round10(exact)
    };
  }

  /* Presumptive income under the chosen section. Returns {income, presumptive, lines, warnings}. */
  function presumptiveIncome(inp, r) {
    var w = [], lines = [], law = names(inp.fy);
    if (inp.scheme === "44AD" || inp.scheme === "44ADA") {
      var dig = inp.digital || 0, oth = inp.other || 0, total = dig + oth;
      var rr = inp.scheme === "44AD" ? r.s44AD : r.s44ADA;
      var lowCash = oth * 10000 <= total * rr.cashCapBp;
      var limit = lowCash ? rr.limitLowCash : rr.limit;
      var pres;
      if (inp.scheme === "44AD") {
        var a = pct(dig, rr.digitalBp), b = pct(oth, rr.otherBp);
        lines.push({ label: "Bank / digital receipts × " + fmtBp(rr.digitalBp), amount: a });
        lines.push({ label: "Cash & other receipts × " + fmtBp(rr.otherBp), amount: b });
        pres = a + b;
      } else {
        pres = pct(total, rr.bp);
        lines.push({ label: "Gross receipts × " + fmtBp(rr.bp), amount: pres });
      }
      if (total > limit) w.push({ level: "bad", text: "Receipts exceed the " + (inp.scheme === "44AD" ? law.business : law.profession) + " limit used here (" +
        (lowCash ? "cash at or below " + fmtBp(rr.cashCapBp) + " of receipts" : "cash above " + fmtBp(rr.cashCapBp) + " of receipts") +
        "). The presumptive scheme may not be available — this estimate is not reliable." });
      if (inp.scheme === "44AD" && inp.entity === "firm") w.push({ level: "info", text: law.business + " is open to resident individuals, HUFs and partnership firms — not LLPs." });
      if (inp.scheme === "44ADA" && inp.entity === "huf") w.push({ level: "bad", text: "The wording of " + law.profession + " covers resident individuals and partnership firms and does not name an HUF, while a tax department FAQ does. Ask your adviser whether an HUF can use this scheme before you rely on this estimate." });
      var income = pres;
      if (inp.declared > 0 && inp.declared !== pres) {
        if (inp.declared > pres) { income = inp.declared; lines.push({ label: "Higher income you declared", amount: inp.declared }); }
        else w.push({ level: "bad", text: "Declaring less than the presumptive figure takes you out of the scheme's protection (books of account and a tax audit may be required). The estimate uses the presumptive figure." });
      }
      return { income: income, presumptive: pres, receipts: total, limit: limit, lowCash: lowCash, lines: lines, warnings: w };
    }
    if (inp.scheme === "44AE") {
      var vs = inp.vehicles || [], sum = 0, n = 0;
      for (var i = 0; i < vs.length; i++) {
        var v = vs[i];
        if (!(v.months > 0)) continue;
        n++;
        var months = Math.min(12, v.months), amt;
        if (v.heavy) {
          amt = Math.floor((r.s44AE.heavyPerTonMonth * v.kg * months + 500) / 1000); // per tonne, kg input
          if (v.kg <= r.s44AE.heavyAboveKg) w.push({ level: "info", text: "Vehicle " + (i + 1) + " is marked heavy but its weight is not above " + (r.s44AE.heavyAboveKg / 1000) + " t — check its class." });
        } else amt = r.s44AE.otherPerMonth * months;
        lines.push({ label: "Vehicle " + (i + 1) + (v.heavy ? " (heavy, " + (v.kg / 1000) + " t)" : " (other)") + " × " + months + " mo", amount: amt });
        sum += amt;
      }
      if (n > r.s44AE.maxVehicles) w.push({ level: "bad", text: law.goods + " applies only if you own no more than " + r.s44AE.maxVehicles + " goods carriages at any time in the year — you entered " + n + "." });
      var inc = sum;
      if (inp.declared > sum) { inc = inp.declared; lines.push({ label: "Higher income you declared", amount: inp.declared }); }
      return { income: inc, presumptive: sum, lines: lines, warnings: w, vehicles: n };
    }
    throw new Error("Unknown scheme " + inp.scheme);
  }

  function fmtBp(x) { return (x / 100) + "%"; }

  /* Installment schedule for a financial year starting in April of `fy`. Section 211, section 408 from 2026-27:
     44AD / 44ADA -> the whole advance tax by 15 March; everyone else 15 / 45 / 75 / 100 %.
     `floorBp` is the section 234C tolerance (12 % and 36 % for the first two installments). */
  function schedule(fy, single) {
    var y = String(fy), y1 = String(fy + 1);
    if (single) return [{ due: y1 + "-03-15", cumBp: 10000, floorBp: 10000, months: 1 }];
    return [
      { due: y + "-06-15", cumBp: 1500, floorBp: 1200, months: 3 },
      { due: y + "-09-15", cumBp: 4500, floorBp: 3600, months: 3 },
      { due: y + "-12-15", cumBp: 7500, floorBp: 7500, months: 3 },
      { due: y1 + "-03-15", cumBp: 10000, floorBp: 10000, months: 1 }
    ];
  }

  function paidBy(payments, date) {
    var s = 0;
    for (var i = 0; i < payments.length; i++) if (payments[i].date <= date) s += payments[i].amount;
    return s;
  }

  /* Months (any part month counts in full) from 1 April after the FY up to and including `date`. */
  function monthsFromApril(fy, date) {
    var m = /^(\d{4})-(\d{2})-\d{2}$/.exec(date || "");
    if (!m) return 0;
    var n = (Number(m[1]) - (fy + 1)) * 12 + (Number(m[2]) - 4) + 1;
    return n > 0 ? n : 0;
  }

  /* Section 234C (425 from 2026-27) interest per installment, on `taxDue` (tax on returned income less TDS/TCS). */
  function interest234C(taxDue, payments, rows, rateBp) {
    return rows.map(function (row) {
      var required = pct(taxDue, row.cumBp), paid = paidBy(payments, row.due);
      var short = paid < pct(taxDue, row.floorBp) ? Math.max(0, required - paid) : 0;
      var base = floor100(short);
      return { due: row.due, cumBp: row.cumBp, required: required, paid: paid, toPay: Math.max(0, required - paid),
        shortfall: short, months: row.months, interest: base * row.months * rateBp / 10000 };
    });
  }

  /* Section 234B (424 from 2026-27): advance tax paid by 31 March below 90 % of assessed tax -> 1 % a month from
     1 April on the shortfall, up to the date the balance is paid (`settleDate`). */
  function interest234B(assessed, payments, fy, settleDate, r) {
    var paid = paidBy(payments, (fy + 1) + "-03-31");
    var applies = paid < pct(assessed, r.s234BPaidBp);
    var short = applies ? Math.max(0, assessed - paid) : 0;
    var months = applies ? monthsFromApril(fy, settleDate) : 0;
    return { paid: paid, applies: applies && short > 0, shortfall: short, months: months,
      interest: floor100(short) * months * r.interestBp / 10000 };
  }

  /* Turn the text-valued rule set the page shows into numbers. Throws with a readable message. */
  function resolveRules(t) {
    function need(v, what) { var n = bp(v); if (isNaN(n)) throw new Error(what + " is not a valid number"); return n; }
    function money(v, what) { var n = rupees(v); if (isNaN(n)) throw new Error(what + " is not a valid amount"); return n; }
    return {
      slabs: parseBands(t.slabs, true),
      surcharge: parseBands(t.surcharge, false),
      rebateLimit: t.rebateLimit === "" ? 0 : money(t.rebateLimit, "Rebate income limit"),
      rebateMax: t.rebateMax === "" ? 0 : money(t.rebateMax, "Rebate maximum"),
      rebateMarginal: !!t.rebateMarginal,
      firmBp: need(t.firmRatePct, "Firm tax rate"),
      cessBp: need(t.cessPct, "Cess"),
      s44AD: { digitalBp: need(t.s44AD.digitalPct, "Business: digital rate"), otherBp: need(t.s44AD.otherPct, "Business: cash rate"),
        limit: money(t.s44AD.limit, "Business: turnover limit"), limitLowCash: money(t.s44AD.limitLowCash, "Business: higher limit"), cashCapBp: need(t.s44AD.cashCapPct, "Business: cash share") },
      s44ADA: { bp: need(t.s44ADA.pct, "Profession: rate"), limit: money(t.s44ADA.limit, "Profession: receipts limit"),
        limitLowCash: money(t.s44ADA.limitLowCash, "Profession: higher limit"), cashCapBp: need(t.s44ADA.cashCapPct, "Profession: cash share") },
      s44AE: { heavyPerTonMonth: money(t.s44AE.heavyPerTonMonth, "Heavy vehicle rate"), otherPerMonth: money(t.s44AE.otherPerMonth, "Other vehicle rate"),
        maxVehicles: t.s44AE.maxVehicles, heavyAboveKg: t.s44AE.heavyAboveKg },
      floor: money(t.advanceTaxFloor, "Advance-tax threshold"),
      interestBp: need(t.interestPctPerMonth, "Interest rate"),
      s234BPaidBp: need(t.s234BPaidPct, "Paid-by-31-March share")
    };
  }

  /* Default rule text for a year / entity / regime / age, copied so callers may edit it.
     Only an individual gets the rebate and the senior-citizen slabs; an HUF pays slab tax without them. */
  function defaultRules(fy, entity, regime, age) {
    if (!(fy >= PRESETS.newRegime[0].fromFy)) throw new Error("No rates for year " + fy);
    var current = PRESETS.newRegime.filter(function (x) { return x.fromFy <= fy; }).pop();
    var person = entity === "individual";
    var reb = regime === "new" ? current.rebate : PRESETS.oldRebate;
    var j = JSON.parse(JSON.stringify(PRESETS));
    return {
      slabs: regime === "new" ? current.slabs : PRESETS.slabs["old-" + ((person && age) || "below60")], surcharge: entity === "firm" ? PRESETS.surcharge.firm : PRESETS.surcharge[regime === "new" ? "new" : "old"],
      rebateLimit: person ? reb.limit : "", rebateMax: person ? reb.max : "", rebateMarginal: person && reb.marginal,
      firmRatePct: j.firmRatePct, cessPct: j.cessPct, s44AD: j.s44AD, s44ADA: j.s44ADA, s44AE: j.s44AE,
      advanceTaxFloor: j.advanceTaxFloor, interestPctPerMonth: j.interestPctPerMonth, s234BPaidPct: j.s234BPaidPct
    };
  }

  /* The whole estimate. inp = {fy, entity, regime, scheme, digital, other, declared, vehicles,
     otherIncome, deductions, tds, payments:[{date, amount}], settleDate}; r = resolveRules(...). */
  function estimate(inp, r) {
    var pres = presumptiveIncome(inp, r);
    var warnings = pres.warnings.slice();
    var gross = pres.income + (inp.otherIncome || 0);
    var ded = inp.regime === "old" ? Math.min(inp.deductions || 0, gross) : 0;
    if (inp.regime !== "old" && inp.deductions > 0) warnings.push({ level: "info", text: "Deductions you entered are ignored under the new regime (most deductions are not allowed there)." });
    var total = round10(gross - ded);
    var tx = incomeTax(total, {
      entity: inp.entity, slabs: r.slabs, firmBp: r.firmBp, rebateLimit: inp.entity === "individual" ? r.rebateLimit : 0,
      rebateMax: r.rebateMax, rebateMarginal: r.rebateMarginal, surcharge: r.surcharge, cessBp: r.cessBp
    });
    var tds = inp.tds || 0;
    var net = Math.max(0, tx.tax - tds);
    var liable = net >= r.floor;
    var single = inp.scheme === "44AD" || inp.scheme === "44ADA";
    var start = inp.fy + "-04-01"; // advance tax for a year is paid during that year
    var dated = (inp.payments || []).filter(function (p) { return p.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.date); });
    var pays = dated.filter(function (p) { return p.date >= start; });
    if (pays.length < dated.length) warnings.push({ level: "bad", text: "Payments dated before 1 April " + inp.fy + " belong to an earlier year — they are not counted here. Check their dates, or the year chosen." });
    var rows = interest234C(net, pays, schedule(inp.fy, single), r.interestBp);
    var b = interest234B(net, pays, inp.fy, inp.settleDate, r);
    if (!liable) {
      rows.forEach(function (x) { x.shortfall = 0; x.interest = 0; });
      b.applies = false; b.shortfall = 0; b.months = 0; b.interest = 0;
    }
    if (b.applies && !(inp.settleDate >= start)) warnings.push({ level: "bad", text: "Enter the date you will pay the balance. Without it, " + names(inp.fy).default + " interest is left out of the total." });
    var late = pays.filter(function (p) { return p.date > (inp.fy + 1) + "-03-31"; });
    if (late.length) warnings.push({ level: "info", text: "Payments dated after 31 March are self-assessment tax, not advance tax — they are not counted against the installments." });
    var paidIn = paidBy(pays, (inp.fy + 1) + "-03-31");
    var c = rows.reduce(function (s, x) { return s + x.interest; }, 0);
    return {
      presumptive: pres, grossIncome: gross, deductions: ded, totalIncome: total, tax: tx, tds: tds,
      netTax: net, liable: liable, single: single, rows: rows, i234B: b, i234C: c,
      totalInterest: c + b.interest, paidInYear: paidIn, balance: Math.max(0, net - paidIn), warnings: warnings
    };
  }

  var api = {
    RUPEE: RUPEE, LAKH: LAKH, CRORE: CRORE, PRESETS: PRESETS, names: names, fyOn: fyOn,
    parseDecimal: parseDecimal, rupees: rupees, bp: bp, pct: pct, round10: round10, floor100: floor100,
    parseBands: parseBands, slabTax: slabTax, incomeTax: incomeTax, presumptiveIncome: presumptiveIncome,
    schedule: schedule, paidBy: paidBy, monthsFromApril: monthsFromApril,
    interest234C: interest234C, interest234B: interest234B,
    resolveRules: resolveRules, defaultRules: defaultRules, estimate: estimate
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AdvTax = api;
})(typeof self !== "undefined" ? self : this);
