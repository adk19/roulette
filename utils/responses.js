/* ----------------------------- Common Message ----------------------------- */
const PG_MESSAGES = {
    DATA_FOUND: { code: -1, success: true, message: "Data found" },
    DATA_NOT_FOUND: { code: -1, success: false, message: "Data not found" },
    DATA_EXISTS: { code: -1, success: false, message: "Data already exists" },
    DATA_CREATED: { code: 0, success: true, message: "Data created successfully" },
    DATA_UPDATED: { code: 0, success: true, message: "Data updated successfully" },
    DATA_DELETED: { code: 0, success: true, message: "Data deleted successfully" },
    INVALID_CREDENTIAL: { code: -1, success: false, message: "Invalid credentials" },
}

/* --------------- Translate PostgreSQL error to JSON response -------------- */
function mapPgError(error) {
    if (!error) {
        return { code: 1, success: false, message: "Unknown database error" };
    }

    switch (error.code) {
        case "23505":
            return { code: 1, success: false, message: "Data already exists" };

        case "23503":
            return { code: 1, success: false, message: "Related data not found" };

        case "23502":
            return { code: 1, success: false, message: "Required field missing" };

        case "22P02":
            return { code: 1, success: false, message: "Invalid input format" };

        case "42P01":
            return { code: 1, success: false, message: "Database table not found" };

        case "42703":
            return { code: 1, success: false, message: "Database column not found" };

        case "57014":
            return { code: 1, success: false, message: "Database query timeout" };

        case "08006":
        case "57P01":
            return { code: 1, success: false, message: "Database connection unavailable" };

        default:
            return { code: 1, success: false, message: "Database operation failed" };
    }
}

module.exports = { PG_MESSAGES, mapPgError };
