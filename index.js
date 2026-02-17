const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");
const cron = require("node-cron");
const fs = require("fs");
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const width = 800;
const height = 400;
const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
const express = require("express");
const app = express();

app.get("/", (req, res) => {
  res.send("Bot ishlayapti 🚀");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Server running...");
});


// ===== CONFIG =====
const token = process.env.BOT_TOKEN;
const channelUsername = "@NFTEME";
const bot = new TelegramBot(token, { polling: true });

const FILE_NAME = "message.json";

// ===== MESSAGE ID LOAD =====
let messageId = null;

if (fs.existsSync(FILE_NAME)) {
    const data = JSON.parse(fs.readFileSync(FILE_NAME));
    messageId = data.messageId;
}

// ===== TON PRICE =====
async function getTonAnalysis() {
    try {
        const response = await axios.get(
            "https://api.binance.com/api/v3/klines?symbol=TONUSDT&interval=1h&limit=25"
        );

        const klines = response.data;

        const closes = klines.map(k => parseFloat(k[4]));
        const highs = klines.map(k => parseFloat(k[2]));
        const lows = klines.map(k => parseFloat(k[3]));

        const currentPrice = closes[closes.length - 1];

        function percentChange(hoursAgo) {
            const oldPrice = closes[closes.length - 1 - hoursAgo];
            return (((currentPrice - oldPrice) / oldPrice) * 100).toFixed(2);
        }

        const usdResponse = await axios.get(
            "https://open.er-api.com/v6/latest/USD"
        );

        const usdToUzs = usdResponse.data.rates.UZS;

        return {
            currentUsd: currentPrice.toFixed(3),
            currentUzs: (currentPrice * usdToUzs).toLocaleString("en-US", {
                maximumFractionDigits: 0,
            }),
            h2: percentChange(2),
            h6: percentChange(6),
            h12: percentChange(12),
            h24: percentChange(24),
            high24: Math.max(...highs).toFixed(3),
            low24: Math.min(...lows).toFixed(3),
            chartData: closes.slice(-24)
        };

    } catch (error) {
        console.error("Analysis xato:", error.message);
        return null;
    }
}







// ===== CREATE OR EDIT =====
async function createOrUpdatePost() {

    const data = await getTonAnalysis();
    if (!data) return;

    function formatChange(value) {
        const num = parseFloat(value);
        return num >= 0
            ? `🟢 +${num}%`
            : `🔴 ${num}%`;
    }

    const text = `
💎 TON LIVE ANALYTICS

💵 USD: $${data.currentUsd}
🇺🇿 UZS: ${data.currentUzs} so'm

📈 24h High: $${data.high24}
📉 24h Low: $${data.low24}

⏱ 2h: ${formatChange(data.h2)}
⏱ 6h: ${formatChange(data.h6)}
⏱ 12h: ${formatChange(data.h12)}
⏱ 24h: ${formatChange(data.h24)}

🕒 ${new Date().toLocaleTimeString()}
`;

    try {
        if (!messageId) {
            const sent = await bot.sendMessage(channelUsername, text);
            messageId = sent.message_id;
            fs.writeFileSync(FILE_NAME, JSON.stringify({ messageId }));
        } else {
            await bot.editMessageText(text, {
                chat_id: channelUsername,
                message_id: messageId,
            });
        }
    } catch (error) {
        console.error("Post xato:", error.message);
    }
}



// ===== CRON =====
cron.schedule("* * * * *", () => {
    createOrUpdatePost();
});

async function generateChart(data) {
    const configuration = {
        type: 'line',
        data: {
            labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
            datasets: [{
                label: 'TON Price (USD)',
                data: data,
                borderColor: 'cyan',
                backgroundColor: 'rgba(0,255,255,0.2)',
                tension: 0.4
            }]
        },
        options: {
            plugins: {
                legend: { labels: { color: 'white' } }
            },
            scales: {
                x: { ticks: { color: 'white' } },
                y: { ticks: { color: 'white' } }
            }
        }
    };

    return await chartJSNodeCanvas.renderToBuffer(configuration);
}


console.log("Bot ishlayapti...");
