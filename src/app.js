import express from "express";
import { requestContext } from "./utils/requestContext.js";
import cors from "cors";
import compression from "compression";

import { requirePermission, requirePermissionExceptRead, requireAnyPermission } from "./middleware/requirePermission.js";

import authRoutes from "./routes/auth/auth.routes.js";
import employeesRoutes from "./routes/employees/employees.routes.js";
import doctorsRoutes, {
  doctorCategoryRoutes,
  doctorSubcategoryRoutes,
} from "./routes/doctors/doctors.routes.js";
import hospitalsRoutes from "./routes/hospitals/hospitals.routes.js";
import pharmaciesRoutes from "./routes/pharmacies/pharmacies.routes.js";
import profilesRoutes from "./routes/profiles/profiles.routes.js";
import drugsRoutes, {
  productTypeRoutes,
  manufacturerRoutes,
  producingCountryRoutes,
} from "./routes/drugs/drugs.routes.js";
import salesEntriesRoutes from "./routes/sales/salesEntries.routes.js";
import doctorEntryItemsRoutes from "./routes/sales/doctorEntryItems.routes.js";
import myEntriesRoutes from "./routes/sales/myEntries.routes.js";
import drugBonusRoutes from "./routes/drugBonus/drugBonus.routes.js";
import bonusesRoutes from "./routes/bonuses/bonuses.routes.js";
import budgetRoutes from "./routes/budget/budget.routes.js";
import { budgetRequirdRoutes, budgetRequestRoutes } from "./routes/budget/budgetWorkflow.routes.js";
import attendanceRoutes from "./routes/attendance/attendance.routes.js";
import planningsRoutes from "./routes/planAndPerform/plannings.routes.js";
import tasksRoutes from "./routes/planAndPerform/tasks.routes.js";
import efficiencyRoutes from "./routes/reports/efficiency.routes.js";
import reimbursementRoutes from "./routes/reports/reimbursement.routes.js";
import timesheetRoutes from "./routes/reports/timesheet.routes.js";
import leavePayrollRoutes from "./routes/reports/leavePayroll.routes.js";
import visitsReportRoutes from "./routes/reports/visitsReport.routes.js";
import zonalSalesRoutes from "./routes/reports/zonalSales.routes.js";
import attendancesReportRoutes from "./routes/reports/attendances.routes.js";
import prescriptionsReportRoutes from "./routes/reports/prescriptionsReport.routes.js";
import staffPerformanceRoutes from "./routes/reports/staffPerformance.routes.js";
import prescriptionsRoutes from "./routes/prescriptions/prescriptions.routes.js";
import employeeTargetsRoutes from "./routes/employeeTargets/employeeTargets.routes.js";
import employeeSalesRoutes from "./routes/employeeSales/employeeSales.routes.js";
import doctorTargetsRoutes from "./routes/doctorTargets/doctorTargets.routes.js";
import analyticsRoutes from "./routes/analytics/analytics.routes.js";
import budgetsListRoutes from "./routes/budgetsList/budgetsList.routes.js";
import employeeThemeRoutes from "./routes/employeeTheme/employeeTheme.routes.js";
import devErrorsRoutes from "./routes/devErrors/devErrors.routes.js";
import directorDashboardRoutes from "./routes/directorDashboard/directorDashboard.routes.js";
import financeRoutes from "./routes/finance/finance.routes.js";
import stocksRoutes from "./routes/stocks/stocks.routes.js";
import {
  roleRoutes,
  designationRoutes,
  sectionRoutes,
  groupRoutes,
  regionRoutes,
} from "./routes/admin/admin.routes.js";
import leaveRoutes from "./routes/leaves/leave.routes.js";
import leaveBalanceRoutes from "./routes/leaves/leaveBalance.routes.js";
import leaveRequestRoutes from "./routes/leaves/leaveRequests.routes.js";
import dashboardRoutes from "./routes/dashboard/dashboard.routes.js";
import notificationsRoutes from "./routes/notifications/notifications.routes.js";
import { planConfigRoutes } from "./routes/config/config.routes.js";
import fixedTariffRoutes from "./routes/admin/fixedTariffs.routes.js";

