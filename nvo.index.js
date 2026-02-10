/*************************************************
 * SISTEMA REGISTRO DOCUMENTAL – TODO EN 1 ARCHIVO
 * Backend + Frontend + Auth + Archivos
 *************************************************/

import express from "express";
import cors from "cors";
import admin from "firebase-admin";
import multer from "multer";
import fs from "fs";

const app = express();
app.use(cors());
app.use(express.json());

// ======================
// FIREBASE ADMIN
// ======================
admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  storageBucket: "TU_BUCKET.appspot.com"
});

const db = admin.firestore();
const bucket = admin.storage().bucket();

// ======================
// AUTH MIDDLEWARE
// ======================
async function auth(req, res, next) {
  const token = req.headers.authorization;
  if (!token) return res.status(401).send("No autorizado");
  try {
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch {
    res.status(401).send("Token inválido");
  }
}

// ======================
// ARCHIVOS
// ======================
const upload = multer({ dest: "uploads/" });

// ======================
// API REGISTROS
// ======================
app.get("/api/registros", auth, async (req, res) => {
  const snap = await db.collection("registros")
    .orderBy("createdAt", "desc")
    .get();

  res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
});

app.post("/api/registros", auth, async (req, res) => {
  const ref = await db.collection("registros").add({
    ...req.body,
    usuario: req.user.email,
    createdAt: new Date()
  });
  res.json({ id: ref.id });
});

app.delete("/api/registros/:id", auth, async (req, res) => {
  await db.collection("registros").doc(req.params.id).delete();
  res.json({ ok: true });
});

app.post("/api/upload/:id", auth, upload.single("file"), async (req, res) => {
  const destino = `docs/${Date.now()}-${req.file.originalname}`;
  await bucket.upload(req.file.path, { destination: destino });
  fs.unlinkSync(req.file.path);

  await db.collection("registros").doc(req.params.id).update({
    archivo: destino
  });
  res.json({ ok: true });
});

// ======================
// FRONTEND EMBEBIDO
// ======================
app.get("/", (req, res) => {
res.send(`
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Registro Documental</title>

<script src="https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js"></script>

<style>
body{font-family:Arial;background:#eef2f5;padding:20px}
.box{background:#fff;padding:15px;margin-bottom:15px;border-radius:6px}
input,select,button{width:100%;padding:8px;margin-top:5px}
button{background:#1976d2;color:#fff;border:none}
.registro{border-bottom:1px solid #ccc;padding:8px}
</style>
</head>

<body>

<h1> Registro Documental</h1>

<div id="login" class="box">
  <h3>Ingreso</h3>
  <input id="email" placeholder="Email">
  <input id="password" type="password" placeholder="Contraseña">
  <button onclick="login()">Ingresar</button>
</div>

<div id="app" style="display:none">

<div class="box">
  <h3>Nuevo Registro</h3>
  <input id="regNumber" placeholder="N° Registro">
  <input id="deliveryPerson" placeholder="Entrega">
  <input id="originArea" placeholder="Área">
  <select id="docType">
    <option>Nota</option>
    <option>Informe</option>
    <option>Expediente</option>
  </select>
  <button onclick="guardar()">Guardar</button>
</div>

<div class="box">
  <h3>Registros</h3>
  <div id="lista"></div>
</div>

</div>

<script type="module">
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_DOMINIO.firebaseapp.com",
  projectId: "TU_PROJECT_ID"
};

const appFB = initializeApp(firebaseConfig);
const auth = getAuth(appFB);
let token = "";

async function login(){
  const u = await signInWithEmailAndPassword(auth,email.value,password.value);
  token = await u.user.getIdToken();
  loginDiv.style.display="none";
  app.style.display="block";
  cargar();
}

async function cargar(){
  const r = await fetch("/api/registros",{headers:{Authorization:token}});
  const d = await r.json();
  lista.innerHTML="";
  d.forEach(x=>{
    lista.innerHTML+=\`
      <div class="registro">
        <b>\${x.regNumber}</b> – \${x.docType}<br>
        \${x.deliveryPerson} (\${x.originArea})
      </div>\`;
  });
}

async function guardar(){
  await fetch("/api/registros",{
    method:"POST",
    headers:{
      "Content-Type":"application/json",
      Authorization:token
    },
    body:JSON.stringify({
      regNumber:regNumber.value,
      deliveryPerson:deliveryPerson.value,
      originArea:originArea.value,
      docType:docType.value
    })
  });
  cargar();
}

window.login = login;
window.guardar = guardar;
</script>

</body>
</html>
`);
});

// ======================
app.listen(3000, () =>
  console.log(" Sistema completo activo en http://localhost:3000")
);