import mongoose from "mongoose";

const budgetSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    // budgetKind: "doctor" = a normal budget for one doctor.
    // conference / sample / other = a budget on the employee with NO doctor.
    kind: { type: String, enum: ["doctor", "conference", "sample", "other"], default: "doctor" },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      default: null,
      required: [function () {
        // on findByIdAndUpdate "this" is the query, not the budget
        if (this instanceof mongoose.Query) {
          const u = this.getUpdate() || {};
          const k = u.kind ?? u.$set?.kind;
          return !k || k === "doctor";
        }
        return !this.kind || this.kind === "doctor";
      }, "doctor is required"],
    },
    date: Date,
    isActive: { type: Boolean, default: true },

    paidAmount: { type: Number, default: 0 },
    prescriptionAmt: { type: Number, default: 0 },
    payableAmt: { type: Number, default: 0 },
    targetAmount: { type: Number, default: 0 },
    salesAmount: { type: Number, default: 0 },
    advanceAmount: { type: Number, default: 0 },
    // id in the old CRM (global.cbs.ge) — for imported budgets, so re-imports skip them
    oldId: { type: String, index: true },

    // denormalized from employee.group at save time (Rails does this via
    // an after_save callback) — fill these in the controller on create
    region: { type: mongoose.Schema.Types.ObjectId, ref: "Region", default: null },
    section: { type: mongoose.Schema.Types.ObjectId, ref: "Section", default: null },
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", default: null },
  },
  { timestamps: true }
);

budgetSchema.index({ employee: 1, date: 1 });
budgetSchema.index({ doctor: 1 });

export default mongoose.model("Budget", budgetSchema);
