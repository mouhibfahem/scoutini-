const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Créer le dossier uploads s'il n'existe pas
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Dossiers pour avatars et vidéos
const avatarDir = path.join(uploadDir, 'avatars');
const videoDir = path.join(uploadDir, 'videos');
[avatarDir, videoDir].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Configuration stockage pour les avatars
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarDir),
  filename: (req, file, cb) => {
    const uniqueName = `avatar-${req.user.id}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Configuration stockage pour les vidéos
const videoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, videoDir),
  filename: (req, file, cb) => {
    const uniqueName = `video-${req.user.id}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Filtre images
const imageFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|gif|webp/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) {
    cb(null, true);
  } else {
    cb(new Error('Seules les images (JPEG, PNG, GIF, WebP) sont acceptées.'));
  }
};

// Filtre vidéos
const videoFilter = (req, file, cb) => {
  const allowed = /mp4|avi|mov|mkv|webm/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  if (ext) {
    cb(null, true);
  } else {
    cb(new Error('Seuls les formats vidéo (MP4, AVI, MOV, MKV, WebM) sont acceptés.'));
  }
};

const uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5 MB max
});

const uploadVideo = multer({
  storage: videoStorage,
  fileFilter: videoFilter,
  limits: { fileSize: 100 * 1024 * 1024 } // 100 MB max
});

// En prod (CLOUDINARY_URL ou CLOUDINARY_CLOUD_NAME défini) : envoie le fichier sur Cloudinary, car le disque Render est effacé à chaque redémarrage.
// En local : garde le fichier dans /uploads comme avant.
const cloudinary = require('cloudinary').v2;
if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}
const storeFile = async (file, folder) => {
  if (!process.env.CLOUDINARY_URL && !process.env.CLOUDINARY_CLOUD_NAME) return `/uploads/${folder}/${file.filename}`;
  try {
    const opts = { folder: `scoutini/${folder}`, resource_type: folder === 'videos' ? 'video' : 'image' };
    const result = folder === 'videos'
      ? await cloudinary.uploader.upload_large(file.path, opts)
      : await cloudinary.uploader.upload(file.path, opts);
    return result.secure_url;
  } finally {
    fs.unlink(file.path, () => {});
  }
};

module.exports = { uploadAvatar, uploadVideo, storeFile };
