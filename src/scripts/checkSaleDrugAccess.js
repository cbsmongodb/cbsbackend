// node src/scripts/checkSaleDrugAccess.js   (read-only, changes nothing)
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import Group from "../models/Group.js";
import Section from "../models/Section.js";
import "../models/Role.js";
import { getVisibleDrugIds, seesEverything } from "../utils/groupVisibility.js";

await connectDB();
const people = await Employee.find({
  $or: [{ lastName: /lipart|ლიპარტ/i }, { lastName: /kajai|ქაჯაი/i }],
}).populate("role").lean();
for (const e of people) {
  const g = e.group ? await Group.findById(e.group).select("name section drugs").lean() : null;
  const sec = g?.section ? await Section.findById(g.section).select("name").lean() : null;
  const divGroups = g?.section ? await Group.find({ section: g.section }).select("drugs").lean() : [];
  const divDrugs = new Set(divGroups.flatMap((x) => (x.drugs || []).map(String)));
  const visible = seesEverything(e) ? "ALL" : (await getVisibleDrugIds(e)).length;
  console.log(`\n${e.firstName} ${e.lastName}`);
  console.log(`  role: ${e.role?.name || "-"} | group: ${g?.name || "-"} (${(g?.drugs || []).length} drugs) | division: ${sec?.name || "-"} (${divDrugs.size} drugs)`);
  console.log(`  drugs she may pick when entering sales: ${visible}`);
}
await mongoose.disconnect();
