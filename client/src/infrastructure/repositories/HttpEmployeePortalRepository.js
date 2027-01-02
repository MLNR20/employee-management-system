import axios from "axios";
import { API_BASE_URL } from "../config/env";
import { employeeTokenStorage } from "../storage/employeeTokenStorage";
import { InvalidCredentialsError } from "../../domain/errors";
import { Notification } from "../../domain/notification/Notification";
import { attachSession } from "../http/session";
import { getTablePage } from "../http/getTablePage";

const client = axios.create({ baseURL: API_BASE_URL, withCredentials: true });
// For signing in, renewing and signing out: no interceptors.
const publicClient = axios.create({ baseURL: API_BASE_URL, withCredentials: true });

let onSessionExpired = () => {};

/** The auth context registers here so it learns when the server turns the employee's token down. */
export function setEmployeeSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

attachSession(client, {
  store: employeeTokenStorage,
  publicClient,
  refreshPath: "/employee-auth/refresh",
  onExpired: () => onSessionExpired(),
});

/** For the live-notification socket, which the cookies do not reach. */
export const getEmployeeSocketTicket = async () => (await client.get("/employee-portal/socket-ticket")).data.ticket;

/** Sign-in and the signed-in employee's own details. */
export class HttpEmployeePortalRepository {
  /** One page of a portal list, e.g. "tickets", for a table: { items, total }. */
  getPage(list, params, options) {
    return getTablePage(client, `/employee-portal/${list}`, params, options);
  }

  async login({ email, password }) {
    try {
      const { data } = await publicClient.post("/employee-auth/login", { email, password });
      employeeTokenStorage.signIn(data.user);
    } catch (error) {
      if (error.response?.status === 400) throw new InvalidCredentialsError("Incorrect email or password.");
      throw error;
    }
  }

  /** Clears the session here at once, then revokes it on the server (best effort). */
  async logout() {
    employeeTokenStorage.clear();
    try {
      await publicClient.post("/employee-auth/logout");
    } catch (error) {
      // Signed out here regardless of what the server says.
    }
  }

  getSessionUserId() {
    return employeeTokenStorage.getUserId();
  }

  onSessionChange(listener) {
    return employeeTokenStorage.subscribe(listener);
  }

  async changePassword({ currentPassword, newPassword }) {
    const { email } = await this.getMe();
    await client.post("/employee-portal/password", { currentPassword, newPassword });
    // The change revoked the session on the server: start a new one so this browser stays signed in.
    try {
      await this.login({ email, password: newPassword });
    } catch (error) {
      // The password did change. The session ends when its access token runs out.
    }
  }

  /** { _id, first_name, last_name, email, position, department } */
  async getMe() {
    const { data } = await client.get("/employee-portal/me");
    return data;
  }

  /**
   * { today, recent }: today's record (null before timing in) and the latest records, newest first.
   * A record is { _id, date, timeIn, lunchOut, lunchIn, timeOut, hoursWorked, lateMinutes }.
   */
  async getAttendance() {
    const { data } = await client.get("/employee-portal/attendance");
    return data;
  }

  /** @param {"time-in" | "lunch-out" | "lunch-in" | "time-out"} step */
  async clock(step) {
    const { data } = await client.post(`/employee-portal/attendance/${step}`);
    return data;
  }

  /** Leave types an employee can apply for: [{ _id, name, isPaid }] */
  async getLeaveTypes() {
    const { data } = await client.get("/employee-portal/leave-types");
    return data.data;
  }

  /** The employee's own balances: [{ _id, leaveTypeId, maxLeaves, availableLeaves }] */
  async getLeaveBalances() {
    const { data } = await client.get("/employee-portal/leave-balances");
    return data.data;
  }

  /**
   * The employee's own leave: [{ _id, leaveTypeId, startDate, endDate, days, reason, status, decision }].
   * `decision` is null until an administrator decides, then { decision, decidedBy, decidedAt, remarks }.
   */
  async getLeaveRequests() {
    const { data } = await client.get("/employee-portal/leave-requests");
    return data.data;
  }

  /** Files leave for the signed-in employee. Dates are "YYYY-MM-DD". */
  async applyForLeave({ leaveTypeId, startDate, endDate, reason }) {
    const { data } = await client.post("/employee-portal/leave-requests", { leaveTypeId, startDate, endDate, reason });
    return data;
  }

