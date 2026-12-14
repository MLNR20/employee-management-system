import { Repository } from "./Repository.js";

/** @extends {Repository<import("../notification/Notification").Notification>} */
export class NotificationRepository extends Repository {
  /** One employee's notifications, newest first. @returns {Promise<{items: Array, total: number}>} */
  async findPageForEmployee(employeeId, { page, pageSize }) {
    throw new Error("NotificationRepository.findPageForEmployee not implemented");
  }

  /** @returns {Promise<number>} how many of the employee's notifications are unread */
  async countUnreadForEmployee(employeeId) {
    throw new Error("NotificationRepository.countUnreadForEmployee not implemented");
  }

  /** Marks one of the employee's own notifications read. @returns the notification, or null if it is not theirs */
  async markReadForEmployee(id, employeeId) {
    throw new Error("NotificationRepository.markReadForEmployee not implemented");
  }

  /** @returns {Promise<number>} how many of the employee's notifications were marked read */
  async markAllReadForEmployee(employeeId) {
    throw new Error("NotificationRepository.markAllReadForEmployee not implemented");
  }

  // The administrator bell. Each call sees only the notifications for every administrator and those
  // needing one of `permissions`.

  /** @returns {Promise<{items: Array, total: number}>} */
  async findPageForAdministrator(permissions, { page, pageSize }) {
    throw new Error("NotificationRepository.findPageForAdministrator not implemented");
  }

  /** @returns {Promise<number>} how many notifications are still unread */
  async countUnread(permissions) {
    throw new Error("NotificationRepository.countUnread not implemented");
  }

  /** @returns the notification, now read, or null if there is none they may see */
  async markReadForAdministrator(id, permissions) {
    throw new Error("NotificationRepository.markReadForAdministrator not implemented");
  }

  /** @returns {Promise<number>} how many notifications were marked read */
  async markAllRead(permissions) {
    throw new Error("NotificationRepository.markAllRead not implemented");
  }
}
