const cron = require("node-cron");

const database = require("../configs/database.js");
const { getDataByField, updateQuery } = require("../models/queryModel.js");

const tbl1 = "public.players";

/* ----------- Daily Player Balance Chips Reset 10,000 At 00:01 AM ---------- */
const dailyChipReset_func = async () => {
    try {
        await database.withTransaction(async (client) => {
            const { data: plyrList, error: plyrListError } = await getDataByField(client, tbl1, `is_active`, "id, current_balance, last_daily_reset");
            if (plyrListError) { throw plyrListError; };

            const today = new Date().toISOString().split("T")[0];
            for (const player of plyrList || []) {
                const lastReset = player.last_daily_reset
                    ? new Date(player.last_daily_reset).toISOString().split("T")[0]
                    : null;
                if (lastReset === today) continue;

                let updateData;
                if (Number(player.current_balance) < 10000) {
                    const addBal = 10000 - Number(player.current_balance);
                    updateData = `
                        current_balance = 10000,
                        total_free_chips_issued = total_free_chips_issued + ${addBal},
                        last_daily_reset = CURRENT_TIMESTAMP
                    `;
                } else {
                    updateData = `last_daily_reset = CURRENT_TIMESTAMP`;
                };
                const { error: balUpdateError } = await updateQuery(client, tbl1, updateData, { id: player.id });
                if (balUpdateError) { throw balUpdateError; };
            }
        });
    } catch (error) {
        console.log("Daily chips reset rolled back:", error?.message || "");
    }
};

cron.schedule("1 0 * * *", dailyChipReset_func);