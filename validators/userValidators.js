const Joi = require("joi");

// Register player validation
exports.registervalidation = Joi.object().keys({
    username: Joi.string().trim().pattern(/^(?![_-])(?=.*[a-zA-Z])[a-zA-Z0-9_-]+$/).required()
        .messages({ "string.pattern.base": "Enter a valid username: Only English letters, digits, underscores (_), and hyphens (-) are allowed. The username must contain at least one English letter and cannot start with an underscore or hyphen." }),
    email: Joi.string().trim().email().required(),
    password: Joi.string().trim().pattern(/^(?=\S+$)(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,50}$/).required()
        .messages({ "string.empty": "Password is required", "string.pattern.base": "Password must be 8–50 characters long, contain at least one uppercase letter, one lowercase letter, one digit, and must not contain spaces" }),
    mobileNumber: Joi.string().trim().required(),
    affiliateCode: Joi.string().trim().allow(null, "").required()
});

// Login Player validation
exports.loginValidation = Joi.object().keys({
    usernameOrEmail: Joi.alternatives().try(
        Joi.string().trim().email().required(),
        Joi.string().trim().pattern(/^(?![_-])(?=.*[a-zA-Z])[a-zA-Z0-9_-]+$/).required().messages({
            "string.pattern.base": "Enter a valid username: Only English letters, digits, underscores (_), and hyphens (-) are allowed. The username must contain at least one English letter and cannot start with an underscore or hyphen."
        })
    ).required().messages({
        "any.required": "Username or email is required",
        "alternatives.match": "Enter a valid username or email"
    }),
    password: Joi.string().trim().pattern(/^(?=\S+$)(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,50}$/).required().messages({
        "string.empty": "Password is required",
        "string.pattern.base": "Password must be 8–50 characters long, contain at least one uppercase letter, one lowercase letter, one digit, and must not contain spaces"
    })
});

// Player join Game validation
exports.gameJoinValidation = Joi.object().keys({
    gameId: Joi.string().trim().required(),
});

// Player place bet in game validation
exports.gameBetValidation = Joi.object().keys({
    gameId: Joi.string().trim().required(),
    sessionId: Joi.string().trim().required(),
    bets: Joi.array().items(Joi.object().keys({
        type: Joi.string().trim().required(),
        amount: Joi.number().integer().required()
    })).required()
});

// Player leader board validation
exports.leaderboardValidation = Joi.object().keys({
    type: Joi.string().trim().valid("daily", "weekly").required()
});