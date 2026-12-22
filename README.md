# Presumptive advance-tax estimator (§58(2), old 44AD / 44ADA / 44AE)

A free, single-page tool for India that works out what a presumptive-scheme taxpayer owes as
**advance tax**, what to pay by each **due date**, and the **interest** a short or
late payment adds. It names the Income-tax Act, 2025 from tax year 2026-27 and the 1961 Act for earlier years. Part of **Open MSME**, a family of free, open-source tools for micro and small
businesses in India and the Philippines.

**Live tool:** <https://sreenivas-sadhu-prabhakara.github.io/presumptive-advance-tax-estimator-44ad/>

## What it does

1. **Presumptive income** from what you enter:
   - **Business** (§58(2) Table Sl. 1, old §44AD) — 6% of receipts by account-payee cheque, draft or electronic mode,
     8% of cash and other receipts; turnover limit checked (higher limit when cash is at most 5%).
   - **Profession** (§58(2) Table Sl. 3, old §44ADA) — 50% of gross receipts; receipts limit checked the same way.
     The Act does not name an HUF here but a tax department FAQ does; the tool warns an HUF to ask.
   - **Goods carriages** (§58(2) Table Sl. 2, old §44AE) — a table of vehicles: a heavy goods vehicle at a rate per tonne of
     gross vehicle weight per month, any other at a flat rate per month; months owned count part
     months in full; more than ten vehicles is flagged.
   - An optional higher income you choose to declare. Declaring less than the presumptive figure
     is flagged (it takes you out of the scheme) and the presumptive figure is used.
2. **Tax** on presumptive income plus other income, less deductions (old regime only): new or old
   regime slabs for the year chosen (old regime by age band), partnership firm at a flat rate, the
   rebate for resident individuals (with marginal relief in the new regime; an HUF or firm gets none), surcharge with marginal relief, health and education cess,
   rounding of income and tax to the nearest ₹10. TDS / TCS is subtracted.
3. **Installment schedule** with due dates for the year (the page opens on the year running today) — a single installment by
   15 March for the business and profession schemes, or 15 / 45 / 75 / 100% by 15 June, 15 September, 15 December and
   15 March for everyone else (including goods carriages). For each date: what is due cumulatively, what you
   have paid by then (from the payments you enter), and what is still to pay.
4. **Interest**: for deferment (§425, old §234C) on each installment and for default (§424, old §234B) up to the date you will pay the balance.

Every rate, slab, limit and threshold is shown in an editable **"Rates, slabs & limits —
check current rules"** panel, so you can update the tool for a new Finance Act yourself.

### Worked examples (both are unit tests)

The page opens with the first example dated in the running year; the amounts are the same for tax year 2026-27.

**Trader on §44AD, new regime, FY 2025-26.** Digital receipts ₹2,40,00,000, cash ₹10,00,000
(cash 4% → ₹3 crore limit applies). Presumptive income ₹14,40,000 + ₹80,000 = ₹15,20,000; with
₹80,000 interest income, total income ₹16,00,000. Slab tax ₹1,20,000 + 4% cess = ₹1,24,800; less
TDS ₹20,000 → **advance tax ₹1,04,800, due in full by 15 March 2026**. Paid ₹50,000 on 10 Dec and
₹30,000 on 14 Mar → shortfall ₹24,800: §234C ₹248 (1 month), and since ₹80,000 is below 90% of
tax, §234B ₹992 (4 months to 31 July 2026). Total interest ₹1,240.

**Transporter on §44AE, old regime, below 60, FY 2025-26.** Two heavy vehicles (25 t × 12 months, 16.2 t × 7
months) and one other vehicle × 12 months → ₹3,00,000 + ₹1,13,400 + ₹90,000 = ₹5,03,400. Plus
₹4,00,000 other income less ₹1,50,000 deductions → total income ₹7,53,400. Tax ₹63,180 + cess
₹2,527.20 → ₹65,710. Payments ₹5,000 (14 Jun), ₹20,000 (15 Sep), ₹20,000 (20 Dec), ₹20,710
(15 Mar): June shortfall (below 12%) → ₹144; September met (above 36%); December shortfall →
₹726; March met. §234C ₹870, no §234B.

## Who it's for

Freelancers and consultants, small traders and shopkeepers, and small transporters on the
presumptive scheme (§58(2), old §44ADA, §44AD and §44AE) — and the accountants who help them plan installments.

## The named rules it implements

Checked on 22 December 2026. The names and the year-by-year figures sit at the top of `assets/advtax.js`.

