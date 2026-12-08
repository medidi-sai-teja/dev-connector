const express = require('express');
const mongoose = require('mongoose');
const { auth } = require('../middlewares/authMiddleware');
const { ChatMessageModel } = require('../models/chatMessageModel');
const { hasAcceptedConnection } = require('../utils/chatAccess');

const chatRouter = express.Router();
const exposedSenderFields = 'name profilePictureURL';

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