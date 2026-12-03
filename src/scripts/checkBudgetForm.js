import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import "../models/Role.js";
import { canSeeEmployee, seesEverything } from "../utils/groupVisibility.js";
import { computeBudgetAmounts } from "../routes/budget/budget.controller.js";

await connectDB();
const GONGADZE = "6a97cea96a75aa0ea834ac73", ALIBEGA = "6a97ce9e6a75aa0ea834ac46", DOC = "6ac738120424a54cf0877b04";
const me = await Employee.findById(GONGADZE).populate("role").populate("group");
const priv = me.role?.privileges;
const budgets = priv instanceof Map ? priv.get("budgets") : priv?.budgets;
console.log("\nTamar Gongadze role:", me.role?.name, "| sees everyone:", seesEverything(me));
console.log("'budgets' permission:", JSON.stringify(budgets || null), budgets?.read === 1 || me.role?.name === "admin" ? "OK" : "-> 403 Forbidden!");
console.log("can see Tamar Alibegashvili:", await canSeeEmployee(me, ALIBEGA));

for (const date of ["2026-10-01", "2026-10", new Date(2026, 9, 1).toISOString(), "2026-10-31", "2026-09-30T20:00:00.000Z"]) {
  const out = await new Promise((resolve) => {
    const res = { status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code || 200, b }); } };
    computeBudgetAmounts({ employee: me, query: { employee: ALIBEGA, doctor: DOC, date } }, res);
  });
  console.log(`\ndate=${date} -> ${out.code}`, out.b.error || `rx=${out.b.prescriptionAmt} payable=${out.b.payableAmt} lines=${out.b.entry?.lines}`);
}
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
