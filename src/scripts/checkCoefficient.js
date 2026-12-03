// node src/scripts/checkCoefficient.js          -> preview only
// node src/scripts/checkCoefficient.js --apply  -> recalculate (same function the site uses)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import EmployeeSale from "../models/EmployeeSale.js";
import MedicineTarget from "../models/MedicineTarget.js";
import { recalculateForPeriod } from "../routes/sales/doctorEntryItems.controller.js";

await connectDB();
const EMP = "6a97ce9e6a75aa0ea834ac46"; // Tamar Alibegashvili
const items = await DoctorEntryItem.find({ employee: EMP, period: { $gte: new Date("2026-09-20"), $lt: new Date("2026-10-20") } }).populate("drug", "name").lean();
if (!items.length) { console.log("no October lines"); process.exit(0); }
const period = items[0].period;

const sales = await EmployeeSale.find({ employee: EMP, date: { $gte: new Date("2026-09-30T12:00:00Z"), $lt: new Date("2026-10-31T12:00:00Z") } }).select("_id date").lean();
const lines = await MedicineTarget.find({ medicineTargatableType: "EmployeeSale", medicineTargatableId: { $in: sales.map((s) => s._id) } }).select("drug totalNoOfBoxes").lean();
const sold = new Map();
lines.forEach((l) => sold.set(String(l.drug), (sold.get(String(l.drug)) || 0) + (l.totalNoOfBoxes || 0)));
console.log(`\nTamar Alibegashvili · October 2026 · pharmacy sale entries: ${sales.length}\n`);

const rx = new Map();
items.forEach((i) => rx.set(String(i.drug._id), (rx.get(String(i.drug._id)) || 0) + (i.prescription || 0)));
const seen = new Set();
for (const i of items) {
  const k = String(i.drug._id);
  if (seen.has(k)) continue; seen.add(k);
  const s = sold.get(k) || 0, r = rx.get(k);
  console.log(`  ${i.drug.name.padEnd(22)} prescriptions ${String(r).padStart(4)} | pharmacy sales ${String(s).padStart(4)} | coefficient now ${i.coefficient} -> should be ${(r ? s / r : 0).toFixed(4)}`);
}

if (process.argv.includes("--apply")) {
  await recalculateForPeriod(EMP, period);
  const after = await DoctorEntryItem.find({ employee: EMP, period }).populate("doctor", "firstName lastName").populate("drug", "name").lean();
  console.log("\nRECALCULATED. Nino Nishnianidze now:");
  after.filter((a) => /nishnian/i.test(a.doctor?.lastName || "")).forEach((a) => console.log(`  ${a.drug.name}: coefficient ${a.coefficient}, accrued ${a.totalBudget}`));
} else {
  console.log("\nPREVIEW only. If 'should be' is above 0, run again with --apply\n");
}
await mongoose.disconnect();
