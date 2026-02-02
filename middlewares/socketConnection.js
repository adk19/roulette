const JWebToken = require("jsonwebtoken");
const { jwt: jwtConfig } = require("../configs/envConfig.js");
const PublicController = require("../controllers/publicController.js");
const UserController = require("../controllers/userController.js");

// Public Event List
const publicEvents = new Set([
    "banner:images",
    "game:list",
    "player:register",
    "player:login",
    "leaderboard"
]);

// Common Error Response
const errorResponse = (message = "Internal server error", status = 500) => {
    return { success: false, status, message };
};

// Centralized Emit Helpers
const emitToMessage = (io, userId, event, payload) => {
    io.to(userId).emit(event, payload);
};

/* ---------------------------- Socket Connection --------------------------- */
const socketConnection = (io) => {
    io.on("connection", (socket) => {
        console.log(`New client connected: ${socket.id}`);

        /* ----------------------------- Auth Middleware ---------------------------- */
        socket.use((packet, next) => {
            const eventName = packet[0];
            if (publicEvents.has(eventName)) return next();
            try {
                const { token } = packet[1];
                if (!token) {
                    const err = new Error("Unauthorized");
                    err.status = 401;
                    return next(err);
                }

                const decoded = JWebToken.verify(token, jwtConfig.secret, { maxAge: jwtConfig.expired, clockTolerance: 30 });

                socket.join(decoded.id);
                socket.userId = decoded.id;
                socket.role = decoded.role;

                next();
            } catch (error) {
                const err = new Error(
                    error.name === "TokenExpiredError"
                        ? "Token expired"
                        : "Unauthorized"
                );
                err.status = 401;
                next(err);
            }
        });

        /* ------------------------------ Error Handler ----------------------------- */
        socket.on("error", (err) => {
            socket.emit("error", errorResponse(err.message, err.status));
        });

        /* ----------------------------- Banner (Public) ---------------------------- */
        socket.on("banner:images", async () => {
            try {
                const result = await PublicController.getBannerImages();
                socket.emit("banner:images", result);
            } catch (err) {
                socket.emit("error", errorResponse(err.message));
            }
        });

        /* --------------------------- Game List (public) --------------------------- */
        socket.on("game:list", async () => {
            try {
                const result = await PublicController.getGameList();
                socket.emit("game:list", result);
            } catch (err) {
                socket.emit("error", errorResponse(err.message));
            }
        });

        /* ----------------------- Player LeaderBoard (Public) ---------------------- */
        socket.on("leaderboard", async (data) => {
            try {
                const result = await UserController.playerLeaderBoard(data);
                socket.emit("leaderboard", result);
            } catch (err) {
                socket.emit("error", errorResponse(err.message));
            }
        });

        /* ------------------------ Player Register (Public) ------------------------ */
        socket.on("player:register", async (data) => {
            try {
                const result = await UserController.registerPlayer(data);
                socket.emit("player:register", result);
            } catch (err) {
                socket.emit("error", errorResponse(err.message));
            }
        });

        /* -------------------------- Player Login (Public) ------------------------- */
        socket.on("player:login", async (data) => {
            try {
                const result = await UserController.loginPlayer(data);
                socket.emit("player:login", result);
            } catch (err) {
                socket.emit("error", errorResponse(err.message));
            }
        });

        /* ---------------- Get Player data base on Token (Protected) --------------- */
        socket.on("player", async () => {
            try {
                const result = await UserController.playerData({ userId: socket.userId });
                emitToMessage(io, socket.userId, "player", result);
            } catch (err) {
                emitToMessage(io, socket.userId, "error", errorResponse(err.message));
            }
        });

        /* -------------------- Reset Player Balance (Protected) -------------------- */
        socket.on("player:resetbalance", async (data) => {
            try {
                const result = await UserController.playerResetBalance({ ...data, userId: socket.userId });
                emitToMessage(io, socket.userId, "player:resetbalance", result);
            } catch (err) {
                emitToMessage(io, socket.userId, "error", errorResponse(err.message));
            }
        });

        /* ----------------------- Player Balance (Protected) ----------------------- */
        socket.on("player:balance", async (data) => {
            try {
                const result = await UserController.playerBalance({ ...data, userId: socket.userId });
                emitToMessage(io, socket.userId, "player:balance", result);
            } catch (err) {
                emitToMessage(io, socket.userId, "error", errorResponse(err.message));
            }
        });

        /* ---------------------- Player Game Join (Protected) ---------------------- */
        socket.on("game:join", async (data) => {
            try {
                const result = await UserController.playerGameJoin({ ...data, userId: socket.userId });
                emitToMessage(io, socket.userId, "game:join", result);
            } catch (err) {
                emitToMessage(io, socket.userId, "error", errorResponse(err.message));
            }
        });

        /* ---------------------- Player Bet Place (Protected) ---------------------- */
        socket.on("game:bet", async (data) => {
            try {
                const result = await UserController.playerPlaceGameBet({ ...data, userId: socket.userId });
                emitToMessage(io, socket.userId, "game:result", result);
            } catch (err) {
                emitToMessage(io, socket.userId, "error", errorResponse(err.message));
            }
        });

        // /* --------------------- Player Game Result (Protected) --------------------- */
        // socket.on("game:result", async (data) => {
        //     try {
        //         const result = await UserController.playerGameResult({ ...data, userId: socket.userId });
        //         emitToMessage(io, socket.userId, "game:result", result);
        //     } catch (err) {
        //         emitToMessage(io, socket.userId, "error", errorResponse(err.message));
        //     }
        // });



        /* ---------------------------- Socket Disconnect --------------------------- */
        socket.on("disconnect", (reason) => {
            console.log(`Client disconnected: ${socket.id} -> (${reason})`);
        });
    });
};

module.exports = socketConnection;