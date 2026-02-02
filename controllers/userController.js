const JWebToken = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const database = require("../configs/database.js");
const { validate } = require("../middlewares/schemaValidation.js");
const { resolveAllBets } = require("../utils/playerBoard.js");
const { PG_MESSAGES } = require("../utils/responses.js");
const { getWeekStartDate } = require("../models/common.js");
const { dynamicJoinWithoutPagi } = require("../models/joinQueryModel.js");
const {
    jwt: jwtConfig,
    res_matrix: RESULT_MATRIX } = require("../configs/envConfig.js");
const {
    getDataByField,
    insertQuery,
    updateQuery } = require("../models/queryModel.js");
const {
    registervalidation,
    loginValidation,
    gameJoinValidation,
    gameBetValidation,
    leaderboardValidation } = require("../validators/userValidators.js");

// Table names as constants
const tables = {
    PLAYERS: "players",
    PLAYER_STATS: "player_statistics",
    AFFILIATES: "affiliates",
    CHIPS_HIS: "chips_history",
    GAME: "games",
    GAME_SESSION: "game_sessions",
    DAILY_LEADER: "daily_leaderboard",
    WEEK_LEADER: "weekly_leaderboard",
};

//#region Helper Functions
/* ---------------- Update Bet Wise Data in Database Function --------------- */
async function upsertData_betwise(client, userId, balance, newBalance, totalBet, totalWin, sessionId, isWin, nextIdx) {
    /* ----------------------------------------------------
    1. Player balance update
    ---------------------------------------------------- */
    const { data: updateBal, error: updateBalError } = await updateQuery(
        client,
        tables.PLAYERS,
        { current_balance: newBalance },
        { id: userId },
        "id, current_balance AS balance"
    );
    if (!updateBal?.length || updateBalError) {
        throw { message: "something went wrong", status: 400, error: updateBalError || "can't update player balance" };
    };

    /* ----------------------------------------------------
    2. Game session update
    ---------------------------------------------------- */
    const updateSession = `matrix_index = ${nextIdx}, bet_amount = game_sessions.bet_amount + ${totalBet}, balance_before = ${balance}, balance_after = ${newBalance}, win_amount = game_sessions.win_amount + ${totalWin}`;
    const { data: gSession, error: gSessionError } = await updateQuery(
        client,
        tables.GAME_SESSION,
        updateSession,
        { id: sessionId },
        "id"
    );
    if (!gSession?.length || gSessionError) {
        throw { message: "something went wrong", status: 400, error: gSessionError || "can't update game session" };
    };

    /* ----------------------------------------------------
    3. Player statistics (upsert)
    ---------------------------------------------------- */
    const playerStateReq = {
        player_id: userId,
        week_start_date: getWeekStartDate(),
        total_turnover: parseInt(totalBet),
        total_wins: parseInt(totalWin),
        total_losses: isWin ? 0 : parseInt(totalBet),
        games_played: 1
    };
    const playerStateUpdate = {
        total_turnover: `player_statistics.total_turnover + ${parseInt(totalBet)}`,
        total_wins: `player_statistics.total_wins + ${parseInt(totalWin)}`,
        total_losses: `player_statistics.total_losses + ${isWin ? 0 : parseInt(totalBet)}`,
        games_played: `player_statistics.games_played + 1`
    };
    const { data: plyrStat, error: plyrStatError } = await insertQuery(
        client,
        tables.PLAYER_STATS,
        playerStateReq,
        {
            conflictColumns: "player_id, week_start_date",
            updateData: playerStateUpdate,
            returning: "id"
        }
    );
    if (!plyrStat?.length || plyrStatError) {
        throw { message: "something went wrong", status: 400, error: plyrStatError || "can't upsert player statistics" };
    };

    /* ----------------------------------------------------
    4. Daily leaderboard (upsert)
    ---------------------------------------------------- */
    const today = new Date().toISOString().split("T")[0];
    const dailyLeaderReq = {
        player_id: userId,
        leaderboard_date: today,
        total_points: parseInt(totalWin),
        total_wins: parseInt(totalWin),
        total_turnover: parseInt(totalBet)
    };
    const dailyLeaderUpdate = {
        total_points: `daily_leaderboard.total_points + ${parseInt(totalWin)}`,
        total_wins: `daily_leaderboard.total_wins + ${parseInt(totalWin)}`,
        total_turnover: `daily_leaderboard.total_turnover + ${parseInt(totalBet)}`,
    };
    const { data: dailyLdrBoard, error: dailyLdrBoardError } = await insertQuery(
        client,
        tables.DAILY_LEADER,
        dailyLeaderReq,
        {
            conflictColumns: "player_id, leaderboard_date",
            updateData: dailyLeaderUpdate,
            returning: "id"
        }
    );
    if (!dailyLdrBoard?.length || dailyLdrBoardError) {
        throw { message: "something went wrong", status: 400, error: dailyLdrBoardError || "can't upsert daily leader board" };
    };

    /* ----------------------------------------------------
    5. Weekly leaderboard (upsert)
    ---------------------------------------------------- */
    const weekLeaderReq = {
        player_id: userId,
        week_start_date: getWeekStartDate(),
        total_points: parseInt(totalWin),
        total_wins: parseInt(totalWin),
        total_turnover: parseInt(totalBet)
    };
    const weekLeaderUpdate = {
        total_points: `weekly_leaderboard.total_points + ${parseInt(totalWin)}`,
        total_wins: `weekly_leaderboard.total_wins + ${parseInt(totalWin)}`,
        total_turnover: `weekly_leaderboard.total_turnover + ${parseInt(totalBet)}`,
        updated_at: "CURRENT_TIMESTAMP"
    };
    const { data: weekLdrBoard, error: weekLdrBoardError } = await insertQuery(
        client,
        tables.WEEK_LEADER,
        weekLeaderReq,
        {
            conflictColumns: "player_id, week_start_date",
            updateData: weekLeaderUpdate,
            returning: "id"
        }
    );
    if (!weekLdrBoard?.length || weekLdrBoardError) {
        throw { message: "something went wrong", status: 400, error: weekLdrBoardError || "can't upsert daily leader board" };
    };

    return parseInt(updateBal[0].balance) || 0;
};
//#endregion

