const express = require('express');
const router = express.Router();
const multer = require('multer');
const auth = require('../middleware/auth');
const { uploadImages } = require('../config/multer');

// Upload single file with error handling
router.post('/', auth, (req, res, next) => {
  uploadImages.single('file')(req, res, (err) => {
    if (err) {
      console.error('Upload error:', err);
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File too large. Maximum size is 10MB' });
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({ error: 'Unexpected file field. Expected field name: "file"' });
        }
        return res.status(400).json({ error: err.message || 'File upload error' });
      }
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    
    try {
      if (!req.file) {
        console.error('No file in request:', {
          body: req.body,
          files: req.files,
          headers: req.headers['content-type']
        });
        return res.status(400).json({ error: 'No file uploaded. Please select a file and ensure the field name is "file".' });
      }

      // Build full URL for the uploaded file
      const protocol = req.protocol || 'http';
      const host = req.get('host') || 'localhost:5000';
      const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
      
      res.json({
        url: fileUrl,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      });
    } catch (error) {
      console.error('Upload processing error:', error);
      res.status(500).json({ error: error.message });
    }
  });
});

// Upload multiple files with error handling
router.post('/multiple', auth, (req, res, next) => {
  uploadImages.array('files', 10)(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File too large. Maximum size is 10MB' });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          return res.status(400).json({ error: 'Too many files. Maximum is 10 files' });
        }
        return res.status(400).json({ error: err.message });
      }
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }

      // Build full URLs for uploaded files
      const protocol = req.protocol || 'http';
      const host = req.get('host') || 'localhost:5000';
      const baseUrl = `${protocol}://${host}`;
      
      const files = req.files.map(file => ({
        url: `${baseUrl}/uploads/${file.filename}`,
        filename: file.filename,
        size: file.size,
        mimetype: file.mimetype
      }));
      
      res.json({ files });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

module.exports = router;


