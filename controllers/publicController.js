const database = require("../configs/database.js");
const { getDataByField } = require("../models/queryModel.js");
const { PG_MESSAGES } = require("../utils/responses.js");

// Table names as constants
const tables = {
    IMGS: "images",
    GAME: "games"
};

/* ------------- Base Controller class with common functionality ------------ */
class BaseController {
    static successResponse(data = null, message = PG_MESSAGES.DATA_FOUND.message, status = 200) {
        return { success: true, status, message, data, error: null };
    };

    static errorResponse(message, status = 400, error = "Internal server error") {
        return { success: false, status, message, data: null, error };
    };

    static sanitizeInput(input) {
        if (typeof input !== "string") return input;
        return input.trim().replace(/'/g, "''");
    };
}

/* ---------------------------- Public Controller --------------------------- */
class PublicController extends BaseController {
    async getBannerImages() {
        try {
            return await database.withTransaction(async (client) => {
                const { data: imgList, error: imgError } = await getDataByField(
                    client,
                    tables.IMGS,
                    `is_active`,
                    `id, file_name AS name, file_url AS url, mime_type`
                );
                if (imgError) {
                    throw { message: PG_MESSAGES.DATA_NOT_FOUND.message, status: 400, error: imgError || "Can't found data" };
                };

                return PublicController.successResponse(
                    imgList,
                    "Banner images retrivied successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Banner list Error:", error);
            return PublicController.errorResponse("An error occurred during retriving banner images", error?.status || 500, error?.message);
        }
    };

    async getGameList() {
        try {
            return await database.withTransaction(async (client) => {
                const { data: imgList, error: imgError } = await getDataByField(
                    client,
                    tables.GAME,
                    `is_active`,
                    `id, name, image, redirect_url AS url`
                );
                if (imgError) {
                    throw { message: PG_MESSAGES.DATA_NOT_FOUND.message, status: 400, error: imgError };
                };

                return PublicController.successResponse(
                    imgList,
                    "Games retrivied successfully",
                    200
                );
            });
        } catch (error) {
            console.log("Game list Error:", error);
            return PublicController.errorResponse("An error occurred during retriving game list", error?.status || 500, error?.message);
        }
    }
};

module.exports = new PublicController();