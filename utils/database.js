const Database = require('better-sqlite3')
const db = new Database('tenmans.db')

db.prepare(`
  CREATE TABLE IF NOT EXISTS players (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    discord_ID TEXT,
	ubisoft_name TEXT
)`).run()

db.prepare(`
  CREATE TABLE IF NOT EXISTS games (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    captain_team_1 TEXT,
    captain_team_2 TEXT,
	score_team_1 INTEGER,
	score_team_2 INTEGER,
	score_set_by TEXT,
	state_key INTEGER
)`).run()

db.prepare(`
  CREATE TABLE IF NOT EXISTS map_bans (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    game_ID INTEGER,
	map TEXT
)`).run()

module.exports = db