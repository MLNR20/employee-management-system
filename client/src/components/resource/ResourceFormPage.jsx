import { useNavigate, useParams } from "react-router-dom";
import PageLayout from "../PageLayout";
import ResourceForm from "./ResourceForm";

/**
 * Add/edit page for any resource config (see src/resources). The same page serves both: with an :id
 * in the route it loads and updates, otherwise it creates.
 */
export default function ResourceFormPage({ resource }) {
  const { title, singular, basePath } = resource;
  const { id } = useParams();
  const navigate = useNavigate();
  const backToList = () => navigate(basePath);
  const heading = `${id ? "Edit" : "Add"} ${singular}`;

  return (
    <PageLayout title={heading} crumbs={[{ label: title, to: basePath }, { label: heading }]}>
      <ResourceForm resource={resource} id={id} onDone={backToList} onCancel={backToList} />
    </PageLayout>
  );
}
