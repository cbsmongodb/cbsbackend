import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import Doctor from "../models/Doctor.js";
import Drug from "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import Budget from "../models/Budget.js";

await connectDB();
const nm = (x) => (x ? `${x.firstName} ${x.lastName}` : "?");
const emps = await Employee.find({ $or: [{ lastName: /alibega|ალიბეგ|gongadze|გონგაძე/i }, { firstName: /alibega|ალიბეგ|gongadze|გონგაძე/i }] }).select("firstName lastName isActive").lean();
console.log("\nEMPLOYEES:");
emps.forEach((e) => console.log(`  ${e._id}  ${nm(e)}  active=${e.isActive}`));

const docs = await Doctor.find({ $or: [{ lastName: /nishnian|ნიშნიან/i }, { firstName: /nishnian|ნიშნიან/i }] }).select("firstName lastName uniqueNumber isActive").lean();
console.log("\nDOCTORS named Nishnianidze:");
docs.forEach((d) => console.log(`  ${d._id}  ${nm(d)}  #${d.uniqueNumber}  active=${d.isActive}`));

const drugs = new Map((await Drug.find({}).select("name").lean()).map((d) => [String(d._id), d.name]));
const allEmp = new Map((await Employee.find({}).select("firstName lastName").lean()).map((e) => [String(e._id), nm(e)]));
const items = await DoctorEntryItem.find({ doctor: { $in: docs.map((d) => d._id) }, period: { $gte: new Date("2026-08-01"), $lt: new Date("2027-01-01") } }).lean();
console.log(`\nPRESCRIPTION LINES for these doctors (Aug-Dec 2026): ${items.length}`);
items.sort((a, b) => a.period - b.period).forEach((it) => {
  const doc = docs.find((d) => String(d._id) === String(it.doctor));
  console.log(`  ${new Date(it.period.getTime() + 12 * 3600e3).toISOString().slice(0, 7)}  rep: ${allEmp.get(String(it.employee)) || it.employee}  doctor: ${nm(doc)} #${doc?.uniqueNumber}  ${drugs.get(String(it.drug)) || "?"}  rx=${it.prescription} sale=${it.sale} rate=${it.budget} total=${it.totalBudget}`);
});

const budgets = await Budget.find({ doctor: { $in: docs.map((d) => d._id) }, date: { $gte: new Date("2026-08-01") } }).lean();
console.log(`\nBUDGETS saved for these doctors (from Aug 2026): ${budgets.length}`);
budgets.forEach((b) => console.log(`  ${b.date?.toISOString().slice(0, 10)}  rep: ${allEmp.get(String(b.employee))}  paid=${b.paidAmount} rx=${b.prescriptionAmt} payable=${b.payableAmt} active=${b.isActive}`));
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
