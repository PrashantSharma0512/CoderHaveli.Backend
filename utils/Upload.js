const { v2 } = require('cloudinary');
const crypto = require('crypto');

// Configure once
v2.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET
});

const assetUrlCache = new Map();
const LEETCODE_ASSET_REGEX = /https?:\/\/(?:assets\.leetcode\.com|leetcode\.com\/uploads)\/[^\s"'<>)]+/gi;

// Upload a problem diagram/asset from an external URL preserving original dimensions
const uploadProblemAssetFromUrl = async (assetUrl) => {
  if (!assetUrl || typeof assetUrl !== 'string') return assetUrl;
  if (assetUrlCache.has(assetUrl)) return assetUrlCache.get(assetUrl);

  const hash = crypto.createHash('sha1').update(assetUrl).digest('hex').slice(0, 16);
  const cleanName = assetUrl
    .split('/')
    .pop()
    .split('?')[0]
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);

  const result = await v2.uploader.upload(assetUrl, {
    folder: 'problem_assets',
    public_id: `${cleanName}_${hash}`,
    overwrite: false,
    unique_filename: false,
    resource_type: 'auto'
  });

  const secureUrl = result?.secure_url || assetUrl;
  assetUrlCache.set(assetUrl, secureUrl);
  return secureUrl;
};

// Replace all LeetCode asset URLs inside an HTML/text block with Cloudinary URLs
const migrateHtmlAssetsToCloudinary = async (html) => {
  if (!html || typeof html !== 'string') return html;
  const matches = html.match(LEETCODE_ASSET_REGEX);
  if (!matches || matches.length === 0) return html;

  const uniqueUrls = [...new Set(matches)];
  let updated = html;
  for (const url of uniqueUrls) {
    try {
      const cloudUrl = await uploadProblemAssetFromUrl(url);
      if (cloudUrl && cloudUrl !== url) {
        updated = updated.split(url).join(cloudUrl);
      }
    } catch (err) {
      console.error(`Failed to migrate asset ${url}:`, err.message);
    }
  }
  return updated;
};

// 1. For file path uploads (existing)
const uploadWithFilePath = async (filePath) => {
  try {
    return await v2.uploader.upload(filePath, {
      folder: "user_avatars",
      width: 300,
      height: 300,
      crop: "fill"
    });
  } catch (error) {
    console.error('Cloudinary file upload error:', error);
    throw new Error('File upload failed');
  }
};

// 2. NEW: For direct buffer/base64 uploads
const uploadDirectly = async (fileData) => {
  try {
    return await v2.uploader.upload(fileData, {
      folder: "user_avatars",
      width: 300,
      height: 300,
      crop: "fill",
      resource_type: "auto" // Handles both images and videos
    });
  } catch (error) {
    console.error('Cloudinary direct upload error:', error);
    throw new Error('Direct upload failed');
  }
};

module.exports = { 
  uploadWithFilePath,
  uploadDirectly, // Export the new function
  uploadProblemAssetFromUrl,
  migrateHtmlAssetsToCloudinary,
  LEETCODE_ASSET_REGEX
};