import { Link, useLocation } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";

/** Shown for any address no route answers. The portal's addresses lead back to the portal. */
export default function NotFound() {
  const { pathname } = useLocation();
  const home = pathname.startsWith("/employee/") ? "/employee" : "/";

  return (
    <AuthLayout>
      <h1 className="text-3xl text-black font-bold">Page not found</h1>
      <p className="text-base font-normal text-gray-500 mt-4 lg:text-xl">
        There is nothing at this address. It may have been typed wrong or moved.
      </p>
      <Link
        to={home}
        className="inline-block text-white mt-8 bg-red-700 hover:bg-red-800 px-5 py-3 focus:ring-4 font-medium rounded-lg text-base focus:outline-none"
      >
        Go to the start page
      </Link>
    </AuthLayout>
  );
}
