// Private storage for verification documents (IDs, permits, tax forms).
// Files live in backend/private_uploads — outside the public /uploads folder — and are only
// served through an authenticated route to admins and the document's owner.
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { encryptBuffer, decryptBuffer } = require('../utils/crypto');

const DOCS_DIR = path.join(__dirname, '..', 'private_uploads', 'documents');

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'application/pdf': '.pdf'
};

const uploadDocuments = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdirSync(DOCS_DIR, { recursive: true });
      cb(null, DOCS_DIR);
    },
    // Random names only: nothing from the original file name reaches the disk
    filename: (req, file, cb) => cb(null, `${uuidv4()}${ALLOWED[file.mimetype]}`)
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    cb(new Error('Documents must be a photo (JPG, PNG, WEBP, HEIC) or a PDF'));
  }
});

const removeFiles = (files) => {
  for (const f of [].concat(files || [])) {
    fs.promises.unlink(f.path).catch(() => {});
  }
};

// Documents are encrypted on disk (AES-256-GCM, DATA_KEY), so a copied disk or backup reveals nothing
async function encryptStoredFile(filePath) {
  const plain = await fs.promises.readFile(filePath);
  await fs.promises.writeFile(filePath, encryptBuffer(plain));
}

async function readStoredFile(fileName) {
  const data = await fs.promises.readFile(path.join(DOCS_DIR, path.basename(fileName)));
  return decryptBuffer(data);
}

module.exports = { uploadDocuments, DOCS_DIR, removeFiles, encryptStoredFile, readStoredFile };
