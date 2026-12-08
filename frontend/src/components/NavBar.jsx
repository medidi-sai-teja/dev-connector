import api from "../utils/api";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { removeUser } from "../utils/userSlice";
import { useEffect } from "react";
import {
  clearLatestNotification,
} from "../utils/messageNotificationSlice";

const NavBar = () => {
  const user = useSelector((store) => store.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const messageNotifications = useSelector((store) => store.messageNotifications);
  const unreadConversations = Object.values(messageNotifications.byUser);
  const totalUnreadMessages = unreadConversations.reduce(
    (total, conversation) => total + conversation.count,
    0
  );

  useEffect(() => {
    if (!messageNotifications.latest) return undefined;
    const timer = setTimeout(() => dispatch(clearLatestNotification()), 5000);
    return () => clearTimeout(timer);
  }, [dispatch, messageNotifications.latest]);

  const handleLogout = async () => {
    try {
      await api.post("/logout", {});
    } catch (err) {
      console.log("Logout error:", err);
    } finally {
      // Navigate first to exit protected routes, then clear user state
      navigate("/home", { replace: true });
      setTimeout(() => {
        dispatch(removeUser());
      }, 100);
      localStorage.removeItem("token");
    }
  };

  return (
    <div className="navbar bg-base-300">
      <div className="flex-1">
        <Link
          to="/"
          className="btn btn-ghost text-xl bg-gradient-to-r from-gray-600 via-blue-500 to-cyan-400 bg-clip-text text-transparent font-bold flex items-center gap-2"
        >
          <img
            src="/devConnector Logo.png"
            alt="DevConnector Logo"
            className="h-8 w-18"
          />
          DevConnector
        </Link>
      </div>
      {user && (
        <div className="flex-none gap-2">
          <Link
            to="/connections"
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-base-content/10 bg-base-100/70 text-base-content transition-colors hover:border-primary/40 hover:bg-base-100 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label={
              totalUnreadMessages > 0
                ? `Messages, ${totalUnreadMessages} unread`
                : "Messages"
            }
            title="Messages"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-6 w-6"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 8h10M7 12h6m-9 8 1.8-4.8A8 8 0 1 1 20 17H9.5L4 20Z"
              />
            </svg>
            {totalUnreadMessages > 0 && (
              <span
                className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 translate-x-0.5 -translate-y-0.5 place-items-center rounded-full border-[2px] border-base-300 bg-error px-1 text-[11px] font-bold leading-none text-error-content shadow-sm"
                aria-hidden="true"
              >
                {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
              </span>
            )}
          </Link>
          <div className="form-control">👋 Welcome, {user.name}</div>
          <div className="dropdown dropdown-end mx-5 flex">
            <div
              tabIndex={0}
              role="button"
              className="btn btn-ghost btn-circle avatar"
            >
              <div className="w-10 rounded-full">
                <img alt="user photo" src={user.profilePictureURL} />
              </div>
            </div>
            <ul
              tabIndex={0}
              className="menu menu-sm dropdown-content bg-base-100 rounded-box z-[1] mt-3 w-52 p-2 shadow"
            >
              <li>
                <Link to="/profile" className="justify-between">
                  Profile
                </Link>
              </li>
              <li>
                <Link to="/connections" className="flex items-center justify-between">
                  Connections
                  {totalUnreadMessages > 0 && (
                    <span className="badge badge-primary badge-sm">
                      {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                    </span>
                  )}
                </Link>
              </li>

              <li>
                <Link to="/requests">Requests</Link>
              </li>
              <li>
                <Link to="/feed">Feed</Link>
              </li>
              {/* <li>
                <Link to="/premium">Premium</Link>
              </li> */}
              <li>
                <a onClick={handleLogout}>Logout</a>
              </li>
            </ul>
          </div>
        </div>
      )}
      {!user &&
        (location.pathname === "/home" || location.pathname === "/") && (
          <div className="flex-none gap-2">
            <Link to="/login" className="btn btn-outline btn-sm border-primary text-primary px-4 flex items-center gap-2 transform transition duration-300 ease-in-out hover:scale-105 hover:brightness-110">
              Login
            </Link>
          </div>
        )}
      {user &&
        messageNotifications.latest &&
        location.pathname !== `/chat/${messageNotifications.latest.userId}` && (
        <div
          className="fixed right-4 top-20 z-50 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-base-300 bg-base-100 p-4 text-left shadow-2xl"
          role="status"
        >
          <Link
            to={`/chat/${messageNotifications.latest.userId}`}
            state={{ user: messageNotifications.byUser[messageNotifications.latest.userId]?.user }}
            onClick={() => dispatch(clearLatestNotification())}
            className="flex min-w-0 flex-1 items-start gap-3"
          >
            {messageNotifications.latest.userPicture ? (
              <img
                src={messageNotifications.latest.userPicture}
                alt=""
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
                {messageNotifications.latest.userName?.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{messageNotifications.latest.userName} sent a message</span>
              <span className="mt-1 block truncate text-sm opacity-70">{messageNotifications.latest.text}</span>
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-xs btn-square"
            aria-label="Dismiss message notification"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              dispatch(clearLatestNotification());
            }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};
export default NavBar;