export function createApp(io) {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`));
      }
    },
    credentials: true,
  })
);
  // gzip every JSON response — big lists / reports shrink ~5-10x on the wire
  app.use(compression());
  // stock upload sends the Excel file as base64 -> bigger body limit,
  // registered first so the default 100kb parser skips these requests
  app.use("/api/stocks", express.json({ limit: "15mb" }));
  app.use(express.json());
  app.use(requestContext); // who / where / what for the error monitor

  app.get("/api/health", (req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRoutes);

  app.use("/api/employees/me/theme", employeeThemeRoutes);
  app.use("/api/dev/errors", devErrorsRoutes);
  app.use("/api/director-dashboard", requirePermission("director_dashboard"), directorDashboardRoutes);
  app.use("/api/finance", financeRoutes);
  app.use("/api/stocks", requirePermission("stock_upload"), stocksRoutes);
  app.use("/api/employees", requirePermissionExceptRead("employees"), employeesRoutes);
  // role LIST is also readable with "employees" access (Employee form dropdown);
  // everything else on roles still needs the "roles" permission
  app.use(
    "/api/admin/roles",
    (req, res, next) =>
      req.method === "GET" && req.path === "/"
        ? requireAnyPermission(["roles", "employees"])(req, res, next)
        : requirePermission("roles")(req, res, next),
    roleRoutes
  );
  app.use("/api/admin/designations", requirePermission("designations"), designationRoutes);
  // reading the division / group LIST is open to every logged-in user (filter
  // dropdowns on Budgets, Analytics...); managers still only get their own
  // (adminScope inside the router), and every change still needs the permission
  app.use("/api/admin/sections", requirePermissionExceptRead("sections"), sectionRoutes);
  app.use("/api/admin/groups", requirePermissionExceptRead("groups"), groupRoutes);
  app.use("/api/admin/regions", requirePermission("regions"), regionRoutes);
  // fixedTariff: monthly fixed travel money per person (shown on the Regions page)
  app.use("/api/admin/fixed-tariffs", requirePermission("regions"), fixedTariffRoutes);

  app.use("/api/doctors", requirePermissionExceptRead("doctors"), doctorsRoutes);
  app.use("/api/doctor-categories", requirePermission("doctor_categories"), doctorCategoryRoutes);
  app.use(
    "/api/doctor-subcategories",
    requirePermission("doctor_sub_categories"),
    doctorSubcategoryRoutes
  );
  app.use("/api/hospitals", requirePermissionExceptRead("hospitals"), hospitalsRoutes(io));
  app.use("/api/pharmacies", requirePermissionExceptRead("pharmacies"), pharmaciesRoutes);
  app.use("/api/profiles", requirePermissionExceptRead("profiles"), profilesRoutes);

  app.use("/api/drugs", requirePermission("drugs"), drugsRoutes);
  app.use("/api/product-types", requirePermissionExceptRead("product_types"), productTypeRoutes);
  app.use("/api/manufacturers", requirePermissionExceptRead("manufacturers"), manufacturerRoutes);
  app.use(
    "/api/producing-countries",
    requirePermission("manufacturer_countries"),
    producingCountryRoutes
  );

  app.use("/api/sales-entries", requirePermission("sales"), salesEntriesRoutes);
  app.use("/api/doctor-entry-items", requirePermission("sales"), doctorEntryItemsRoutes);
  app.use("/api/my-entries", myEntriesRoutes);
  app.use("/api/drug-bonuses", requirePermission("sales"), drugBonusRoutes);
  app.use("/api/bonuses", requirePermission("drug_bonuses"), bonusesRoutes);
  app.use("/api/budgets", requirePermission("budgets"), budgetRoutes);
  app.use("/api/budget-requireds", requirePermission("budget_requests"), budgetRequirdRoutes);
  app.use("/api/budget-requests", requirePermission("budget_requests"), budgetRequestRoutes);

    app.use("/api/attendance", attendanceRoutes(io));

  app.use("/api/plannings", requirePermission("plannings"), planningsRoutes(io));
  app.use("/api/tasks", tasksRoutes);

  app.use("/api/reports/efficiency", requirePermission("efficiency_report"), efficiencyRoutes);
  app.use(
    "/api/reports/reimbursement",
    requirePermission("reimbursement_report"),
    reimbursementRoutes
  );
  app.use("/api/reports/leave-payroll", requirePermission("leave_payroll_report"), leavePayrollRoutes);
  app.use("/api/reports/visits", requirePermission("visits_report"), visitsReportRoutes);
  app.use("/api/reports/zonal-sales", requirePermission("zonal_sales"), zonalSalesRoutes);
  app.use("/api/reports/timesheet", requirePermission("timesheet_report"), timesheetRoutes);
  app.use("/api/reports/prescriptions", requirePermission("prescriptions_report"), prescriptionsReportRoutes);
  app.use("/api/reports/attendances", requireAnyPermission(["attendance_report", "attendances"]), attendancesReportRoutes);
  app.use(
    "/api/reports/staff-performance",
    requirePermission("staff_performance_report"),
    staffPerformanceRoutes
  );
  app.use("/api/prescriptions", requirePermission("prescriptions"), prescriptionsRoutes);
  app.use("/api/employee-targets", requirePermission("employee_targets"), employeeTargetsRoutes);
  app.use("/api/employee-sales", requirePermission("employee_sales"), employeeSalesRoutes);
  app.use("/api/doctor-targets", requirePermission("doctor_targets"), doctorTargetsRoutes);
  app.use("/api/analytics", requirePermission("analytics"), analyticsRoutes);
  app.use("/api/budgets-list", requirePermission("budgets_report"), budgetsListRoutes);

  // dashboard shows every user their OWN leave balance — no admin permission
  app.use("/api/leaves", leaveBalanceRoutes);
  app.use("/api/leave-requests", leaveRequestRoutes);
  app.use(
    "/api/leaves",
    (req, res, next) =>
      req.method === "GET" && req.path === "/"
        ? requireAnyPermission(["leaves", "attendances"])(req, res, next)
        : requirePermission("leaves")(req, res, next),
    leaveRoutes
  );

  app.use("/api/dashboard", dashboardRoutes);

  app.use("/api/notifications", notificationsRoutes(io));

  app.use("/api/config/plan", requirePermissionExceptRead("plan_config"), planConfigRoutes);

  return app;
}
