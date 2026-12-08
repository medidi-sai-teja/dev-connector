import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import api from "../utils/api";
import { createSocketConnection } from "../utils/socket";
import { clearConversationNotifications } from "../utils/messageNotificationSlice";

const normalizeMessage = (message) => ({
  _id: String(message._id),
  senderId: String(message.senderId?._id || message.senderId),
  senderName: message.senderId?.name || message.senderName || "Developer",
  senderPicture:
    message.senderId?.profilePictureURL || message.senderPicture || "",
  text: message.text,
  createdAt: message.createdAt,
});

const mergeMessages = (current, incoming) => {
  const messagesById = new Map(
    [...current, ...incoming].map((message) => [message._id, message])
  );
  return [...messagesById.values()].sort(
    (first, second) => new Date(first.createdAt) - new Date(second.createdAt)
  );
};

const formatConversationTime = (date) => {
  if (!date) return "";
  const messageDate = new Date(date);
  const now = new Date();
  return messageDate.toDateString() === now.toDateString()
    ? messageDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : messageDate.toLocaleDateString([], { month: "short", day: "numeric" });
};

const Chat = () => {
  const { targetUserId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUser = useSelector((store) => store.user);
  const onlineUsers = useSelector((store) => store.presence);
  const messageNotifications = useSelector((store) => store.messageNotifications);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);
  const peerTypingTimerRef = useRef(null);

  const refreshConversations = async () => {
    try {
      const response = await api.get("/chat/conversations");
      setConversations(response.data.conversations);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load conversations.");
    } finally {
      setLoadingConversations(false);
    }
  };

  useEffect(() => {
    refreshConversations();
  }, []);

  useEffect(() => {
    const notification = messageNotifications.latest;
    if (!notification) return;

    setConversations((current) => {
      const existing = current.find(
        (conversation) => String(conversation.user._id) === String(notification.userId)
      );
      if (!existing) return current;

      const updated = {
        ...existing,
        latestMessage: {
          text: notification.text,
          createdAt: notification.createdAt,
          senderId: notification.userId,
        },
        unreadCount: (existing.unreadCount || 0) + 1,
      };
      return [updated, ...current.filter((item) => item !== existing)];
    });
  }, [messageNotifications.latest]);

  const selectedConversation = conversations.find(
    (conversation) => String(conversation.user._id) === String(targetUserId)
  );
  const selectedUser = selectedConversation?.user;
  const isSelectedUserOnline = onlineUsers.includes(String(targetUserId));
  const filteredConversations = conversations.filter((conversation) =>
    conversation.user.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (!targetUserId) {
      setMessages([]);
      setLoadingMessages(false);
      return undefined;
    }

    let active = true;
    setMessages([]);
    setLoadingMessages(true);
    setError("");
    const socket = createSocketConnection();
    socketRef.current = socket;

    socket.on("connect", () => {
      if (!active) return;
      setSocketConnected(true);
      socket.emit("chat:join", { targetUserId }, (result) => {
        if (result?.error && active) setError(result.error);
      });
    });

    socket.on("disconnect", () => {
      if (active) {
        setSocketConnected(false);
        setPeerTyping(false);
      }
    });

    socket.on("connect_error", () => {
      if (active) {
        setSocketConnected(false);
        setError("Unable to connect to chat. Check your connection and try again.");
      }
    });

    socket.on("chat:message", (message) => {
      if (!active) return;
      setMessages((current) => mergeMessages(current, [normalizeMessage(message)]));
      setPeerTyping(false);
      const senderId = String(message.senderId?._id || message.senderId);
      if (senderId === String(targetUserId)) {
        api
          .patch(`/chat/${targetUserId}/read`)
          .then(() => dispatch(clearConversationNotifications(String(targetUserId))))
          .catch((requestError) => console.error("Unable to mark chat messages as read:", requestError));
      }
      refreshConversations();
    });

    socket.on("chat:typing", ({ userId, isTyping }) => {
      if (!active || userId === String(currentUser?._id)) return;
      setPeerTyping(isTyping);
      clearTimeout(peerTypingTimerRef.current);
      if (isTyping) {
        peerTypingTimerRef.current = setTimeout(() => {
          if (active) setPeerTyping(false);
        }, 4000);
      }
    });

    api
      .get(`/chat/${targetUserId}`)
      .then((response) => {
        if (!active) return undefined;
        setMessages(response.data.messages.map(normalizeMessage));
        return api.patch(`/chat/${targetUserId}/read`);
      })
      .then(() => {
        if (!active) return;
        dispatch(clearConversationNotifications(String(targetUserId)));
        refreshConversations();
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Unable to load this conversation.");
        }
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    return () => {
      active = false;
      clearTimeout(typingTimerRef.current);
      clearTimeout(peerTypingTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [dispatch, targetUserId, currentUser?._id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    const socket = socketRef.current;
    if (!text || !socketConnected || !socket || sending) return;

    clearTimeout(typingTimerRef.current);
    socket.emit("chat:typing", { targetUserId, isTyping: false });
    setSending(true);
    setError("");
    socket.emit("chat:send", { targetUserId, text }, (result) => {
      setSending(false);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setDraft("");
      refreshConversations();
    });
  };

  const handleDraftChange = (event) => {
    const text = event.target.value;
    setDraft(text);
    const socket = socketRef.current;
    if (!socketConnected || !socket) return;

    socket.emit("chat:typing", { targetUserId, isTyping: Boolean(text.trim()) });
    clearTimeout(typingTimerRef.current);
    if (text.trim()) {
      typingTimerRef.current = setTimeout(() => {
        socket.emit("chat:typing", { targetUserId, isTyping: false });
      }, 1200);
    }
  };

  const conversationList = (
    <aside className={`${targetUserId ? "hidden md:flex" : "flex"} w-full flex-col border-r border-base-content/10 bg-base-200 md:w-[20rem] md:shrink-0`}>
      <header className="border-b border-base-content/10 px-4 pb-4 pt-5">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">Messages</h1>
          <span className="text-xs opacity-60">{conversations.length} connections</span>
        </div>
        <label className="input input-bordered flex h-10 items-center gap-2 bg-base-100">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 opacity-60">
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="m16 16 4 4" />
          </svg>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search connections"
            aria-label="Search conversations"
            className="grow text-sm"
          />
        </label>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {loadingConversations && (
          <p className="px-5 py-8 text-center text-sm opacity-60">Loading conversations...</p>
        )}
        {!loadingConversations && filteredConversations.length === 0 && (
          <div className="px-5 py-10 text-center">
            <p className="font-medium">No conversations yet</p>
            <p className="mt-1 text-sm opacity-60">Connect with someone to start messaging.</p>
            <Link to="/connections" className="btn btn-primary btn-sm mt-4">View connections</Link>
          </div>
        )}
        {filteredConversations.map((conversation) => {
          const person = conversation.user;
          const personId = String(person._id);
          const selected = personId === String(targetUserId);
          const latest = conversation.latestMessage;
          const preview = !latest
            ? "Start a conversation"
            : `${latest.senderId === String(currentUser?._id) ? "You: " : ""}${latest.text}`;

          return (
            <Link
              key={personId}
              to={`/chat/${personId}`}
              state={{ user: person }}
              className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-base-100/80 ${selected ? "bg-base-100" : ""}`}
              aria-current={selected ? "page" : undefined}
            >
              <div className="relative shrink-0">
                <img
                  src={person.profilePictureURL}
                  alt=""
                  className="h-12 w-12 rounded-full bg-base-300 object-cover"
                />
                {onlineUsers.includes(personId) && (
                  <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-base-200 bg-success" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{person.name}</span>
                  {latest && <time className="shrink-0 text-[11px] opacity-50">{formatConversationTime(latest.createdAt)}</time>}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate text-xs opacity-60">{preview}</span>
                  {conversation.unreadCount > 0 && (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-content">
                      {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );

  const conversationPane = !targetUserId ? (
    <section className="hidden flex-1 flex-col items-center justify-center bg-base-100 text-center md:flex">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full border border-base-content/15 text-primary">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-8 w-8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
        </svg>
      </div>
      <h2 className="text-lg font-semibold">Your messages</h2>
      <p className="mt-1 text-sm opacity-60">Choose a connection to start chatting.</p>
    </section>
  ) : (
    <section className={`${targetUserId ? "flex" : "hidden"} min-w-0 flex-1 flex-col bg-base-100`}>
      <header className="flex min-h-[4.5rem] items-center gap-3 border-b border-base-content/10 px-3 sm:px-5">
        <button
          type="button"
          onClick={() => navigate("/chat")}
          className="btn btn-ghost btn-sm btn-square md:hidden"
          aria-label="Back to messages"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="m15 18-6-6 6-6" />
          </svg>
        </button>
        {selectedUser?.profilePictureURL ? (
          <img src={selectedUser.profilePictureURL} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <div className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 font-semibold text-primary">
            {(selectedUser?.name || "D").charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{selectedUser?.name || "Conversation"}</h2>
          <p className="flex items-center gap-2 text-xs opacity-60">
            <span className={`h-2 w-2 rounded-full ${isSelectedUserOnline ? "bg-success" : "bg-base-content/30"}`} />
            {peerTyping ? "Typing..." : isSelectedUserOnline ? "Active now" : "Offline"}
          </p>
        </div>
        {selectedUser && (
          <Link to="/connections" className="hidden text-sm text-primary hover:underline sm:block">
            View connection
          </Link>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-5 sm:px-6" aria-label="Conversation">
        {loadingMessages && <p className="py-8 text-center text-sm opacity-60">Loading messages...</p>}
        {!loadingMessages && messages.length === 0 && !error && (
          <div className="grid min-h-full place-content-center text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8m-8 4h5m8-2a9 9 0 1 1-3-6.7L21 4l-.7 5A9 9 0 0 1 21 12Z" />
              </svg>
            </div>
            <p className="font-medium">Start the conversation</p>
            <p className="mt-1 text-sm opacity-60">Send a message to {selectedUser?.name || "your connection"}.</p>
          </div>
        )}
        {messages.map((message) => {
          const isOwnMessage = message.senderId === String(currentUser?._id);
          return (
            <div key={message._id} className={`chat ${isOwnMessage ? "chat-end" : "chat-start"}`}>
              <div className="chat-image avatar">
                <div className="w-8 rounded-full bg-base-300">
                  {message.senderPicture ? (
                    <img src={message.senderPicture} alt="" />
                  ) : (
                    <span className="grid h-full place-items-center text-xs font-semibold">{message.senderName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <div className="chat-header mb-1 text-xs opacity-60">
                {isOwnMessage ? "You" : message.senderName}
                <time className="ml-2">{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time>
              </div>
              <div className={`chat-bubble max-w-[85%] break-words ${isOwnMessage ? "chat-bubble-primary" : "bg-base-200 text-base-content"}`}>
                {message.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div role="alert" className="mx-3 mb-2 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error sm:mx-6">
          {error}
        </div>
      )}

      <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-base-content/10 p-3 sm:gap-3 sm:p-4">
        <textarea
          value={draft}
          onChange={handleDraftChange}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              sendMessage(event);
            }
          }}
          maxLength={2000}
          rows={1}
          placeholder={socketConnected ? "Write a message..." : "Connecting to chat..."}
          aria-label="Message"
          className="textarea textarea-bordered min-h-12 flex-1 resize-none bg-base-200"
        />
        <button
          type="submit"
          className="btn btn-primary min-h-12"
          disabled={!socketConnected || !draft.trim() || sending}
          aria-label="Send message"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );

  return (
    <main className="mx-2 my-3 flex h-[calc(100dvh-8.5rem)] min-h-[28rem] overflow-hidden rounded-xl border border-base-content/10 bg-base-100 shadow-xl sm:mx-4 md:my-4 md:ml-4 md:h-[calc(100dvh-2rem)] md:rounded-2xl">
      {conversationList}
      {conversationPane}
    </main>
  );
};

export default Chat;