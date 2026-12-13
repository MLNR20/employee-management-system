import { apiClient } from "../http/apiClient";

/** Read-only figures for the dashboard. */
export class HttpDashboardRepository {
  constructor(client = apiClient) {
    this.client = client;
  }

  /** { date, total, active, inactive, present, absent } for today. */
  async getSummary() {
    const { data } = await this.client.get("/dashboard/summary");
    return data;
  }

  /**
   * { today, total, todayHoliday, day, period, history, holidays, milestones }: day is where everyone was on the latest
   * working day ({ date, present, late, onLeave, noRecord }). history has the same for each working day of
   * the period ("week" or "month"), or added up by month, dated "YYYY-MM", for "year".
   */
  async getOverview(period) {
    const { data } = await this.client.get("/dashboard/overview", { params: { period } });
    return data;
  }
}
