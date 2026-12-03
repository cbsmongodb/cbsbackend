// reimbEdit: hand-corrected travel amounts per person + closed month.
//   GET    /api/reports/reimbursement/edits?month=YYYY-MM
//   PUT    /api/reports/reimbursement/edits            { employee, month, amount, original, note }
//   DELETE /api/reports/reimbursement/edits/:employee?month=YYYY-MM   -> back to the calculated amount
import ReimbursementEdit from "../../models/ReimbursementEdit.js";
import "../../models/Employee.js";
import { georgiaToday } from "../../utils/expenses.js";
import { getScopeEmployeeIds, canSeeEmployee } from "../../utils/groupVisibility.js";

// only Lizi can correct amounts — everyone else just sees the corrected numbers
const EDITOR_EMAIL = "lbogveradze12@gmail.com";
const isEditor = (req) => req.employee?.email?.toLowerCase() === EDITOR_EMAIL;
const NOT_EDITOR = { error: "თანხის რედაქტირება მხოლოდ ლიზის შეუძლია" };

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function parseMonth(s) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const y = +m[1], mo = +m[2];
  return mo >= 1 && mo <= 12 ? { y, m: mo } : null;
}
// only finished months can be edited
function isClosed({ y, m }) {
  const t = georgiaToday();
  return y < t.year || (y === t.year && m < t.month);
}

// Map(employeeId -> amount) of the edits of one month (used by the Expenses Excel)
export async function editsOfMonth(y, m) {
  const rows = await ReimbursementEdit.find({ year: y, month: m }).select("employee amount").lean();
  return new Map(rows.map((r) => [String(r.employee), r.amount]));
}

const shape = (r) => ({
  employee: String(r.employee),
  amount: r.amount,
  original: r.original,
  note: r.note || "",
  editedBy: r.editedBy ? `${r.editedBy.firstName || ""} ${r.editedBy.lastName || ""}`.trim() : "",
  updatedAt: r.updatedAt,
});

export async function listEdits(req, res) {
  try {
    const ym = parseMonth(req.query.month);
    if (!ym) return res.status(400).json({ error: "month=YYYY-MM is required" });
    const filter = { year: ym.y, month: ym.m };
    const scope = await getScopeEmployeeIds(req.employee);
    if (scope) filter.employee = { $in: scope };
    const rows = await ReimbursementEdit.find(filter).populate("editedBy", "firstName lastName").lean();
    res.json({ month: req.query.month, closed: isClosed(ym), canEdit: isClosed(ym) && isEditor(req), edits: rows.map(shape) });
  } catch (err) {
    console.error("listEdits failed:", err);
    res.status(500).json({ error: "Server error" });
  }
}

export async function saveEdit(req, res) {
  try {
    if (!isEditor(req)) return res.status(403).json(NOT_EDITOR);
    const { employee, month, amount, original, note } = req.body || {};
    const ym = parseMonth(month);
    if (!employee || !ym) return res.status(400).json({ error: "employee and month are required" });
    if (!isClosed(ym)) return res.status(400).json({ error: "მხოლოდ დახურული თვის რედაქტირება შეიძლება" });
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) return res.status(400).json({ error: "თანხა არასწორია" });
    if (!(await canSeeEmployee(req.employee, employee))) return res.status(403).json({ error: "Not allowed" });

    const key = { employee, year: ym.y, month: ym.m };
    const prev = await ReimbursementEdit.findOne(key).select("original").lean();
    const row = await ReimbursementEdit.findOneAndUpdate(
      key,
      {
        amount: r2(value),
        // keep the first calculated amount, so the "before" number doesn't drift
        original: prev ? prev.original : r2(original),
        note: String(note || "").slice(0, 300),
        editedBy: req.employee?._id || null,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("editedBy", "firstName lastName").lean();
    res.json(shape(row));
  } catch (err) {
    console.error("saveEdit failed:", err);
    res.status(500).json({ error: "Server error" });
  }
}

export async function deleteEdit(req, res) {
  try {
    if (!isEditor(req)) return res.status(403).json(NOT_EDITOR);
    const ym = parseMonth(req.query.month);
    if (!ym) return res.status(400).json({ error: "month=YYYY-MM is required" });
    if (!isClosed(ym)) return res.status(400).json({ error: "მხოლოდ დახურული თვის რედაქტირება შეიძლება" });
    if (!(await canSeeEmployee(req.employee, req.params.employee))) return res.status(403).json({ error: "Not allowed" });
    await ReimbursementEdit.deleteOne({ employee: req.params.employee, year: ym.y, month: ym.m });
    res.json({ success: true });
  } catch (err) {
    console.error("deleteEdit failed:", err);
    res.status(500).json({ error: "Server error" });
  }
}
