// READ ONLY: every budget of Dalakishvili doctors (any month, any employee)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Budget from "../models/Budget.js";
import Doctor from "../models/Doctor.js";
import "../models/Employee.js";
const H = 3600 * 1000;
const tb = (d) => d ? new Date(+new Date(d) + 4 * H).toISOString().slice(0, 10) : "-";
const nm = (x) => x ? `${x.firstName || ""} ${x.lastName || ""}`.trim() : "-";
await connectDB();
const docs = await Doctor.find({ $or: [{ lastName: /dalakishvil|დალაქ/i }, { firstName: /dalakishvil|დალაქ/i }] }).lean();
for (const d of docs) {
  const b = await Budget.find({ doctor: d._id }).populate("employee", "firstName lastName").sort({ date: 1 }).lean();
  console.log(`\n=== ${nm(d)} (${d._id}) — ${b.length} ბიუჯეტი`);
  b.forEach((x) => console.log(`  თვე ${tb(x.date)} | ${nm(x.employee)} | ${x.paidAmount}${x.isActive === false ? " (გამორთული)" : ""} | შეიყვანეს ${tb(x.createdAt)}`));
}
await mongoose.disconnect();
