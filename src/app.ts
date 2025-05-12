import cors from "cors";
import express, { Application, Request, Response } from "express";
import globalErrorHandler from "./app/middlewars/globalErrorHandler";
import router from "./app/route";
import cookieParser from 'cookie-parser';
import { createServer } from "http";
import { Server } from "socket.io";

const app: Application = express();
const server = createServer(app);

// Socket.io setup with CORS
export const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Active users array
let activeUsers: {
    userId: string,
    socketId: string,
    userInfo: { id: string }
}[] = [];

// Socket connection
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Join room using userId
    socket.on("joinRoom", (userId: string) => {
        socket.join(userId);
        console.log(`User ${userId} joined room ${userId}`);
    });

    // Register user in active users list
    socket.on("setActiveUsers", (user) => {
        const checkUser = activeUsers.some(u => u.userId === user.userId);
        if (!checkUser) {
            activeUsers.push(user);
            console.log("Active Users:", activeUsers);
            io.emit("seeActiveUsers", activeUsers);
        }
    });


  socket.on("sendMessage", ({ message, receiverId,conversationId,lastMessageType,senderId }) => {
    console.log(`Sending message to ${receiverId}:`, message);
    io.to(receiverId).emit("sendMessage", {
      message,
      from: socket.id,
      conversationId,
      lastMessageType,
      senderId
    });
  });


    // Optional: cleanup on disconnect
    socket.on("disconnect", () => {
        activeUsers = activeUsers.filter(u => u.socketId !== socket.id);
        console.log("User disconnected", socket.id);
        io.emit("seeActiveUsers", activeUsers);
    });
});

// Helper function to send message to specific user
export const sendMessageToUser = (userId: string, message: string) => {
    io.to(userId).emit("sendMessage", message);
};

// Middleware
app.use(cors());
app.use(express.json());
app.use(cookieParser());

// Routes
app.use("/api", router);

// Test route
app.get("/", (req: Request, res: Response) => {
    res.send("Chat application server is running");
});

// Sample endpoint to send message to a user
app.post("/api/message", (req: Request, res: Response) => {
    const { userId, message } = req.body;

    if (!userId || !message) {
        return res.status(400).json({
            success: false,
            message: "userId and message are required"
        });
    }

    sendMessageToUser(userId, message);
    res.status(200).json({ success: true, message: "Message sent" });
});

// Global error handling
app.use(globalErrorHandler);

// 404 handler
app.use("*", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API Not Found",
        error: {
            path: req.baseUrl,
            message: "Your requested path is not found"
        }
    });
});

export default server;
