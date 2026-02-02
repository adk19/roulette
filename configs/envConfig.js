module.exports = {
    // Cors Origin function
    corsOrigin: () => {
        if (!process.env.ORIGIN) return [];
        return process.env.ORIGIN.split(",").map(origin => origin.trim()).filter(Boolean);
    },

    // Database connection configuration json
    dbConfig: {
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT,
        max: Number(process.env.DB_POOL_MAX),   // Pool sizing

        idleTimeoutMillis: Number(process.env.DB_POOL_IDLE_TIMEOUT),    // Close idle clients
        connectionTimeoutMillis: Number(process.env.DB_POOL_CONN_TIMEOUT),  // Fail fast if DB is unreachable
        allowExitOnIdle: false,

        ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,

        keepAlive: true,    // TCP stability
        keepAliveInitialDelayMillis: Number(process.env.DB_POOL_ALIVE_DELAY),

        query_timeout: Number(process.env.DB_QUERY_TIMEOUT),    // Client-side
        statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT),    // Server-side
        idle_in_transaction_session_timeout: Number(process.env.DB_SESSION_TIMEOUT)
    },

    // Socket connection configuration variable
    socketConfig: {
        timeout: Number(process.env.PING_TIMEOUT),
        interval: Number(process.env.PING_INTERVAL),
        buffer_size: process.env.HTTP_BUFFER_SIZE
    },

    // JWT configuration variable
    jwt: {
        secret: process.env.JWT_SECRET,
        expired: process.env.JWT_EXPIRED
    },

    // Game Result metrix
    res_matrix: process.env.RESULT_MATRIX
};