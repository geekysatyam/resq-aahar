const cloudinary = require("./cloudinary");

/**
 * Custom multer storage engine for Cloudinary v2.
 * multer-storage-cloudinary only supports v1 — this replaces it.
 */
function cloudinaryStorage(folder, resourceType = "auto") {
  return {
    _handleFile(_req, file, cb) {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder, resource_type: resourceType },
        (err, result) => {
          if (err) return cb(err);
          cb(null, {
            path: result.secure_url,
            filename: result.public_id,
            size: result.bytes,
          });
        }
      );
      file.stream.pipe(uploadStream);
    },
    _removeFile(_req, file, cb) {
      cloudinary.uploader.destroy(file.filename, cb);
    },
  };
}

module.exports = cloudinaryStorage;
