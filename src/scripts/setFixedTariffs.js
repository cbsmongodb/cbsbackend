// One-time: fixed monthly travel tariffs (Regions page -> "ფიქსირებული ტარიფები").
// Matches people by surname (+ first name if the surname is shared). Safe to re-run.
// Usage: node src/scripts/setFixedTariffs.js
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import FixedTariff from "../models/FixedTariff.js";

const LIST = [
  { first: ["Maia", "მაია"], last: ["Kartvelishvili", "ქართველიშვილი"], amount: 300 },
  { first: ["Teona", "თეონა"], last: ["Gigashvili", "გიგაშვილი"], amount: 250 },
  { first: ["Mari", "მარი"], last: ["Kupatadze", "კუპატაძე"], amount: 250 },
  { first: ["Maia", "მაია"], last: ["Sikhashvili", "სიხაშვილი"], amount: 180 },
];

const rx = (words) => new RegExp(`^\\s*(${words.join("|")})`, "i");

await connectDB();
let ok = 0;
for (const p of LIST) {
  let found = await Employee.find({ lastName: rx(p.last) }).select("firstName lastName email").lean();
  if (found.length > 1) found = found.filter((e) => rx(p.first).test(e.firstName || ""));
  if (found.length !== 1) {
    console.log(`❌ ${p.first[0]} ${p.last[0]} — ${found.length ? found.length + " ერთნაირი" : "ვერ მოიძებნა"}`, found.map((e) => `${e.firstName} ${e.lastName} <${e.email}>`).join(", "));
    continue;
  }
  const e = found[0];
  await FixedTariff.findOneAndUpdate({ employee: e._id }, { amount: p.amount }, { upsert: true, setDefaultsOnInsert: true });
  console.log(`✅ ${e.firstName} ${e.lastName} -> ${p.amount} ₾ / თვე`);
  ok++;
}
console.log(`\n${ok} / ${LIST.length} ჩაიწერა`);
await mongoose.disconnect();
