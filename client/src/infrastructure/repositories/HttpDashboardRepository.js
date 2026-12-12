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
   * { today, total, todayHoliday, day, history, holidays }: history is where everyone was on each of the
   * last ten working days ({ date, present, late, onLeave, noRecord }), and day is the latest of them.
   */
  async getOverview() {
    const { data } = await this.client.get("/dashboard/overview");
    return data;
  }
}
