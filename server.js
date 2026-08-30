const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const db = new Database("tournament.db");

app.use(express.json());
app.use(express.urlencoded({extended:true}));
app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly:true, sameSite:"lax", secure:false, maxAge: 1000*60*60*8 }
}));
app.use(express.static(path.join(__dirname, "public")));

db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tournaments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  mode TEXT NOT NULL,
  map TEXT NOT NULL,
  entry_fee INTEGER NOT NULL DEFAULT 0,
  prize_pool INTEGER NOT NULL DEFAULT 0,
  max_teams INTEGER NOT NULL DEFAULT 12,
  match_date TEXT,
  room_id TEXT DEFAULT '',
  room_password TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament_id INTEGER NOT NULL,
  team_name TEXT NOT NULL,
  captain_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  ff_uid TEXT NOT NULL,
  members TEXT NOT NULL,
  payment_ref TEXT DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'Pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(tournament_id) REFERENCES tournaments(id)
);
`);

const existingAdmin = db.prepare("SELECT id FROM admins LIMIT 1").get();
if (!existingAdmin) {
  const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "sujal@2008", 12);
  db.prepare("INSERT INTO admins(username,password_hash) VALUES(?,?)")
    .run(process.env.ADMIN_USERNAME || "admin", hash);
}

function adminOnly(req,res,next){
  if (!req.session.admin) return res.status(401).json({error:"Admin login required"});
  next();
}

app.get("/api/tournaments", (req,res)=>{
  res.json(db.prepare("SELECT * FROM tournaments ORDER BY id DESC").all());
});

app.post("/api/tournaments", adminOnly, (req,res)=>{
  const {title,mode,map,entry_fee,prize_pool,max_teams,match_date,status} = req.body;
  if(!title || !mode || !map) return res.status(400).json({error:"Missing required fields"});
  const result = db.prepare(`
    INSERT INTO tournaments(title,mode,map,entry_fee,prize_pool,max_teams,match_date,status)
    VALUES(?,?,?,?,?,?,?,?)
  `).run(title,mode,map,Number(entry_fee)||0,Number(prize_pool)||0,Number(max_teams)||12,match_date||"",status||"Open");
  res.json({id:result.lastInsertRowid});
});

app.patch("/api/tournaments/:id/room", adminOnly, (req,res)=>{
  const {room_id,room_password} = req.body;
  db.prepare("UPDATE tournaments SET room_id=?, room_password=? WHERE id=?")
    .run(room_id||"",room_password||"",req.params.id);
  res.json({ok:true});
});

app.delete("/api/tournaments/:id", adminOnly, (req,res)=>{
  db.prepare("DELETE FROM tournaments WHERE id=?").run(req.params.id);
  db.prepare("DELETE FROM registrations WHERE tournament_id=?").run(req.params.id);
  res.json({ok:true});
});

app.post("/api/register", (req,res)=>{
  const {tournament_id,team_name,captain_name,phone,ff_uid,members,payment_ref} = req.body;
  if(!tournament_id || !team_name || !captain_name || !phone || !ff_uid)
    return res.status(400).json({error:"Please fill all required fields"});
  const t = db.prepare("SELECT * FROM tournaments WHERE id=?").get(tournament_id);
  if(!t) return res.status(404).json({error:"Tournament not found"});
  const count = db.prepare("SELECT COUNT(*) c FROM registrations WHERE tournament_id=?").get(tournament_id).c;
  if(count >= t.max_teams) return res.status(400).json({error:"Tournament is full"});
  const result = db.prepare(`
    INSERT INTO registrations(tournament_id,team_name,captain_name,phone,ff_uid,members,payment_ref)
    VALUES(?,?,?,?,?,?,?)
  `).run(tournament_id,team_name,captain_name,phone,ff_uid,members||"",payment_ref||"");
  res.json({ok:true,id:result.lastInsertRowid,message:"Registration submitted. Payment will remain pending until verified by admin."});
});

app.post("/api/login", (req,res)=>{
  const {username,password} = req.body;
  const admin = db.prepare("SELECT * FROM admins WHERE username=?").get(username||"");
  if(!admin || !bcrypt.compareSync(password||"",admin.password_hash))
    return res.status(401).json({error:"Invalid login"});
  req.session.admin = {id:admin.id, username:admin.username};
  res.json({ok:true});
});

app.post("/api/logout", (req,res)=>{
  req.session.destroy(()=>res.json({ok:true}));
});

app.get("/api/me", (req,res)=>res.json({admin:req.session.admin||null}));

app.get("/api/registrations", adminOnly, (req,res)=>{
  const rows = db.prepare(`
    SELECT r.*, t.title tournament_title
    FROM registrations r JOIN tournaments t ON t.id=r.tournament_id
    ORDER BY r.id DESC
  `).all();
  res.json(rows);
});

app.patch("/api/registrations/:id/payment", adminOnly, (req,res)=>{
  const status = ["Pending","Approved","Rejected"].includes(req.body.status) ? req.body.status : "Pending";
  db.prepare("UPDATE registrations SET payment_status=? WHERE id=?").run(status,req.params.id);
  res.json({ok:true});
});

app.get("/api/admin/stats", adminOnly, (req,res)=>{
  res.json({
    tournaments: db.prepare("SELECT COUNT(*) c FROM tournaments").get().c,
    registrations: db.prepare("SELECT COUNT(*) c FROM registrations").get().c,
    pending: db.prepare("SELECT COUNT(*) c FROM registrations WHERE payment_status='Pending'").get().c
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log(`Sujal FF Tournament running on http://localhost:${PORT}`));
