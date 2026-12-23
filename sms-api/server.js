const express = require("express");

const app = express();
app.use(express.json({ limit: "10kb" }));

const PORT = process.env.PORT || 10000;
const SITE_ORIGIN = process.env.SITE_ORIGIN;

app.use((req, res, next) => {
  const origin = req.get("origin");

  if (origin && origin !== SITE_ORIGIN) {
    return res.status(403).json({ error: "Origin refusée" });
  }

  res.setHeader("Access-Control-Allow-Origin", SITE_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

const requests = new Map();

app.get("/", (req, res) => {
  res.send("Portfolio SMS API opérationnelle");
});

app.post("/send-sms", async (req, res) => {
  const ip = req.ip;
  const now = Date.now();
  const previous = requests.get(ip) || [];

  const recent = previous.filter(t => now - t < 10 * 60 * 1000);

  if (recent.length >= 3) {
    return res.status(429).json({ error: "Trop de tentatives" });
  }

  recent.push(now);
  requests.set(ip, recent);

  const { name, subject } = req.body || {};

  if (
    typeof name !== "string" ||
    typeof subject !== "string" ||
    name.length > 80 ||
    subject.length > 100
  ) {
    return res.status(400).json({ error: "Données invalides" });
  }

  const { VONAGE_API_KEY, VONAGE_API_SECRET, VONAGE_TO, VONAGE_FROM } = process.env;

  if (!VONAGE_API_KEY || !VONAGE_API_SECRET || !VONAGE_TO || !VONAGE_FROM) {
    return res.status(500).json({ error: "Configuration SMS incomplète" });
  }

  const credentials = Buffer
    .from(`${VONAGE_API_KEY}:${VONAGE_API_SECRET}`)
    .toString("base64");

  const body = new URLSearchParams({
    from: VONAGE_FROM,
    to: VONAGE_TO,
    text: `Portfolio Ziyed : nouveau message de ${name}. Sujet : ${subject}. Consulte tes e-mails pour le contenu.`
  });

  try {
     const response = await fetch("https://rest.nexmo.com/sms/json", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    });

    const data = await response.json();
    const message = data.messages && data.messages[0];

    if (!response.ok || !message || message.status !== "0") {
      console.error("Réponse complète Vonage :", JSON.stringify(data, null, 2));
      return res.status(502).json({ error: "Échec de l'envoi SMS" });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("Erreur serveur :", error);
    res.status(500).json({ error: "Erreur serveur SMS" });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`SMS API démarrée sur le port ${PORT}`);
});
