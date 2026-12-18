// ===========================================================================
// Vendor Routes - /api/vendor/*
// ===========================================================================
//
// All routes here require a valid JWT token (verifyToken middleware).
// The token is sent in the "Authorization: Bearer <token>" header.
// After verifyToken runs, req.user.id = the logged-in user's ID.
//
// FLOW:
// 1. Vendor logs in -> gets a JWT token
// 2. Frontend stores token in localStorage
// 3. Every vendor API call includes the token in headers
// 4. verifyToken decodes it and attaches user info to req.user
// 5. Controller uses req.user.id to find the seller record and do the work
//
// IMAGE UPLOAD:
// - upload.single("field_name") uses multer to save the file to /uploads/
// - the file info is available in req.file (filename, path, etc.)
// - we store the path like "/uploads/1234567890.jpg" in the database
// ===========================================================================

const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/auth");
const vendorController = require("../controllers/vendorController");
const vendorOrderController = require("../controllers/vendorOrderController");
const upload = require("../middleware/upload");

// ========== PRODUCTS ==========
router.get("/products", verifyToken, vendorController.getProducts);
router.get("/products/:id", verifyToken, vendorController.getProduct);
router.get("/orders", verifyToken, vendorController.getVendorOrders);
router.get("/orders/:orderId", verifyToken, vendorOrderController.getOrderDetail);
router.post("/products", verifyToken, upload.single("product_image"), vendorController.addProduct);
router.delete("/products/:id", verifyToken, vendorController.deleteProduct);
router.put("/products/:id", verifyToken, upload.single("product_image"), vendorController.updateProduct);

// ========== CATEGORIES ==========
const categoryController = require("../controllers/categoryController");
router.post("/categories", verifyToken, categoryController.createCategory);
router.post("/categories/subcategory", verifyToken, categoryController.createSubcategory);
router.put("/categories/:id", verifyToken, categoryController.updateCategory);
router.get("/categories/dropdown", categoryController.getCategoriesForDropdown);

// ========== DASHBOARD ==========
// returns real stats: total products, orders, revenue, category breakdown
router.get("/dashboard", verifyToken, vendorController.getDashboardStats);
router.get("/sales-summary", verifyToken, vendorController.getSalesSummary);

// ========== GST VERIFICATION ==========
const gstVerificationController = require("../controllers/gstVerificationController");
router.post("/verify-gst", verifyToken, gstVerificationController.verifyGST);

// ========== PROFILE ==========
// vendor profile reads from users + seller table joined
router.get("/profile", verifyToken, vendorController.getProfile);
// vendor list
router.get("/list", verifyToken, vendorController.getVendorList);
// profile update supports optional profile_image file upload via multer
router.put("/profile", verifyToken, upload.single("profile_image"), vendorController.updateProfile);

// ========== VENDOR AS BUYER (My Purchases) ==========
// vendor is also a user who can buy from others - this fetches those orders
router.get("/my-purchases", verifyToken, vendorController.getMyPurchases);


module.exports = router;