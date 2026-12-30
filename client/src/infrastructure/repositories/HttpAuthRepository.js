import { AuthRepository } from "../../domain/auth/AuthRepository";
import { createAdministrator } from "../../domain/auth/Administrator";
import { InvalidCredentialsError } from "../../domain/errors";
import { apiClient, publicClient } from "../http/apiClient";
import { tokenStorage } from "../storage/tokenStorage";

export class HttpAuthRepository extends AuthRepository {
  async login({ username, password }) {
    try {
      const { data } = await publicClient.post("/admin/login", {
        username,
        password,
      });
      tokenStorage.setAccessToken(data.token);
    } catch (error) {
      if (error.response?.status === 400) throw new InvalidCredentialsError();
      throw error;
    }
  }

  async logout() {
    // Cleared first, so other tabs sign out at once even while the server is slow to answer.
    tokenStorage.clear();
    try {
      await publicClient.post("/admin/logout"); // revokes the session and removes the cookie
    } catch (error) {
      // The local session is cleared regardless of what the server says.
    }
  }

  async ensureAdministratorsExist() {
    await publicClient.get("/admin/");
  }

  async getCurrentAdministrator() {
    const { data } = await apiClient.get("/employees/protected");
    return createAdministrator(data.user);
  }

  getSessionUserId() {
    return tokenStorage.getUserId();
  }

  onSessionChange(listener) {
    return tokenStorage.subscribe(listener);
  }
}
