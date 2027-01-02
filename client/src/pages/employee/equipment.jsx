import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import PortalLayout from "../../components/employee/PortalLayout";
import SidebarIcon from "../../components/SidebarIcon";
import { employeePortal } from "../../container";

const messageOf = (error) => error?.response?.data?.message ?? "Something went wrong. Please try again.";

/** The item's picture, or a box icon when it has none or the picture does not load. */
function EquipmentPicture({ url }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return (
      <span className="equipment-picture equipment-picture-empty" aria-hidden="true">
        <SidebarIcon name="box" />
      </span>
    );
  }
  // Decoration only: the item's name is written right under it.
  return <img className="equipment-picture" src={url} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

function EquipmentCard({ item, action, label, busy, buttonClass }) {
  return (
    <li className="equipment-card">
      <EquipmentPicture key={item.imageUrl} url={item.imageUrl} />
      <div className="equipment-card-body">
        <p className="leave-item-title">{item.name}</p>
        <p className="leave-item-meta">
          {[item.category, item.serialNumber, item.location].filter(Boolean).join(" · ")}
        </p>
      </div>
      <button type="button" className={buttonClass} onClick={() => action(item._id)} disabled={busy} aria-label={`${label} ${item.name} (${item.serialNumber})`}>
        {label}
      </button>
    </li>
  );
}

/**
 * Company equipment as cards. "Available" lists what can be borrowed; an item someone else is borrowing
 * is not listed at all. "Borrowed by me" holds what this employee has, to give back. The search box and
 * the category narrow whichever is showing.
 */
export default function EmployeeEquipment() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [view, setView] = useState("available");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const equipment = useQuery({ queryKey: ["employee-portal", "equipment"], queryFn: employeePortal.getEquipment });
  const available = equipment.data?.available ?? [];
  const borrowed = equipment.data?.borrowed ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["employee-portal", "equipment"] });

  const borrow = useMutation({
    mutationFn: employeePortal.borrowEquipment,
    onSuccess: (item) => enqueueSnackbar(`You borrowed ${item.name}.`, { variant: "success" }),
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
    onSettled: refresh, // also after a failure: someone else may have just taken the item
  });

  const giveBack = useMutation({
    mutationFn: employeePortal.returnEquipment,
    onSuccess: (item) => enqueueSnackbar(`You returned ${item.name}.`, { variant: "success" }),
    onError: (error) => enqueueSnackbar(messageOf(error), { variant: "error" }),
    onSettled: refresh,
  });

  const mine = view === "borrowed";
  const items = mine ? borrowed : available;
  // From both lists, so the chosen category stays in the box when its last item is borrowed.
  const categories = [...new Set([...available, ...borrowed].map((item) => item.category).filter(Boolean))].sort();
  const needle = search.trim().toLowerCase();
  const shown = items.filter(
    (item) =>
      (!category || item.category === category) &&
      (!needle || [item.name, item.category, item.serialNumber, item.location].join(" ").toLowerCase().includes(needle))
  );

  const emptyText = () => {
    if (equipment.isLoading) return "Loading…";
    if (equipment.error) return "Something went wrong loading the equipment.";
    if (items.length) return "No equipment matches your search.";
    return mine ? "You have not borrowed anything." : "Nothing is available right now.";
  };

  const tab = (value, label, count) => (
    <button type="button" className="equipment-tab" aria-pressed={view === value} onClick={() => setView(value)}>
      {label} <span className="equipment-count">{count}</span>
    </button>
  );

  return (
    <PortalLayout crumbs={[{ label: "Equipment" }]}>
      <section className="portal-panel" aria-labelledby="equipment-heading">
        <h1 id="equipment-heading" className="portal-panel-title">
          Borrow equipment
        </h1>

        <div className="equipment-bar">
          <div className="equipment-filters">
            <input
              type="search"
              aria-label="Search equipment"
              placeholder="Search equipment"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="equipment-tabs">
            {tab("available", "Available", available.length)}
            {tab("borrowed", "Borrowed by me", borrowed.length)}
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="portal-empty">{emptyText()}</p>
        ) : (
          <ul className="equipment-grid">
            {shown.map((item) =>
              mine ? (
                <EquipmentCard key={item._id} item={item} action={giveBack.mutate} label="Return" busy={giveBack.isPending} buttonClass="leave-cancel" />
              ) : (
                <EquipmentCard key={item._id} item={item} action={borrow.mutate} label="Borrow" busy={borrow.isPending} buttonClass="leave-submit" />
              )
            )}
          </ul>
        )}
      </section>
    </PortalLayout>
  );
}