/* ------------- Base Controller class with common functionality ------------ */
class BaseController {
    static successResponse(data = null, message = PG_MESSAGES.DATA_FOUND.message, status = 200) {
        return { success: true, status, message, data, error: null };
    };

    static errorResponse(message, status = 400, error = "Internal server error") {
        return { success: false, status, message, data: null, error };
    };

    static async createToken(payload) {
        return JWebToken.sign(
            { ...payload, iat: Math.floor(Date.now() / 1000) },
            jwtConfig.secret,
            { expiresIn: jwtConfig.expired }
        );
    };

    static async verifyToken(token) {
        try {
            return JWebToken.verify(token, jwtConfig.secret, { maxAge: jwtConfig.expired, clockTolerance: 30 });
        } catch (error) {
            console.log("Token verification failed:", error?.message || "");
            return null;
        }
    };

    static async hashPassword(password) {
        try {
            const salt = await bcrypt.genSalt(10);
            const hash = await bcrypt.hash(password, salt);
            return { data: hash, error: null };
        } catch (error) {
            console.log("Password hashing error:", error?.message || "");
            return {
                data: null,
                error: error?.message || "Failed to hash password"
            };
        }
    };

    static async verifyPassword(password, hash) {
        try {
            return await bcrypt.compare(password, hash);
        } catch (error) {
            console.log("Password verification error:", error?.message || "");
            return false;
        }
    };

