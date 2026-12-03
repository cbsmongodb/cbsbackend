// /api/admin/fixed-tariffs — monthly fixed travel money per person (Regions page)
import express from "express";
import FixedTariff from "../../models/FixedTariff.js";
import Employee from "../../models/Employee.js";

const router = express.Router();

const shape = (r) => ({
  _id: r._id,
  employee: String(r.employee?._id || r.employee),
  employeeName: r.employee ? `${r.employee.firstName || ""} ${r.employee.lastName || ""}`.trim() : "—",
  amount: r.amount,
});

router.get("/", async (req, res) => {
  try {
    const rows = await FixedTariff.find({}).populate("employee", "firstName lastName").lean();
    res.json(rows.map(shape).sort((a, b) => a.employeeName.localeCompare(b.employeeName)));
  } catch (err) {
    console.error("fixed tariffs list failed:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /api/admin/fixed-tariffs/:employeeId  { amount }  -> add or change
router.put("/:employeeId", async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "თანხა უნდა იყოს 0-ზე მეტი" });
    if (!(await Employee.exists({ _id: req.params.employeeId }))) return res.status(404).json({ error: "თანამშრომელი ვერ მოიძებნა" });
    const row = await FixedTariff.findOneAndUpdate(
      { employee: req.params.employeeId },
      { amount: Math.round(amount * 100) / 100 },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("employee", "firstName lastName").lean();
    res.json(shape(row));
  } catch (err) {
    console.error("fixed tariff save failed:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:employeeId", async (req, res) => {
  try {
    await FixedTariff.deleteOne({ employee: req.params.employeeId });
    res.json({ success: true });
  } catch (err) {
    console.error("fixed tariff delete failed:", err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
