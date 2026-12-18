// ===========================================================================
// FarmEasy Backend - Main Entry Point (server.js)
// ===========================================================================
// 
// HOW THE BACKEND WORKS:
// 1. This file sets up Express, loads env vars, registers all middleware
// 2. Each route file handles a different feature (auth, products, vendor, etc.)
// 3. Routes that need login protection use the `verifyToken` middleware
//    which checks the JWT token from the Authorization header
// 4. Controllers talk to MySQL through the db.js pool
// 5. Multer middleware handles file uploads (product images, profile pics, exchange images)
//    and uploads them directly to Cloudinary (with local /uploads fallback)
// 6. Cloudinary returns HTTPS URLs which are stored in MySQL for display in frontend
//
// IMAGE UPLOAD FLOW:
//   Frontend sends POST /api/vendor/products with FormData (fields + image file)
//   -> Express parses it
//   -> verifyToken middleware checks JWT
//   -> multer middleware with CloudinaryStorage uploads to Cloudinary
//   -> Cloudinary returns full HTTPS URL: https://res.cloudinary.com/.../farmeasy/timestamp-id.jpg
//   -> Backend stores this Cloudinary URL in MySQL
//   -> Frontend displays image using the Cloudinary URL directly
// ===========================================================================

require("dotenv").config();   // loads .env variables (DB credentials, JWT secret, Cloudinary credentials)

const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");

const app = express();
const server = http.createServer(app);

// ================= MIDDLEWARE =================
// CORS configuration for production
const corsOptions = {
  origin: [
    "https://farmeasy-one.vercel.app",  // Vercel frontend
    "http://localhost:5173",             // Local dev frontend (default Vite port)
    "http://localhost:5174",             // Local dev frontend (fallback Vite port)
    "http://localhost:3000",             // Local dev frontend (CRA / other)
    "http://localhost:5000"              // Local dev backend
  ],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));              // CORS with specific origins
app.use(express.json());      // parses JSON request bodies
app.use("/uploads", express.static(path.join(__dirname, "uploads"))); // Serve local uploads

// Images are stored on Cloudinary (with local /uploads fallback when unconfigured)

// ================= ROUTES =================
// each route file handles one area of the app
// the URL prefix here + the path inside the route file = the full endpoint
// e.g. "/api/vendor" + "/products" = "/api/vendor/products"
const sellerRoutes = require("./routes/seller");          // seller registration (aadhaar, pan, gst)
const authRoutes = require("./routes/authRoutes");        // login & register for all users
const profileRoutes = require("./routes/profileRoutes");  // basic user profile (not vendor-specific)
const categoryRoutes = require("./routes/categoryRoutes");// product categories dropdown data
const brandsRoutes = require("./routes/brandsRoutes");    // brands dropdown data
const productRoutes = require("./routes/productRoutes");  // public product listing, search, filters
const vendorRoutes = require("./routes/vendorRoutes");    // vendor dashboard, products CRUD, profile
const wishlistRoutes = require("./routes/wishlistRoutes");// save/remove products to wishlist
const cartRoutes = require("./routes/cartRoutes");        // add/remove/update cart items
const orderRoutes = require("./routes/orderRoutes");      // place orders, order history
const passwordRoutes = require("./routes/passwordRoutes"); // forgot/reset password (link & otp)
const adminRoutes = require("./routes/adminRoutes");
const translationRoutes = require("./routes/translationRoutes"); // Google Translate API
const exchangeRoutes = require("./routes/exchangeRoutes"); // crop exchange between farmers
const deliveryRoutes = require("./routes/deliveryRoutes");  // GPS delivery tracking system
const reviewRoutes = require("./routes/reviewRoutes");  // Product and vendor reviews/ratings
const newsletterRoutes = require("./routes/newsletterRoutes"); // Newsletter subscription
const notificationRoutes = require("./routes/notificationRoutes"); // Vendor notifications
const queryRoutes = require("./routes/queryRoutes"); // Product Q&A


// Use routes
app.use("/seller", sellerRoutes);
app.use("/api/authentication", authRoutes);
app.use("/api/translations", translationRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/brands", brandsRoutes);
app.use("/api/products", productRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/password", passwordRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/exchange", exchangeRoutes); // Crop exchange marketplace
app.use("/api/delivery", deliveryRoutes); // GPS-based home delivery tracking
app.use("/api/reviews", reviewRoutes); // Product and vendor reviews
app.use("/api/newsletter", newsletterRoutes); // Newsletter subscriptions
app.use("/api/notifications", notificationRoutes); // Vendor notifications
app.use("/api/queries", queryRoutes); // Product Q&A


// ================= TEST ROUTE =================
app.get("/", (req, res) => {
  res.send("Backend running successfully...");
});

// Database health check endpoint
app.get("/health", async (req, res) => {
  try {
    const db = require("./config/db");
    const connection = await db.getConnection();
    connection.release();
    
    res.json({
      status: "OK",
      message: "✅ Backend and database connection working",
      timestamp: new Date().toISOString(),
      env: {
        DB_HOST: process.env.DB_HOST ? "SET" : "MISSING",
        DB_NAME: process.env.DB_NAME ? "SET" : "MISSING",
        NODE_ENV: process.env.NODE_ENV || "development"
      }
    });
  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      message: "❌ Database connection failed",
      error: error.message,
      code: error.code,
      timestamp: new Date().toISOString()
    });
  }
});

