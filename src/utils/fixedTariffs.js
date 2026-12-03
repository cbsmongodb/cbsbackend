// fixedTariff: monthly fixed travel money (Regions page -> "ფიქსირებული ტარიფები").
// Everyone listed here gets the same amount every month in the Reimbursement
// report and the Expenses Excel, instead of visit days × region amount.
import FixedTariff from "../models/FixedTariff.js";
import Employee from "../models/Employee.js";

export const FIXED_LABEL = "ფიქსირებული ტარიფი";
const pad = (n) => String(n).padStart(2, "0");

// Map(employeeId -> monthly amount)
export async function getFixedTariffs() {
  const rows = await FixedTariff.find({ amount: { $gt: 0 } }).select("employee amount").lean();
  return new Map(rows.map((r) => [String(r.employee), r.amount]));
}

// Georgian months touched by [from, to] -> [{ y, m }] (m = 1..12)
export function monthsBetween(from, to) {
  const g = (d) => new Date(new Date(d).getTime() + 4 * 3600e3);
  const a = g(from), b = g(to);
  const out = [];
  let y = a.getUTCFullYear(), m = a.getUTCMonth() + 1;
  const ey = b.getUTCFullYear(), em = b.getUTCMonth() + 1;
  while (y < ey || (y === ey && m <= em)) {
    out.push({ y, m });
    m++; if (m > 12) { m = 1; y++; }
    if (out.length > 240) break;
  }
  return out;
}

// does a PlanConfiguration "performer" filter let this employee through?
export function performerAllows(performer, id) {
  if (performer == null) return true;
  if (performer.$in) return performer.$in.some((x) => String(x) === id);
  return String(performer) === id;
}

// sums: Map(empId -> amount) of visit-based money -> fixed people get months × tariff instead
export async function applyFixedToSums(sums, { from, to, allow = () => true }) {
  to = to || new Date(); from = from || to;
  const fixed = await getFixedTariffs();
  const months = monthsBetween(from, to).length;
  for (const [id, amount] of fixed) {
    if (allow(id)) sums.set(id, Math.round(amount * months * 100) / 100);
    else sums.delete(id);
  }
  return sums;
}

// report rows: drop the day rows of fixed people, add one row per month for them
export async function applyFixedToRows(rows, { from, to, performer }) {
  to = to || new Date(); from = from || to;
  const fixed = await getFixedTariffs();
  if (!fixed.size) return rows;
  const out = rows.filter((r) => !fixed.has(String(r.employeeId)));
  const ids = [...fixed.keys()].filter((id) => performerAllows(performer, id));
  if (!ids.length) return out;
  const emps = await Employee.find({ _id: { $in: ids } }).select("firstName lastName").lean();
  const months = monthsBetween(from, to);
  for (const e of emps) {
    const id = String(e._id);
    for (const { y, m } of months) {
      out.push({
        date: new Date(`${y}-${pad(m)}-01T00:00:00+04:00`),
        employeeId: id,
        employeeName: `${e.firstName || ""} ${e.lastName || ""}`.trim(),
        regionName: FIXED_LABEL,
        amount: fixed.get(id),
        fixed: true,
      });
    }
  }
  return out;
}
