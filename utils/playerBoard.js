const crypto = require("crypto");

const betPlaces = {
    "CoinFor0": [0],
    "CoinFor1": [1],
    "CoinFor2": [2],
    "CoinFor3": [3],
    "CoinFor4": [4],
    "CoinFor5": [5],
    "CoinFor6": [6],
    "CoinFor7": [7],
    "CoinFor8": [8],
    "CoinFor9": [9],
    "CoinFor10": [10],
    "CoinFor11": [11],
    "CoinFor12": [12],
    "CoinFor13": [13],
    "CoinFor14": [14],
    "CoinFor15": [15],
    "CoinFor16": [16],
    "CoinFor17": [17],
    "CoinFor18": [18],
    "CoinFor19": [19],
    "CoinFor20": [20],
    "CoinFor21": [21],
    "CoinFor22": [22],
    "CoinFor23": [23],
    "CoinFor24": [24],
    "CoinFor25": [25],
    "CoinFor26": [26],
    "CoinFor27": [27],
    "CoinFor28": [28],
    "CoinFor29": [29],
    "CoinFor30": [30],
    "CoinFor31": [31],
    "CoinFor32": [32],
    "CoinFor33": [33],
    "CoinFor34": [34],
    "CoinFor35": [35],
    "CoinFor36": [36],
    "CoinFor1-4": [1, 4],
    "CoinFor2-1": [2, 1],
    "CoinFor2-5": [2, 5],
    "CoinFor3-2": [3, 2],
    "CoinFor3-6": [3, 6],
    "CoinFor4-7": [4, 7],
    "CoinFor5-4": [5, 4],
    "CoinFor5-8": [5, 8],
    "CoinFor6-9": [6, 9],
    "CoinFor6-5": [6, 5],
    "CoinFor9-8": [9, 8],
    "CoinFor8-7": [8, 7],
    "CoinFor7-10": [7, 10],
    "CoinFor8-11": [8, 11],
    "CoinFor9-12": [9, 12],
    "CoinFor10-13": [10, 13],
    "CoinFor11-10": [11, 10],
    "CoinFor11-14": [11, 14],
    "CoinFor12-11": [12, 11],
    "CoinFor12-15": [12, 15],
    "CoinFor13-16": [13, 16],
    "CoinFor14-13": [14, 13],
    "CoinFor14-17": [14, 17],
    "CoinFor15-18": [15, 18],
    "CoinFor15-14": [15, 14],
    "CoinFor16-19": [16, 19],
    "CoinFor17-16": [17, 16],
    "CoinFor17-20": [17, 20],
    "CoinFor18-17": [18, 17],
    "CoinFor18-21": [18, 21],
    "CoinFor19-22": [19, 22],
    "CoinFor20-19": [20, 19],
    "CoinFor20-23": [20, 23],
    "CoinFor21-20": [21, 20],
    "CoinFor21-24": [21, 24],
    "CoinFor22-25": [22, 25],
    "CoinFor23-22": [23, 22],
    "CoinFor23-26": [23, 26],
    "CoinFor24-23": [24, 23],
    "CoinFor24-27": [24, 27],
    "CoinFor25-28": [25, 28],
    "CoinFor26-25": [26, 25],
    "CoinFor26-29": [26, 29],
    "CoinFor27-26": [27, 26],
    "CoinFor27-30": [27, 30],
    "CoinFor28-31": [28, 31],
    "CoinFor29-28": [29, 28],
    "CoinFor29-32": [29, 32],
    "CoinFor30-29": [30, 29],
    "CoinFor30-33": [30, 33],
    "CoinFor31-34": [31, 34],
    "CoinFor32-31": [32, 31],
    "CoinFor32-35": [32, 35],
    "CoinFor33-32": [33, 32],
    "CoinFor33-36": [33, 36],
    "CoinFor35-34": [35, 34],
    "CoinFor36-35": [36, 35],
    "CoinFor2-5-1-4": [2, 5, 1, 4],
    "CoinFor3-2-6-5": [3, 6, 5, 2],
    "CoinFor5-4-7-8": [5, 4, 7, 8],
    "CoinFor6-5-9-8": [6, 5, 9, 8],
    "CoinFor8-7-10-11": [8, 7, 10, 11],
    "CoinFor9-8-12-11": [9, 8, 12, 11],
    "CoinFor10-11-13-14": [10, 11, 13, 14],
    "CoinFor12-11-15-14": [12, 11, 15, 14],
    "CoinFor13-14-16-17": [13, 14, 16, 17],
    "CoinFor15-14-18-17": [15, 14, 18, 17],
    "CoinFor16,17,19,20": [16, 17, 19, 20],
    "CoinFor18-17-21-20": [18, 17, 21, 20],
    "CoinFor19-20-22-23": [19, 20, 22, 23],
    "CoinFor21-20-24-23": [21, 20, 24, 23],
    "CoinFor22-23-25-26": [22, 23, 25, 26],
    "CoinFor24-23-27-26": [24, 23, 27, 26],
    "CoinFor25-26-28-29": [25, 26, 28, 29],
    "CoinFor27-26-30-29": [27, 26, 30, 29],
    "CoinFor28-29-31-32": [28, 29, 31, 32],
    "CoinFor30-29-33-32": [30, 29, 33, 32],
    "CoinFor31-32-34-35": [31, 32, 34, 35],
    "CoinFor33-32-36-35": [33, 32, 36, 35],
    "CoinFor1TO12": [3, 2, 1, 6, 5, 4, 9, 8, 7, 12, 11, 10],
    "CoinFor13TO24": [15, 14, 13, 18, 17, 16, 21, 20, 19, 24, 23, 22],
    "CoinFor25TO36": [27, 26, 25, 30, 29, 28, 33, 32, 31, 36, 35, 34],
    "CoinForI2TO1": [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
    "CoinForII2TO1": [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
    "CoinForIII2TO1": [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
    "CoinFor1TO18": [3, 2, 1, 6, 5, 4, 9, 8, 7, 12, 11, 10, 15, 14, 13, 18, 17, 16],
    "CoinFor19TO36": [27, 26, 25, 30, 29, 28, 33, 32, 31, 36, 35, 34, 21, 20, 19, 24, 23, 22],
    "ODD": [3, 9, 15, 21, 27, 33, 5, 11, 17, 23, 29, 35, 1, 7, 13, 19, 25, 31],
    "EVEN": [6, 12, 18, 24, 30, 36, 2, 8, 14, 20, 26, 32, 4, 10, 16, 22, 28, 34],
    "RED": [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36],
    "BLACK": [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35]
}

const PAYOUT = {
    1: 35,  // Straight
    2: 17,  // Split
    4: 8,   // Corner
    12: 2,  // Dozen / Column
    18: 1   // RED_BLACK / EVEN_ODD / FOR 1-18 / FOR 19-36
};

const resolveSingleBet = (bet, winningNumber) => {
    const numbers = betPlaces[bet.type];
    if (!numbers) return 0;

    // Zero rule
    if (winningNumber === 0 && numbers.length !== 1) return 0;

    // Loss
    if (!numbers.includes(winningNumber)) return 0;

    const multiplier = PAYOUT[numbers.length] ?? 0;
    return bet.amount + (bet.amount * multiplier) ;
};

function calculateExposure(bets) {
    const exposure = {};
    for (let n = 0; n <= 36; n++) exposure[n] = 0;

    for (const bet of bets) {
        const nums = betPlaces[bet.type];
        if (!nums) continue;

        const multiplier = PAYOUT[nums.length] ?? 0;
        for (const n of nums) {
            exposure[n] += bet.amount * multiplier;
        }
    }
    return exposure;
}

function pickNumberByRule(bets, rule) {
    const exposure = calculateExposure(bets);
    const nums = Object.keys(exposure).map(Number);

    const randomPick = arr => arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;

    switch (rule) {
        case "LOSS": {
            const minExposure = Math.min(...nums.map(n => exposure[n]));
            const candidates = nums.filter(n => exposure[n] === minExposure);
            return randomPick(candidates);
        }

        case "WIN_SMALL": {
            const smallWinLimit = 1000;
            const candidates = nums.filter(n => exposure[n] > 0 && exposure[n] <= smallWinLimit);

            return randomPick(candidates) ?? randomPick(nums);
        }

        case "WIN_BIG": {
            const bigWinThreshold = 3000;
            const candidates = nums.filter(n => exposure[n] >= bigWinThreshold);
            if (candidates.length) {
                return candidates.sort((a, b) => exposure[b] - exposure[a])[0];
            };

            return randomPick(nums);
        }

        default:
            return crypto.randomInt(0, 37);
    }
}

function resolveAllBets(bets, rule) {
    console.log(rule, "==1");
    if (rule === "WIN_BIG") {
        const roll = crypto.randomInt(1, 101);
        console.log(roll, "== roll ");
        if (roll <= 20) rule = "WIN_BIG";
        rule = "WIN_SMALL";
    };

    const winNum = pickNumberByRule(bets, rule);

    let totalWin = 0;
    for (const bet of bets) {
        totalWin += resolveSingleBet(bet, winNum);
    };

    return { winNum, totalWin, isWin: totalWin > 0 };
}

module.exports = { resolveAllBets };