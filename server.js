const express = require("express");
const http = require("http");
const crypto = require("crypto");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const accounts = {};
const online = {};

const clean = (n) => String(n || "").trim().slice(0, 20);
const hashPass = (p, salt) => crypto.scryptSync(p, salt, 32).toString("hex");
const nameTaken = (n) =>
  accounts[n.toLowerCase()] ||
  Object.values(online).some((x) => x.toLowerCase() === n.toLowerCase());
const sendUsers = () => io.emit("users", Object.values(online));

io.on("connection", (socket) => {
  function enter(name, cb) {
    online[socket.id] = name;
    cb({ ok: true, name });
    io.emit("system", name + " vandhaanga 👋");
    sendUsers();
  }

  socket.on("guest", (_d, cb) => {
    let n;
    do { n = "Guest" + Math.floor(1000 + Math.random() * 9000); } while (nameTaken(n));
    enter(n, cb);
  });

  socket.on("register", (d, cb) => {
    const n = clean(d && d.name);
    const p = String((d && d.pass) || "");
    if (!n || p.length < 4) return cb({ ok: false, msg: "Peyar venum, password kuraiyandhadhu 4 ezhuthu." });
    if (nameTaken(n)) return cb({ ok: false, msg: "Indha peyar already irukku." });
    const salt = crypto.randomBytes(16).toString("hex");
    accounts[n.toLowerCase()] = { salt, hash: hashPass(p, salt), name: n };
    enter(n, cb);
  });

  socket.on("login", (d, cb) => {
    const n = clean(d && d.name);
    const acc = accounts[n.toLowerCase()];
    const p = String((d && d.pass) || "");
    if (!acc || hashPass(p, acc.salt) !== acc.hash)
      return cb({ ok: false, msg: "Peyar illa password thappu." });
    if (Object.values(online).some((x) => x.toLowerCase() === n.toLowerCase()))
      return cb({ ok: false, msg: "Indha account already login la irukku." });
    enter(acc.name, cb);
  });

  socket.on("message", (text) => {
    const name = online[socket.id];
    const t = String(text || "").trim().slice(0, 500);
    if (!name || !t) return;
    io.emit("message", { name, text: t });
  });

  socket.on("disconnect", () => {
    const name = online[socket.id];
    if (!name) return;
    delete online[socket.id];
    io.emit("system", name + " poitaanga");
    sendUsers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => console.log("Server running on port " + PORT));
