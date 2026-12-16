const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  // The saved file's extension always comes from the (checked) image type, never from the uploaded
  // file name — so nobody can upload "photo.html" and have it served as a web page.
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const sanitizedName = file.originalname
      .replace(/^.*[\\\/]/, '') // Remove path
      .replace(/\.[^/.]+$/, '') // Remove extension
      .replace(/[^a-zA-Z0-9-]/g, '_') // Replace special chars
      .slice(0, 60) || 'image';
    cb(null, `${sanitizedName}-${uniqueSuffix}${IMAGE_TYPES[file.mimetype]}`);
  }
});

// Only real image types (no SVG: it can contain scripts)
const IMAGE_TYPES = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/jfif': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp'
};

const imageFilter = (req, file, cb) => {
  if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
  cb(new Error('Only JPG, PNG, GIF or WEBP images are allowed'));
};

// Create multer instance for images
const uploadImages = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: imageFilter
});

// Helper to get base URL from request
const getBaseUrl = (req) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  return `${protocol}://${host}`;
};

// Helper to process uploaded files and return full URLs
const processUploadedFiles = (files, req, fieldName = 'images') => {
  if (!files || files.length === 0) return [];
  
  // Handle both single file and array of files
  const fileArray = Array.isArray(files) ? files : [files];
  
  // Get base URL from request if provided, otherwise use relative URLs
  const baseUrl = req ? getBaseUrl(req) : '';
  
  return fileArray.map(file => `${baseUrl}/uploads/${file.filename}`);
};

module.exports = {
  uploadImages,
  processUploadedFiles,
  getBaseUrl
};

