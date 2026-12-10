// READ ONLY: where are the budgets of these doctors (any month, any employee)?
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Budget from "../models/Budget.js";
import Doctor from "../models/Doctor.js";
import "../models/Employee.js";
const H = 3600 * 1000;
const tb = (d) => d ? new Date(+new Date(d) + 4 * H).toISOString().slice(0, 10) : "-";
const nm = (x) => x ? `${x.firstName || ""} ${x.lastName || ""}`.trim() : "-";
const LIST = ["Mari Mdivnishvili", "Kakha Baramidze", "Nino Chavchavadze", "Ekaterine Bekauridze", "Nino Badalashvili", "Monika Bebia", "Manana Ubiria", "Maia Qaraia", "Ana Babilua"];
await connectDB();
for (const full of LIST) {
  const [f, ...rest] = full.split(" ");
  const docs = await Doctor.find({ firstName: new RegExp("^" + f, "i"), lastName: new RegExp("^" + rest.join(" "), "i") }).lean();
  if (!docs.length) { console.log(`\n=== ${full}: ექიმი ვერ ვიპოვე`); continue; }
  for (const d of docs) {
    const b = await Budget.find({ doctor: d._id, date: { $gte: new Date("2026-07-01") } }).populate("employee", "firstName lastName").sort({ date: 1 }).lean();
    console.log(`\n=== ${nm(d)} — ${b.length} ბიუჯეტი ივლისიდან`);
    b.forEach((x) => console.log(`  თვე ${tb(x.date)} | ${nm(x.employee)} | ${x.paidAmount}${x.isActive === false ? " (გამორთული)" : ""}`));
  }
}
await mongoose.disconnect();
