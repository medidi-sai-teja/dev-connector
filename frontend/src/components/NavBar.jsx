import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../utils/api";
import { removeUser } from "../utils/userSlice";
import { clearLatestNotification } from "../utils/messageNotificationSlice";

const navigationItems = [
  {
    label: "Feed",
    path: "/feed",
    icon: "M3 4h8v7H3zM13 4h8v4h-8zM13 10h8v10h-8zM3 13h8v7H3z",
  },
  {
    label: "Connections",
    path: "/connections",
    icon: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2h1a4 4 0 0 1 4 4v2",
  },
  {
    label: "Messages",
    path: "/chat",
    icon: "M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z",
  },
  {
    label: "Requests",
    path: "/requests",
    icon: "M20 7 10 17l-5-5m15-5V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  },
  {
    label: "Profile",
    path: "/profile",
    icon: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  },
];

const NavBar = () => {
  const user = useSelector((store) => store.user);
  const messageNotifications = useSelector((store) => store.messageNotifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const totalUnreadMessages = Object.values(messageNotifications.byUser).reduce(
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
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      navigate("/home", { replace: true });
      setTimeout(() => dispatch(removeUser()), 100);
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
    }
  };

  const isActive = (path) => location.pathname === path;
  const navLinkClass = (active) =>
    `group flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm transition-colors md:w-full ${
      active
        ? "bg-base-100 font-semibold text-primary"
        : "text-base-content/75 hover:bg-base-100/70 hover:text-base-content"
    }`;

  return (
    <>
      <aside className="fixed inset-x-0 top-0 z-40 border-b border-base-content/10 bg-base-300 md:inset-y-0 md:right-auto md:w-60 md:border-b-0 md:border-r">
        <div className="flex flex-col gap-2 px-3 py-2 md:h-full md:gap-8 md:px-4 md:py-7">
          <div className="flex items-center justify-between md:justify-start">
            <Link to="/" className="flex min-w-0 items-center gap-2 px-1 py-1 md:px-2 md:py-2">
              <img
                src="/devConnector Logo.png"
                alt=""
                className="h-9 w-12 shrink-0 object-contain"
              />
              <span className="truncate text-lg font-bold text-primary">DevConnector</span>
            </Link>
            {user && (
              <div className="flex items-center gap-2 md:hidden">
                <span className="max-w-28 truncate text-xs opacity-70">{user.name}</span>
                <Link
                  to="/profile"
                  aria-label="Your profile"
                  className="avatar h-9 w-9 shrink-0 rounded-full ring-1 ring-base-content/15"
                >
                  <img src={user.profilePictureURL} alt="" className="rounded-full object-cover" />
                </Link>
              </div>
            )}
          </div>

          {user ? (
            <>
              <nav
                aria-label="Main navigation"
                className="flex items-center gap-1 overflow-x-auto pb-1 md:flex-1 md:flex-col md:items-stretch md:gap-2 md:overflow-visible md:pb-0"
              >
                {navigationItems.map(({ label, path, icon }) => (
                  <Link
                    key={label}
                    to={path}
                    className={navLinkClass(
                      label === "Messages"
                        ? location.pathname === "/chat" || location.pathname.startsWith("/chat/")
                        : isActive(path)
                    )}
                    aria-current={
                      (label === "Messages"
                        ? location.pathname === "/chat" || location.pathname.startsWith("/chat/")
                        : isActive(path))
                        ? "page"
                        : undefined
                    }
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-5 w-5 shrink-0"
                    >
                      <path d={icon} />
                    </svg>
                    <span>{label}</span>
                    {label === "Messages" && totalUnreadMessages > 0 && (
                      <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-error px-1 text-[11px] font-bold leading-none text-error-content">
                        {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                      </span>
                    )}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm text-error transition-colors hover:bg-error/10 md:hidden"
                >
                  <span>Logout</span>
                </button>
              </nav>

              <div className="hidden border-t border-base-content/10 pt-4 md:block">
                <div className="mb-3 flex items-center gap-3 px-2">
                  <div className="avatar h-10 w-10 shrink-0 rounded-full ring-1 ring-base-content/15">
                    <img src={user.profilePictureURL} alt="" className="rounded-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="text-xs opacity-60">Signed in</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-error transition-colors hover:bg-error/10"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9" />
                  </svg>
                  Logout
                </button>
              </div>
            </>
          ) : (
            (location.pathname === "/home" || location.pathname === "/") && (
              <Link to="/login" className="btn btn-outline btn-sm ml-auto border-primary text-primary md:ml-2">
                Login
              </Link>
            )
          )}
        </div>
      </aside>

      {user &&
        messageNotifications.latest &&
        location.pathname !== `/chat/${messageNotifications.latest.userId}` && (
          <div
            className="fixed right-4 top-28 z-50 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-base-300 bg-base-100 p-4 text-left shadow-2xl md:left-64 md:right-4 md:top-4 md:ml-auto"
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
    </>
  );
};

export default NavBar;