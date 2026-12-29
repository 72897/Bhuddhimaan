import { v2 as cloudinary } from "cloudinary";

export const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

// Returns a hosted URL, or the data URL itself when Cloudinary is unavailable.
export const storeImage = async (buffer, mime = "image/png") => {
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
  if (!hasCloudinary) return dataUrl;
  try {
    const { secure_url } = await cloudinary.uploader.upload(dataUrl, { folder: "buddhimaan" });
    return secure_url;
  } catch (error) {
    console.error("Cloudinary upload failed, storing inline:", error.message);
    return dataUrl;
  }
};

export default cloudinary;
