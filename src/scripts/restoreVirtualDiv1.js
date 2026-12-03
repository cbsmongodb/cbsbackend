// node src/scripts/restoreVirtualDiv1.js              -> preview
// node src/scripts/restoreVirtualDiv1.js --group=2 --apply
import "dotenv/config";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import Group from "../models/Group.js";
import Section from "../models/Section.js";
import "../models/Role.js";

const ID = "6a97ceac6a75aa0ea834ac7f"; // Mariam Khinveli (deleted)
await connectDB();
if (await Employee.exists({ _id: ID })) { console.log("\nAn employee with this ID already exists - nothing to do."); process.exit(0); }

// her group = the group saved on her latest budget (where she was)
const Budget = (await import("../models/Budget.js")).default;
const counts = await Budget.aggregate([
  { $match: { employee: new mongoose.Types.ObjectId(ID), group: { $ne: null } } },
  { $group: { _id: "$group", n: { $sum: 1 }, last: { $max: "$date" } } }, { $sort: { last: -1 } },
]);
const groups = await Group.find({ _id: { $in: counts.map((c) => c._id) } }).populate("section", "name").lean();
console.log("\nGroups on her budgets:");
counts.forEach((c, i) => { const g = groups.find((x) => String(x._id) === String(c._id)); console.log(`  [${i + 1}] ${g?.name} / ${g?.section?.name}  (${c.n} budgets, last ${c.last?.toISOString().slice(0, 10)})`); });
const pick = Number((process.argv.find((a) => a.startsWith("--group=")) || "").split("=")[1]) || 1;
const group = groups.find((x) => String(x._id) === String(counts[pick - 1]?._id));
const mates = await Employee.find({ group: group?._id, isActive: true }).populate("role", "name").lean();
const roleCount = new Map();
mates.forEach((e) => e.role && roleCount.set(String(e.role._id), { r: e.role, n: (roleCount.get(String(e.role._id))?.n || 0) + 1 }));
const role = [...roleCount.values()].sort((a, b) => b.n - a.n)[0]?.r;
console.log("\nwill use group:", group ? `${group.name} / ${group.section?.name}` : "NOT FOUND");
console.log("will use role:", role?.name || "NOT FOUND", `(most common in that group, ${mates.length} people)`);

if (!process.argv.includes("--apply")) { console.log("\nPREVIEW only. Run: node src/scripts/restoreVirtualDiv1.js --group=N --apply\n"); process.exit(0); }
if (!group || !role) { console.log("\nNeed a group (--group=N) and a role."); process.exit(1); }

await Employee.collection.insertOne({
  _id: new mongoose.Types.ObjectId(ID),
  firstName: "Virtual", lastName: "Divizion 1",
  email: "virtual-divizion-1@cbs.local",
  password: await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10), // nobody knows it: no login
  role: role._id, group: group._id,
  employeeType: "field", workDays: [1, 2, 3, 4, 5], area: "tbilisi",
  note: "Restored ID of deleted employee Mariam Khinveli - holds her old records",
  isActive: true, createdAt: new Date(), updatedAt: new Date(),
});
console.log(`\nDONE: "Virtual Divizion 1" created with Mariam Khinveli's ID in group ${group.name}. Her records are attached again.\n`);
await mongoose.disconnect();
