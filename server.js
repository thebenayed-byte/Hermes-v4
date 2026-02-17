const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

let users = {};
let messages = [];

// Charger messages sauvegardés
if (fs.existsSync("messages.json")) {
    messages = JSON.parse(fs.readFileSync("messages.json"));
}

io.on("connection", (socket) => {

    // LOGIN
    socket.on("login", (pseudo) => {
        users[socket.id] = pseudo;
        io.emit("userList", Object.values(users));

        // Envoyer les messages qui concernent cet utilisateur
        const userMessages = messages.filter(
            m => m.from === pseudo || m.to === pseudo
        );
        socket.emit("loadMessages", userMessages);
    });

    // MESSAGE PRIVE
    socket.on("privateMessage", (data) => {
        const msg = {
            from: users[socket.id],
            to: data.to,
            message: data.message,
            date: new Date().toLocaleString()
        };

        messages.push(msg);
        fs.writeFileSync("messages.json", JSON.stringify(messages, null, 2));

        // Envoyer au destinataire s'il est connecté
        for (let id in users) {
            if (users[id] === data.to) {
                io.to(id).emit("privateMessage", msg);
            }
        }

        // Envoyer aussi à l'expéditeur
        socket.emit("privateMessage", msg);
    });

    // TYPING
    socket.on("typing", (data) => {
        for (let id in users) {
            if (users[id] === data.to) {
                io.to(id).emit("typing", { from: users[socket.id], typing: data.typing });
            }
        }
    });

    // DISCONNECT
    socket.on("disconnect", () => {
        delete users[socket.id];
        io.emit("userList", Object.values(users));
    });

});

server.listen(3000, () => {
    console.log("Serveur lancé sur http://localhost:3000");
});
