import { Link } from "react-router-dom";
import icon from "../pages/assets/icon.png";

/** The shell shared by the signed-out pages: the red side panel, the logo bar and the content area. */
export default function AuthLayout({ children }) {
  return (
    <div>
      <div className="flex auth-shell">
        <div className="side-login-panel p-8 text-white hidden sm:block"></div>
        <div className="auth-content flex-1 bg-white p-6 text-white">
          <header>
            <nav className="auth-nav bg-white w-full border-gray-200 text-gray-900 mb-8 py-4 px-6">
              <div className="flex flex-wrap justify-between items-left mx-auto max-w-full">
                <Link to="/login" className="flex items-center">
                  <img src={icon} className="mr-3 h-10 sm:h-9" alt="Gallium31 logo" />
                  <span className="auth-brand-name self-center text-xl object-cover font-semibold whitespace-nowrap text-gray-700">
                    Gallium31 Employee Management System
                  </span>
                </Link>
              </div>
            </nav>
          </header>

          <div className="login-section p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
