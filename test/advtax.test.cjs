"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../assets/advtax.js");

const R = (n) => Math.round(n * 100); // rupees -> paise, test literals only
const rules = (entity, regime, age, fy = 2025) => A.resolveRules(A.defaultRules(fy, entity, regime, age));

test("parseDecimal is exact and strict", () => {
  assert.equal(A.parseDecimal("180", 2), 18000);
  assert.equal(A.parseDecimal("1,25,000.50", 2), 12500050);
  assert.equal(A.parseDecimal(".5", 2), 50);
  assert.equal(A.parseDecimal("0.07", 2), 7);
  assert.ok(Number.isNaN(A.parseDecimal("1.234", 2)));
  assert.ok(Number.isNaN(A.parseDecimal("-5", 2)));
  assert.ok(Number.isNaN(A.parseDecimal("", 2)));
  assert.ok(Number.isNaN(A.parseDecimal("abc", 2)));
});

test("round10 follows section 288A/288B (paise dropped, 5 rounds up)", () => {
  assert.equal(A.round10(R(65707.2)), R(65710));
  assert.equal(A.round10(R(65704.99)), R(65700));
  assert.equal(A.round10(R(65705)), R(65710));
  assert.equal(A.round10(0), 0);
});

test("floor100 rounds interest base down to a hundred rupees (Rule 119A)", () => {
  assert.equal(A.floor100(R(4856.5)), R(4800));
  assert.equal(A.floor100(R(99.99)), 0);
  assert.equal(A.floor100(-5), 0);
});

test("parseBands validates slab text", () => {
  assert.deepEqual(A.parseBands("0:0, 400000:5", true), [{ from: 0, bp: 0 }, { from: R(400000), bp: 500 }]);
  assert.deepEqual(A.parseBands("", false), []);
  assert.throws(() => A.parseBands("100:5", true), /start at 0/);
  assert.throws(() => A.parseBands("0:0, 500:5, 400:10", true), /increase/);
  assert.throws(() => A.parseBands("0:0, 500:150", true), /100%/);
  assert.throws(() => A.parseBands("0:0, x", true), /pairs/);
});

test("new-regime slab tax and rebate with marginal relief", () => {
  const r = rules("individual", "new");
  const p = { entity: "individual", slabs: r.slabs, rebateLimit: r.rebateLimit, rebateMax: r.rebateMax, rebateMarginal: true, surcharge: r.surcharge, cessBp: r.cessBp };
  assert.equal(A.slabTax(R(1600000), r.slabs), R(120000));
  assert.equal(A.incomeTax(R(1200000), p).tax, 0); // full rebate up to the limit
  const t = A.incomeTax(R(1210000), p);             // just above: tax capped at income above limit
  assert.equal(t.slabTax, R(61500));
  assert.equal(t.afterRebate, R(10000));
  assert.equal(t.tax, R(10400));
});

test("old-regime rebate and senior-citizen slabs", () => {
  const r = rules("individual", "old", "below60");
  const p = { entity: "individual", slabs: r.slabs, rebateLimit: r.rebateLimit, rebateMax: r.rebateMax, rebateMarginal: r.rebateMarginal, surcharge: r.surcharge, cessBp: r.cessBp };
  assert.equal(A.incomeTax(R(500000), p).tax, 0);
  assert.equal(A.incomeTax(R(510000), p).afterRebate, R(14500)); // no marginal relief in old regime
  assert.equal(A.slabTax(R(1000000), rules("individual", "old", "80plus").slabs), R(100000));
});

test("surcharge applies with marginal relief at the threshold", () => {
  const r = rules("individual", "new");
  const t = A.incomeTax(R(5100000), { entity: "individual", slabs: r.slabs, rebateLimit: r.rebateLimit, rebateMax: r.rebateMax, rebateMarginal: true, surcharge: r.surcharge, cessBp: r.cessBp });
  assert.equal(t.afterRebate, R(1110000));
  assert.equal(t.surchargeRelief, R(41000));
  assert.equal(t.surcharge, R(70000));
  assert.equal(t.tax, R(1227200));
});

