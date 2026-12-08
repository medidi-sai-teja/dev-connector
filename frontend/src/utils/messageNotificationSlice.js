import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  byUser: {},
  latest: null,
};

const messageNotificationSlice = createSlice({
  name: "messageNotifications",
  initialState,
  reducers: {
    setUnreadConversations: (state, action) => {
      state.byUser = Object.fromEntries(
        action.payload.map((conversation) => [conversation.userId, conversation])
      );
    },
    receiveMessageNotification: (state, action) => {
      const notification = action.payload;
      const existing = state.byUser[notification.userId];
      state.byUser[notification.userId] = {
        userId: notification.userId,
        user: {
          _id: notification.userId,
          name: notification.userName,
          profilePictureURL: notification.userPicture,
        },
        count: (existing?.count || 0) + 1,
        latestMessage: {
          text: notification.text,
          createdAt: notification.createdAt,
        },
      };
      state.latest = notification;
    },
    clearConversationNotifications: (state, action) => {
      delete state.byUser[action.payload];
      if (state.latest?.userId === action.payload) state.latest = null;
    },
    clearLatestNotification: (state) => {
      state.latest = null;
    },
    clearMessageNotifications: () => initialState,
  },
});

export const {
  setUnreadConversations,
  receiveMessageNotification,
  clearConversationNotifications,
  clearLatestNotification,
  clearMessageNotifications,
} = messageNotificationSlice.actions;

export default messageNotificationSlice.reducer;
