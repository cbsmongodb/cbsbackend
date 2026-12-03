import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import "../models/Doctor.js";
import "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";

await connectDB();
const EMP = "6a97ce9f6a75aa0ea834ac49";
const rows = await DoctorEntryItem.find({ employee: EMP, period: { $gte: new Date("2026-09-20"), $lt: new Date("2026-11-20") } }).populate("doctor", "firstName lastName").populate("drug", "name").lean();
const tz = (d) => d.toLocaleDateString("en-GB", { timeZone: "Asia/Tbilisi" });
const col = (r) => { const m = new Date(r.period.getTime() + 12 * 3600e3).toISOString().slice(0, 7); return m === "2026-11" ? "C" : tz(r.createdAt).startsWith("18/11") ? "B" : "A"; };
const table = new Map();
rows.forEach((r) => {
  const k = `${r.doctor?.firstName} ${r.doctor?.lastName} · ${r.drug?.name}`;
  const t = table.get(k) || {}; t[col(r)] = r.prescription; table.set(k, t);
});
console.log("\nA = Oct, entered 29-30 Oct   B = Oct, entered 18 Nov   C = Nov, entered 1 Nov\n");
console.log("A".padStart(6) + "B".padStart(6) + "C".padStart(6) + "   doctor · drug");
[...table].sort().forEach(([k, t]) => console.log(String(t.A ?? "-").padStart(6) + String(t.B ?? "-").padStart(6) + String(t.C ?? "-").padStart(6) + "   " + k));
const same = [...table.values()].filter((t) => t.A !== undefined && t.C !== undefined).length;
console.log(`\nsame doctor+drug in A and C: ${same} of ${[...table.values()].filter((t) => t.A !== undefined).length}`);
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
