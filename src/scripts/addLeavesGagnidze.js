// node src/scripts/addLeavesGagnidze.js          -> preview
// node src/scripts/addLeavesGagnidze.js --apply  -> save
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import "../models/Role.js";
import LeaveEntry from "../models/LeaveEntry.js";
import LeaveBalance from "../models/LeaveBalance.js";
import RestDay from "../models/RestDay.js";

// type: paid = ანაზღაურებადი, unpaid = არაანაზღაურებადი, sick = ბიულეტენი
const LEAVES = [
  { start: "2026-06-01", end: "2026-06-01", type: "paid" },
  { start: "2026-08-06", end: "2026-08-31", type: "paid" },
  { start: "2026-10-01", end: "2026-10-03", type: "paid" },
];

await connectDB();
const found = await Employee.find({ $or: [{ lastName: /gagnidze|გაგნიძე/i }, { firstName: /gagnidze|გაგნიძე/i }] }).select("firstName lastName").lean();
const emp = found.find((e) => /lud|ლუდ/i.test(e.firstName)) || (found.length === 1 ? found[0] : null);
if (!emp) { console.log("found:", found.map((e) => `${e._id} ${e.firstName} ${e.lastName}`)); process.exit(1); }
const admin = (await Employee.find({ isActive: true }).populate("role", "name").lean()).find((e) => e.role?.name === "admin");
console.log(`\n${emp.firstName} ${emp.lastName} (${emp._id}) · entered by: ${admin?.firstName} ${admin?.lastName}`);

for (const l of LEAVES) {
  const start = new Date(l.start), end = new Date(l.end);
  const rest = new Set((await RestDay.find({ date: { $gte: start, $lte: end } }).lean()).map((r) => r.date.toISOString().slice(0, 10)));
  let days = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) if (!rest.has(d.toISOString().slice(0, 10))) days++;

  const dup = await LeaveEntry.findOne({ employee: emp._id, startDate: { $lte: end }, endDate: { $gte: start } }).lean();
  const year = start.getUTCFullYear();
  const bal = await LeaveBalance.findOne({ employee: emp._id, year }).lean();
  const field = { paid: "paidDaysTotal", unpaid: "unpaidDaysTotal", sick: "sickDaysTotal" }[l.type];
  const total = bal?.[field] ?? (l.type === "paid" ? 24 : 0);
  const used = (await LeaveEntry.find({ employee: emp._id, type: l.type, startDate: { $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) } }).lean()).reduce((s, e) => s + e.daysCount, 0);

  console.log(`  ${l.start}..${l.end}  ${l.type}  ${days} day(s) | ${l.type} used ${used}/${total} this year`);
  if (dup) { console.log(`    SKIP: already has leave ${dup.startDate.toISOString().slice(0, 10)}..${dup.endDate.toISOString().slice(0, 10)} (${dup.type})`); continue; }
  if (used + days > total) { console.log(`    SKIP: not enough ${l.type} days left`); continue; }
  if (process.argv.includes("--apply")) {
    await LeaveEntry.create({ employee: emp._id, type: l.type, startDate: start, endDate: end, daysCount: days, status: "approved", createdBy: admin._id, note: "added by office" });
    console.log("    SAVED");
  }
}
console.log(process.argv.includes("--apply") ? "\nDone.\n" : "\nPREVIEW only. Run again with --apply\n");
await mongoose.disconnect();
