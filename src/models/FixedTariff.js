import mongoose from "mongoose";

// fixedTariff: some people get the same travel money every month, whatever
// their visits were. For them the Reimbursement report / Expenses use this
// amount instead of "visit days × region amount".
const fixedTariffSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true, unique: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("FixedTariff", fixedTariffSchema);
