import express from "express";
import { toDto } from "./crudRouter.js";
import { employeeAccessCookie, employeeRefreshCookie as cookie } from "../refreshCookie.js";
import { requisitionList, requisitionDto } from "./manpowerRoutes.js";
import { InvalidTokenError } from "../../../domain/errors.js";
import { pageable } from "../listPage.js";
import * as columns from "../listColumns.js";

/** Signing in to the portal, renewing the session and ending it. */
export const createEmployeeAuthRouter = ({ employeeAuthUseCases }) => {
  const router = express.Router();

  // The tokens go out in cookies only; the body says just who is signed in.
  const startSession = (req, res, { accessToken, refreshToken }) => {
    cookie.set(req, res, refreshToken);
    employeeAccessCookie.set(req, res, accessToken);
    const { id, username } = employeeAuthUseCases.authenticate(accessToken);
    return { id, username };
  };

  router.post("/login", async (req, res) => {
    const session = await employeeAuthUseCases.login(req.body);
    // The new cookie replaces this browser's old one, so close the session that one held.
    const replaced = cookie.read(req);
    if (replaced) await employeeAuthUseCases.logout({ refreshToken: replaced });
    res.status(200).json({ message: "Login successful", user: startSession(req, res, session) });
  });

  router.post("/refresh", async (req, res) => {
    const session = await employeeAuthUseCases.refreshSession({ refreshToken: cookie.read(req) });
    res.status(200).json({ user: startSession(req, res, session) });
  });

  router.post("/logout", async (req, res) => {
    await employeeAuthUseCases.logout({ refreshToken: cookie.read(req) });
    cookie.clear(req, res);
    employeeAccessCookie.clear(req, res);
    res.status(204).end();
  });

  return router;
};

