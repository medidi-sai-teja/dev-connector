const { ConnectionRequestModel } = require('../models/connectionRequestModel');

const getChatRoomId = (firstUserId, secondUserId) =>
    [firstUserId.toString(), secondUserId.toString()].sort().join(':');

const hasAcceptedConnection = async (firstUserId, secondUserId) => {
    if (firstUserId.equals(secondUserId)) return false;

    const connection = await ConnectionRequestModel.exists({
        status: 'accepted',
        $or: [
            { fromUserId: firstUserId, toUserId: secondUserId },
            { fromUserId: secondUserId, toUserId: firstUserId },
        ],
    });

    return Boolean(connection);
};

module.exports = { getChatRoomId, hasAcceptedConnection };