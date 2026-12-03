import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Drug from "../models/Drug.js";
import DoctorEntryItem from "../models/DoctorEntryItem.js";
import Budget from "../models/Budget.js";

await connectDB();
const EMP = "6a97ce9e6a75aa0ea834ac46", DOC = "6ac738120424a54cf0877b04";
const b = await Budget.findOne({ employee: EMP, doctor: DOC }).sort({ createdAt: -1 }).lean();
console.log("\nBUDGET date (UTC):", b?.date?.toISOString(), "| Tbilisi:", b?.date?.toLocaleString("en-GB", { timeZone: "Asia/Tbilisi" }));
console.log("created:", b?.createdAt?.toISOString(), "| updated:", b?.updatedAt?.toISOString());
console.log("stored: paid", b?.paidAmount, "rx", b?.prescriptionAmt, "payable", b?.payableAmt, "sales", b?.salesAmount, "target", b?.targetAmount);
console.log("server timezone now:", Intl.DateTimeFormat().resolvedOptions().timeZone, "| new Date(2026,9,1) =", new Date(2026, 9, 1).toISOString());

const lines = await DoctorEntryItem.find({ employee: EMP, doctor: DOC, period: { $gte: new Date("2026-09-20"), $lt: new Date("2026-10-20") } }).populate("drug", "name price").lean();
console.log("\nOCTOBER LINES (Tamar Alibegashvili -> Nino Nishnianidze):");
let rx = 0, pay = 0;
for (const it of lines) {
  const p = it.drug?.price || 0;
  rx += (it.prescription || 0) * p;
  const sold = (it.coefficient || 0) > 0 ? it.prescription * it.coefficient : it.sale || 0;
  pay += it.totalBudget || sold * (it.budget || 0);
  console.log(`  ${it.drug?.name}: price=${p} rx=${it.prescription} sale=${it.sale} coef=${it.coefficient} rate=${it.budget} period=${it.period.toISOString()} created=${it.createdAt?.toISOString()}`);
}
console.log(`\nWHAT THE FORM WOULD CALCULATE NOW: prescription amount = ${rx.toFixed(2)}, payable = ${pay.toFixed(2)}`);
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
