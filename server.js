require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "global-web-audit-pro" });
});

app.post("/api/diagnostico-integral", (req, res) => {
  const body = req.body || {};
  res.status(200).json({
    ok: true,
    receivedAt: new Date().toISOString(),
    summary: {
      urlSitioWeb: body.urlSitioWeb || "",
      tipoCliente: body.tipoCliente || "PyME",
      giroSector: body.giroSector || "General / Automático",
      ubicacionActual: body.ubicacionActual || "",
      alcanceMercado: body.alcanceMercado || "",
      objetivoPrioritario: body.objetivoPrioritario || ""
    }
  });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`GLOBAL WEB AUDIT PRO escuchando en el puerto ${PORT}`);
});