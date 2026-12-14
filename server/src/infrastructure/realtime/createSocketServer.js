import { Server } from "socket.io";
import { ADMIN_ROOM, employeeRoom, permissionRoom } from "./SocketIoNotificationPublisher.js";

/**
 * Attaches Socket.IO to the HTTP server. Only signed-in people may connect: the client sends its access token
 * in the handshake and it is checked the same way as an HTTP request's bearer token. An administrator's token
 * joins the shared administrator room and one per permission it carries; with `employeeAuthUseCases`, an employee's token (signed with the
 * employee secret) joins that employee's own room, so each person only receives what is addressed to them.
 *
 * @param {import("http").Server} httpServer
 * @param {{authUseCases: {authenticate: (token: string) => object}, employeeAuthUseCases?: {authenticate: (token: string) => object}, corsOrigins?: string[]}} options
 */
export const createSocketServer = (httpServer, { authUseCases, employeeAuthUseCases, corsOrigins = [] }) => {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigins.length > 0 ? corsOrigins : "*" },
  });

  const identify = (token) => {
    try {
      const user = authUseCases.authenticate(token);
      return { rooms: [ADMIN_ROOM, ...(user.permissions ?? []).map(permissionRoom)], user };
    } catch (adminError) {
      if (!employeeAuthUseCases) throw adminError;
      const user = employeeAuthUseCases.authenticate(token);
      return { rooms: [employeeRoom(user.id)], user };
    }
  };

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Token missing"));
      const { rooms, user } = identify(token);
      socket.data.user = user;
      socket.data.rooms = rooms;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => socket.join(socket.data.rooms));

  return io;
};
