import { useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Swal from "sweetalert2";
import PageLayout from "../../components/PageLayout";
import PlusIcon from "../../components/PlusIcon";
import FormBuilder from "../../components/form/FormBuilder";
import DataTable from "../../components/datatable/DataTable";
import ResourceTabs from "../../components/resource/ResourceTabs";
import { accessGroup } from "../../resources";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { administratorsPage } from "../../infrastructure/repositories/tablePages";
import { useAuth } from "../../context/AuthContext";
import { accountUseCases } from "../../container";
import { PASSWORD_MAX, PASSWORD_MIN, passwordError } from "../../domain/auth/passwordRules";

const fields = [
  { name: "first_name", label: "First name", type: "text", required: true },
  { name: "last_name", label: "Last name", type: "text", required: true },
  { name: "username", label: "Username", type: "text", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  {
    name: "password",
    label: "Temporary password",
    type: "password",
    required: true,
    hint: `${PASSWORD_MIN} to ${PASSWORD_MAX} characters. Ask them to change it after signing in.`,
    validate: passwordError,
  },
];

const showError = (title) => (error) =>
  Swal.fire(title, error.response?.data?.message ?? "Something went wrong.", "error");

/** Administrator accounts: add one, or set a new password for someone who forgot theirs. */
export default function Administrators() {
  const { table, tableProps } = useTablePage(["administrators"], administratorsPage);
  const { error } = tableProps;
  const { administrator: me } = useAuth();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const add = async (account) => {
    setSaving(true);
    try {
      await accountUseCases.register(account);
      await queryClient.invalidateQueries({ queryKey: ["administrators"] });
      setAdding(false);
      Swal.fire("Administrator added", "Give them a role under Role Assignments so they can use the system.", "success");
    } catch (failure) {
      showError("Could not add the administrator")(failure);
    } finally {
      setSaving(false);
    }
  };

  const reset = async (account) => {
    const { isConfirmed, value } = await Swal.fire({
      title: `New password for ${account.fullName}`,
      input: "password",
      inputLabel: "Give it to them privately. Their open sessions end.",
      inputValidator: passwordError,
      showCancelButton: true,
      confirmButtonText: "Reset password",
    });
    if (!isConfirmed) return;
    accountUseCases
      .resetPassword(account.id, value)
      .then(() => Swal.fire("Password reset", "", "success"))
      .catch(showError("Could not reset the password"));
  };

  const columns = [
    {
      key: "fullName",
      header: "Name",
      render: (account) => <span className="font-medium text-gray-900">{account.fullName}</span>,
    },
    { key: "username", header: "Username" },
    { key: "email", header: "Email" },
    {
      key: "actions",
      header: "Actions",
      render: (account) =>
        account.id === me?.id ? (
          <Link to="/profile" className="text-blue-700 font-medium hover:underline">
            Change my password
          </Link>
        ) : (
          <button type="button" className="text-blue-700 font-medium hover:underline" onClick={() => reset(account)}>
            Reset password
          </button>
        ),
    },
  ];

  return (
    <PageLayout
      bare
      title={accessGroup.title}
      crumbs={
        adding
          ? [{ label: "Administrators", onClick: () => setAdding(false) }, { label: "Add Administrator" }]
          : [{ label: "Administrators" }]
      }
      actions={
        !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-2 text-white bg-blue-700 hover:bg-blue-800 font-medium rounded-lg text-sm px-5 py-2.5"
          >
            <PlusIcon />
            Add Administrator
          </button>
        )
      }
    >
      <ResourceTabs group={accessGroup} />

      {adding && (
        <section className="mb-6">
          <FormBuilder fields={fields} onSubmit={add} isSubmitting={saving} onCancel={() => setAdding(false)} />
        </section>
      )}

      {error ? (
        <p className="text-red-600">{error.response?.data?.message ?? "Could not load the administrators."}</p>
      ) : (
        <DataTable
          columns={serverColumns(columns)}
          {...tableProps}
          emptyMessage={table.search ? "No administrators match your search." : "No administrators found."}
        />
      )}
    </PageLayout>
  );
}
