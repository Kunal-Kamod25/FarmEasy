// ===========================================================================
// Upload Middleware - Multer + Cloudinary v2 Configuration for File Uploads
// ===========================================================================
//
// HOW IT WORKS:
// 1. Multer streams the file directly to Cloudinary via custom StorageEngine
// 2. After upload, req.file.path contains the full Cloudinary HTTPS URL
//    - req.file.path = "https://res.cloudinary.com/.../farmeasy/filename.jpg"
// 3. Falls back to local /uploads/ disk storage if Cloudinary env vars are not set
//
// USED IN ROUTES LIKE:
//   upload.single("product_image")  -> handles one product image upload
//   upload.single("profile_image")  -> handles one profile pic upload
//   upload.single("exchange_image") -> handles one exchange listing image upload
//
// The field name in .single("field_name") must match the FormData key
// that the frontend uses: formData.append("product_image", file)
//
// REQUIRED ENV VARS (set in .env):
//   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
// ===========================================================================

const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { cloudinary, isCloudinaryConfigured } = require("../config/cloudinary");

// Ensure local uploads directory exists for local fallback
const uploadDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Custom Cloudinary Storage Engine
class CloudinaryStorage {
  _handleFile(req, file, cb) {
    let settled = false;
    const finish = (err, info) => {
      if (settled) return;
      settled = true;
      cb(err, info);
    };

    const isPdf = file.mimetype === "application/pdf";
    const uploadOptions = {
      folder: process.env.CLOUDINARY_FOLDER || "farmeasy",
      resource_type: isPdf ? "auto" : "image",
    };

    if (!isPdf) {
      uploadOptions.transformation = [{ width: 800, height: 800, crop: "limit" }];
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          console.error("Cloudinary upload failed:", error);
          return finish(error);
        }

        finish(null, {
          fieldname: file.fieldname,
          originalname: file.originalname,
          mimetype: file.mimetype,
          path: result.secure_url,
          size: result.bytes,
          filename: result.public_id,
          resourceType: result.resource_type,
        });
      }
    );

    file.stream.on("error", finish);
    uploadStream.on("error", finish);
    file.stream.pipe(uploadStream);
  }

  _removeFile(req, file, cb) {
    if (!file.filename) return cb(null);

    cloudinary.uploader.destroy(
      file.filename,
      { resource_type: file.resourceType || "image" },
      (error) => cb(error || null)
    );
  }
}

// Local Storage Engine (Fallback for local dev without Cloudinary credentials)
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const extension = path.extname(file.originalname);
    cb(null, `${timestamp}${extension}`);
  },
});

const multerInstance = multer({
  storage: isCloudinaryConfigured ? new CloudinaryStorage() : localStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
      "application/pdf",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WebP, AVIF, and PDF files are allowed"), false);
    }
  },
});

// Wrapper to normalize local paths when using disk fallback
const upload = {
  single: (fieldname) => (req, res, next) => {
    multerInstance.single(fieldname)(req, res, (err) => {
      if (err) return next(err);
      if (req.file && !isCloudinaryConfigured) {
        req.file.path = `/uploads/${req.file.filename}`;
      }
      next();
    });
  },
  array: (fieldname, maxCount) => (req, res, next) => {
    multerInstance.array(fieldname, maxCount)(req, res, (err) => {
      if (err) return next(err);
      if (req.files && !isCloudinaryConfigured) {
        req.files.forEach((file) => {
          file.path = `/uploads/${file.filename}`;
        });
      }
      next();
    });
  },
};

module.exports = upload;
