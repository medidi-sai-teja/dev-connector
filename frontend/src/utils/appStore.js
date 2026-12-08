import { configureStore } from "@reduxjs/toolkit";
import userReducer from "./userSlice";
import feedReducer from "./feedSlice";
import connectionReducer from "./conectionSlice";
import requestReducer from "./requestSlice";
import presenceReducer from "./presenceSlice";
import messageNotificationReducer from "./messageNotificationSlice";

const appStore = configureStore({
  reducer: {
    user: userReducer,
    feed: feedReducer,
    connections: connectionReducer,
    requests: requestReducer,
    presence: presenceReducer,
    messageNotifications: messageNotificationReducer,
  },
});

export default appStore;
