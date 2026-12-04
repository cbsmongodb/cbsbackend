// GET /api/reports/reimbursement/org
// Where every person sits, for the "by groups" view of the Reimbursement report:
//   division (its head first) -> groups (group head first) -> representatives.
// A head of two divisions (e.g. Rusudan) gets ONE block with both divisions.
import Section from "../../models/Section.js";
import Group from "../../models/Group.js";
import Employee from "../../models/Employee.js";

export async function getReimbursementOrg(req, res) {
  try {
    const [sections, groups, members] = await Promise.all([
      Section.find({}).select("name head").sort({ name: 1 }).lean(),
      Group.find({}).select("name section head members").sort({ name: 1 }).lean(),
      Employee.find({ group: { $ne: null } }).select("group").lean(),
    ]);
    const id = (v) => (v ? String(v._id || v) : "");

    // blocks: one per division head (or per division without a head)
    const blocks = [];
    const blockOfSection = new Map();
    const blockByHead = new Map();
    for (const s of sections) {
      const head = id(s.head);
      let b = head ? blockByHead.get(head) : null;
      if (!b) {
        b = { key: head ? `h:${head}` : `s:${s._id}`, title: [], head, order: blocks.length };
        blocks.push(b);
        if (head) blockByHead.set(head, b);
      }
      b.title.push(s.name);
      blockOfSection.set(String(s._id), b);
    }

    const people = {};
    const put = (emp, info) => { if (emp && !people[emp]) people[emp] = info; };
    // division heads: on top of their block
    for (const b of blocks) if (b.head) put(b.head, { block: b.key, group: "", groupName: "", rank: 0 });

    const groupById = new Map(groups.map((g) => [String(g._id), g]));
    const groupOrder = new Map(groups.map((g, i) => [String(g._id), i]));
    const where = (g) => blockOfSection.get(id(g.section))?.key || "other";
    // group heads, then members (real membership lives on Employee.group)
    for (const g of groups) put(id(g.head), { block: where(g), group: String(g._id), groupName: g.name, rank: 1 });
    for (const e of members) {
      const g = groupById.get(id(e.group));
      if (!g) continue;
      put(String(e._id), { block: where(g), group: String(g._id), groupName: g.name, rank: id(g.head) === String(e._id) ? 1 : 2 });
    }
    // fallback: people whose Employee.group is empty but who are listed in a group's members
    for (const g of groups) for (const m of g.members || []) put(id(m), { block: where(g), group: String(g._id), groupName: g.name, rank: 2 });
    for (const p of Object.values(people)) p.groupOrder = p.group ? groupOrder.get(p.group) : -1;

    res.json({
      blocks: blocks.map((b) => ({ key: b.key, title: b.title.join(" / "), order: b.order })),
      people,
    });
  } catch (err) {
    console.error("getReimbursementOrg failed:", err);
    res.status(500).json({ error: "Server error" });
  }
}
