export const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

// Loaded on first use, so cold starts do not wait for it
const getCloudinary = async () => {
  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return cloudinary;
};

// Returns a hosted URL, or the data URL itself when Cloudinary is unavailable.
export const storeImage = async (buffer, mime = "image/png") => {
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
  if (!hasCloudinary) return dataUrl;
  try {
    const cloudinary = await getCloudinary();
    const { secure_url } = await cloudinary.uploader.upload(dataUrl, { folder: "buddhimaan" });
    return secure_url;
  } catch (error) {
    console.error("Cloudinary upload failed, storing inline:", error.message);
    return dataUrl;
  }
};

// Removes an image stored by storeImage. Anything hosted elsewhere is left alone.
export const deleteImage = async (url) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (!hasCloudinary || !url?.startsWith(`https://res.cloudinary.com/${cloudName}/`)) return;
  const publicId = url.match(/\/upload\/(?:v\d+\/)?(buddhimaan\/[^/.?]+)\.\w+$/)?.[1];
  if (!publicId) return;
  try {
    const cloudinary = await getCloudinary();
    await cloudinary.uploader.destroy(publicId, { invalidate: true });
  } catch (error) {
    console.error("Cloudinary delete failed:", error.message);
  }
};
