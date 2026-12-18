// ===========================================================================
// Cloudinary Configuration & Media Deletion Helpers
// ===========================================================================
const cloudinary = require("cloudinary").v2;

const isCloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_URL ||
    (process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET)
);

if (process.env.NODE_ENV !== "test") {
  console.log("\n🔍 Cloudinary Configuration:");
  console.log("  Cloud Name:", process.env.CLOUDINARY_CLOUD_NAME ? "✓ Set" : "❌ NOT SET");
  console.log("  API Key:", process.env.CLOUDINARY_API_KEY ? "✓ Set" : "❌ NOT SET");
  console.log("  API Secret:", process.env.CLOUDINARY_API_SECRET ? "✓ Set" : "❌ NOT SET");
}

if (
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

if (!isCloudinaryConfigured && process.env.NODE_ENV !== "test") {
  console.warn(
    "⚠️  Cloudinary credentials not set — falling back to local /uploads storage."
  );
}

/**
 * Extracts Cloudinary public_id and resource_type from a full Cloudinary URL.
 * Returns null if the URL is not a recognized Cloudinary upload URL.
 */
function extractPublicIdFromUrl(url) {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }

  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/upload/");
    if (parts.length < 2) return null;

    const beforeUpload = parts[0].split("/").filter(Boolean);
    const resourceType = beforeUpload[beforeUpload.length - 1] || "image";

    const afterUploadSegments = parts[1].split("/").filter(Boolean);
    const versionIdx = afterUploadSegments.findIndex((seg) => /^v\d+$/.test(seg));
    const publicIdSegments =
      versionIdx >= 0
        ? afterUploadSegments.slice(versionIdx + 1)
        : afterUploadSegments;

    if (!publicIdSegments.length) return null;

    let publicId = decodeURIComponent(publicIdSegments.join("/"));
    // For image/video assets, Cloudinary public_id does not include file extension.
    if (resourceType !== "raw") {
      publicId = publicId.replace(/\.[^/.]+$/, "");
    }

    return { publicId, resourceType };
  } catch (error) {
    console.error("Error extracting Cloudinary public_id:", error);
    return null;
  }
}

/**
 * Deletes a media asset from Cloudinary by its full URL.
 * Non-breaking: logs errors and ignores non-Cloudinary URLs.
 */
async function deleteFromCloudinary(url) {
  if (!isCloudinaryConfigured) return;

  const extracted = extractPublicIdFromUrl(url);
  if (!extracted) return;

  try {
    await cloudinary.uploader.destroy(extracted.publicId, {
      resource_type: extracted.resourceType,
    });
  } catch (error) {
    console.error("Cloudinary Delete Error:", error);
  }
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  extractPublicIdFromUrl,
  deleteFromCloudinary,
};
