import cookieParser from 'cookie-parser';
import cors from "cors";
import express, { Application, Request, Response } from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import globalErrorHandler from "./app/middlewars/globalErrorHandler";
import router from "./app/route";
import prisma from './app/shared/prisma';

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



// Socket connection
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Join room using userId
    socket.on("joinHisRoom", (userId: string) => {
        socket.join(userId);
        console.log(`User ${userId} joined room ${userId}`);
    });



    // Set user active
    socket.on("setActiveUser", async ({ userId }) => {
        // console.log({ userId: userId });
        // await  prisma.user.update({
        //     where:{
        //         id:userId
        //     },
        //     data:{
        //         isActive:true
        //     }
        //   })



    });


    socket.on("sendMessage", ({ message, receiverId, conversationId, lastMessageType, senderId }) => {

        io.to(receiverId).emit("sendMessage", {
            message,
            from: socket.id,
            conversationId,
            lastMessageType,
            senderId
        });
    });


    socket.on("userDisconnected", async (userId: string) => {
        // console.log({ DisconnectionuserId: userId });
        // try {
        //   await prisma.user.update({
        //     where: { id: userId },
        //     data: { isActive: false },
        //   });
        //   console.log(`User ${userId} set to inactive`);
        // } catch (error) {
        //   console.error("Failed to update user status:", error);
        // }

    });

    // Optional: cleanup on disconnect
    socket.on("disconnect", () => {
        // await  prisma.user.update({
        //     where:{
        //         id:userId
        //     },
        //     data:{
        //         isActive:false
        //     }
        //   })
        // do update isActive=False here
        // console.log("User disconnected", socket.id);
    });
});

// Helper function to send message to specific user
// export const sendMessageToUser = (userId: string, message: string) => {
//     io.to(userId).emit("sendMessage", message);
// };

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

    // sendMessageToUser(userId, message);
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
