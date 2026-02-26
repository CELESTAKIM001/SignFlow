const express = require("express");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const session = require("express-session");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Admin credentials from environment variables
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "celestakim018@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "qwertyuiopasdfghjklzxcvbnm";

// Rate limiting store (in-memory for demo, use Redis in production)
const loginAttempts = new Map();
const RATE_LIMIT_WINDOW = 15 * 60 * 1000; // 15 minutes
const MAX_LOGIN_ATTEMPTS = 5;

// Middleware
app.use(bodyParser.json({ limit: "50mb" }));

// Session middleware - MUST come before routes that use sessions
const isProduction = process.env.NODE_ENV === 'production';
app.use(session({
  secret: process.env.SESSION_SECRET || "signflow-admin-secret-key",
  resave: false,
  saveUninitialized: true,
  cookie: { 
    secure: isProduction, // true for HTTPS in production
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: 'lax'
  }
}));

// Custom routes (must come before express.static)
// Landing page - marketing site
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Signature collection page (legacy - redirect)
app.get("/collect", (req, res) => {
  res.redirect("/sign");
});

// Signature page
app.get("/sign", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "sign.html"));
});

// Dashboard page
app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// Admin page (same as dashboard)
app.get("/admin", (req, res) => {
  // Check for admin session
  if (!req.session || !req.session.isAdmin) {
    return res.sendFile(path.join(__dirname, "public", "login.html"));
  }
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// Static files
app.use(express.static("public"));

// Initialize SQLite Database
const db = new sqlite3.Database("./signatures.db", (err) => {
  if (err) console.error("Database error:", err);
  else console.log("Connected to SQLite database");
});

// Create table
db.run(`
  CREATE TABLE IF NOT EXISTS signatures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    signature_data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Create daily downloads tracking table
db.run(`
  CREATE TABLE IF NOT EXISTS daily_downloads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL,
    download_date DATE NOT NULL,
    download_count INTEGER DEFAULT 0,
    is_paid INTEGER DEFAULT 0,
    UNIQUE(user_email, download_date)
  )
`);

// Create admin settings table for storing password
db.run(`
  CREATE TABLE IF NOT EXISTS admin_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password TEXT NOT NULL
  )
`, (err) => {
  // Insert default password if not exists
  db.get("SELECT * FROM admin_settings WHERE id = 1", (err, row) => {
    if (!row) {
      db.run("INSERT INTO admin_settings (id, password) VALUES (1, ?)", [ADMIN_PASSWORD]);
    }
  });
});

function sanitizeInput(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>&"'%;()]/g, '').trim();
}

app.post("/api/save-signature", (req, res) => {
  const { name, email, signatureData } = req.body;

  if (!name || !email || !signatureData) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // Sanitize inputs
  const sanitizedName = sanitizeInput(name);
  const sanitizedEmail = sanitizeInput(email);

  if (sanitizedName.length < 1 || sanitizedName.length > 100) {
    return res.status(400).json({ error: "Invalid name length" });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizedEmail)) {
    return res.status(400).json({ error: "Invalid email format" });
  }

  db.run(
    "INSERT INTO signatures (name, email, signature_data) VALUES (?, ?, ?)",
    [sanitizedName, sanitizedEmail, signatureData],
    function (err) {
      if (err) {
        return res.status(500).json({ error: "Failed to save signature" });
      }
      res.json({ success: true, id: this.lastID });
    }
  );
});

app.get("/api/signatures", (req, res) => {
  db.all("SELECT id, name, email, created_at FROM signatures ORDER BY created_at DESC", (err, rows) => {
    if (err) {
      return res.status(500).json({ error: "Failed to fetch signatures" });
    }
    res.json(rows);
  });
});

// Get single signature with data
app.get("/api/signature/:id", (req, res) => {
  const { id } = req.params;
  db.get("SELECT * FROM signatures WHERE id = ?", [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: "Failed to fetch signature" });
    }
    if (!row) {
      return res.status(404).json({ error: "Signature not found" });
    }
    res.json(row);
  });
});

// Delete signature
app.delete("/api/signature/:id", (req, res) => {
  const { id } = req.params;
  db.run("DELETE FROM signatures WHERE id = ?", [id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Failed to delete signature" });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: "Signature not found" });
    }
    res.json({ success: true, message: "Signature deleted successfully" });
  });
});

// Search signatures
app.get("/api/signatures/search", (req, res) => {
  const { q } = req.query;
  
  if (!q) {
    return db.all("SELECT id, name, email, created_at FROM signatures ORDER BY created_at DESC", (err, rows) => {
      if (err) {
        return res.status(500).json({ error: "Failed to fetch signatures" });
      }
      res.json(rows);
    });
  }
  
  const searchTerm = `%${q}%`;
  db.all(
    "SELECT id, name, email, created_at FROM signatures WHERE name LIKE ? OR email LIKE ? ORDER BY created_at DESC",
    [searchTerm, searchTerm],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: "Failed to search signatures" });
      }
      res.json(rows);
    }
  );
});

// Dashboard statistics
app.get("/api/dashboard-stats", (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = weekAgo.toISOString().split('T')[0];

  const queries = {
    total: "SELECT COUNT(*) as count FROM signatures",
    today: "SELECT COUNT(*) as count FROM signatures WHERE DATE(created_at) = ?",
    uniqueEmails: "SELECT COUNT(DISTINCT email) as count FROM signatures",
    thisWeek: "SELECT COUNT(*) as count FROM signatures WHERE DATE(created_at) >= ?"
  };

  let results = {};
  let completed = 0;

  // Total signatures
  db.get(queries.total, (err, row) => {
    results.total = row ? row.count : 0;
    completed++;
    checkComplete();
  });

  // Today's signatures
  db.get(queries.today, [today], (err, row) => {
    results.today = row ? row.count : 0;
    completed++;
    checkComplete();
  });

  // Unique emails
  db.get(queries.uniqueEmails, (err, row) => {
    results.uniqueEmails = row ? row.count : 0;
    completed++;
    checkComplete();
  });

  // This week
  db.get(queries.thisWeek, [weekAgoStr], (err, row) => {
    results.thisWeek = row ? row.count : 0;
    completed++;
    checkComplete();
  });

  function checkComplete() {
    if (completed === 4) {
      res.json(results);
    }
  }
});

// Dashboard page
app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// Admin page (same as dashboard)
app.get("/admin", (req, res) => {
  // Check for admin session
  if (!req.session || !req.session.isAdmin) {
    return res.sendFile(path.join(__dirname, "public", "login.html"));
  }
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// Admin login with rate limiting
app.post("/api/admin-login", (req, res) => {
  const { email, password } = req.body;
  
  // Check rate limit
  const clientIP = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  const attempts = loginAttempts.get(clientIP) || { count: 0, firstAttempt: now };
  
  // Reset if outside window
  if (now - attempts.firstAttempt > RATE_LIMIT_WINDOW) {
    attempts.count = 0;
    attempts.firstAttempt = now;
  }
  
  // Check if rate limited
  if (attempts.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfter = Math.ceil((RATE_LIMIT_WINDOW - (now - attempts.firstAttempt)) / 1000);
    return res.status(429).json({ 
      error: "Too many login attempts. Please try again later.",
      retryAfter 
    });
  }
  
  attempts.count++;
  loginAttempts.set(clientIP, attempts);
  
  // Check stored password in database, fallback to env var
  db.get("SELECT password FROM admin_settings WHERE id = 1", (err, row) => {
    const storedPassword = row ? row.password : ADMIN_PASSWORD;
    
    if (email === ADMIN_EMAIL && password === storedPassword) {
      req.session = req.session || {};
      req.session.isAdmin = true;
      // Reset attempts on successful login
      loginAttempts.delete(clientIP);
      res.json({ success: true, redirect: "/admin" });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });
});

// Change admin password
app.post("/api/change-password", (req, res) => {
  // Check if admin is logged in
  if (!req.session || !req.session.isAdmin) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const { currentPassword, newPassword, confirmPassword } = req.body;
  
  // Validate input
  if (!currentPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: "All fields are required" });
  }
  
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: "New passwords do not match" });
  }
  
  if (newPassword.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }
  
  // Verify current password
  db.get("SELECT password FROM admin_settings WHERE id = 1", (err, row) => {
    const storedPassword = row ? row.password : ADMIN_PASSWORD;
    
    if (currentPassword !== storedPassword) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }
    
    // Update password
    db.run("UPDATE admin_settings SET password = ? WHERE id = 1", [newPassword], (err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to update password" });
      }
      res.json({ success: true, message: "Password changed successfully" });
    });
  });
});

// Admin logout
app.post("/api/admin-logout", (req, res) => {
  req.session = null;
  res.json({ success: true });
});

// Check admin auth status
app.get("/api/admin-status", (req, res) => {
  res.json({ isAdmin: req.session && req.session.isAdmin });
});

// Get user's download status
app.get("/api/download-status", (req, res) => {
  const userEmail = req.session.userEmail || 'free-user';
  const today = new Date().toISOString().split('T')[0];
  
  db.get("SELECT download_count, is_paid FROM daily_downloads WHERE user_email = ? AND download_date = ?", 
    [userEmail, today], 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Failed to check download status" });
      }
      
      const downloadCount = row ? row.download_count : 0;
      const isPaid = row ? row.is_paid === 1 : false;
      const limit = isPaid ? 999 : 1; // Free users: 1 per day, Paid: unlimited
      
      res.json({
        downloadCount,
        limit,
        isPaid,
        remaining: Math.max(0, limit - downloadCount),
        tillNumber: "8330682",
        contactEmail: "celestakim018@gmail.com"
      });
    }
  );
});

// Record a download
app.post("/api/record-download", (req, res) => {
  const userEmail = req.session.userEmail || 'free-user';
  const today = new Date().toISOString().split('T')[0];
  
  // First check if user is paid and their current count
  db.get("SELECT download_count, is_paid FROM daily_downloads WHERE user_email = ? AND download_date = ?", 
    [userEmail, today], 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Failed to record download" });
      }
      
      const isPaid = row ? row.is_paid === 1 : false;
      const currentCount = row ? row.download_count : 0;
      const limit = isPaid ? 999 : 1;
      
      if (!isPaid && currentCount >= 1) {
        return res.status(403).json({ 
          error: "Daily limit reached",
          message: "Free users can only download 1 signature per day. To download more, please pay via Till Number 8330682 and contact celestakim018@gmail.com",
          tillNumber: "8330682",
          contactEmail: "celestakim018@gmail.com"
        });
      }
      
      // Increment download count
      if (row) {
        db.run("UPDATE daily_downloads SET download_count = download_count + 1 WHERE user_email = ? AND download_date = ?",
          [userEmail, today]);
      } else {
        db.run("INSERT INTO daily_downloads (user_email, download_date, download_count, is_paid) VALUES (?, ?, 1, 0)",
          [userEmail, today]);
      }
      
      res.json({ success: true, message: "Download recorded" });
    }
  );
});

// Upgrade user to paid (admin only)
app.post("/api/upgrade-user", (req, res) => {
  if (!req.session || !req.session.isAdmin) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const { userEmail } = req.body;
  
  if (!userEmail) {
    return res.status(400).json({ error: "User email is required" });
  }
  
  // Set user as paid (forever - we'll check is_paid status)
  db.run("UPDATE daily_downloads SET is_paid = 1 WHERE user_email = ?", [userEmail], (err) => {
    if (err) {
      return res.status(500).json({ error: "Failed to upgrade user" });
    }
    
    // Also insert if not exists
    db.run("INSERT OR IGNORE INTO daily_downloads (user_email, download_date, download_count, is_paid) VALUES (?, date('now'), 0, 1)",
      [userEmail]);
    
    res.json({ success: true, message: "User upgraded to paid successfully" });
  });
});

// Get user's download status by email (for sign page)
app.get("/api/download-status-user", (req, res) => {
  const userEmail = req.query.email;
  
  if (!userEmail) {
    return res.status(400).json({ error: "Email is required" });
  }
  
  const today = new Date().toISOString().split('T')[0];
  
  db.get("SELECT download_count, is_paid FROM daily_downloads WHERE user_email = ? AND download_date = ?", 
    [userEmail, today], 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Failed to check download status" });
      }
      
      const downloadCount = row ? row.download_count : 0;
      const isPaid = row ? row.is_paid === 1 : false;
      const limit = isPaid ? 999 : 1; // Free users: 1 per day, Paid: unlimited
      
      res.json({
        downloadCount,
        limit,
        isPaid,
        remaining: Math.max(0, limit - downloadCount),
        tillNumber: "8330682",
        contactEmail: "celestakim018@gmail.com"
      });
    }
  );
});

// Record download for user by email (for sign page)
app.post("/api/record-download-user", (req, res) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }
  
  const today = new Date().toISOString().split('T')[0];
  
  // First check if user is paid and their current count
  db.get("SELECT download_count, is_paid FROM daily_downloads WHERE user_email = ? AND download_date = ?", 
    [email, today], 
    (err, row) => {
      if (err) {
        return res.status(500).json({ error: "Failed to record download" });
      }
      
      const isPaid = row ? row.is_paid === 1 : false;
      const currentCount = row ? row.download_count : 0;
      const limit = isPaid ? 999 : 1;
      
      if (!isPaid && currentCount >= 1) {
        return res.status(403).json({ 
          error: "Daily limit reached",
          message: "You can only download 1 signature per day. To download more, please pay via Till Number 8330682 and contact celestakim018@gmail.com",
          tillNumber: "8330682",
          contactEmail: "celestakim018@gmail.com"
        });
      }
      
      // Increment download count
      if (row) {
        db.run("UPDATE daily_downloads SET download_count = download_count + 1 WHERE user_email = ? AND download_date = ?",
          [email, today]);
      } else {
        db.run("INSERT INTO daily_downloads (user_email, download_date, download_count, is_paid) VALUES (?, ?, 1, 0)",
          [email, today]);
      }
      
      res.json({ success: true, message: "Download recorded" });
    }
  );
});

// Get all users download info (admin only)
app.get("/api/admin-users", (req, res) => {
  if (!req.session || !req.session.isAdmin) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  db.all("SELECT user_email, download_date, download_count, is_paid FROM daily_downloads ORDER BY download_date DESC",
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: "Failed to fetch users" });
      }
      res.json(rows);
    }
  );
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
