import { Outlet, useLocation } from "react-router-dom";
import NavBar from "./NavBar";
import api from "../utils/api";
import { useDispatch, useSelector } from "react-redux";
import { addUser } from "../utils/userSlice";
import { useEffect, useRef } from "react";
import { createSocketConnection } from "../utils/socket";
import {
  clearPresence,
  setOnlineUsers,
  updateUserPresence,
} from "../utils/presenceSlice";
import {
  clearConversationNotifications,
  clearMessageNotifications,
  receiveMessageNotification,
  setUnreadConversations,
} from "../utils/messageNotificationSlice";

const Body = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const currentPathRef = useRef(location.pathname);
  currentPathRef.current = location.pathname;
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
      dispatch(clearMessageNotifications());
      return undefined;
    }

    const socket = createSocketConnection();
    socket.on("connect", () => {
      api
        .get("/chat/notifications")
        .then((response) => {
          dispatch(setUnreadConversations(response.data.conversations));
          const activeChat = currentPathRef.current.match(/^\/chat\/([a-f\d]{24})$/i);
          if (!activeChat) return undefined;
          return api
            .patch(`/chat/${activeChat[1]}/read`)
            .then(() => dispatch(clearConversationNotifications(activeChat[1])));
        })
        .catch((error) => console.error("Unable to refresh message notifications:", error));
    });

    socket.on("presence:init", (onlineUsers) => {
      dispatch(setOnlineUsers(onlineUsers));
    });
    socket.on("presence:update", (presenceUpdate) => {
      dispatch(updateUserPresence(presenceUpdate));
    });
    socket.on("chat:notification", (notification) => {
      if (currentPathRef.current === `/chat/${notification.userId}`) return;
      dispatch(receiveMessageNotification(notification));
    });
    socket.on("chat:read", ({ userId }) => {
      dispatch(clearConversationNotifications(userId));
    });

    return () => {
      socket.disconnect();
      dispatch(clearPresence());
      dispatch(clearMessageNotifications());
    };
  }, [dispatch, userData?._id]);

  return (
    <div className="min-h-screen">
      <NavBar />
      <main className={userData ? "min-h-screen pt-28 md:ml-60 md:pt-0" : "min-h-screen"}>
        <Outlet />
      </main>
    </div>
  );
};
export default Body;
