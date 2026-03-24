const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mysql = require("mysql2");
const cors = require("cors");
const bcrypt = require("bcrypt");
const session = require("express-session");
const sharedSession = require("express-socket.io-session");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ---------------- SESSION SETUP ----------------
const sessionMiddleware = session({
    secret: "sync_secret_key",
    resave: false,
    saveUninitialized: false
});

app.use(sessionMiddleware);
io.use(sharedSession(sessionMiddleware, { autoSave: true }));

// ---------------- STATIC FILES ----------------
app.use(express.static("public"));

// ---------------- HOME PAGE ROUTE ----------------
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "home.html"));
});

// ---------------- MYSQL CONNECTION ----------------
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",
    database: "event_sync"
});

db.connect(err => {
    if (err) console.log("DB Error:", err);
    else console.log("Connected to MySQL ✅");
});

// ---------------- REGISTER ----------------
app.post("/register", async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password)
        return res.send("All fields required");

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.query(
            "INSERT INTO users (email,password) VALUES (?,?)",
            [email, hashedPassword],
            (err) => {
                if (err) return res.send("Email already exists");
                res.redirect("/login.html");
            }
        );

    } catch (error) {
        res.send("Error registering user");
    }
});

// ---------------- LOGIN ----------------
app.post("/login", (req, res) => {
    const { email, password } = req.body;

    db.query("SELECT * FROM users WHERE email=?", [email], async (err, results) => {

        if (results.length === 0)
            return res.send("User not found");

        const user = results[0];
        const match = await bcrypt.compare(password, user.password);

        if (!match)
            return res.send("Wrong password");

        req.session.user = user;
        res.redirect("/dashboard.html");
    });
});

// ---------------- CHECK SESSION ----------------
app.get("/check-auth", (req, res) => {
    if (req.session.user)
        res.json({ loggedIn: true, email: req.session.user.email });
    else
        res.json({ loggedIn: false });
});

// ---------------- LOGOUT ----------------
app.get("/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/login.html");
});

// ---------------- SOCKET.IO EVENTS ----------------
io.on("connection", (socket) => {

    const email = socket.handshake.session.user?.email || "";

    // Load events initially
    db.query("SELECT * FROM events ORDER BY created_at DESC", (err, results) => {
        socket.emit("loadEvents", results);
    });

    // ADD EVENT
    socket.on("addEvent", (data) => {

        if (!email.endsWith("@sync.com"))
            return socket.emit("errorMessage", "Only @sync.com can add events");

        db.query(
            "INSERT INTO events (name,description,status,event_date) VALUES (?,?,?,?)",
            [data.name, data.description, data.status, data.event_date],
            () => {
                db.query("SELECT * FROM events ORDER BY created_at DESC", (err, results) => {
                    io.emit("loadEvents", results);
                });
            }
        );
    });

    // DELETE EVENT
    socket.on("deleteEvent", (id) => {

        if (!email.endsWith("@sync.com"))
            return socket.emit("errorMessage", "Only @sync.com can delete events");

        db.query("DELETE FROM events WHERE id=?", [id], () => {
            db.query("SELECT * FROM events ORDER BY created_at DESC", (err, results) => {
                io.emit("loadEvents", results);
            });
        });
    });

    // EDIT EVENT
    socket.on("editEvent", (data) => {

        if (!email.endsWith("@sync.com"))
            return socket.emit("errorMessage", "Only @sync.com can edit events");

        db.query(
            "UPDATE events SET name=?,description=?,status=?,event_date=? WHERE id=?",
            [data.name, data.description, data.status, data.event_date, data.id],
            () => {
                db.query("SELECT * FROM events ORDER BY created_at DESC", (err, results) => {
                    io.emit("loadEvents", results);
                });
            }
        );
    });

});

server.listen(3000, () => {
    console.log("Server running on http://localhost:3000 🚀");
});