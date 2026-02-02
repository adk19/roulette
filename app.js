require("dotenv").config();
require("./middlewares/crons.js");

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const { corsOrigin, socketConfig } = require("./configs/envConfig.js");
const database = require("./configs/database.js");
const socketConnection = require("./middlewares/socketConnection.js");

// Initialize Express app
const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 4000;
const allowedOrigins = corsOrigin();

// Initialize Socket.IO with CORS
const io = new Server(server, {
    cors: {
        // origin: (origin, callback) => {
        //     if (!origin || allowedOrigins.includes(origin)) {
        //         callback(null, true);
        //     } else {
        //         callback(new Error("Not allowed by CORS policy"));
        //     }
        // },
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    pingTimeout: socketConfig.timeout,
    pingInterval: socketConfig.interval,
    maxHttpBufferSize: socketConfig.buffer_size
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
    // origin: (origin, callback) => {
    //     if (!origin) return callback(null, true); // Allow server-to-server or Postman requests
    //     if (allowedOrigins.includes(origin)) return callback(null, true);
    //     return callback(new Error("Not allowed by CORS policy"));
    // },
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Authorization"],
    credentials: true
}));

// Health check endpoint
app.get("/api/health", async (req, res) => {
    try {
        const dbStatus = await database.healthCheck();
        return res.status(200).json({
            status: "ok",
            database: dbStatus ? "connected" : "disconnected",
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        return res.status(500).json({
            status: "error",
            message: error.message,
            uptime: process.uptime()
        });
    }
});

app.get("/api", (req, res) => {
    return res.status(200).json({
        code: 0,
        success: true,
        message: "API is running",
        timestamp: new Date().toISOString()
    });
});

// Socket.IO connection handling
socketConnection(io);

app.use((err, req, res, next) => {
    console.error("App Error:", err?.message || "");
    return res.status(500).json({
        code: 1,
        success: false,
        message: err?.message || "Internal server error",
        timestamp: new Date().toISOString()
    });
});

server.listen(port, () => {
    console.log(`Server running on port ${port}`)
});

const graceFullShutdown = (signal) => {
    console.log(`\nRecieved ${signal}, shuting down gracefully..!`);
    server.close(async () => {
        try {
            await pool.end();
        } catch (err) {
            console.log("Error during closing DB pool", err?.message || "");
        };
        process.exit(0);
    });

    setTimeout(() => {
        process.exit(1);
    }, 5000).unref();
};

process.on("unhandledRejection", (error) => {
    console.log(`unhandledRejection: ${error?.message || "unhandledRejection Error"}`);
    graceFullShutdown("unhandledRejection");
});
process.on("uncaughtException", (error) => {
    console.log(`uncaughtException: ${error?.message || "uncaughtException Error"}`);
    graceFullShutdown("uncaughtException");
});
process.on("SIGINT", () => graceFullShutdown("SIGINT"));
process.on("SIGTERM", () => graceFullShutdown("SIGTERM"));