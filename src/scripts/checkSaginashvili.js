import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import "../models/Doctor.js";
import "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import EmployeeSale from "../models/EmployeeSale.js";

await connectDB();
const emps = await Employee.find({ $or: [{ lastName: /sagina|საგინა/i }, { firstName: /sagina|საგინა/i }] }).select("firstName lastName").lean();
if (emps.length !== 1) { console.log("found:", emps.map((e) => `${e._id} ${e.firstName} ${e.lastName}`)); process.exit(0); }
const emp = emps[0];
const day = (d) => d?.toLocaleString("en-GB", { timeZone: "Asia/Tbilisi", dateStyle: "short", timeStyle: "short" });
const month = (d) => new Date(d.getTime() + 12 * 3600e3).toISOString().slice(0, 7);
console.log(`\n${emp.firstName} ${emp.lastName} (${emp._id})`);

const all = await DoctorEntryItem.find({ employee: emp._id, period: { $gte: new Date("2026-08-20"), $lt: new Date("2026-11-20") } }).populate("doctor", "firstName lastName").populate("drug", "name").lean();
for (const m of ["2026-09", "2026-10", "2026-11"]) {
  const rows = all.filter((r) => month(r.period) === m);
  console.log(`\n=== doctor entries for ${m}: ${rows.length} lines`);
  const batches = new Map();
  rows.forEach((r) => { const k = r.createdAt.toLocaleDateString("en-GB", { timeZone: "Asia/Tbilisi" }); batches.set(k, (batches.get(k) || 0) + 1); });
  [...batches].forEach(([d, n]) => console.log(`   entered on ${d}: ${n} lines`));
  const overwritten = rows.filter((r) => r.updatedAt - r.createdAt > 3600e3);
  if (m === "2026-10" && overwritten.length) console.log(`   ! ${overwritten.length} lines were changed later (first ${day(overwritten[0].createdAt)}, changed ${day(overwritten[0].updatedAt)})`);
}

const sales = await EmployeeSale.find({ employee: emp._id, date: { $gte: new Date("2026-08-31T12:00:00Z"), $lt: new Date("2026-11-30T12:00:00Z") } }).select("date createdAt").sort({ createdAt: 1 }).lean();
console.log(`\n=== pharmacy sale entries Sep-Nov: ${sales.length}`);
sales.forEach((s) => console.log(`   for ${month(s.date)}  entered ${day(s.createdAt)}`));
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
