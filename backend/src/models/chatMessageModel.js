const mongoose = require('mongoose');

const chatMessageSchema = mongoose.Schema({
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true,
    },
    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true,
    },
    text: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000,
    },
    readAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

chatMessageSchema.index({ senderId: 1, recipientId: 1, createdAt: -1 });
chatMessageSchema.index({ recipientId: 1, senderId: 1, createdAt: -1 });
chatMessageSchema.index({ recipientId: 1, readAt: 1, senderId: 1, createdAt: -1 });

const ChatMessageModel = mongoose.model('ChatMessage', chatMessageSchema);

module.exports = { ChatMessageModel };