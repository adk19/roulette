exports.getDataByField = async (client, tbl, cond, fields = "*", values = []) => {
    let obj = { error: null, data: null };
    try {
        let sql = `SELECT ${fields} FROM ${tbl}`;
        if (cond) { sql += ` WHERE ${cond}` };

        // console.log(sql, values, "== sql ==");
        const { rows } = await client.query(sql, values);

        obj.data = rows;
    } catch (error) {
        console.log(error?.message, "=== getDataByField_ERROR ===");
        obj.error = error?.message || "Error occure during found data";
    };
    return obj;
};

exports.insertQuery = async (client, table, insertData, { conflictColumns = null, updateData = null, whereData = null, returning = "*" } = {}) => {
    let obj = { error: null, data: null };
    try {
        const columns = Object.keys(insertData);
        const values = [];
        let paramIndex = 1;

        const insertValues = columns.map(key => {
            const val = insertData[key];
            values.push(typeof val === "object" && val !== null ? JSON.stringify(val) : val);
            return `$${paramIndex++}`;
        });

        let sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${insertValues.join(", ")})`;

        // ON CONFLICT
        if (conflictColumns && updateData) {
            let setClause = "";
            let whereClause = "";

            if (typeof updateData === "string") {
                setClause = updateData;
            } else {
                const setParts = [];
                for (const key of Object.keys(updateData)) {
                    setParts.push(`${key} = ${updateData[key]}`);
                };
                setClause = setParts.join(", ");
            };

            if (whereData) {
                if (typeof whereData === "string") {
                    whereClause = whereData;
                } else {
                    const whereParts = [];
                    for (const [key, val] of Object.entries(whereData)) {
                        whereParts.push(`${key} = $${paramIndex++}`);
                        values.push(val);
                    };
                    whereClause = whereParts.join(" AND ");
                };
            };

            sql += ` ON CONFLICT (${conflictColumns}) DO UPDATE SET ${setClause}`;
            if (whereClause) sql += ` WHERE ${whereClause}`;
        };

        if (returning) sql += ` RETURNING ${returning}`;

        // console.log(sql, values, "=== SQL ===");
        const { rows } = await client.query(sql, values);
        obj.data = rows;
    } catch (error) {
        console.log(error?.message, "=== insertQuery_ERROR ===");
        obj.error = error?.message || "Error occure during inserting data";
    };

    return obj;
};

exports.updateQuery = async (client, tbl, updateData, whereData, returnData = "*") => {
    let obj = { data: null, error: null };
    try {
        let setClause = "";
        let whereClause = "";
        let values = [];
        let paramIndex = 1;

        // SET Clause
        if (updateData && typeof updateData === "string") {
            setClause = updateData;
        } else if (updateData && typeof updateData === "object") {
            setClause = Object.entries(updateData).map(([key, val]) => {
                values.push(typeof val === "object" && val !== null ? JSON.stringify(val) : val);
                return `${key} = $${paramIndex++}`;
            }).join(", ");
        } else {
            obj.error = "Invalid updateData";
        };

        // WHERE Clause
        if (whereData && typeof whereData === "string") {
            whereClause = whereData;
        } else if (whereData && typeof whereData === "object") {
            whereClause = Object.entries(whereData).map(([key, val]) => {
                values.push(typeof val === "object" && val !== null ? JSON.stringify(val) : val);
                return `${key} = $${paramIndex++}`;
            }).join(" AND ");
        } else {
            obj.error = "Invalid whereclause Data";
        };

        if (setClause?.length) {
            let sql = `UPDATE ${tbl} SET ${setClause}`;
            if (whereClause?.length) sql += ` WHERE ${whereClause}`;
            if (returnData) sql += ` RETURNING ${returnData}`;

            // console.log(sql, values, "=== sql ===");
            const { rows } = await client.query(sql, values);
            obj.data = rows;
        } else {
            obj.error = "Invalid updateData reqeust";
        }
    } catch (error) {
        console.log(error?.message, "=== updateQuery_ERROR ===");
        obj.error = error?.message || "Error occure during updating data";
    };
    return obj;
};

exports.deleteQuery = async (client, tbl, whereClause, returnData) => {
    const obj = { data: null, error: null }
    try {
        let sql = `DELETE FROM ${tbl} WHERE ${whereClause}`;
        if (returnData) sql += ` RETURNING ${returnData}`;

        // console.log(sql, "=== sql ===");
        const { rows } = await client.query(sql);

        obj.data = rows;
    } catch (error) {
        console.log(error?.message, "=== deleteQuery_ERROR ===");
        obj.error = error?.message || "Error occure during deleting data";
    };
    return obj;
};

exports.paginationQuery = async (client, tbl, condition, fields, page, limit, search, column, orderBy) => {
    let obj = { data: null, error: null };
    try {
        const offset = (page - 1) * limit;
        const searchText = search?.replace(/\\/g, "\\\\").replace(/_/g, "\\_").replace(/%/g, "\\%") || "";
        const hasSearch = Boolean(searchText);

        let searchCondition = "";
        const searchParams = [];

        if (hasSearch) {
            const searchValue = `%${searchText}%`;
            searchCondition = column.map((col, ind) => `${col} ILIKE $${ind + 1}`).join(" OR ");
            searchParams.push(...column.map(() => searchValue));
        }

        const baseWhere = `${condition}${hasSearch ? ` AND (${searchCondition})` : ""}`;
        const query = `
            WITH DataQuery AS (
                SELECT ${fields}, ROW_NUMBER() OVER (ORDER BY ${orderBy}) AS row_num
                FROM ${tbl}
                WHERE ${baseWhere}
            )
            SELECT (SELECT COUNT(*) FROM DataQuery) AS totalcount, *
            FROM DataQuery
            WHERE row_num BETWEEN $${searchParams.length + 1} AND $${searchParams.length + 2};`;
        const params = [...searchParams, offset + 1, offset + limit];

        // console.log(query, params, "== query ==");
        const { rows } = await client.query(query, params);

        obj.data = {
            totalcount: Number(rows[0]?.totalcount || 0),
            data: rows.map(row => {
                const { totalcount, row_num, ...data } = row;
                return data;
            }),
        };
        return obj;
    } catch (error) {
        console.log(error?.message, "=== paginationQuery_ERROR ===");
        obj.error = error?.message || "Error occure during retriving data";
    }
    return obj;
};
