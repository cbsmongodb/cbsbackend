import express from "express";
import { getReimbursementReport, exportReimbursementReport, getReimbursementDivisions } from "./reports.controller.js";
import { requireAuth } from "../../middleware/auth.js";
import { exportExpensesWorkbook } from "./expenses.controller.js";
import { listEdits, saveEdit, deleteEdit } from "./reimbursementEdits.controller.js";
import { getReimbursementOrg } from "./reimbursementOrg.controller.js";

const router = express.Router();
router.get("/export", requireAuth, exportReimbursementReport);
router.get("/expenses", requireAuth, exportExpensesWorkbook);
router.get("/divisions", requireAuth, getReimbursementDivisions);
// reimbEdit: hand-corrected amounts of closed months
router.get("/edits", requireAuth, listEdits);
router.get("/org", requireAuth, getReimbursementOrg);
router.put("/edits", requireAuth, saveEdit);
router.delete("/edits/:employee", requireAuth, deleteEdit);
router.get("/", requireAuth, getReimbursementReport);
export default router;