// ================= ERROR HANDLING MIDDLEWARE =================
app.use((err, req, res, next) => {
  console.error("❌ Error:", err);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
    error: process.env.NODE_ENV === "development" ? err : {}
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.path}`
  });
});

// ================= DATABASE INITIALIZATION =================
// Ensure essential tables exist on startup
async function initializeDatabase() {
  try {
    const db = require("./config/db");
    
    console.log("\n🔄 Checking database tables...");
    
    // ===== CREATE CATEGORIES TABLE if it doesn't exist =====
    await db.query(`
      CREATE TABLE IF NOT EXISTS \`categories\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(255) NOT NULL,
        \`description\` text,
        \`parent_id\` int DEFAULT NULL,
        \`icon\` varchar(255),
        \`slug\` varchar(255) UNIQUE,
        \`image\` varchar(255),
        \`sort_order\` int DEFAULT 0,
        \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\` (\`id\`) ON DELETE SET NULL,
        KEY \`idx_parent_id\` (\`parent_id\`),
        KEY \`idx_slug\` (\`slug\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);
    
    // ===== CREATE BRANDS TABLE if it doesn't exist =====
    await db.query(`
      CREATE TABLE IF NOT EXISTS \`brands\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(255) NOT NULL,
        \`description\` text,
        \`logo\` varchar(255),
        \`slug\` varchar(255) UNIQUE,
        \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_slug\` (\`slug\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
    `);
    
    // ===== CREATE TRACKING TABLE if it doesn't exist =====
    await db.query(`
      CREATE TABLE IF NOT EXISTS \`tracking\` (
        \`order_id\` int NOT NULL,
        \`status\` varchar(100) DEFAULT 'Order Placed',
        \`user_id\` int DEFAULT NULL,
        \`user_name\` varchar(255) DEFAULT NULL,
        \`user_address\` text,
        \`created_at\` timestamp DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (\`order_id\`),
        CONSTRAINT \`tracking_ibfk_1\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    console.log("✅ Database table checks complete!");
    
    // ===== ENSURE users.phone_number IS NULLABLE (for Google OAuth sign-up) =====
    try {
      const [phoneCol] = await db.query(`SHOW COLUMNS FROM users LIKE 'phone_number'`);
      if (phoneCol.length > 0 && phoneCol[0].Null === "NO") {
        console.log("🔄 Updating users.phone_number to allow NULL...");
        await db.query(`ALTER TABLE users MODIFY COLUMN phone_number VARCHAR(20) DEFAULT NULL`);
        console.log("✅ users.phone_number now allows NULL!");
      }
    } catch (phoneErr) {
      console.error("⚠️ phone_number migration note:", phoneErr.message);
    }

    // ===== ADD GST VERIFICATION COLUMNS to seller table if missing =====
    try {
      const [cols] = await db.query(`SHOW COLUMNS FROM seller LIKE 'gst_verified'`);
      if (cols.length === 0) {
        console.log("🔄 Adding GST verification columns to seller table...");
        await db.query(`ALTER TABLE seller ADD COLUMN gst_verified TINYINT(1) DEFAULT 0`);
        await db.query(`ALTER TABLE seller ADD COLUMN gst_legal_name VARCHAR(255) DEFAULT NULL`);
        await db.query(`ALTER TABLE seller ADD COLUMN gst_trade_name VARCHAR(255) DEFAULT NULL`);
        await db.query(`ALTER TABLE seller ADD COLUMN gst_status VARCHAR(50) DEFAULT NULL`);
        await db.query(`ALTER TABLE seller ADD COLUMN gst_verified_at TIMESTAMP NULL DEFAULT NULL`);
        console.log("✅ GST verification columns added!");
      }
    } catch (colErr) {
      console.error("⚠️ GST columns migration note:", colErr.message);
    }
    
    console.log("");
    
  } catch (error) {
    console.error("⚠️ Database initialization error:", error.message);
  }
}

// ================= START SERVER =================
const PORT = process.env.PORT || 5000;

// Verify environment variables
console.log("\n📋 Environment Variables Check:");
console.log("✓ DB_HOST:", process.env.DB_HOST ? "SET" : "❌ MISSING");
console.log("✓ DB_USER:", process.env.DB_USER ? "SET" : "❌ MISSING");
console.log("✓ DB_PASSWORD:", process.env.DB_PASSWORD ? "SET" : "❌ MISSING");
console.log("✓ DB_NAME:", process.env.DB_NAME ? "SET" : "❌ MISSING");
console.log("✓ DB_PORT:", process.env.DB_PORT ? "SET" : "❌ MISSING");
console.log("✓ JWT_SECRET:", process.env.JWT_SECRET ? "SET" : "❌ MISSING");
console.log("✓ CASHFREE_CLIENT_ID:", process.env.CASHFREE_CLIENT_ID ? "SET" : "❌ MISSING");
console.log("✓ CASHFREE_ENV:", process.env.CASHFREE_ENV || "sandbox (default)");

// Initialize database and start server
initializeDatabase().then(() => {
  server.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log("🌍 CORS enabled for: https://farmeasy-one.vercel.app");
  });
});