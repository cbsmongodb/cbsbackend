// Checks the Director dashboard "product sale" tab against every employee sale of the month.
//   node src/scripts/checkProductSale.js 2026-11     (read-only, changes nothing)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import EmployeeSale from "../models/EmployeeSale.js";
import EmployeeTarget from "../models/EmployeeTarget.js";
import MedicineTarget from "../models/MedicineTarget.js";
import Drug from "../models/Drug.js";
import Employee from "../models/Employee.js";

const ym = process.argv[2] || new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 7);
const [y, mo] = ym.split("-").map(Number);
const m = mo - 1;
const H12 = 12 * 3600e3; // same month window as the dashboard
const win = { $gte: new Date(Date.UTC(y, m, 1) - H12), $lt: new Date(Date.UTC(y, m + 1, 1) - H12) };
const r2 = (n) => Math.round((n || 0) * 100) / 100;
const fmt = (n) => r2(n).toLocaleString("en-US");

await connectDB();
const drugs = new Map((await Drug.find({}).select("name price isActive").lean()).map((d) => [String(d._id), d]));
const emps = new Map((await Employee.find({}).select("firstName lastName isActive").lean()).map((e) => [String(e._id), e]));
const name = (id) => { const e = emps.get(String(id)); return e ? `${e.firstName || ""} ${e.lastName || ""}`.trim() : `❌ deleted employee ${id}`; };
const dname = (id) => drugs.get(String(id))?.name || `❌ deleted drug ${id}`;

async function linesOf(Model, type) {
  const docs = await Model.find({ date: win }).select("employee date").lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const lines = await MedicineTarget.find({ medicineTargatableType: type, medicineTargatableId: { $in: docs.map((d) => d._id) } })
    .select("medicineTargatableId drug totalNoOfBoxes").lean();
  return { docs, lines: lines.map((l) => ({ ...l, doc: byId.get(String(l.medicineTargatableId)) })) };
}
const why = (l) => {
  const e = emps.get(String(l.doc?.employee)), d = drugs.get(String(l.drug));
  if (!e) return "employee deleted";
  if (!e.isActive) return "employee inactive";
  if (!d) return "drug deleted";
  if (!d.isActive) return "drug inactive";
  return null; // counted on the dashboard
};

const S = await linesOf(EmployeeSale, "EmployeeSale");
const T = await linesOf(EmployeeTarget, "EmployeeTarget");

console.log(`\n=== ${ym} · sales entries: ${S.docs.length}, sale lines: ${S.lines.length} ===\n`);

// 1) what the dashboard counts vs what is left out
const buckets = new Map();
for (const l of S.lines) {
  const k = why(l) || "COUNTED on dashboard";
  const b = buckets.get(k) || { boxes: 0, amount: 0, lines: 0 };
  b.boxes += l.totalNoOfBoxes || 0; b.amount += (l.totalNoOfBoxes || 0) * (drugs.get(String(l.drug))?.price || 0); b.lines++;
  buckets.set(k, b);
}
console.log("1) SALES — counted vs left out");
for (const [k, b] of buckets) console.log(`   ${k.padEnd(22)} ${fmt(b.boxes).padStart(12)} boxes  ${fmt(b.amount).padStart(14)} ₾  (${b.lines} lines)`);

// 2) who / which drug is left out
const leftOut = S.lines.filter((l) => why(l));
if (leftOut.length) {
  const by = new Map();
  for (const l of leftOut) {
    const k = `${why(l)} · ${why(l).startsWith("employee") ? name(l.doc?.employee) : dname(l.drug)}`;
    by.set(k, (by.get(k) || 0) + (l.totalNoOfBoxes || 0));
  }
  console.log("\n2) LEFT OUT of the dashboard (by employee / drug)");
  [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(`   ${fmt(v).padStart(10)} boxes  ${k}`));
}

// 3) drugs with no price -> amount 0
const noPrice = new Map();
S.lines.filter((l) => !why(l) && !(drugs.get(String(l.drug))?.price > 0))
  .forEach((l) => noPrice.set(dname(l.drug), (noPrice.get(dname(l.drug)) || 0) + (l.totalNoOfBoxes || 0)));
console.log(`\n3) SOLD BUT PRICE IS 0 (amount shows 0 ₾): ${noPrice.size} drugs`);
[...noPrice.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, v]) => console.log(`   ${fmt(v).padStart(10)} boxes  ${k}`));

// 4) boxes that are not whole numbers
const frac = S.lines.filter((l) => !Number.isInteger(l.totalNoOfBoxes || 0));
console.log(`\n4) NOT-WHOLE BOX COUNTS: ${frac.length} lines`);
frac.slice(0, 15).forEach((l) => console.log(`   ${String(l.totalNoOfBoxes).padStart(10)}  ${dname(l.drug)} · ${name(l.doc?.employee)} · ${l.doc?.date?.toISOString().slice(0, 10)}`));

// 5) possible double entries: same employee + drug + day + boxes more than once
const dup = new Map();
S.lines.forEach((l) => {
  const k = `${l.doc?.employee}|${l.drug}|${l.doc?.date?.toISOString().slice(0, 10)}|${l.totalNoOfBoxes}`;
  dup.set(k, (dup.get(k) || 0) + 1);
});
const dups = [...dup.entries()].filter(([, c]) => c > 1);
console.log(`\n5) POSSIBLE DOUBLE ENTRIES (same person, drug, day and boxes): ${dups.length}`);
dups.slice(0, 15).forEach(([k, c]) => { const [e, d, day, b] = k.split("|"); console.log(`   ×${c}  ${b} boxes  ${dname(d)} · ${name(e)} · ${day}`); });

// 6) plan: who sold this month but entered no plan
const planned = new Set(T.docs.map((d) => String(d.employee)));
const sellers = new Map();
S.lines.filter((l) => !why(l)).forEach((l) => sellers.set(String(l.doc.employee), (sellers.get(String(l.doc.employee)) || 0) + (l.totalNoOfBoxes || 0)));
const noPlan = [...sellers.entries()].filter(([e]) => !planned.has(e));
const planBoxes = T.lines.filter((l) => !why(l)).reduce((s, l) => s + (l.totalNoOfBoxes || 0), 0);
console.log(`\n6) PLAN: ${fmt(planBoxes)} boxes counted · ${planned.size} people entered a plan · ${noPlan.length} people sold but have NO plan this month`);
noPlan.sort((a, b) => b[1] - a[1]).slice(0, 20).forEach(([e, v]) => console.log(`   sold ${fmt(v).padStart(8)} boxes, no plan · ${name(e)}`));

console.log("\nDone (nothing was changed).\n");
await mongoose.disconnect();