    static sanitizeInput(input) {
        if (typeof input !== "string") return input;
        return input.trim().replace(/'/g, "''");
    };
}

/* ------- User Controller class for handling user-related operations ------- */
class UserController extends BaseController {
    /* ------------------------ Player Register Function ------------------------ */
    async registerPlayer(data) {
        const { username, email, mobileNumber, password, affiliateCode } = data;
        const sanitizedUsername = UserController.sanitizeInput(username);

        // Validate input data before starting transaction
        const validationError = await validate(data, registervalidation);
        if (validationError) return UserController.errorResponse("Register validation error", 400, validationError);

        // Hash password before transaction
        const { data: hashedPassword, error: hashError } = await UserController.hashPassword(password);
        if (hashError) return UserController.errorResponse("Failed to process password", 500, hashError);

        try {
            return await database.withTransaction(async (client) => {
                // Check if player already exists
                const { data: existingUser } = await getDataByField(
                    client,
                    tables.PLAYERS,
                    `username = $1 OR email = $2`,
                    "id",
                    [sanitizedUsername, email]
                );
                if (existingUser?.length) {
                    throw { message: "Username or email already exists", status: 409 };
                };

                // Create new player
                const playerData = {
                    username: sanitizedUsername,
                    email,
                    mobile_number: mobileNumber,
                    password_hash: hashedPassword,
                    affiliate_code: affiliateCode?.trim() || null
                };
                const { data: newPlayer, error: insertError } = await insertQuery(
                    client,
                    tables.PLAYERS,
                    playerData,
                    { returning: "id, username, email, current_balance" }
                );
                if (insertError || !newPlayer?.length) {
                    throw { message: "Failed to create player", status: 400, error: insertError };
                };

                const player = newPlayer[0];

                // Handle affiliate code if provided
                if (affiliateCode?.trim()?.length) {
                    const { error: affError } = await insertQuery(
                        client,
                        tables.AFFILIATES,
                        { affiliate_code: affiliateCode, total_referrals: 1 },
                        {
                            conflictColumns: "affiliate_code",
                            updateData: `total_referrals = ${tables.AFFILIATES}.total_referrals + 1`,
                            returning: "id"
                        }
                    );
                    if (affError) {
                        throw { message: "Invalid affiliate code", status: 400, error: affError };
                    };
                };

                // Create player statistics
                const { error: statsError } = await insertQuery(
                    client,
                    tables.PLAYER_STATS,
                    { player_id: player.id, week_start_date: getWeekStartDate() },
                    { returning: "id" }
                );
                if (statsError) {
                    throw { message: "Failed to initialize player statistics", status: 400, error: statsError };
                }

                // Generate JWT token
                const token = await UserController.createToken({ id: player.id, username: player.username, role: "player" });
                if (!token) {
                    throw { message: "can't creat user", status: 400 };
                }

                return UserController.successResponse(
                    {
                        token,
                        user: {
                            id: player.id,
                            username: player.username,
                            email: player.email,
                            balance: player.current_balance
                        }
                    },
                    "Register data successfully",
                    201
                );
            });
        } catch (error) {
            console.log("Registration Error:", error?.message || "");
            return UserController.errorResponse("An error occurred during registration", error?.status || 500, error?.message);
        }
    };

    /* -------------------------- Player Login Function ------------------------- */
    async loginPlayer(data) {
        const { usernameOrEmail, password } = data;

        // Validate input data
        const validationError = await validate(data, loginValidation);
        if (validationError) return UserController.errorResponse("Login validate error", 400, validationError);

        try {
            return await database.withTransaction(async (client) => {
                // Check if player already exists
                const { data: existingUser, error: existUserError } = await getDataByField(
                    client,
                    tables.PLAYERS,
                    `(username = $1 OR email = $1) AND is_active`,
                    "id, username, email, password_hash, current_balance",
                    [usernameOrEmail]
                );
                if (!existingUser?.length || existUserError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: existUserError };
                };

                const player = existingUser[0];
                const verifyPass = await UserController.verifyPassword(password, player.password_hash);
                if (!verifyPass) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401 };
                };

                const { error: updateError } = await updateQuery(client, tables.PLAYERS, `last_login = CURRENT_TIMESTAMP`, `id = '${player.id}'`);
                if (updateError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: updateError };
                };

