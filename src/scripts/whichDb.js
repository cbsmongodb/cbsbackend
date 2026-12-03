import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import EmployeeSale from "../models/EmployeeSale.js";
import EmployeeTarget from "../models/EmployeeTarget.js";

const u = new URL(process.env.MONGO_URI.replace(/^mongodb(\+srv)?:/, "http:"));
await connectDB();
console.log(`\nHOST: ${u.hostname}   DATABASE: ${mongoose.connection.name}\n`);
const byMonth = (M) => M.aggregate([
  { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$date", timezone: "Asia/Tbilisi" } }, n: { $sum: 1 } } },
  { $sort: { _id: -1 } }, { $limit: 12 },
]);
const [s, t] = await Promise.all([byMonth(EmployeeSale), byMonth(EmployeeTarget)]);
const tm = new Map(t.map((x) => [x._id, x.n]));
console.log("month      sales  plans");
for (const k of [...new Set([...s.map((x) => x._id), ...t.map((x) => x._id)])].sort().reverse())
  console.log(`${k}   ${String(s.find((x) => x._id === k)?.n || 0).padStart(5)}  ${String(tm.get(k) || 0).padStart(5)}`);
await mongoose.disconnect();
