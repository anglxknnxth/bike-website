import multer from 'multer';
import path from 'path';
import { nanoid } from 'nanoid';
import { UPLOADS_DIR } from './paths.js';
import { ensureFolder, isValidFolder } from './files.js';
import { httpError, slugify } from './util.js';

const ALLOWED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const folder = String(req.query.folder || '');
    if (!isValidFolder(folder)) return cb(httpError(400, 'Choose a valid folder'));
    try {
      await ensureFolder(folder);
      cb(null, path.join(UPLOADS_DIR, folder));
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = slugify(path.basename(file.originalname, ext)).slice(0, 50) || 'image';
    cb(null, `${base}-${nanoid(6).toLowerCase().replace(/[^a-z0-9]/g, 'x')}${ext === '.jpeg' ? '.jpg' : ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 20 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED.has(ext) || !file.mimetype.startsWith('image/')) {
      return cb(httpError(400, `${file.originalname}: only JPG, PNG, WEBP, GIF or AVIF images are allowed`));
    }
    cb(null, true);
  },
});
