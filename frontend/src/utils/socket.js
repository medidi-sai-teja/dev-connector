import io from "socket.io-client";
import { BASE_URL } from "./constants";

export const createSocketConnection = () => {
  return io(new URL(BASE_URL).origin, {
    auth: { token: localStorage.getItem("token") },
  });
};
