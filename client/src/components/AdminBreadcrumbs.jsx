import Breadcrumbs from "./Breadcrumbs";
import { useAccess } from "../hooks/useEntities";

/** Breadcrumbs for an administrator's page: `items` (see Breadcrumbs) under the Dashboard. */
export default function AdminBreadcrumbs({ items = [] }) {
  const { can } = useAccess();
  // Without the permission the Dashboard only says "No access", so it is named but not linked.
  const home = { label: "Dashboard", to: can("dashboard:view") ? "/dashboard" : undefined };

  return <Breadcrumbs items={[home, ...items]} />;
}
