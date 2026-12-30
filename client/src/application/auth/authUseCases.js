// Auth use cases. Each takes the repository contract, never a concrete implementation.
export const createAuthUseCases = (authRepository) => ({
  login: (credentials) => authRepository.login(credentials),
  logout: () => authRepository.logout(),
  ensureAdministratorsExist: () => authRepository.ensureAdministratorsExist(),
  getCurrentAdministrator: () => authRepository.getCurrentAdministrator(),
  getSessionUserId: () => authRepository.getSessionUserId(),
  onSessionChange: (listener) => authRepository.onSessionChange(listener),
});
