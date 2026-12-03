import mongoose from "mongoose";

// reimbEdit: a hand-corrected travel amount for one person in one closed month
// (Reimbursement report -> "by employee"). The report shows both numbers;
// the Expenses Excel of that month uses only the corrected one.
const reimbursementEditSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    year: { type: Number, required: true },
    month: { type: Number, required: true }, // 1..12
    amount: { type: Number, required: true, min: 0 },   // what we pay
    original: { type: Number, default: 0 },             // what the CRM calculated when it was edited
    note: { type: String, default: "" },                // e.g. "30 ₾ already paid"
    editedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", default: null },
  },
  { timestamps: true }
);

reimbursementEditSchema.index({ employee: 1, year: 1, month: 1 }, { unique: true });

export default mongoose.model("ReimbursementEdit", reimbursementEditSchema);