  async cancelLeave(id) {
    const { data } = await client.post(`/employee-portal/leave-requests/${id}/cancel`);
    return data;
  }

  // Overtime. A request is { _id, requestDayOfOvertime, dateOfRequest, startOvertime, endOvertime,
  // description, isApproved: "Pending" | "Approved" | "Declined", feedback: [{ notes }] }.
  async getOvertimeRequests() {
    const { data } = await client.get("/employee-portal/overtime-requests");
    return data.data;
  }

  async fileOvertime(request) {
    const { data } = await client.post("/employee-portal/overtime-requests", request);
    return data;
  }

  async updateOvertime(id, request) {
    const { data } = await client.put(`/employee-portal/overtime-requests/${id}`, request);
    return data;
  }

  async cancelOvertime(id) {
    await client.delete(`/employee-portal/overtime-requests/${id}`);
  }

  // A manager's direct reports' requests, and the decisions on them.
  async getTeamLeaveRequests() {
    const { data } = await client.get("/employee-portal/team/leave-requests");
    return data.data;
  }

  /** @param {"approve" | "reject"} decision */
  async decideTeamLeave(id, decision, remarks) {
    const { data } = await client.post(`/employee-portal/team/leave-requests/${id}/${decision}`, { remarks });
    return data;
  }

  async getTeamOvertimeRequests() {
    const { data } = await client.get("/employee-portal/team/overtime-requests");
    return data.data;
  }

  /** @param {"approve" | "decline"} decision */
  async decideTeamOvertime(id, decision, notes) {
    const { data } = await client.post(`/employee-portal/team/overtime-requests/${id}/${decision}`, { notes });
    return data;
  }

  // Manpower requisitions. One is { _id, jobTitle, description, status, requestedByName, departmentName,
  // steps: [...], history: [{ status, notes, dateCreated }] }.
  async getManpowerRequisitions() {
    const { data } = await client.get("/employee-portal/manpower-requisitions");
    return data.data;
  }

  async submitManpowerRequisition({ jobTitle, description }) {
    const { data } = await client.post("/employee-portal/manpower-requisitions", { jobTitle, description });
    return data;
  }

  async updateManpowerRequisition(id, { jobTitle, description }) {
    const { data } = await client.put(`/employee-portal/manpower-requisitions/${id}`, { jobTitle, description });
    return data;
  }

  /** For HR and upper management: each has `canDecide` while it waits for them. */
  async getManpowerApprovals() {
    const { data } = await client.get("/employee-portal/manpower-approvals");
    return data.data;
  }

  /** @param {"approve" | "return"} decision */
  async decideManpowerRequisition(id, decision, notes) {
    const { data } = await client.post(`/employee-portal/manpower-approvals/${id}/${decision}`, { notes });
    return data;
  }

  /** The signed-in employee's own notifications (e.g. a report's leave request), newest first. */
  async getNotifications({ page = 1, pageSize = 20 } = {}) {
    const { data } = await client.get("/employee-portal/notifications", { params: { page, pageSize } });
    return { items: data.data.map(Notification.fromApi), total: data.count };
  }

  async getNotificationCount() {
    const { data } = await client.get("/employee-portal/notifications/unread-count");
    return data.count;
  }

  async markNotificationRead(id) {
    const { data } = await client.patch(`/employee-portal/notifications/${id}/read`);
    return Notification.fromApi(data);
  }

  async markAllNotificationsRead() {
    await client.post("/employee-portal/notifications/read-all");
  }

  /** The tickets this employee sent to HR, newest first: [{ _id, description, status, dateCreated }] */
  async getTickets() {
    const { data } = await client.get("/employee-portal/tickets");
    return data.data;
  }

  async submitTicket({ description }) {
    const { data } = await client.post("/employee-portal/tickets", { description });
    return data;
  }

  /** { available: [...], borrowed: [...] }: what can be borrowed, and what this employee holds. */
  async getEquipment() {
    const { data } = await client.get("/employee-portal/equipment");
    return data;
  }

  async borrowEquipment(id) {
    const { data } = await client.post(`/employee-portal/equipment/${id}/borrow`);
    return data;
  }

  async returnEquipment(id) {
    const { data } = await client.post(`/employee-portal/equipment/${id}/return`);
    return data;
  }
}
