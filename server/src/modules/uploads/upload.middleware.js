
import multer from "multer";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 5,
    parts: 6,
  },

  fileFilter(req, file, callback) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const error = new Error(
        "Only JPEG, PNG and WebP images are allowed."
      );
      error.status = 400;
      return callback(error);
    }

    callback(null, true);
  },
});

const multerUpload = upload.single("image");

export function uploadProductImage(req, res, next) {
  multerUpload(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          message: "Image must not exceed 5 MB.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Invalid image upload request.",
        code: error.code,
      });
    }

    if (error.status === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return next(error);
  });
}
