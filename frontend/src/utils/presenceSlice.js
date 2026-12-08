import { createSlice } from "@reduxjs/toolkit";

const presenceSlice = createSlice({
  name: "presence",
  initialState: [],
  reducers: {
    setOnlineUsers: (_state, action) => action.payload,
    updateUserPresence: (state, action) => {
      const { userId, isOnline } = action.payload;
      const onlineUsers = new Set(state);
      if (isOnline) onlineUsers.add(userId);
      else onlineUsers.delete(userId);
      return [...onlineUsers];
    },
    clearPresence: () => [],
  },
});

export const { setOnlineUsers, updateUserPresence, clearPresence } =
  presenceSlice.actions;

export default presenceSlice.reducer;