                // Generate JWT token
                const token = await UserController.createToken({ id: player.id, username: player.username, role: "player" });
                if (!token) {
                    throw { message: "Can't user login", status: 400 };
                }
                return UserController.successResponse(
                    {
                        token,
                        user: {
                            id: player.id,
                            username: player.username,
                            email: player.email,
                            balance: player.current_balance
                        }
                    },
                    "Login successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Login Error:", error?.message || "");
            return UserController.errorResponse("An error occurred during login", error?.status || 500, error?.message);
        }
    };

    /* ---------------------- Player Reset Balance Function --------------------- */
    async playerResetBalance(data) {
        try {
            return await database.withTransaction(async (client) => {
                const { userId } = data;

                // Check if player data exist
                const { data: playerExist, error: playerExistError } = await getDataByField(
                    client,
                    tables.PLAYERS,
                    `id = $1 AND is_active`,
                    "current_balance",
                    [userId]
                );
                if (!playerExist?.length || playerExistError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: playerExistError || "can't found user" };
                };

                const player = playerExist[0];
                const balance = parseFloat(player.current_balance || 0);
                if (balance >= 500) {
                    throw { message: "Your balance is sufficient.\nNo reset is required", status: 400 };
                };

                const updateData = `current_balance = 10000, total_free_chips_issued = total_free_chips_issued + ${10000 - balance}`;
                const insertChip = { player_id: userId, free_chips: 10000 - balance };
                const [
                    { error: balanceError },
                    { error: chipError }
                ] = await Promise.all([
                    updateQuery(client, tables.PLAYERS, updateData, `id = '${userId}'`),
                    insertQuery(client, tables.CHIPS_HIS, insertChip)
                ]);
                if (balanceError || chipError) {
                    throw { message: "Can't update player balance", status: 400, error: balanceError || chipError };
                };

                return UserController.successResponse({ freeChips: 10000 - balance }, "Balance reset successfully", 200);
            });
        } catch (error) {
            console.log("Balance Reset Error:", error?.message);
            return UserController.errorResponse("An error occurred during reset player's balance", error?.status || 500, error?.message);
        }
    };

    /* ----------------------- Player Get Balance Function ---------------------- */
    async playerBalance(data) {
        try {
            return await database.withTransaction(async (client) => {
                const { userId } = data;

                // Check if player data exist
                const { data: playerExist, error: playerExistError } = await getDataByField(
                    client,
                    tables.PLAYERS,
                    `id = $1 AND is_active`,
                    "current_balance",
                    [userId]
                );
                if (!playerExist?.length || playerExistError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: playerExistError || "can't found user" };
                };

                const player = playerExist[0];
                return UserController.successResponse(
                    { balance: player.current_balance || 0 },
                    "Balance retriving successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Balance get Error:", error?.message || "");
            return UserController.errorResponse("An error occurred during retriving player's balance", error?.status || 500, error?.message);
        }
    };

    /* ------------------------ Get Playere Data Function ----------------------- */
    async playerData(data) {
        try {
            return await database.withTransaction(async (client) => {
                const { userId } = data;

                // Check if player data exist
                const fields = "id, username, email, current_balance";
                const { data: player, error: playerError } = await getDataByField(
                    client,
                    tables.PLAYERS,
                    "id = $1 AND is_active",
                    fields,
                    [userId]
                );
                if (!player?.length || playerError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: playerError || "can't found users" };
                };

                const playerData = player[0];
                return UserController.successResponse(
                    {
                        id: playerData.id,
                        username: playerData.username,
                        email: playerData.email,
                        balance: Number(playerData.current_balance)
                    },
                    "Player data retrived successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Bet place Error:", error?.message || "");
            return UserController.errorResponse("An error occurred during bet place", error?.status || 500, error?.message);
        }
    };

    /* ------------------------ Player Join Game Function ----------------------- */
    async playerGameJoin(data) {
        const { userId, token, ...rest } = data;

        // Validate input data
        const validationError = await validate(rest, gameJoinValidation);
        if (validationError) return UserController.errorResponse("Game join validate error", 400, validationError);

        try {
            return await database.withTransaction(async (client) => {
                const { gameId } = rest;

                // Check If player And Game Data exist
                const [
                    { data: playerExist, error: playerExistError },
                    { data: checkGame, error: gameError }
                ] = await Promise.all([
                    getDataByField(client, tables.PLAYERS, `id = $1 AND is_active`, "current_balance", [userId]),
                    getDataByField(client, tables.GAME, `id = $1 AND is_active`, "id", [gameId])
                ]);
                if (!playerExist?.length || playerExistError) {
                    throw { message: PG_MESSAGES.INVALID_CREDENTIAL.message, status: 401, error: playerExistError || "can't found users" };
                };
                if (!checkGame?.length || gameError) {
                    throw { message: PG_MESSAGES.DATA_NOT_FOUND.message, status: 400, error: gameError || "can't found game" };
                };

                const balance = parseInt(playerExist[0].current_balance);
                const today = new Date().toISOString().split("T")[0];
                const gameSessionReq = {
                    player_id: userId,
                    game_id: gameId,
                    bet_amount: 0,
                    win_amount: 0,
                    balance_before: balance,
                    balance_after: balance,
                    session_date: today
                };
                const updateSession = {
                    balance_before: balance,
                    balance_after: balance,
                }
                const { data: gameSession, error: gameSessionError } = await insertQuery(
                    client,
                    tables.GAME_SESSION,
                    gameSessionReq,
                    {
                        conflictColumns: "player_id, game_id, session_date",
                        updateData: updateSession,
                        returning: "id"
                    });
                if (!gameSession?.length || gameSessionError) {
                    throw { message: "something went wrong", status: 400, error: gameSessionError || "can't create game session" };
                };

                return UserController.successResponse(
                    { balance: balance, sessionId: gameSession[0]?.id },
                    "Game join successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Bet place Error:", error?.message || "");
            return UserController.errorResponse("An error occurred during bet place", error?.status || 500, error?.message);
        }
    };

    /* --------------------- Player place Game bet Function --------------------- */
    async playerPlaceGameBet(data) {
        const { userId, token, ...rest } = data;

        // Validate input data
        const validationError = await validate(rest, gameBetValidation);
        if (validationError) return UserController.errorResponse("Place bet validate error", 400, validationError);

        try {
            return await database.withTransaction(async (client) => {
                const { bets, gameId, sessionId } = rest;

                const gSesFields = "id, matrix_index, bet_amount";
                const [
                    { data: plyrExist, error: plyrExistError },
                    { data: gameExist, error: gameExistError },
                    { data: gSesExist, error: gSesExistError }
                ] = await Promise.all([
                    getDataByField(client, tables.PLAYERS, `id = $1 AND is_active`, "id, current_balance", [userId]),
                    getDataByField(client, tables.GAME, `id = $1 AND is_active`, "id", [gameId]),
                    getDataByField(client, tables.GAME_SESSION, `id = $1 AND session_date = CURRENT_DATE`, gSesFields, [sessionId])
                ]);
                if (!plyrExist?.length || plyrExistError) return UserController.errorResponse(PG_MESSAGES.INVALID_CREDENTIAL.message, 401, plyrExistError);
                if (!gameExist?.length || gameExistError || !gSesExist?.length || gSesExistError) {
                    return UserController.errorResponse(
                        PG_MESSAGES.DATA_NOT_FOUND.message,
                        400,
                        gameExistError || gSesExistError || "can't found data game or session"
                    );
                };

                const currentSession = gSesExist[0];
                const currentIdx = currentSession.matrix_index ?? 0;
                const currentBetAmount = parseInt(currentSession.bet_amount) ?? 0;
                let nextIdx = currentIdx + 1;
                if (currentBetAmount === 0 || nextIdx >= 7) {
                    nextIdx = Math.floor(Math.random() * 7);
                };

                const MATRIX = JSON.parse(RESULT_MATRIX);
                const rule = MATRIX[nextIdx % MATRIX.length];

                const balance = parseInt(plyrExist[0].current_balance);
                const totalBet = bets.reduce((s, b) => s + b.amount, 0);
                if (balance < totalBet) return UserController.errorResponse("Insufficient balance", 400);

                const { winNum, totalWin, isWin } = resolveAllBets(bets, rule);
                const newBalance = balance - totalBet + totalWin;

                const resultBalance = await upsertData_betwise(client, userId, balance, newBalance, totalBet, totalWin, sessionId, isWin, nextIdx);

                return UserController.successResponse(
                    {
                        sessionId,
                        balance: resultBalance,
                        totalBetAmount: totalBet,
                        winNumber: winNum,
                        winAmount: totalWin
                    },
                    "Bet placed successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Bet place Error:", error?.messag || "");
            return UserController.errorResponse("An error occurred during bet place", error?.status || 500, error?.message);
        }
    };

    /* ----------------------- Player Leaderboard Function ---------------------- */
    async playerLeaderBoard(data) {
        let { type } = data;
        if (typeof type !== "string") return UserController.errorResponse("Invalid leaderboard type", 400);
        type = type.toLowerCase();

        // Validate input data
        const validationError = await validate(data, leaderboardValidation);
        if (validationError) return UserController.errorResponse("Leaderboard validation failed", 400, validationError);

        try {
            return await database.withTransaction(async (client) => {
                let result = [];
                let fields, tbls, conditions, whereClause, joinType, orderBy;

                switch (type) {
                    case "daily":
                        const today = new Date().toISOString().split('T')[0];
                        fields = `p.username, dl.total_points, dl.total_wins, dl.rank`;
                        tbls = [
                            `${tables.DAILY_LEADER} AS dl`,
                            `${tables.PLAYERS} AS p`
                        ];
                        const { data: dailyLeader, error: dailyLeaderError } = await dynamicJoinWithoutPagi(
                            client,
                            tbls,
                            fields,
                            ["dl.player_id = p.id"],
                            `dl.leaderboard_date = $1`,
                            ["JOIN"],
                            "dl.total_wins DESC LIMIT 100",
                            [today]
                        );
                        if (dailyLeaderError) {
                            throw { message: "Daily leaderboard data not found", status: 400, error: dailyLeaderError || "Daily leaderboard data not found" };
                        };
                        result = dailyLeader || [];
                        break;

                    case "weekly":
                        const weekStart = getWeekStartDate();
                        fields = `p.username, wl.total_points, wl.total_wins, wl.total_turnover, wl.rank`;
                        tbls = [
                            `${tables.WEEK_LEADER} AS Wl`,
                            `${tables.PLAYERS} AS p`
                        ];
                        const { data: weekLeader, error: weekLeaderError } = await dynamicJoinWithoutPagi(
                            client,
                            tbls,
                            fields,
                            [`wl.player_id = p.id`],
                            `wl.week_start_date = $1`,
                            [`JOIN`],
                            `wl.total_wins DESC LIMIT 100`,
                            [weekStart]
                        );
                        if (weekLeaderError) {
                            throw { message: `Weekly leaderboard data not found`, status: 400, error: weekLeaderError || `Weekly leaderboard data not found` };
                        };
                        result = weekLeader || [];
                        break;

                    default:
                        return UserController.errorResponse(`Invalid leaderboard type`, 400);
                };

                return UserController.successResponse(result, `Leaderboard retrieved successfully`, 200);
            });
        } catch (error) {
            console.log(`Failed to retrieve leaderboard:`, error?.message || ``);
            return UserController.errorResponse(`Failed to retrieve leaderboard`, error?.status || 500, error?.message);
        }
    };
}

module.exports = new UserController();