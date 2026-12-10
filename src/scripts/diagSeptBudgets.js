// READ ONLY: Sept 2026 budgets vs "issued budget" on sales-listing
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Budget from "../models/Budget.js";
import Doctor from "../models/Doctor.js";
import Employee from "../models/Employee.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";

const H = 3600 * 1000;
const tb = (d) => d ? new Date(+new Date(d) + 4 * H).toISOString().slice(0, 16).replace("T", " ") : "-";
const nm = (x) => x ? `${x.firstName || ""} ${x.lastName || ""}`.trim() : "-";
const sept = { $gte: new Date(Date.UTC(2026, 8, 1) - 4 * H), $lt: new Date(Date.UTC(2026, 9, 1) - 4 * H) };
const near = { $gte: new Date(Date.UTC(2026, 7, 1) - 4 * H), $lt: new Date(Date.UTC(2026, 10, 1) - 4 * H) };
const septP = { $gte: new Date(Date.UTC(2026, 8, 1) - 12 * H), $lt: new Date(Date.UTC(2026, 9, 1) - 12 * H) };

await connectDB();

// 1) each employee: Sept budgets vs entry rows, doctor by doctor
for (const re of [/vakhtangishvil|ვახტანგ/i, /ezieshvil|eziashvil|ეზი/i]) {
  const emps = await Employee.find({ $or: [{ lastName: re }, { firstName: re }] }).lean();
  for (const e of emps) {
    console.log(`\n================ ${nm(e)} — სექტემბერი 2026`);
    const budgets = await Budget.find({ employee: e._id, date: sept }).populate("doctor", "firstName lastName").lean();
    const items = await DoctorEntryItem.find({ employee: e._id, period: septP }).populate("doctor", "firstName lastName").lean();
    const byDoc = {};
    for (const b of budgets) {
      const k = b.doctor ? String(b.doctor._id) : `(${b.kind || "?"})`;
      (byDoc[k] ||= { name: b.doctor ? nm(b.doctor) : `ექიმის გარეშე: ${b.kind}`, budgets: [], issued: new Set() }).budgets.push(`${b.paidAmount}${b.isActive === false ? " (გამორთული)" : ""} [${tb(b.date)}]`);
    }
    for (const i of items) {
      const k = String(i.doctor?._id);
      (byDoc[k] ||= { name: nm(i.doctor), budgets: [], issued: new Set() }).issued.add(`${i.issuedBudget}/${i.issuedBudgetSource || "ცარიელი"}`);
    }
    console.log(`ბიუჯეტი: ${budgets.length} ჩანაწერი | რეცეპტის რიგები: ${items.length}`);
    for (const v of Object.values(byDoc)) {
      if (!v.budgets.length) continue; // only doctors that have a budget
      console.log(`  ${v.name}: ბიუჯეტი ${v.budgets.join(" + ")}  →  გაცემულში: ${[...v.issued].join(", ") || "რეცეპტი არ არის შეყვანილი"}`);
    }
  }
}

// 2) the two doctors, any employee, Aug-Oct
for (const re of [/ამირანაშვილ|amiranashvil/i, /დალაქიშვილ|dalakishvil/i]) {
  const docs = await Doctor.find({ $or: [{ lastName: re }, { firstName: re }] }).lean();
  if (!docs.length) console.log(`\nექიმი ვერ ვიპოვე: ${re}`);
  for (const d of docs) {
    const budgets = await Budget.find({ doctor: d._id, date: near }).populate("employee", "firstName lastName").lean();
    const items = await DoctorEntryItem.find({ doctor: d._id, period: septP }).populate("employee", "firstName lastName").lean();
    if (!budgets.length && !items.length) continue;
    console.log(`\n=== ექიმი: ${nm(d)}`);
    budgets.forEach((b) => console.log(`  ბიუჯეტი ${tb(b.date)} | ${nm(b.employee)} | ${b.paidAmount}${b.isActive === false ? " (გამორთული)" : ""} | შეიქმნა ${tb(b.createdAt)}`));
    const g = {};
    items.forEach((i) => (g[nm(i.employee)] ||= new Set()).add(`${i.issuedBudget}/${i.issuedBudgetSource || "ცარიელი"}`));
    Object.entries(g).forEach(([k, v]) => console.log(`  სექტ. რეცეპტი | ${k} | გაცემულში: ${[...v].join(", ")}`));
  }
}
await mongoose.disconnect();