test("firm pays the flat rate with no rebate", () => {
  const r = rules("firm", "new");
  const t = A.incomeTax(R(1000000), { entity: "firm", firmBp: r.firmBp, surcharge: r.surcharge, cessBp: r.cessBp });
  assert.equal(t.tax, R(312000));
  assert.equal(t.rebate, 0);
});

test("44AD: 6 % on digital, 8 % on cash; limit depends on cash share", () => {
  const r = rules("individual", "new");
  const ok = A.presumptiveIncome({ scheme: "44AD", digital: R(24000000), other: R(1000000) }, r);
  assert.equal(ok.income, R(1520000));
  assert.equal(ok.limit, R(30000000));
  assert.equal(ok.warnings.length, 0);
  const over = A.presumptiveIncome({ scheme: "44AD", digital: R(22500000), other: R(2500000) }, r); // cash 10 %
  assert.equal(over.limit, R(20000000));
  assert.equal(over.warnings[0].level, "bad");
  const higher = A.presumptiveIncome({ scheme: "44AD", digital: R(1000000), other: 0, declared: R(100000) }, r);
  assert.equal(higher.income, R(100000));
  const lower = A.presumptiveIncome({ scheme: "44AD", digital: R(1000000), other: 0, declared: R(10000) }, r);
  assert.equal(lower.income, R(60000));
  assert.match(lower.warnings[0].text, /less than the presumptive/);
});

test("44ADA: 50 % of receipts, 50 L / 75 L limit", () => {
  const r = rules("individual", "new");
  const a = A.presumptiveIncome({ scheme: "44ADA", digital: R(5880000), other: R(120000) }, r);
  assert.equal(a.income, R(3000000));
  assert.equal(a.warnings.length, 0);
  const b = A.presumptiveIncome({ scheme: "44ADA", digital: R(5400000), other: R(600000) }, r);
  assert.equal(b.warnings.length, 1);
});

test("44AE: per-tonne heavy vehicles, flat per-month others, 10-vehicle cap", () => {
  const r = rules("individual", "old", "below60");
  const p = A.presumptiveIncome({ scheme: "44AE", vehicles: [
    { heavy: true, kg: 25000, months: 12 }, { heavy: true, kg: 16200, months: 7 }, { heavy: false, kg: 0, months: 12 }
  ] }, r);
  assert.equal(p.income, R(503400));
  const many = Array.from({ length: 11 }, () => ({ heavy: false, kg: 0, months: 1 }));
  assert.match(A.presumptiveIncome({ scheme: "44AE", vehicles: many }, r).warnings[0].text, /no more than 10/);
  const light = A.presumptiveIncome({ scheme: "44AE", vehicles: [{ heavy: true, kg: 9000, months: 1 }] }, r);
  assert.equal(light.warnings[0].level, "info");
});

test("schedule: quarterly 15/45/75/100, single 15 March for 44AD/44ADA", () => {
  assert.deepEqual(A.schedule(2025, false).map((x) => [x.due, x.cumBp]),
    [["2025-06-15", 1500], ["2025-09-15", 4500], ["2025-12-15", 7500], ["2026-03-15", 10000]]);
  assert.deepEqual(A.schedule(2025, true).map((x) => x.due), ["2026-03-15"]);
});

test("monthsFromApril counts part months in full", () => {
  assert.equal(A.monthsFromApril(2025, "2026-03-31"), 0);
  assert.equal(A.monthsFromApril(2025, "2026-04-01"), 1);
  assert.equal(A.monthsFromApril(2025, "2026-07-31"), 4);
  assert.equal(A.monthsFromApril(2025, "2027-01-05"), 10);
  assert.equal(A.monthsFromApril(2025, "bad"), 0);
});

