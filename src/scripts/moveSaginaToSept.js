// node src/scripts/moveSaginaToSept.js          -> preview
// node src/scripts/moveSaginaToSept.js --apply  -> move
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import "../models/Doctor.js";
import "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import DoctorEntrySummary from "../models/DoctorEntrySummary.js";
import { recalculateForPeriod } from "../routes/sales/doctorEntryItems.controller.js";
import { syncIssuedBudget } from "../utils/budgetSync.js";
import { monthWindow } from "../utils/moveEntries.js";

const EMP = "6a97ce9f6a75aa0ea834ac49"; // Tamar Saginashvili
const CUTOFF = new Date("2026-10-31T20:00:00Z"); // entered before 1 Nov (Tbilisi) = September data
await connectDB();

const oct = await DoctorEntryItem.find({ employee: EMP, period: monthWindow(2026, 10) }).populate("doctor", "firstName lastName").populate("drug", "name").lean();
const move = oct.filter((r) => r.createdAt < CUTOFF);
const stay = oct.filter((r) => r.createdAt >= CUTOFF);
const sept = await DoctorEntryItem.find({ employee: EMP, period: monthWindow(2026, 9) }).select("doctor drug").lean();
const taken = new Set(sept.map((i) => `${i.doctor}|${i.drug}`));
const clashes = move.filter((r) => taken.has(`${r.doctor._id}|${r.drug?._id}`));

console.log(`\nOctober now: ${oct.length} lines`);
console.log(`  move to September (entered before 1 Nov): ${move.length} lines, ${move.reduce((s, r) => s + (r.prescription || 0), 0)} boxes`);
console.log(`  stay in October   (entered 18 Nov):        ${stay.length} lines, ${stay.reduce((s, r) => s + (r.prescription || 0), 0)} boxes`);
console.log(`  September already has ${sept.length} lines, clashes: ${clashes.length}`);
if (clashes.length) { console.log("Clashes found - stopping, nothing changed."); process.exit(1); }

if (!process.argv.includes("--apply")) { console.log("\nPREVIEW only. Run again with --apply\n"); process.exit(0); }

const sepPeriod = new Date(Date.UTC(2026, 8, 1));
const octPeriod = oct[0].period;
const ids = move.map((r) => r._id);
await DoctorEntryItem.updateMany({ _id: { $in: ids }, issuedBudgetSource: "budget" }, { $set: { issuedBudget: 0 }, $unset: { issuedBudgetSource: 1 } });
await DoctorEntryItem.updateMany({ _id: { $in: ids } }, { $set: { period: sepPeriod } });

for (const [y, m] of [[2026, 9], [2026, 10]]) {
  const w = monthWindow(y, m);
  const rows = await DoctorEntryItem.find({ employee: EMP, period: w }).select("drug prescription period").lean();
  await DoctorEntrySummary.deleteMany({ employee: EMP, period: w });
  const byDrug = new Map();
  rows.forEach((r) => byDrug.set(String(r.drug), (byDrug.get(String(r.drug)) || 0) + (r.prescription || 0)));
  if (rows[0] && byDrug.size) await DoctorEntrySummary.insertMany([...byDrug].map(([drug, prescription]) => ({ employee: EMP, drug, period: rows[0].period, prescription })));
}
for (const d of new Set(move.map((r) => String(r.doctor._id)))) {
  for (const day of [Date.UTC(2026, 8, 15), Date.UTC(2026, 9, 15)]) {
    try { await syncIssuedBudget(EMP, d, new Date(day)); } catch (e) { console.error("sync:", e.message); }
  }
}
await recalculateForPeriod(EMP, sepPeriod);
await recalculateForPeriod(EMP, octPeriod);

const after = async (y, m) => (await DoctorEntryItem.find({ employee: EMP, period: monthWindow(y, m) }).lean()).length;
console.log(`\nDONE. September: ${await after(2026, 9)} lines · October: ${await after(2026, 10)} lines\n`);
await mongoose.disconnect();
