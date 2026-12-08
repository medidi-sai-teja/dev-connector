import { Outlet } from "react-router-dom";
import NavBar from "./NavBar";
import api from "../utils/api";
import { useDispatch, useSelector } from "react-redux";
import { addUser } from "../utils/userSlice";
import { useEffect } from "react";
import { createSocketConnection } from "../utils/socket";
import {
  clearPresence,
  setOnlineUsers,
  updateUserPresence,
} from "../utils/presenceSlice";

const Body = () => {
  const dispatch = useDispatch();
  const userData = useSelector((store) => store.user);

  const fetchUser = async () => {
    if (userData) return;
    try {
      const res = await api.get("/profile/view");
      dispatch(addUser(res.data));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!userData) {
      dispatch(clearPresence());
      return undefined;
    }

    const socket = createSocketConnection();
    socket.on("presence:init", (onlineUsers) => {
      dispatch(setOnlineUsers(onlineUsers));
    });
    socket.on("presence:update", (presenceUpdate) => {
      dispatch(updateUserPresence(presenceUpdate));
    });

    return () => {
      socket.disconnect();
      dispatch(clearPresence());
    };
  }, [dispatch, userData?._id]);

  return (
    <div>
      <NavBar />
      <Outlet />
    </div>
  );
};
export default Body;
