import multer from "multer";

// Uploads go to the system temp directory, which is writable on serverless hosts
const storage = multer.diskStorage({});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
});

const imageUpload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        if (["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(Object.assign(new Error("Only PNG, JPEG and WebP images are supported."), { status: 400 }));
        }
    }
});

const resumeUpload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(Object.assign(new Error("Only PDF resumes are supported."), { status: 400 }));
        }
    }
});

export { upload as default, imageUpload, resumeUpload };