// Worked example 1 (README): trader under 44AD, new regime, single installment.
test("estimate: 44AD trader with shortfall at 15 March", () => {
  const e = A.estimate({
    fy: 2025, entity: "individual", regime: "new", scheme: "44AD",
    digital: R(24000000), other: R(1000000), otherIncome: R(80000), tds: R(20000),
    payments: [{ date: "2025-12-10", amount: R(50000) }, { date: "2026-03-14", amount: R(30000) }],
    settleDate: "2026-07-31"
  }, rules("individual", "new"));
  assert.equal(e.totalIncome, R(1600000));
  assert.equal(e.tax.tax, R(124800));
  assert.equal(e.netTax, R(104800));
  assert.equal(e.liable, true);
  assert.equal(e.rows.length, 1);
  assert.equal(e.rows[0].shortfall, R(24800));
  assert.equal(e.i234C, R(248));
  assert.equal(e.i234B.months, 4);
  assert.equal(e.i234B.interest, R(992));
  assert.equal(e.totalInterest, R(1240));
  assert.equal(e.balance, R(24800));
});

// Worked example 2 (README): transporter under 44AE, old regime, quarterly installments.
test("estimate: 44AE transporter, 234C on the 1st and 3rd installments only", () => {
  const e = A.estimate({
    fy: 2025, entity: "individual", regime: "old", scheme: "44AE",
    vehicles: [{ heavy: true, kg: 25000, months: 12 }, { heavy: true, kg: 16200, months: 7 }, { heavy: false, kg: 0, months: 12 }],
    otherIncome: R(400000), deductions: R(150000), tds: 0,
    payments: [{ date: "2025-06-14", amount: R(5000) }, { date: "2025-09-15", amount: R(20000) },
      { date: "2025-12-20", amount: R(20000) }, { date: "2026-03-15", amount: R(20710) }],
    settleDate: "2026-07-31"
  }, rules("individual", "old", "below60"));
  assert.equal(e.totalIncome, R(753400));
  assert.equal(e.tax.tax, R(65710));
  assert.deepEqual(e.rows.map((x) => x.interest), [R(144), 0, R(726), 0]);
  assert.equal(e.rows[0].required, R(9856.5));
  assert.equal(e.i234C, R(870));
  assert.equal(e.i234B.applies, false);
  assert.equal(e.totalInterest, R(870));
});

test("estimate: no interest when net tax is below the section 208 threshold", () => {
  const e = A.estimate({ fy: 2025, entity: "individual", regime: "new", scheme: "44ADA",
    digital: R(2410000), other: 0, payments: [], settleDate: "2026-07-31" }, rules("individual", "new"));
  assert.equal(e.netTax, R(5200)); // 12.05 L income: rebate marginal relief caps tax at 5,000 + 4 % cess
  assert.equal(e.liable, false);
  assert.equal(e.totalInterest, 0);
});

test("estimate: deductions ignored under the new regime; late payments flagged", () => {
  const e = A.estimate({ fy: 2025, entity: "individual", regime: "new", scheme: "44ADA",
    digital: R(6000000), other: 0, deductions: R(150000),
    payments: [{ date: "2026-04-10", amount: R(10000) }], settleDate: "2026-04-10" }, rules("individual", "new"));
  assert.equal(e.deductions, 0);
  assert.equal(e.paidInYear, 0);
  assert.equal(e.warnings.length, 2);
  assert.equal(e.i234B.months, 1);
});

test("resolveRules rejects bad editable values", () => {
  const t = A.defaultRules(2025, "individual", "new");
  t.cessPct = "four";
  assert.throws(() => A.resolveRules(t), /Cess/);
});

// ---- the year decides the rates and the section names ----
const year = (fy, over) => A.estimate(Object.assign({ fy, entity: "individual", regime: "new", scheme: "44ADA", digital: R(2000000), other: 0, payments: [] }, over),
  rules((over && over.entity) || "individual", "new", undefined, fy));

test("FY 2024-25 keeps its own new-regime slabs and Rs 25,000 rebate; FY 2025-26 starts the current ones", () => {
  // 10 L income in 2024-25: 5% of 4 L + 10% of 3 L = 50,000, + 4% cess. The same income is fully rebated from 2025-26.
  assert.equal(year(2024).tax.tax, R(52000));
  assert.equal(year(2025).tax.tax, 0);
  assert.equal(year(2026).tax.tax, 0);
  assert.equal(A.slabTax(R(2000000), rules("individual", "new", undefined, 2024).slabs), R(290000)); // 1.4 L + 30% of 5 L
  assert.equal(year(2024, { digital: R(1400000) }).tax.tax, 0);         // 7 L: 20,000 rebated
  assert.equal(year(2024, { digital: R(1420000) }).tax.tax, R(10400));  // 7.1 L: capped at the 10,000 above the limit
  assert.deepEqual(rules("individual", "new", undefined, 2026), rules("individual", "new", undefined, 2025));
  assert.throws(() => A.defaultRules(2023, "individual", "new"), /No rates/);
  assert.throws(() => A.defaultRules("individual", "new"), /No rates/);
});

