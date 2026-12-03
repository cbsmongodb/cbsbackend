import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Employee from "../models/Employee.js";
import "../models/Address.js"; import "../models/Attendance.js"; import "../models/Budget.js"; import "../models/BudgetRequest.js"; import "../models/BudgetRequird.js"; import "../models/CoefficientOverride.js"; import "../models/Designation.js"; import "../models/DeterminingVisit.js"; import "../models/Doctor.js"; import "../models/DoctorCategory.js"; import "../models/DoctorDrugBonus.js"; import "../models/DoctorEntryItem.js"; import "../models/DoctorEntrySummary.js"; import "../models/DoctorSubcategory.js"; import "../models/DoctorTarget.js"; import "../models/Drug.js"; import "../models/DrugBonus.js"; import "../models/DrugPrescription.js"; import "../models/DrugStock.js"; import "../models/Employee.js"; import "../models/EmployeeEvaluation.js"; import "../models/EmployeeRating.js"; import "../models/EmployeeSale.js"; import "../models/EmployeeTarget.js"; import "../models/ErrorLog.js"; import "../models/EvaluationCriterium.js"; import "../models/ExpenseMonth.js"; import "../models/ExpenseRow.js"; import "../models/Group.js"; import "../models/Hospital.js"; import "../models/LeaveBalance.js"; import "../models/LeaveEntry.js"; import "../models/Manufacturer.js"; import "../models/MarketingProduct.js"; import "../models/MedicineTarget.js"; import "../models/Notification.js"; import "../models/Order.js"; import "../models/Pharmacy.js"; import "../models/PlanConfig.js"; import "../models/PlanConfiguration.js"; import "../models/PlanConfigurationDoctor.js"; import "../models/PlanConfigurationDoctorDrug.js"; import "../models/PlanConfigurationMarketingProduct.js"; import "../models/PlanOpportunity.js"; import "../models/Prescription.js"; import "../models/ProducingCountry.js"; import "../models/ProductType.js"; import "../models/Profile.js"; import "../models/Recipe.js"; import "../models/Region.js"; import "../models/RestDay.js"; import "../models/Role.js"; import "../models/Sale.js"; import "../models/Section.js"; import "../models/Task.js"; import "../models/TimesheetCell.js"; import "../models/TimesheetMember.js"; import "../models/TimesheetSheet.js"; import "../models/VisitConfig.js"; import "../models/ZonalSale.js"; 
import "../models/Section.js";
import "../models/Role.js";

await connectDB();
const found = await Employee.find({ $or: [{ lastName: /khinvel|ხინველ/i }, { firstName: /khinvel|ხინველ/i }] })
  .populate({ path: "group", select: "name section", populate: { path: "section", select: "name" } }).populate("role", "name").lean();
if (!found.length) console.log("\nNo employee named Khinveli in the database (fully deleted?)");
for (const e of found) {
  console.log(`\nEMPLOYEE ${e._id}: ${e.firstName} ${e.lastName} | active=${e.isActive} | role=${e.role?.name} | group=${e.group?.name} | division=${e.group?.section?.name} | email=${e.email || "-"}`);
  console.log("records that point to her:");
  for (const name of mongoose.modelNames()) {
    const M = mongoose.model(name);
    const fields = Object.entries(M.schema.paths).filter(([, p]) => p.options?.ref === "Employee").map(([k]) => k);
    for (const f of fields) {
      const n = await M.countDocuments({ [f]: e._id });
      if (n) console.log(`  ${String(n).padStart(5)}  ${name}.${f}`);
    }
  }
}
console.log("\nDone (nothing changed).\n");
await mongoose.disconnect();