| To FY 2025-26 (Income-tax Act, 1961) | From tax year 2026-27 (Income-tax Act, 2025) | What the tool does with it | Source |
|---|---|---|---|
| §44AD | §58(2) Table Sl. 1 | 6% / 8% presumptive income on eligible business turnover; ₹2 crore limit, ₹3 crore when cash ≤ 5% (editable) | [§58](https://www.aubsp.com/income-tax-act-2025-section-58) |
| §44ADA | §58(2) Table Sl. 3 | 50% presumptive income on specified-profession receipts; ₹50 lakh limit, ₹75 lakh when cash ≤ 5% (editable) | [§58](https://www.aubsp.com/income-tax-act-2025-section-58) |
| §44AE | §58(2) Table Sl. 2 | ₹1,000 per tonne per month above 12,000 kg, ₹7,500 per month for others; ten-vehicle cap | [§58](https://www.aubsp.com/income-tax-act-2025-section-58) |
| §115BAC, FY 2024-25 | — | New-regime slabs: nil to 3 lakh, 5% to 7 lakh, 10% to 10 lakh, 15% to 12 lakh, 20% to 15 lakh, 30% above | [Press Information Bureau, Budget 2024-25 summary](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/jul/doc2024723352501.pdf) |
| §115BAC, FY 2025-26 | §202, tax year 2026-27 | New-regime slabs: nil to 4 lakh, then 5 / 10 / 15 / 20 / 25% in steps of 4 lakh, 30% above 24 lakh | [PwC, from 1 April 2025](https://taxsummaries.pwc.com/india/individual/taxes-on-personal-income), [Income Tax Department](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1) |
| §87A | §156 | Rebate for **resident individuals only**: new regime ₹25,000 up to ₹7 lakh in FY 2024-25, ₹60,000 up to ₹12 lakh from FY 2025-26, both with marginal relief; old regime ₹12,500 up to ₹5 lakh | [Income Tax Department, FY 2025-26](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1), [FY 2024-25 rebate](https://www.caclubindia.com/articles/income-tax-slabs-for-fy-2024-25-and-ay-2025-26-52212.asp), [marginal relief, commentary](https://eztax.in/rebate-and-marginal-tax-relief-explained), [§156](https://www.aubsp.com/income-tax-act-2025-section-156) |
| Surcharge and health & education cess (Finance Act) | same | Surcharge tiers with marginal relief; 4% cess (editable) | [PwC](https://taxsummaries.pwc.com/india/individual/taxes-on-personal-income) |
| §288A / §288B | §516 | Total income and tax rounded to the nearest ₹10 | [§516](https://www.aubsp.com/income-tax-act-2025-section-516) |
| §208 | §404 | No advance tax when net tax is below ₹10,000 | [Taxmann](https://www.taxmann.com/post/blog/advance-tax-income-tax-act-2025) |
| §211 | §408 | Installment due dates; single 15 March installment for the business and profession schemes | [Taxmann](https://www.taxmann.com/post/blog/advance-tax-income-tax-act-2025) |
| §234C | §425 | 1% a month on each installment shortfall (3/3/3/1 months; 12% and 36% tolerance) | [Taxmann](https://www.taxmann.com/post/blog/advance-tax-income-tax-act-2025) |
| §234B | §424 | 1% a month from 1 April when advance tax paid is below 90% of tax | [Taxmann](https://www.taxmann.com/post/blog/advance-tax-income-tax-act-2025) |
| Form 26AS | Form 168 | named only, beside the TDS / TCS box | [Income Tax Department](https://www.incometaxindia.gov.in/tax-services/process-annual-tax-statement-e-filing-form-26as-form-168) (title seen in search results; the page refuses automated reading) |
| Rule 119A, Income-tax Rules, 1962 | Rule 269, Income-tax Rules, 2026 | Interest base rounded down to ₹100; part months count as full months | [Rule 269, commentary](https://taxclue.in/blog/rule-269-rule-270-income-tax-rules-2026-interest-rounding-agricultural-business-income) |

## Install and run

It is a static page — no build step, no dependencies, no network calls. Everything is calculated
in your browser; nothing is stored or uploaded.

```sh
python3 -m http.server 8193     # then open http://localhost:8193/
```

Tests (Node 18+), on the pure logic in `assets/advtax.js`:

```sh
node --test
```

All money is held as integer paise and all rates as integer basis points; no binary floating
point is used for currency arithmetic.

## Scope and accuracy

This is a **planning estimate**, not tax advice and not a filing tool. It does **not**:

- know rates for any year before FY 2024-25 or after tax year 2026-27. Tax year 2027-28 can be
  chosen, but it starts from the 2026-27 figures and says so: edit the rules panel once they are set;
- decide whether you are *eligible* for a presumptive scheme (residency, the nature of your
  business or profession, the five-year lock-in for the business scheme, audit requirements) — it only
  flags the receipts limits, the vehicle count and an HUF on the profession scheme;
- tax special-rate income (capital gains, lottery winnings, etc.) or apply the deferment-interest relief for
  income that could not be foreseen, such as capital gains;
- model LLPs, companies, non-residents, AMT, set-off of losses, or multiple self-assessment
  payments — default interest is computed up to a single date on which you pay the whole balance;
- treat a due date falling on a bank holiday any differently;
- apply the 6% business rate only to digital receipts received by the return due date — enter
  digital receipts as you expect them to qualify.

Judgement calls made while building: the single-installment rule for the business and profession schemes is
applied to the whole advance tax of the year (the catalog's 15/45/75/100% schedule is used for
goods carriages and can be seen by switching scheme); "tax due on returned income" and "assessed tax" are
both taken as tax less TDS/TCS; payments dated after 31 March are treated as self-assessment
tax, not advance tax, and payments dated before 1 April of the chosen year are left out with a warning.

MIT licensed.