/** What the signed-in employee may see about themselves. Everything here needs an employee token. */
export const createEmployeePortalRouter = ({
  employeeAuthUseCases, // optional: without it the password route is not served
  employeeUseCases,
  leaveTypeUseCases,
  leaveBalanceUseCases,
  leaveRequestUseCases,
  notificationUseCases, // optional: without it the portal bell routes are not served
  borrowingUseCases,
  attendanceUseCases, // optional: without it the attendance routes are not served
  jobUseCases, // optional, with jobApplicationUseCases: without both the job routes are not served
  jobApplicationUseCases,
  ticketUseCases, // optional: without it the ticket routes are not served
  overtimeRequestUseCases, // optional: without it the overtime routes are not served
  manpowerRequisitionUseCases, // optional: without it the manpower requisition routes are not served
  requireEmployeeAuth,
}) => {
  const router = express.Router();
  router.use(requireEmployeeAuth);

  // An offboarded (or otherwise inactive) employee loses access at once, even while their token is still valid.
  if (employeeUseCases) {
    router.use(async (req, res, next) => {
      const employee = await employeeUseCases.getEmployee(req.user.id);
      if (employee.isActive === false) throw new InvalidTokenError("This account is no longer active");
      next();
    });
  }

  router.get("/me", async (req, res) => {
    const employee = await employeeUseCases.getEmployee(req.user.id);
    const { id, first_name, last_name, email, position, department } = employee;
    // A manager is anyone with active direct reports.
    const reports = await employeeUseCases.listDirectReports(id);
    res.status(200).json({
      _id: id,
      first_name,
      last_name,
      email,
      position,
      department,
      isManager: reports.some((report) => report.isActive !== false),
      hasManager: Boolean(employee.managerId),
      isManpowerApprover: manpowerRequisitionUseCases ? await manpowerRequisitionUseCases.isApprover(id) : false,
    });
  });

  const list = (items) => ({ count: items.length, data: items.map(toDto) });

  // The employee is the signed-in one, and must send their current password.
  if (employeeAuthUseCases) {
    // For the live-notification socket, which the cookies do not reach (see adminRoutes).
    router.get("/socket-ticket", (req, res) => {
      res.status(200).json({ ticket: employeeAuthUseCases.issueSocketTicket(req.user) });
    });

    router.post("/password", async (req, res) => {
      await employeeAuthUseCases.changePassword(req.user.id, req.body);
      res.status(204).end();
    });
  }

  // Leave. The employee is always the signed-in one: ids in the body or the URL never pick someone else.
  router.get("/leave-types", async (req, res) => {
    const types = await leaveTypeUseCases.listLeaveTypes();
    res.status(200).json(list(types.filter((type) => type.isActive !== false)));
  });

  router.get("/leave-balances", async (req, res) => {
    res.status(200).json(list(await leaveBalanceUseCases.listForEmployee(req.user.id)));
  });

  // The employee's own notifications, e.g. a report's leave request. Others' are reported as not found.
  if (notificationUseCases) {
    router.get("/notifications", async (req, res) => {
      const { items, total, page, pageSize, totalPages } = await notificationUseCases.listForEmployee(req.user.id, req.query);
      res.status(200).json({ count: total, data: items.map(toDto), page, pageSize, totalPages });
    });
    router.get("/notifications/unread-count", async (req, res) => {
      res.status(200).json({ count: await notificationUseCases.countUnreadForEmployee(req.user.id) });
    });
    router.post("/notifications/read-all", async (req, res) => {
      res.status(200).json({ updated: await notificationUseCases.markAllReadForEmployee(req.user.id) });
    });
    router.patch("/notifications/:id/read", async (req, res) => {
      res.status(200).json(toDto(await notificationUseCases.markReadForEmployee(req.params.id, req.user.id)));
    });
  }

  const myLeave = pageable(columns.myLeaveColumns, { order: columns.newestLeaveFirst });
  router.get("/leave-requests", myLeave, async (req, res) => {
    let requests = await leaveRequestUseCases.listForEmployeeWithDecisions(req.user.id);
    // A page is searched and sorted by the type's name, so it needs the name.
    if (req.query.page !== undefined) {
      const types = await leaveTypeUseCases.listLeaveTypes();
      const names = new Map(types.map((type) => [String(type.id), type.name]));
      requests = requests.map((request) => ({ ...request, leaveTypeName: names.get(String(request.leaveTypeId)) ?? "Leave" }));
    }
    res.status(200).json(list(requests));
  });

  router.post("/leave-requests", async (req, res) => {
    const { leaveTypeId, startDate, endDate, reason } = req.body ?? {};
    const request = await leaveRequestUseCases.fileLeave({
      employeeId: req.user.id,
      leaveTypeId,
      startDate,
      endDate,
      reason,
    });
    res.status(200).json(toDto(request));
  });

  router.post("/leave-requests/:id/cancel", async (req, res) => {
    res.status(200).json(toDto(await leaveRequestUseCases.cancelOwnLeave(req.params.id, req.user.id)));
  });

  // A manager's decisions on their reports' requests. The approver is always the signed-in employee, the
  // use cases refuse anyone else's report, and nothing here can change what an employee filed.
  const managerDecision = (action) => async (req, res) => {
    const request = await leaveRequestUseCases[action](req.params.id, {
      approverId: req.user.id,
      approverType: "manager",
      remarks: req.body?.remarks,
    });
    res.status(200).json(toDto(request));
  };
  const teamLeave = pageable(columns.teamLeaveColumns, { order: columns.pendingLeaveFirst });
  router.get("/team/leave-requests", teamLeave, async (req, res) => {
    res.status(200).json(list(await leaveRequestUseCases.listForManager(req.user.id)));
  });
  router.post("/team/leave-requests/:id/approve", managerDecision("approveLeave"));
  router.post("/team/leave-requests/:id/reject", managerDecision("rejectLeave"));

  // Overtime. Employees file, change and withdraw their own pending requests; managers decide their reports'.
  if (overtimeRequestUseCases) {
    const overtimeDto = ({ id, feedback = [], ...request }) => ({
      _id: id,
      ...request,
      feedback: feedback.map((entry) => ({ _id: entry.id, notes: entry.notes, dateCreated: entry.dateCreated })),
    });
    const overtimeList = (items) => ({ count: items.length, data: items.map(overtimeDto) });
    const filed = ({ dateOfRequest, requestDayOfOvertime, startOvertime, endOvertime, description } = {}) => ({
      dateOfRequest,
      requestDayOfOvertime,
      startOvertime,
      endOvertime,
      description,
    });

    router.get("/overtime-requests", pageable(columns.overtimeColumns), async (req, res) => {
      res.status(200).json(overtimeList(await overtimeRequestUseCases.listForEmployee(req.user.id)));
    });
    router.get("/overtime-requests/:id", async (req, res) => {
      res.status(200).json(overtimeDto(await overtimeRequestUseCases.get(req.params.id, req.user.id)));
    });
    router.post("/overtime-requests", async (req, res) => {
      const request = await overtimeRequestUseCases.create({ ...filed(req.body), employeeId: req.user.id });
      res.status(201).json(overtimeDto(request));
    });
    router.put("/overtime-requests/:id", async (req, res) => {
      res.status(200).json(overtimeDto(await overtimeRequestUseCases.update(req.params.id, req.user.id, filed(req.body))));
    });
    router.delete("/overtime-requests/:id", async (req, res) => {
      await overtimeRequestUseCases.remove(req.params.id, req.user.id);
      res.status(204).end();
    });

    const teamOvertime = pageable(columns.teamOvertimeColumns, { order: columns.pendingOvertimeFirst });
    router.get("/team/overtime-requests", teamOvertime, async (req, res) => {
      res.status(200).json(overtimeList(await overtimeRequestUseCases.listForManager(req.user.id)));
    });
    const overtimeDecision = (action) => async (req, res) => {
      const request = await overtimeRequestUseCases[action](req.params.id, { managerId: req.user.id, notes: req.body?.notes });
      res.status(200).json(overtimeDto(request));
    };
    router.post("/team/overtime-requests/:id/approve", overtimeDecision("approve"));
    router.post("/team/overtime-requests/:id/decline", overtimeDecision("decline"));
  }

  // Manpower requisitions. Managers submit and edit their own; HR, then upper management, approve or return
  // them. Who is asking or deciding is always the signed-in employee, and the use cases check they may.
  if (manpowerRequisitionUseCases) {
    const written = ({ jobTitle, description } = {}) => ({ jobTitle, description });

    router.get("/manpower-requisitions", pageable(columns.requisitionColumns), async (req, res) => {
      res.status(200).json(requisitionList(await manpowerRequisitionUseCases.listForRequester(req.user.id)));
    });
    router.post("/manpower-requisitions", async (req, res) => {
      res.status(201).json(requisitionDto(await manpowerRequisitionUseCases.create(req.user.id, written(req.body))));
    });
    router.put("/manpower-requisitions/:id", async (req, res) => {
      const form = await manpowerRequisitionUseCases.edit(req.params.id, req.user.id, written(req.body));
      res.status(200).json(requisitionDto(form));
    });

    const approvalPage = pageable(columns.requisitionColumns, { order: columns.decidableFirst });
    router.get("/manpower-approvals", approvalPage, async (req, res) => {
      res.status(200).json(requisitionList(await manpowerRequisitionUseCases.listForApprover(req.user.id)));
    });
    const requisitionDecision = (action) => async (req, res) => {
      const form = await manpowerRequisitionUseCases[action](req.params.id, req.user.id, { notes: req.body?.notes });
      res.status(200).json(requisitionDto(form));
    };
    router.post("/manpower-approvals/:id/approve", requisitionDecision("approve"));
    router.post("/manpower-approvals/:id/return", requisitionDecision("returnForRevision"));
  }

  // Equipment. Employees only see what they may borrow and what they hold, and only these fields:
  // never the cost, notes or who else holds what.
  const equipmentDto = ({ id, name, serialNumber, category, location, status, imageUrl }) => ({
    _id: id,
    name,
    serialNumber,
    category,
    location,
    status,
    imageUrl,
  });

  router.get("/equipment", async (req, res) => {
    const { available, borrowed } = await borrowingUseCases.listForEmployee(req.user.id);
    res.status(200).json({ available: available.map(equipmentDto), borrowed: borrowed.map(equipmentDto) });
  });

  router.get("/borrowings", async (req, res) => {
    res.status(200).json(list(await borrowingUseCases.listHistory(req.user.id)));
  });

  router.post("/equipment/:id/borrow", async (req, res) => {
    res.status(200).json(equipmentDto(await borrowingUseCases.borrow(req.user.id, req.params.id)));
  });

  router.post("/equipment/:id/return", async (req, res) => {
    res.status(200).json(equipmentDto(await borrowingUseCases.giveBack(req.user.id, req.params.id)));
  });

  // Attendance. The employee clocks themselves in and out; the id never comes from the request, and
  // the hourly rate (salary information) is never part of what they see.
  if (attendanceUseCases) {
    const attendanceDto = (record) =>
      record && {
        _id: record.id,
        date: record.date,
        timeIn: record.timeIn,
        lunchOut: record.lunchOut,
        lunchIn: record.lunchIn,
        timeOut: record.timeOut,
        hoursWorked: record.hoursWorked,
        lateMinutes: record.lateMinutes,
        isHoliday: record.isHoliday,
        overtimeHours: record.overtimeHours,
        nightHours: record.nightHours,
        nightDifferential: record.nightDifferential,
        lunchTime: record.lunchTime,
        overbreak: record.overbreak,
      };

    router.get("/attendance", pageable(columns.attendanceColumns, { listKey: "recent" }), async (req, res) => {
      const { today, recent } = await attendanceUseCases.myAttendance(req.user.id);
      res.status(200).json({ today: attendanceDto(today), recent: recent.map(attendanceDto) });
    });

    const clock = (path, action) =>
      router.post(`/attendance/${path}`, async (req, res) => {
        res.status(200).json(attendanceDto(await attendanceUseCases[action](req.user.id)));
      });
    clock("time-in", "timeIn");
    clock("lunch-out", "lunchOut");
    clock("lunch-in", "lunchIn");
    clock("time-out", "timeOut");
  }

  // Tickets to HR. Employees send them and see only their own. The sender is always the signed-in
  // employee, and the status is set by the server.
  if (ticketUseCases) {
    const ticketDto = ({ id, description, status, dateCreated, dateUpdated }) => ({
      _id: id,
      description,
      status,
      dateCreated,
      dateUpdated,
    });

    router.get("/tickets", pageable(columns.myTicketColumns), async (req, res) => {
      const tickets = await ticketUseCases.listForEmployee(req.user.id);
      res.status(200).json({ count: tickets.length, data: tickets.map(ticketDto) });
    });

    router.post("/tickets", async (req, res) => {
      const ticket = await ticketUseCases.submit(req.user.id, { description: req.body?.description });
      res.status(200).json(ticketDto(ticket));
    });
  }

  // Jobs. Employees see the open positions and only their own applications. The applicant is always
  // the signed-in employee, and the status and submission date are set by the server.
  if (jobUseCases && jobApplicationUseCases) {
    const jobDto = ({ id, jobTitle, jobDescription, status }) => ({ _id: id, jobTitle, jobDescription, status });

    router.get("/jobs", async (req, res) => {
      const jobs = await jobUseCases.listOpenJobs();
      res.status(200).json({ count: jobs.length, data: jobs.map(jobDto) });
    });

    router.get("/job-applications", async (req, res) => {
      res.status(200).json(list(await jobApplicationUseCases.listForEmployee(req.user.id)));
    });

    router.post("/job-applications", async (req, res) => {
      const { jobId, resumeLink } = req.body ?? {};
      res.status(200).json(toDto(await jobApplicationUseCases.apply(req.user.id, { jobId, resumeLink })));
    });
  }

  return router;
};
