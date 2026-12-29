import express from "express";
import multer from "multer";
import { auth, checkUsage } from "../middleware/auth.js";
import {
  generateArticle,
  generateBlogTitle,
  generateCampaign,
  generateExcelChart,
  generateImage,
  generateWebsite,
  modifyWebsite,
  removeImageBackground,
  removeImageObject,
  resumeReview,
  tailorResume,
} from "../controllers/aiController.js";
import { default as upload, imageUpload, resumeUpload } from "../configs/multer.js";

const aiRouter = express.Router();

// Every tool needs a signed-in user with usage left, checked before files are accepted
aiRouter.use(auth, checkUsage);

aiRouter.post("/generate-article", generateArticle);
aiRouter.post("/generate-blog-title", generateBlogTitle);
aiRouter.post("/generate-campaign", generateCampaign);
aiRouter.post("/generate-website", generateWebsite);
aiRouter.post("/modify-website", modifyWebsite);
aiRouter.post("/generate-image", generateImage);
aiRouter.post("/remove-image-background", imageUpload.single("image"), removeImageBackground);
aiRouter.post("/remove-image-object", imageUpload.single("image"), removeImageObject);
aiRouter.post("/resume-review", resumeUpload.single("resume"), resumeReview);
aiRouter.post("/tailor-resume", tailorResume);
aiRouter.post("/generate-excel-chart", upload.single("file"), generateExcelChart);

aiRouter.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE" ? "File too large." : error.message;
    return res.status(400).json({ success: false, error: message });
  }
  next(error);
});

export default aiRouter;
