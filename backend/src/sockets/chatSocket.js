const jwt = require('jsonwebtoken');
const { UserModel } = require('../models/userModel');
const { ChatMessageModel } = require('../models/chatMessageModel');
const { getChatRoomId, hasAcceptedConnection } = require('../utils/chatAccess');

const registerChatSocket = (io) => {
    const activeSocketsByUser = new Map();

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token) return next(new Error('Authentication required.'));

            const { _id: userId } = jwt.verify(token, process.env.JWT_SECRET_KEY);
            const user = await UserModel.findById(userId).select('name profilePictureURL');
            if (!user) return next(new Error('User not found.'));

            socket.data.user = user;
            next();
        } catch (error) {
            next(new Error('Invalid or expired access token.'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.data.user._id.toString();
        const userSockets = activeSocketsByUser.get(userId) || new Set();
        const wasOffline = userSockets.size === 0;
        userSockets.add(socket.id);
        activeSocketsByUser.set(userId, userSockets);
        socket.join(`user:${userId}`);

        socket.emit('presence:init', [...activeSocketsByUser.keys()]);
        if (wasOffline) {
            socket.broadcast.emit('presence:update', { userId, isOnline: true });
        }

        socket.on('chat:join', async ({ targetUserId } = {}, acknowledge = () => {}) => {
            try {
                const currentUserId = socket.data.user._id;
                const connected = await hasAcceptedConnection(currentUserId, targetUserId);
                if (!connected) {
                    return acknowledge({ error: 'Chat is available to accepted connections only.' });
                }

                const roomId = getChatRoomId(currentUserId, targetUserId);
                socket.join(roomId);
                socket.data.chatRoomId = roomId;
                socket.data.chatTargetUserId = targetUserId.toString();
                acknowledge({ ok: true });
            } catch (error) {
                acknowledge({ error: 'Unable to join this chat.' });
            }
        });

        socket.on('chat:typing', async ({ targetUserId, isTyping } = {}) => {
            try {
                const currentUserId = socket.data.user._id;
                const roomId = getChatRoomId(currentUserId, targetUserId);

                if (
                    socket.data.chatRoomId !== roomId ||
                    socket.data.chatTargetUserId !== targetUserId?.toString() ||
                    typeof isTyping !== 'boolean'
                ) {
                    return;
                }

                const connected = await hasAcceptedConnection(currentUserId, targetUserId);
                if (!connected) return;

                socket.data.isTyping = isTyping;
                socket.to(roomId).emit('chat:typing', {
                    userId: currentUserId.toString(),
                    isTyping,
                });
            } catch (error) {
                // Typing indicators are best-effort and do not affect message delivery.
            }
        });

        socket.on('chat:send', async ({ targetUserId, text } = {}, acknowledge = () => {}) => {
            try {
                if (typeof text !== 'string' || !text.trim() || text.trim().length > 2000) {
                    return acknowledge({ error: 'Messages must contain 1 to 2000 characters.' });
                }

                const senderId = socket.data.user._id;
                const connected = await hasAcceptedConnection(senderId, targetUserId);
                if (!connected) {
                    return acknowledge({ error: 'Chat is available to accepted connections only.' });
                }

                const roomId = getChatRoomId(senderId, targetUserId);
                if (!socket.rooms.has(roomId)) {
                    return acknowledge({ error: 'Join the chat before sending messages.' });
                }

                if (socket.data.isTyping) {
                    socket.data.isTyping = false;
                    socket.to(roomId).emit('chat:typing', {
                        userId: senderId.toString(),
                        isTyping: false,
                    });
                }

                const message = await ChatMessageModel.create({
                    senderId,
                    recipientId: targetUserId,
                    text: text.trim(),
                });

                const payload = {
                    _id: message._id,
                    senderId,
                    senderName: socket.data.user.name,
                    senderPicture: socket.data.user.profilePictureURL,
                    text: message.text,
                    createdAt: message.createdAt,
                };

                io.to(roomId).emit('chat:message', payload);
                io.to(`user:${targetUserId}`).emit('chat:notification', {
                    userId: senderId.toString(),
                    userName: socket.data.user.name,
                    userPicture: socket.data.user.profilePictureURL,
                    text: message.text,
                    createdAt: message.createdAt,
                });
                acknowledge({ ok: true, message: payload });
            } catch (error) {
                acknowledge({ error: 'Unable to send message.' });
            }
        });

        socket.on('disconnecting', () => {
            if (socket.data.isTyping && socket.data.chatRoomId) {
                socket.to(socket.data.chatRoomId).emit('chat:typing', {
                    userId: socket.data.user._id.toString(),
                    isTyping: false,
                });
            }
        });

        socket.on('disconnect', () => {
            const sockets = activeSocketsByUser.get(userId);
            if (!sockets) return;

            sockets.delete(socket.id);
            if (sockets.size === 0) {
                activeSocketsByUser.delete(userId);
                io.emit('presence:update', { userId, isOnline: false });
            }
        });
    });
};

module.exports = { registerChatSocket };