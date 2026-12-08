# Presumptive advance-tax estimator (44AD / 44ADA / 44AE)

A free, single-page tool for India that works out what a presumptive-scheme taxpayer owes as
**advance tax**, what to pay by each **due date**, and the **§234B / §234C interest** a short or
late payment adds. Part of **Open MSME**, a family of free, open-source tools for micro and small
businesses in India and the Philippines.

**Live tool:** <https://sreenivas-sadhu-prabhakara.github.io/presumptive-advance-tax-estimator-44ad/>

## What it does

1. **Presumptive income** from what you enter:
   - **§44AD business** — 6% of receipts by account-payee cheque, draft or electronic mode,
     8% of cash and other receipts; turnover limit checked (higher limit when cash is at most 5%).
   - **§44ADA profession** — 50% of gross receipts; receipts limit checked the same way.
   - **§44AE goods carriages** — a table of vehicles: a heavy goods vehicle at a rate per tonne of
     gross vehicle weight per month, any other at a flat rate per month; months owned count part
     months in full; more than ten vehicles is flagged.
   - An optional higher income you choose to declare. Declaring less than the presumptive figure
     is flagged (it takes you out of the scheme) and the presumptive figure is used.
2. **Tax** on presumptive income plus other income, less deductions (old regime only): new or old
   regime slabs (old regime by age band), partnership firm at a flat rate, §87A rebate (with
   marginal relief in the new regime), surcharge with marginal relief, health and education cess,
   rounding of income and tax to the nearest ₹10. TDS / TCS is subtracted.
3. **Installment schedule** with due dates for the financial year — a single installment by
   15 March for §44AD / §44ADA, or 15 / 45 / 75 / 100% by 15 June, 15 September, 15 December and
   15 March for everyone else (including §44AE). For each date: what is due cumulatively, what you
   have paid by then (from the payments you enter), and what is still to pay.
4. **Interest**: §234C for each installment and §234B up to the date you will pay the balance.

Every rate, slab, limit and threshold is shown in an editable **"Rates, slabs & limits —
check current rules"** panel, so you can update the tool for a new Finance Act yourself.

### Worked examples (both are unit tests)

**Trader on §44AD, new regime, FY 2025-26.** Digital receipts ₹2,40,00,000, cash ₹10,00,000
(cash 4% → ₹3 crore limit applies). Presumptive income ₹14,40,000 + ₹80,000 = ₹15,20,000; with
₹80,000 interest income, total income ₹16,00,000. Slab tax ₹1,20,000 + 4% cess = ₹1,24,800; less
TDS ₹20,000 → **advance tax ₹1,04,800, due in full by 15 March 2026**. Paid ₹50,000 on 10 Dec and
₹30,000 on 14 Mar → shortfall ₹24,800: §234C ₹248 (1 month), and since ₹80,000 is below 90% of
tax, §234B ₹992 (4 months to 31 July 2026). Total interest ₹1,240.

**Transporter on §44AE, old regime, below 60.** Two heavy vehicles (25 t × 12 months, 16.2 t × 7
months) and one other vehicle × 12 months → ₹3,00,000 + ₹1,13,400 + ₹90,000 = ₹5,03,400. Plus
₹4,00,000 other income less ₹1,50,000 deductions → total income ₹7,53,400. Tax ₹63,180 + cess
₹2,527.20 → ₹65,710. Payments ₹5,000 (14 Jun), ₹20,000 (15 Sep), ₹20,000 (20 Dec), ₹20,710
(15 Mar): June shortfall (below 12%) → ₹144; September met (above 36%); December shortfall →
₹726; March met. §234C ₹870, no §234B.

## Who it's for

Freelancers and consultants on §44ADA, small traders and shopkeepers on §44AD, and small
transporters on §44AE — and the accountants who help them plan installments.

## The named rules it implements

| Rule (Income-tax Act, 1961) | What the tool does with it |
|---|---|
| §44AD | 6% / 8% presumptive income on eligible business turnover; turnover limit with higher limit when cash ≤ 5% (limits editable) |
| §44ADA | 50% presumptive income on specified-profession receipts; receipts limit (editable) |
| §44AE | Per-vehicle per-month income for goods carriages, per tonne for heavy goods vehicles; ten-vehicle cap |
| §115BAC / old regime slabs | Slab tax (FY 2025-26 starting values, editable) |
| §87A | Rebate for resident individuals, with marginal relief in the new regime |
| Surcharge and health & education cess (Finance Act) | Surcharge tiers with marginal relief; 4% cess (editable) |
| §288A / §288B | Total income and tax rounded to the nearest ₹10 |
| §208 | No advance tax when net tax is below ₹10,000 |
| §211 | Installment due dates; single 15 March installment for §44AD / §44ADA |
| §234C | 1% a month on each installment shortfall (3/3/3/1 months; 12% and 36% tolerance) |
| §234B | 1% a month from 1 April when advance tax paid is below 90% of tax |
| Rule 119A, Income-tax Rules | Interest base rounded down to ₹100; part months count as full months |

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

- know rates for any year other than its FY 2025-26 starting values. From **1 April 2026 the
  Income-tax Act, 2025** replaces the 1961 Act and renumbers its sections; check the current
  rules and edit the rules panel for FY 2026-27 onwards;
- decide whether you are *eligible* for a presumptive scheme (residency, the nature of your
  business or profession, the five-year lock-in under §44AD(4), audit requirements) — it only
  flags the receipts limits and the vehicle count;
- tax special-rate income (capital gains, lottery winnings, etc.) or apply the §234C relief for
  income that could not be foreseen, such as capital gains;
- model LLPs, companies, non-residents, AMT, set-off of losses, or multiple self-assessment
  payments — §234B is computed up to a single date on which you pay the whole balance;
- treat a due date falling on a bank holiday any differently;
- apply the §44AD 6% rate only to digital receipts received by the return due date — enter
  digital receipts as you expect them to qualify.

Judgement calls made while building: the §211 single-installment rule for §44AD / §44ADA is
applied to the whole advance tax of the year (the catalog's 15/45/75/100% schedule is used for
§44AE and can be seen by switching scheme); "tax due on returned income" and "assessed tax" are
both taken as tax less TDS/TCS; payments dated after 31 March are treated as self-assessment
tax, not advance tax.

MIT licensed.
