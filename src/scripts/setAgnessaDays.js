// Agnessa Bartaia: works only Tuesday + Thursday on the timesheet
//   node src/scripts/setAgnessaDays.js           (check)
//   node src/scripts/setAgnessaDays.js --apply   (write)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import TimesheetMember from "../models/TimesheetMember.js";
import TimesheetCell from "../models/TimesheetCell.js";

const APPLY = process.argv.includes("--apply");
const DAYS = [2, 4]; // 0 = Sunday ... 2 = Tuesday, 4 = Thursday
const NAMES = ["კვირა", "ორშაბათი", "სამშაბათი", "ოთხშაბათი", "ხუთშაბათი", "პარასკევი", "შაბათი"];
await connectDB();
const rows = await TimesheetMember.find({ nameKa: /ბართაია/ }).lean();
if (!rows.length) console.log("❌ ტაბელში ბართაია ვერ ვიპოვე — არაფერი შეცვლილა");
for (const r of rows) {
  const cells = await TimesheetCell.find({ member: r._id }).sort({ date: 1 }).lean();
  console.log(`\n${r.sheet}: ${r.nameKa}`);
  console.log(`   ახლა მუშაობს: ${r.workDays.map((d) => NAMES[d]).join(", ")} (${r.hours} სთ)`);
  console.log(`   გახდება: ${DAYS.map((d) => NAMES[d]).join(", ")} (${r.hours} სთ)`);
  if (cells.length) console.log(`   ხელით ჩაწერილი დღეები (ესენი არ იცვლება): ${cells.map((c) => `${c.date}=${c.value}`).join(", ")}`);
  if (APPLY) await TimesheetMember.updateOne({ _id: r._id }, { $set: { workDays: DAYS } });
}
console.log(APPLY ? "\n✅ ჩაიწერა — ტაბელი განაახლე" : "\n(შემოწმება — ჩასაწერად დაამატე --apply)");
await mongoose.disconnect();
