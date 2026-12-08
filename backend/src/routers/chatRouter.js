const express = require('express');
const mongoose = require('mongoose');
const { auth } = require('../middlewares/authMiddleware');
const { ChatMessageModel } = require('../models/chatMessageModel');
const { hasAcceptedConnection } = require('../utils/chatAccess');
const { UserModel } = require('../models/userModel');
const { ConnectionRequestModel } = require('../models/connectionRequestModel');

const chatRouter = express.Router();
const exposedSenderFields = 'name profilePictureURL';

chatRouter.get('/chat/conversations', auth, async (req, res) => {
    try {
        const userId = req.user._id;
        const acceptedConnections = await ConnectionRequestModel.find({
            status: 'accepted',
            $or: [
                { fromUserId: userId },
                { toUserId: userId },
            ],
        }).select('fromUserId toUserId');

        const connectedUserIds = acceptedConnections.map((connection) =>
            connection.fromUserId.equals(userId)
                ? connection.toUserId
                : connection.fromUserId
        );

        const users = await UserModel.find({ _id: { $in: connectedUserIds } })
            .select(exposedSenderFields)
            .lean();
        const userById = new Map(users.map((user) => [user._id.toString(), user]));

        const messages = await ChatMessageModel.find({
            $or: [
                { senderId: userId, recipientId: { $in: connectedUserIds } },
                { recipientId: userId, senderId: { $in: connectedUserIds } },
            ],
        })
            .sort({ createdAt: -1 })
            .limit(5000)
            .select('senderId recipientId text createdAt readAt')
            .lean();

        const conversationsByUser = new Map();
        messages.forEach((message) => {
            const otherUserId = message.senderId.equals(userId)
                ? message.recipientId.toString()
                : message.senderId.toString();
            const conversation = conversationsByUser.get(otherUserId) || {
                latestMessage: message,
                unreadCount: 0,
            };

            if (message.recipientId.equals(userId) && !message.readAt) {
                conversation.unreadCount += 1;
            }
            conversationsByUser.set(otherUserId, conversation);
        });

        const conversations = connectedUserIds
            .map((connectedUserId) => {
                const id = connectedUserId.toString();
                const details = conversationsByUser.get(id);
                return {
                    user: userById.get(id),
                    latestMessage: details?.latestMessage
                        ? {
                            text: details.latestMessage.text,
                            createdAt: details.latestMessage.createdAt,
                            senderId: details.latestMessage.senderId.toString(),
                        }
                        : null,
                    unreadCount: details?.unreadCount || 0,
                };
            })
            .filter((conversation) => conversation.user)
            .sort((first, second) => {
                if (!first.latestMessage) return second.latestMessage ? 1 : 0;
                if (!second.latestMessage) return -1;
                return new Date(second.latestMessage.createdAt) - new Date(first.latestMessage.createdAt);
            });

        res.status(200).json({ conversations });
    } catch (error) {
        console.error('Unable to load conversations:', error);
        res.status(500).json({ message: 'Unable to load conversations.' });
    }
});

chatRouter.get('/chat/notifications', auth, async (req, res) => {
    try {
        const unreadMessages = await ChatMessageModel.find({
            recipientId: req.user._id,
            readAt: null,
        })
            .sort({ createdAt: -1 })
            .select('senderId text createdAt')
            .limit(1000)
            .lean();

        const conversationsBySender = new Map();
        unreadMessages.forEach((message) => {
            const senderId = message.senderId.toString();
            const conversation = conversationsBySender.get(senderId) || {
                userId: senderId,
                count: 0,
                latestMessage: { text: message.text, createdAt: message.createdAt },
            };
            conversation.count += 1;
            conversationsBySender.set(senderId, conversation);
        });

        const conversations = [...conversationsBySender.values()];
        const users = await UserModel.find({
            _id: { $in: conversations.map((conversation) => conversation.userId) },
        }).select(exposedSenderFields);
        const usersById = new Map(users.map((user) => [user._id.toString(), user]));

        res.status(200).json({
            conversations: conversations
                .map((conversation) => ({
                    ...conversation,
                    user: usersById.get(conversation.userId),
                }))
                .filter((conversation) => conversation.user),
        });
    } catch (error) {
        console.error('Unable to load message notifications:', error);
        res.status(500).json({ message: 'Unable to load message notifications.' });
    }
});

chatRouter.patch('/chat/:targetUserId/read', auth, async (req, res) => {
    try {
        const { targetUserId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
            return res.status(400).json({ message: 'Invalid chat user.' });
        }

        const connected = await hasAcceptedConnection(req.user._id, targetUserId);
        if (!connected) {
            return res.status(403).json({ message: 'Chat is available to accepted connections only.' });
        }

        await ChatMessageModel.updateMany(
            { senderId: targetUserId, recipientId: req.user._id, readAt: null },
            { $set: { readAt: new Date() } }
        );

        req.app.get('io')
            ?.to(`user:${req.user._id.toString()}`)
            .emit('chat:read', { userId: targetUserId.toString() });

        res.status(200).json({ ok: true });
    } catch (error) {
        console.error('Unable to mark chat messages as read:', error);
        res.status(500).json({ message: 'Unable to update message notifications.' });
    }
});

chatRouter.get('/chat/:targetUserId', auth, async (req, res) => {
    try {
        const { targetUserId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
            return res.status(400).json({ message: 'Invalid chat user.' });
        }

        const currentUserId = req.user._id;
        const connected = await hasAcceptedConnection(currentUserId, targetUserId);
        if (!connected) {
            return res.status(403).json({ message: 'Chat is available to accepted connections only.' });
        }

        const messages = await ChatMessageModel.find({
            $or: [
                { senderId: currentUserId, recipientId: targetUserId },
                { senderId: targetUserId, recipientId: currentUserId },
            ],
        })
            .sort({ createdAt: -1 })
            .limit(100)
            .populate('senderId', exposedSenderFields)
            .lean();

        res.status(200).json({ messages: messages.reverse() });
    } catch (error) {
        console.error('Unable to load chat history:', error);
        res.status(500).json({ message: 'Unable to load chat history.' });
    }
});

module.exports = { chatRouter };