import express from "express";
import { toDto } from "./crudRouter.js";
import { InvalidTokenError } from "../../../domain/errors.js";

/** POST /employee-auth/login: email and portal password in, an employee access token out. */
export const createEmployeeAuthRouter = ({ employeeAuthUseCases }) => {
  const router = express.Router();

  router.post("/login", async (req, res) => {
    const { accessToken } = await employeeAuthUseCases.login(req.body);
    res.status(200).json({ message: "Login successful", token: accessToken });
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
    res.status(200).json({ _id: id, first_name, last_name, email, position, department });
  });

  const list = (items) => ({ count: items.length, data: items.map(toDto) });

  // The employee is the signed-in one, and must send their current password.
  if (employeeAuthUseCases) {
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

  router.get("/leave-requests", async (req, res) => {
    res.status(200).json(list(await leaveRequestUseCases.listForEmployeeWithDecisions(req.user.id)));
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

    router.get("/attendance", async (req, res) => {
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

    router.get("/tickets", async (req, res) => {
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
