require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const connectDB = require("./config/database.js");
const {profileRouter} = require("./routers/profileRouter.js")
const {authRouter} = require("./routers/authRouter.js")
const {connectionRequestRouter} = require('./routers/connectionRequestRouter');
const {userRouter} = require('./routers/userRouter');
const {chatRouter} = require('./routers/chatRouter');
const {registerChatSocket} = require('./sockets/chatSocket');
const cookieParser = require("cookie-parser");
const cors = require("cors");
const port = process.env.PORT;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL,
        credentials: true,
    },
});

registerChatSocket(io);
app.set('io', io);

connectDB() 
.then(()=> {
    console.log("Successfully connected to the DB cluster!!"); 
    server.listen(port, ()=> console.log(`Server is running... on PORT ${port}`))
})
.catch(err=> console.log(`DataBase Connection Error: ${err}`));

app.use(cors(
    {
    origin: process.env.CLIENT_URL,
    credentials: true
    }
))
app.use(express.json());
app.use(cookieParser());
app.use("/api", profileRouter);
app.use("/api", authRouter);
app.use("/api", connectionRequestRouter);
app.use("/api", userRouter);
app.use("/api", chatRouter);
