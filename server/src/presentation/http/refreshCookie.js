// The refresh token travels only in an HttpOnly cookie, which scripts in the page cannot read. SameSite
// "strict" keeps other sites from sending it; the web app reaches the API through its own address.

const options = (req) => ({ httpOnly: true, sameSite: "strict", secure: req.secure, path: "/" });

// The cookie lasts as long as the token in it.
const expiryOf = (token) => {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return exp ? new Date(exp * 1000) : undefined;
  } catch {
    return undefined;
  }
};

export const createRefreshCookie = (name) => ({
  read(req) {
    const pair = (req.headers.cookie ?? "")
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));
    return pair?.slice(name.length + 1);
  },
  set(req, res, token) {
    res.cookie(name, token, { ...options(req), expires: expiryOf(token) });
  },
  clear(req, res) {
    res.clearCookie(name, options(req));
  },
});

export const adminRefreshCookie = createRefreshCookie("ems_admin_refresh");
export const employeeRefreshCookie = createRefreshCookie("ems_employee_refresh");
