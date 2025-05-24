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
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    }
});



// Socket connection
io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    socket.on("joinConversations", async (userId: string) => {

        try {
            socket.join(userId);
            // Join all rooms (conversationId) for this user
            const userConversations = await prisma.conversationUsers.findMany({
                where: { userId },
                select: { conversationId: true },
            });

            const conversationIds = userConversations.map((c) => c.conversationId);
            conversationIds.forEach((id) => socket.join(id));
            console.log(`User ${userId} joined ${conversationIds.length} rooms`);

            // Optional: Fetch missed messages
            //   const missedMessages = await prisma.message.findMany({
            //     where: {
            //       conversationId: { in: conversationIds },
            //       createdAt: {
            //         gte: new Date(Date.now() - 1000 * 10), // last 10 seconds
            //       },
            //     },
            //     orderBy: { createdAt: "asc" },
            //   });

            //   socket.emit("missedMessages", missedMessages);
        } catch (error) {
            console.error("Failed to join rooms or fetch messages", error);
        }
    });



    // Handle message sending
    socket.on("sendNewMessage", async (data) => {
        const {
            message,
            senderId,
            conversationId,
            lastMessageType,
            receiverIds,
            groupPhoto,
            groupName,
            isGroup,
            receiverProfilePhoto,
            receiverProfileName,
        } = data;

        socket.join(conversationId)
        // Emit to each receiver
        receiverIds.forEach((id: string) => {
            socket.to(id).emit("sendNewMessage", {
                message,
                senderId,
                conversationId,
                lastMessageType,
                groupPhoto,
                groupName,
                isGroup,
                receiverProfilePhoto,
                receiverProfileName,
            });
            socket.to(id).emit("joinIntoRoom", conversationId);
        });
    });


    socket.on("joinRoom", (roomId) => {
        socket.join(roomId);
        console.log(`User ${socket.id} joined room ${roomId}`);
    });



    // Handle message sending
    socket.on("sendMessage", async (data) => {
        const { message, senderId, conversationId, lastMessageType } = data;
        console.log({
            message,
            senderId,
            conversationId,
            lastMessageType,
        });
        // Save to DB (optional - uncomment)
        // await prisma.message.create({ data: { message, senderId, conversationId, type: lastMessageType } });

        // Emit to others in the room (not sender)
        socket.to(conversationId).emit("sendMessage", {
            message,
            senderId,
            conversationId,
            lastMessageType,
        });
    });





    // Handle typing event
    socket.on("typing", ({ conversationId, senderId, message, typing }) => {
        socket.to(conversationId).emit("typing", { senderId, conversationId, message, typing });
    });



    socket.on("userDisconnected", async (userId: string) => {
        console.log("User manually disconnected:", userId);
        // Optionally mark user inactive
        // await prisma.user.update({
        //   where: { id: userId },
        //   data: { isActive: false },
        // });
    });

    socket.on("disconnect", () => {
        console.log("Socket disconnected:", socket.id);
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
