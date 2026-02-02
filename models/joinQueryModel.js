exports.dynamicJoinWithoutPagi = async (client, tbls, fields, conditions, whereClause, joinType, orderBy, values) => {
    let obj = { data: null, error: null };
    try {
        let sql = `SELECT ${fields} FROM ${tbls[0]}`;
        for (let x = 1; x < tbls.length; x++) {
            sql += ` ${joinType[x - 1]} ${tbls[x]} ON ${conditions[x - 1]}`;
        };
        if (whereClause) {
            sql += ` WHERE ${whereClause}`;
        };
        if (orderBy) {
            sql += ` ORDER BY ${orderBy}`;
        };

        // console.log(sql, values, "=== SQL ===");
        const { rows } = await client.query(sql, values);
        obj.data = rows;
    } catch (error) {
        console.log(error?.message, "== dynamicJoinWithoutPagi_ERROR ==");
        obj.error = error?.message || "Internal server error";
    };
    return obj;
};
