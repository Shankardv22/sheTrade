const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, ".env") });

const db = require("./config/db");
const { runMigrations } = require("./config/migrate");

const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const addressRoutes = require("./routes/addressRoutes");
const orderRoutes = require("./routes/orderRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const sellerRoutes = require("./routes/sellerRoutes");
const adminRoutes = require("./routes/adminRoutes");
const aiRoutes = require("./routes/aiRoutes");
const customerRoutes = require("./routes/customerRoutes");
const verificationRoutes = require("./routes/verificationRoutes");
const preferencesRoutes = require("./routes/preferencesRoutes");

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      process.env.FRONTEND_URL,
    ].filter(Boolean),
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
  res.json({ success: true, message: "Welcome to SheTrade Marketplace API" });
});

app.get("/api/test", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT DATABASE() AS databaseName");
    res.json({
      success: true,
      message: "MySQL Connected Successfully!",
      database: rows[0].databaseName,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/seller", sellerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/preferences", preferencesRoutes);

// Global error handler (including multer file size/type errors)
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "Image size must be under 5 MB.",
    });
  }
  res.status(err.status || 400).json({
    success: false,
    message: err.message || "Request failed.",
  });
});

async function startServer() {
  try {
    const connection = await db.getConnection();
    console.log("MySQL Connected Successfully!");
    connection.release();

    await runMigrations();
    console.log("MySQL schema & local product catalog verified.");

    const PORT = process.env.PORT || 5001;
    app.listen(PORT, () => {
      console.log(`SheTrade server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
