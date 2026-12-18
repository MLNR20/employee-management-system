import { Entity, baseProps } from "../Entity";

/**
 * A message for the navbar bell. `dateCreated` is when it was raised; `isRead` is true once it has been seen.
 * `requiredPermission` is the permission it was raised for (e.g. "tickets:view"), or null for every administrator.
 */
export class Notification extends Entity {
  constructor({ title, subtitle = "", body = "", isRead = false, requiredPermission = null, ...base } = {}) {
    super(base);
    this.title = title;
    this.subtitle = subtitle;
    this.body = body;
    this.isRead = isRead;
    this.requiredPermission = requiredPermission;
  }

  static fromApi(raw = {}) {
    return new Notification({
      ...baseProps(raw),
      title: raw.title,
      subtitle: raw.subtitle,
      body: raw.body,
      isRead: raw.isRead,
      requiredPermission: raw.requiredPermission ?? null,
    });
  }
}
