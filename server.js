import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionStatus } from "genlayer-js/types";

const CONTRACT_ADDRESS = "0xb489008D3D6e704D28BE5102c7c075AF40eFAf68";
const PORT = process.env.PORT || 8787;

// client for studionet (Studio network)
const client = createClient({
  chain: studionet,
  endpoint: "https://studio.genlayer.com/api",
  account: createAccount(),
});

let inited = false;
async function ensureInit() {
  if (inited) return;
  await client.initializeConsensusSmartContract();
  inited = true;
}

const app = express();
app.use(cors());
app.use(express.json());

// --- API ---
app.post("/weather", async (req, res) => {
  try {
    await ensureInit();
    console.log("POST /weather", req.body);


    const city = String(req.body?.city ?? "").trim();
    if (!city) return res.status(400).json({ error: "EMPTY_CITY" });

    const hash = await client.writeContract({
      address: CONTRACT_ADDRESS,
      functionName: "update_weather",
      args: [city],
      value: 0,
    });

    await client.waitForTransactionReceipt({
      hash,
      status: TransactionStatus.FINALIZED,
      retries: 60,
      interval: 2000,
    });

    app.get("/health", (req,res) => res.json({ ok: true }));


    // MVP protection: if the city is not updated, it means rollback/error
    const lastCity = await client.readContract({
      address: CONTRACT_ADDRESS,
      functionName: "get_last_city",
      args: [],
    });

    if ((lastCity ?? "").toLowerCase() !== city.toLowerCase()) {
      return res.status(400).json({ error: "CITY_NOT_FOUND_OR_TX_FAILED", hash });
    }

    const weatherJsonStr = await client.readContract({
      address: CONTRACT_ADDRESS,
      functionName: "get_last_weather",
      args: [],
    });

    res.json({ hash, weather: JSON.parse(weatherJsonStr) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e?.message ?? String(e) });
  }
});

// --- Serve frontend (dist) ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, "dist")));

// SPA fallback — IMPORTANT: must be AFTER /weather
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});


app.listen(PORT, () => console.log(`Listening on :${PORT}`));
