require("dotenv").config();
const { Pool } = require("pg");
const { dbConfig } = require("./envConfig");

class Database {
    constructor() {
        this.pool = new Pool({
            ...dbConfig,
            options: `-c timezone=${process.env.DB_TIME_ZONE}`
        });
        this.registerPoolEvents();
    }

    registerPoolEvents() {
        this.pool.on("connect", (client) => {
            console.log("PostgreSQL client connected");
            client.query(`SET statement_timeout = ${Number(dbConfig.statement_timeout) || 30000}`);
        });
        this.pool.on("error", (err) => {
            console.log("Unexpected PostgreSQL pool error:", { message: err?.message || "", code: err.code });
            process.exit(1);
        });
    }

    // Query
    async query(text, params, client) {
        const start = Date.now();

        try {
            if (!client) {
                client = await this.pool.connect();
                await client.query("SET TIME ZONE 'UTC'");
                // Set timeouts for new connections
                await client.query(`SET statement_timeout = ${Number(dbConfig.statement_timeout) || 30000}`);
                await client.query(`SET idle_in_transaction_session_timeout = ${Number(dbConfig.idle_in_transaction_session_timeout) || 60000}`);
            }

            const res = await client.query({
                text: text,
                values: params,
                timeout: parseInt(dbConfig.query_timeout || "60000", 10)
            });

            // const duration = Date.now() - start;
            // if (duration > 1000) { // Only log slow queries
            //     console.log("Executed query", {
            //         text: text.length > 200 ? `${text.substring(0, 200)}...` : text,
            //         duration: `${duration}ms`,
            //         rows: res.rowCount,
            //         params: params ? "[...]" : "none"
            //     });
            // }

            return res;
        } catch (error) {
            console.log(`Query failed:`, {
                error: error.message,
                code: error.code,
                query: text.length > 200 ? `${text.substring(0, 200)}...` : text,
                params: params ? "[...]" : "none",
                stack: error.stack
            });
            throw error;
        } finally {
            if (client) {
                try {
                    // Reset the client before releasing
                    await client.query("RESET ALL");
                    client.release();
                } catch (releaseError) {
                    console.log("Error releasing client:", releaseError);
                }
            }
        }
    };

    // Validate DB connectivity at startup
    async healthCheck() {
        try {
            await this.pool.query("SELECT 1");
            return true;
        } catch (err) {
            console.log("Database health check failed:", err?.message || "");
            return false;
        }
    }

    // Graceful shutdown
    async close() {
        console.log("Closing PostgreSQL pool...");
        await this.pool.end();
    }

    // Identify retryable errors
    isConnectionError(err) {
        return (
            err.code === "ECONNRESET" ||
            err.code === "ECONNREFUSED" ||
            err.code === "ETIMEDOUT" ||
            err.code === "25P03" || // idle-in-transaction timeout
            err.code === "57P01" || // admin shutdown
            err.code === "57P02" || // crash shutdown
            err.code === "08006" || // connection failure
            err.message?.toLowerCase().includes("connection")
        );
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Transaction helper method
    async withTransaction(callback) {
        const client = await this.pool.connect();
        try {
            await client.query("BEGIN");

            // Set timeouts for transaction
            await client.query(`SET statement_timeout = ${Number(dbConfig.statement_timeout) || 30000}`);
            await client.query(`SET idle_in_transaction_session_timeout = ${Number(dbConfig.idle_in_transaction_session_timeout) || 60000}`);

            const result = await callback(client);
            await client.query("COMMIT");
            return result;
        } catch (error) {
            await client.query("ROLLBACK");
            console.log('Transaction rolled back:', error?.message || "");
            throw error;
        } finally {
            client.release();
        }
    }
}

module.exports = new Database();
