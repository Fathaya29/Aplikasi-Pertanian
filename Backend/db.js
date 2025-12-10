const mysql = require("mysql2");

// LOG untuk memastikan file ini terbaca
console.log("db.js loaded!");

const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "",
  database: "pertanian"
});

// Test koneksi pakai query sederhana
db.query("SELECT 1 + 1 AS result", (err, rows) => {
  if (err) {
    console.error("Koneksi database gagal:", err);
  } else {
    console.log("Koneksi database berhasil!");
  }
});

module.exports = db;

