// Moves one rep's doctor entries from wrong doctors to the right doctor.
//   node src/scripts/moveDoctorEntries.js          -> preview only
//   node src/scripts/moveDoctorEntries.js --apply  -> really move
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import Doctor from "../models/Doctor.js";
import Drug from "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import Prescription from "../models/Prescription.js";

const EMP = /natchkebia|nachkebia|ნაჭყებია/i;
const RIGHT = "19001023388";                       // Qetino Gabriadze
const WRONG = ["4415555555555", "44556654565"];    // Qetevan / Keti Gabaidze
const APPLY = process.argv.includes("--apply");

await connectDB();
const emps = await Employee.find({ $or: [{ lastName: EMP }, { firstName: EMP }] }).select("firstName lastName").lean();
if (emps.length !== 1) { console.log("employee found:", emps.length, emps.map((e) => `${e.firstName} ${e.lastName}`)); process.exit(1); }
const emp = emps[0];
const right = await Doctor.findOne({ uniqueNumber: RIGHT }).lean();
const wrong = await Doctor.find({ uniqueNumber: { $in: WRONG } }).lean();
if (!right) { console.log("right doctor not found"); process.exit(1); }
const hospital = right.hospitals?.[0]?.hospital || null;
console.log(`\nrep: ${emp.firstName} ${emp.lastName}`);
console.log(`to:   ${right.firstName} ${right.lastName} (${right.uniqueNumber})`);
console.log(`from: ${wrong.map((d) => `${d.firstName} ${d.lastName} (${d.uniqueNumber})`).join(", ")}\n`);

const drugs = new Map((await Drug.find({}).select("name").lean()).map((d) => [String(d._id), d.name]));
const items = await DoctorEntryItem.find({ employee: emp._id, doctor: { $in: wrong.map((d) => d._id) } }).lean();
console.log(`entries to move: ${items.length}`);
let moved = 0, merged = 0;
for (const it of items) {
  const month = it.period.toISOString().slice(0, 7);
  const clash = await DoctorEntryItem.findOne({ employee: emp._id, doctor: right._id, drug: it.drug, period: it.period }).lean();
  console.log(`  ${month}  ${drugs.get(String(it.drug)) || it.drug}  prescription ${it.prescription}, sale ${it.sale}${clash ? "  (already has a row -> numbers are added together)" : ""}`);
  if (!APPLY) continue;
  if (clash) {
    await DoctorEntryItem.updateOne({ _id: clash._id }, { $inc: { prescription: it.prescription || 0, sale: it.sale || 0, quota: it.quota || 0 } });
    await DoctorEntryItem.deleteOne({ _id: it._id });
    merged++;
  } else {
    await DoctorEntryItem.updateOne({ _id: it._id }, { $set: { doctor: right._id, hospital } });
    moved++;
  }
}
const legacy = await Prescription.countDocuments({ employee: emp._id, doctor: { $in: wrong.map((d) => d._id) } });
console.log(`old-style prescriptions to move: ${legacy}`);
if (APPLY && legacy) await Prescription.updateMany({ employee: emp._id, doctor: { $in: wrong.map((d) => d._id) } }, { $set: { doctor: right._id } });

console.log(APPLY ? `\nDONE: moved ${moved}, merged ${merged}, old-style ${legacy}\n` : "\nPREVIEW only. Nothing changed. Run again with --apply\n");
await mongoose.disconnect();