test("an HUF pays slab tax with no rebate and no senior-citizen slab", () => {
  const h = year(2026, { entity: "huf", digital: R(2400000) }); // 12 L
  assert.equal(h.tax.rebate, 0);
  assert.equal(h.tax.tax, R(62400));
  assert.equal(h.liable, true);
  assert.equal(year(2026, { digital: R(2400000) }).tax.tax, 0, "an individual on the same income has the rebate");
  // even if a rebate figure is typed into the rules panel
  const typed = A.estimate({ fy: 2026, entity: "huf", regime: "new", scheme: "44AD", digital: R(20000000), other: 0, payments: [] }, rules("individual", "new", undefined, 2026));
  assert.equal(typed.tax.tax, R(62400));
  assert.deepEqual(rules("huf", "old", "80plus").slabs, rules("individual", "old", "below60").slabs);
  assert.equal(rules("huf", "old").rebateLimit, 0);
  assert.ok(h.warnings.some((w) => w.level === "bad" && /does not name an HUF/.test(w.text)));
});

test("section names: 1961 Act to FY 2025-26, 2025 Act from tax year 2026-27", () => {
  assert.deepEqual([A.names(2025).business, A.names(2025).default, A.names(2025).floor], ["§44AD", "§234B", "§208"]);
  assert.deepEqual([A.names(2026).business, A.names(2026).profession, A.names(2026).goods], ["§58(2) Table Sl. 1", "§58(2) Table Sl. 3", "§58(2) Table Sl. 2"]);
  assert.deepEqual([A.names(2026).floor, A.names(2026).default, A.names(2026).deferment], ["§404", "§424", "§425"]);
  assert.deepEqual([A.names(2025).statement, A.names(2026).statement], ["Form 26AS / AIS", "Form 168, old Form 26AS"]);
  const over = (fy) => A.presumptiveIncome({ fy, scheme: "44AD", digital: R(40000000), other: 0 }, rules("individual", "new", undefined, fy)).warnings[0].text;
  assert.match(over(2025), /§44AD limit/);
  assert.match(over(2026), /§58\(2\) Table Sl\. 1 limit/);
});

test("the page opens on the year running today", () => {
  assert.equal(A.fyOn("2026-03-31", 2024, 2027), 2025);
  assert.equal(A.fyOn("2026-04-01", 2024, 2027), 2026);
  assert.equal(A.fyOn("2026-12-22", 2024, 2027), 2026);
  assert.equal(A.fyOn("2030-01-01", 2024, 2027), 2027); // past the last year offered: that year, which carries its own warning
});

test("a payment made before the chosen year is not counted as that year's advance tax", () => {
  const pay = (date) => year(2026, { digital: R(3600000), settleDate: "2027-07-31", payments: [{ date, amount: R(166400) }] });
  const early = pay("2026-03-31");
  assert.equal(early.netTax, R(166400));
  assert.equal(early.rows[0].paid, 0);
  assert.equal(early.balance, R(166400));
  assert.equal(early.totalInterest, R(1664 + 6656));
  assert.ok(early.warnings.some((w) => w.level === "bad" && /before 1 April 2026/.test(w.text)));
  const first = pay("2026-04-01");
  assert.equal(first.balance, 0);
  assert.equal(first.totalInterest, 0);
  assert.equal(first.warnings.length, 0);
});

test("with no usable balance date the missing default interest is said, not shown as nil", () => {
  const at = (settleDate) => year(2026, { digital: R(3600000), settleDate }).warnings.filter((w) => /date you will pay the balance/.test(w.text));
  assert.match(at("")[0].text, /§424 interest is left out/);
  assert.equal(at("2026-03-31").length, 1);
  assert.equal(at("2027-07-31").length, 0);
});
