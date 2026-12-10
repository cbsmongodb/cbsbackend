// Issued budget = Budgets page, always. Re-writes the "issued budget" on prescription rows
// from the Budgets page for the given months (old hand-typed numbers are replaced).
//   node src/scripts/resyncIssuedFromBudgets.js 2026-09            (check only)
//   node src/scripts/resyncIssuedFromBudgets.js 2026-01..2026-12    (check only, many months)
//   node src/scripts/resyncIssuedFromBudgets.js 2026-09 --apply    (write)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import "../models/Employee.js";
import "../models/Doctor.js";
import { budgetSumsByDoctor, isBudgetMonth } from "../utils/budgetSync.js";
import { recalculateForPeriod } from "../routes/sales/doctorEntryItems.controller.js";

const arg = process.argv.find((a) => /^\d{4}-\d{2}(\.\.\d{4}-\d{2})?$/.test(a));
const APPLY = process.argv.includes("--apply");
const SHOW = process.argv.includes("--list");
if (!arg) { console.log("Usage: node src/scripts/resyncIssuedFromBudgets.js YYYY-MM[..YYYY-MM] [--list] [--apply]"); process.exit(1); }
const [a, b] = arg.split("..");
const months = [];
for (let [y, m] = a.split("-").map(Number); ; m++) {
  if (m > 12) { y++; m = 1; }
  const k = `${y}-${String(m).padStart(2, "0")}`;
  months.push({ y, m: m - 1, k });
  if (k === (b || a) || months.length > 60) break;
}
const H = 3600 * 1000;
const r2 = (n) => Math.round((n || 0) * 100) / 100;
const nm = (x) => x ? `${x.firstName || ""} ${x.lastName || ""}`.trim() : "-";

await connectDB();
for (const ym of months) {
  if (!isBudgetMonth(ym)) { console.log(`\n${ym.k}: გამოტოვებულია — სექტემბრამდე ხელით ჩაწერილი რჩება`); continue; }
  const period = { $gte: new Date(Date.UTC(ym.y, ym.m, 1) - 12 * H), $lt: new Date(Date.UTC(ym.y, ym.m + 1, 1) - 12 * H) };
  const items = await DoctorEntryItem.find({ period }).select("employee doctor period issuedBudget issuedBudgetSource").populate("employee", "firstName lastName").populate("doctor", "firstName lastName").lean();
  const byEmp = new Map();
  for (const i of items) {
    const e = String(i.employee?._id || i.employee);
    if (!byEmp.has(e)) byEmp.set(e, []);
    byEmp.get(e).push(i);
  }
  let changed = 0, oldSum = 0, newSum = 0;
  const lines = [];
  for (const [emp, rows] of byEmp) {
    const sums = await budgetSumsByDoctor(emp, ym);
    const docs = new Map();
    rows.forEach((r) => { const d = String(r.doctor?._id || r.doctor); if (!docs.has(d)) docs.set(d, []); docs.get(d).push(r); });
    const wrong = [];
    for (const [doc, rs] of docs) {
      const want = r2(sums[doc] || 0);
      const had = Math.max(...rs.map((r) => r.issuedBudget || 0));
      oldSum += had; newSum += want;
      if (rs.some((r) => r2(r.issuedBudget) !== want || r.issuedBudgetSource !== "budget")) {
        if (had !== want) { changed++; lines.push(`    ${nm(rs[0].employee)} → ${nm(rs[0].doctor)}: ${had} → ${want}`); }
        wrong.push({ ids: rs.map((r) => r._id), want });
      }
    }
    if (APPLY && wrong.length) {
      for (const w of wrong) await DoctorEntryItem.updateMany({ _id: { $in: w.ids } }, { $set: { issuedBudget: w.want, issuedBudgetSource: "budget" } });
      const periods = [...new Set(rows.map((r) => +new Date(r.period)))];
      for (const p of periods) await recalculateForPeriod(emp, new Date(p));
    }
  }
  console.log(`\n${ym.k}: ${changed} ექიმზე შეიცვლება გაცემული | ჯამი ახლა ${r2(oldSum)} → ბიუჯეტებიდან ${r2(newSum)}`);
  if (SHOW || changed <= 30) lines.forEach((l) => console.log(l));
  else console.log(`    (სია გრძელია — სანახავად დაამატე --list)`);
}
console.log(APPLY ? "\n✅ ჩაწერილია" : "\nCHECK ONLY — არაფერი შეცვლილა. ჩასაწერად დაამატე --apply");
await mongoose.disconnect();
