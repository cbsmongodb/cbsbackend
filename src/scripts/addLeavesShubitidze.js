// node src/scripts/addLeavesShubitidze.js          -> preview
// node src/scripts/addLeavesShubitidze.js --apply  -> save the missing ones
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import "../models/Role.js";
import LeaveEntry from "../models/LeaveEntry.js";
import LeaveBalance from "../models/LeaveBalance.js";
import RestDay from "../models/RestDay.js";

// paid = ანაზღაურებადი, sick = ბიულეტენი
const LEAVES = [
  { start: "2026-03-09", end: "2026-03-09", type: "paid" },
  { start: "2026-03-18", end: "2026-03-18", type: "paid" },
  { start: "2026-04-21", end: "2026-04-24", type: "sick" },
  { start: "2026-07-31", end: "2026-07-31", type: "paid" },
];

await connectDB();
const found = await Employee.find({ lastName: /shubitidze|შუბითიძე/i }).select("firstName lastName").lean();
const emp = found.find((e) => /tea|თეა/i.test(e.firstName)) || (found.length === 1 ? found[0] : null);
if (!emp) { console.log("found:", found.map((e) => `${e._id} ${e.firstName} ${e.lastName}`)); process.exit(1); }
const admin = (await Employee.find({ isActive: true }).populate("role", "name").lean()).find((e) => e.role?.name === "admin");
const ymd = (d) => d.toISOString().slice(0, 10);
const T = { paid: "ანაზღ.", unpaid: "არაანაზღ.", sick: "ბიულეტენი", mixed: "შერეული" };
const Y = { $gte: new Date("2026-01-01"), $lt: new Date("2027-01-01") };

const existing = await LeaveEntry.find({ employee: emp._id, startDate: Y }).sort({ startDate: 1 }).lean();
console.log(`\n${emp.firstName} ${emp.lastName} - already entered in 2026:`);
existing.forEach((e) => console.log(`  ${ymd(e.startDate)}..${ymd(e.endDate)}  ${T[e.type] || e.type}  ${e.daysCount} day(s)`));
if (!existing.length) console.log("  (nothing)");

console.log("\nTo add:");
for (const l of LEAVES) {
  const start = new Date(l.start), end = new Date(l.end);
  const rest = new Set((await RestDay.find({ date: { $gte: start, $lte: end } }).lean()).map((r) => ymd(r.date)));
  let days = 0;
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) if (!rest.has(ymd(d))) days++;
  const line = `  ${l.start}..${l.end}  ${T[l.type]}  ${days} day(s)`;
  const dup = await LeaveEntry.findOne({ employee: emp._id, startDate: { $lte: end }, endDate: { $gte: start } }).lean();
  if (dup) { console.log(`${line}  -> SKIP, already entered`); continue; }
  if (l.type === "paid") {
    const total = (await LeaveBalance.findOne({ employee: emp._id, year: 2026 }).lean())?.paidDaysTotal ?? 24;
    const used = (await LeaveEntry.find({ employee: emp._id, type: "paid", startDate: Y }).lean()).reduce((s, e) => s + e.daysCount, 0);
    if (used + days > total) { console.log(`${line}  -> SKIP, paid days left: ${total - used}`); continue; }
  }
  if (process.argv.includes("--apply")) {
    await LeaveEntry.create({ employee: emp._id, type: l.type, startDate: start, endDate: end, daysCount: days, status: "approved", createdBy: admin._id, note: "added by office" });
    console.log(`${line}  -> SAVED`);
  } else console.log(`${line}  -> will add`);
}
console.log(process.argv.includes("--apply") ? "\nDone.\n" : "\nPREVIEW only. Run again with --apply\n");
await mongoose.disconnect();
