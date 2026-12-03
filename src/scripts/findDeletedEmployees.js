import "dotenv/config";
import fs from "fs";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";

for (const f of fs.readdirSync("src/models")) if (f.endsWith(".js")) await import(`../models/${f}`);
await connectDB();
const Employee = mongoose.model("Employee");
const existing = new Set((await Employee.find({}).select("_id").lean()).map((e) => String(e._id)));

const orphans = new Map(); // id -> { counts, dates, doctors }
for (const name of mongoose.modelNames()) {
  const M = mongoose.model(name);
  const fields = Object.entries(M.schema.paths).filter(([, p]) => p.options?.ref === "Employee" && p.instance === "ObjectId").map(([k]) => k);
  for (const f of fields) {
    const ids = (await M.distinct(f)).filter(Boolean).map(String).filter((id) => /^[a-f0-9]{24}$/.test(id) && !existing.has(id));
    for (const id of ids) {
      const docs = await M.find({ [f]: id }).select("date period createdAt doctor").populate(M.schema.paths.doctor ? { path: "doctor", select: "firstName lastName" } : []).lean();
      const o = orphans.get(id) || { counts: {}, dates: [], doctors: new Set() };
      o.counts[`${name}.${f}`] = docs.length;
      docs.forEach((d) => { const t = d.date || d.period || d.createdAt; if (t) o.dates.push(new Date(t)); if (d.doctor?.lastName) o.doctors.add(`${d.doctor.firstName} ${d.doctor.lastName}`); });
      orphans.set(id, o);
    }
  }
}
if (!orphans.size) console.log("\nNo records point to a deleted employee.");
for (const [id, o] of orphans) {
  const ds = o.dates.sort((a, b) => a - b);
  console.log(`\nDELETED EMPLOYEE ID ${id}`);
  console.log(`  dates: ${ds[0]?.toISOString().slice(0, 10) || "-"} .. ${ds.at(-1)?.toISOString().slice(0, 10) || "-"}`);
  Object.entries(o.counts).forEach(([k, n]) => console.log(`  ${String(n).padStart(5)}  ${k}`));
  // nameHint: any text field in their records that mentions a name
  const hints = new Set();
  for (const k of Object.keys(o.counts)) {
    const [model, field] = k.split(".");
    const doc = await mongoose.model(model).findOne({ [field]: id }).lean();
    for (const [key, v] of Object.entries(doc || {})) if (typeof v === "string" && /name|title|message|text|body|full/i.test(key) && v.length < 200) hints.add(`${model}.${key}: ${v}`);
  }
  [...hints].slice(0, 4).forEach((h) => console.log(`  hint  ${h}`));
  if (o.doctors.size) console.log(`  doctors: ${[...o.doctors].slice(0, 12).join(", ")}${o.doctors.size > 12 ? " ..." : ""}`);
}
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
