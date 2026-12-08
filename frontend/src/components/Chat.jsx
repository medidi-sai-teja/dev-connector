import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { createSocketConnection } from "../utils/socket";
import { useDispatch, useSelector } from "react-redux";
import api from "../utils/api";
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

const Chat = () => {
  const { targetUserId } = useParams();
  const location = useLocation();
  const dispatch = useDispatch();
  const currentUser = useSelector((store) => store.user);
  const isChatUserOnline = useSelector((store) =>
    store.presence.includes(String(targetUserId))
  );
  const chatUser = location.state?.user;
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const socketRef = useRef(null);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);
  const peerTypingTimerRef = useRef(null);

  useEffect(() => {
    let active = true;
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
      if (active) {
        setMessages((current) => mergeMessages(current, [normalizeMessage(message)]));
        setPeerTyping(false);
        const senderId = String(message.senderId?._id || message.senderId);
        if (senderId === String(targetUserId)) {
          api
            .patch(`/chat/${targetUserId}/read`)
            .then(() => dispatch(clearConversationNotifications(String(targetUserId))))
            .catch((error) => console.error("Unable to mark chat messages as read:", error));
        }
      }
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
        if (active) {
          const history = response.data.messages.map(normalizeMessage);
          setMessages((current) => mergeMessages(current, history));
          setError("");
          return api.patch(`/chat/${targetUserId}/read`);
        }
        return undefined;
      })
      .then(() => {
        if (active) dispatch(clearConversationNotifications(String(targetUserId)));
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message || "Unable to load this conversation."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearTimeout(typingTimerRef.current);
      clearTimeout(peerTypingTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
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

  const displayName = chatUser?.name || "Developer";

  return (
    <main className="mx-auto my-6 flex h-[calc(100dvh-10rem)] min-h-[26rem] w-full max-w-4xl flex-col overflow-hidden border border-base-300 bg-base-200 shadow-xl sm:my-10 sm:h-[min(76vh,52rem)] sm:rounded-2xl">
      <header className="flex items-center gap-3 border-b border-base-300 bg-base-100 px-4 py-3 sm:px-6">
        <Link to="/connections" className="btn btn-ghost btn-sm" aria-label="Back to connections">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="m15 18-6-6 6-6M9 12h12" />
          </svg>
        </Link>
        {chatUser?.profilePictureURL ? (
          <img
            src={chatUser.profilePictureURL}
            alt=""
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="grid h-10 w-10 place-items-center rounded-full bg-primary/15 font-semibold text-primary">
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold">{displayName}</h1>
          <p className="flex items-center gap-2 text-xs opacity-70">
            <span className={`h-2 w-2 rounded-full ${isChatUserOnline ? "bg-success" : "bg-base-content/30"}`} />
            {peerTyping
              ? `${displayName} is typing...`
              : isChatUserOnline
                ? "Active now"
                : "Offline"}
          </p>
        </div>
      </header>

      <section className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6" aria-label="Conversation">
        {loading && <p className="py-8 text-center text-sm opacity-60">Loading conversation...</p>}
        {!loading && messages.length === 0 && !error && (
          <div className="grid min-h-full place-content-center text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h8m-8 4h5m8-2a9 9 0 1 1-3-6.7L21 4l-.7 5A9 9 0 0 1 21 12Z" />
              </svg>
            </div>
            <p className="font-medium">Start the conversation</p>
            <p className="mt-1 text-sm opacity-60">Send a message to {displayName}.</p>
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
                    <span className="grid h-full place-items-center text-xs font-semibold">
                      {message.senderName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
              <div className="chat-header mb-1 text-xs opacity-60">
                {isOwnMessage ? "You" : message.senderName}
                <time className="ml-2">
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </div>
              <div className={`chat-bubble max-w-[85%] break-words ${isOwnMessage ? "chat-bubble-primary" : "bg-base-100 text-base-content"}`}>
                {message.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </section>

      {error && (
        <div role="alert" className="mx-4 mb-2 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error sm:mx-6">
          {error}
        </div>
      )}

      <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-base-300 bg-base-100 p-3 sm:gap-3 sm:p-4">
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
      <span className="sr-only" aria-live="polite">{currentUser?.name ? `Chat open for ${currentUser.name}` : ""}</span>
    </main>
  );
};

export default Chat;