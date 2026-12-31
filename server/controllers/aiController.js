// server/controllers/aiController.js
import fs from "fs/promises";
import axios from "axios";
import FormData from "form-data";
import getSql from "../configs/db.js";
import { storeImage } from "../configs/cloudinary.js";
import { recordUsage } from "../middleware/auth.js";
import { generateText, generateJson, editImageWithGemini, hasGemini } from "../utils/ai.js";

// pdf-parse and xlsx are imported where they are used: they are slow to load, and
// every cold start would otherwise wait for them

// =========================================
// HELPERS
// =========================================

class BadRequest extends Error {
  status = 400;
}

// Runs a handler, reports its errors as JSON and always removes the uploaded file
const handler = (name, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    const status = error.status === 400 ? 400 : 500;
    if (status === 500) console.error(`${name} error:`, error.message);
    res.status(status).json({ success: false, error: error.message });
  } finally {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
  }
};

const requireString = (value, message) => {
  if (typeof value !== "string" || !value.trim()) throw new BadRequest(message);
  return value.trim();
};

// The result is already generated, so a storage failure must not lose it for the user
const saveCreation = async (req, { prompt, content, type, publish = false }) => {
  const sql = getSql();
  if (!sql) return;
  try {
    await sql`
      INSERT INTO creations (user_id, prompt, content, type, publish)
      VALUES (${req.userId}, ${prompt}, ${content}, ${type}, ${publish})
    `;
  } catch (error) {
    console.error("Failed to save creation:", error.message);
  }
};

const getBrandContext = async (req) => {
  const sql = getSql();
  if (!sql) return "";
  try {
    const [brand] = await sql`SELECT * FROM brand_profiles WHERE user_id = ${req.userId}`;
    if (!brand) return "";
    return `
BRAND GUIDELINES:
- Brand Name: "${brand.brand_name}"
- Brand Description: "${brand.brand_description}"
- Tone of Voice: "${brand.tone_of_voice}"
- Target Audience: "${brand.target_audience}"
- Primary Color: "${brand.primary_color}"
- Secondary Color: "${brand.secondary_color}"
`;
  } catch (error) {
    console.error("Failed to load brand profile:", error.message);
    return "";
  }
};

const stripFence = (text) => {
  const match = text.match(/^```\w*\s*\n([\s\S]*?)\n?```\s*$/);
  return (match ? match[1] : text).trim();
};

const extractHtml = (raw) => {
  const start = raw.search(/<!doctype html|<html/i);
  const end = raw.toLowerCase().lastIndexOf("</html>");
  if (start === -1 || end < start) {
    throw new Error("The AI returned an incomplete page. Please try again.");
  }
  return raw.slice(start, end + "</html>".length);
};

// Image APIs answer with a binary body even for errors
const describeAxiosError = (error) => {
  const body = error.response?.data;
  if (!body) return error.message;
  const text = Buffer.isBuffer(body) ? body.toString("utf8") : JSON.stringify(body);
  try {
    const parsed = JSON.parse(text);
    const detail = parsed.error?.message || parsed.errors?.[0]?.title || parsed.error;
    if (typeof detail === "string") return detail;
  } catch {
    // fall through to the generic message
  }
  return error.message;
};

const postForm = async (url, form, headers, responseType) => {
  try {
    const { data } = await axios.post(url, form, {
      headers: { ...form.getHeaders(), ...headers },
      responseType,
      timeout: 120_000,
      maxBodyLength: Infinity,
    });
    return data;
  } catch (error) {
    throw new Error(describeAxiosError(error));
  }
};

const requireImage = (req) => {
  if (!req.file) throw new BadRequest("No image uploaded");
  return fs.readFile(req.file.path);
};

// =========================================
// TEXT TOOLS
// =========================================

export const generateArticle = handler("Generate article", async (req, res) => {
  const prompt = requireString(req.body?.prompt, "Prompt required");
  // The client sends a word count; a word is roughly 1.5 tokens, plus headroom
  const words = Math.min(Math.max(Number(req.body.length) || 1200, 100), 2000);
  const brand = await getBrandContext(req);

  const content = await generateText(
    `${prompt}\n${brand && `Write in this brand's voice where it fits the topic.${brand}`}`,
    { maxTokens: words * 3 }
  );

  await saveCreation(req, { prompt, content, type: "article" });
  await recordUsage(req);
  res.json({ success: true, content });
});

export const generateBlogTitle = handler("Generate blog title", async (req, res) => {
  const prompt = requireString(req.body?.prompt, "Prompt required");
  const content = await generateText(
    `${prompt}\nSuggest 5 titles as a numbered markdown list, with no introduction or commentary.`,
    { maxTokens: 500 }
  );

  await saveCreation(req, { prompt, content, type: "blog_title" });
  await recordUsage(req);
  res.json({ success: true, content });
});

export const generateCampaign = handler("Generate campaign", async (req, res) => {
  const articleContent = requireString(req.body?.articleContent, "Article content is required");
  const articleTitle = req.body.articleTitle || "Untitled";
  const brand = await getBrandContext(req);

  const campaign = await generateJson(`
You are an expert social media marketer and content strategist.
Given the following article, generate a highly engaging multi-channel social media campaign.

Article Title: ${articleTitle}
Article Content:
${articleContent}
${brand}
Channels:
1. LinkedIn Post: a thought-provoking hook, a structured summary of the key takeaways (bullet points/emojis), and 3-5 relevant hashtags.
2. Twitter (X) Thread: 3 to 5 tweets. The first is a hook, the next ones expand on the key findings, the last wraps up with a call to action.
3. Instagram Caption: an engaging caption with a summary, relevant emojis, and hashtags.

Return ONLY a valid JSON object in this format:
{
  "linkedin": "LinkedIn copy here",
  "twitter": ["Tweet 1 copy", "Tweet 2 copy", "Tweet 3 copy"],
  "instagram": "Instagram copy here"
}
`, { maxTokens: 3000 });

  const twitter = Array.isArray(campaign.twitter) ? campaign.twitter : [campaign.twitter];
  const result = {
    linkedin: String(campaign.linkedin || ""),
    twitter: twitter.filter(Boolean).map(String),
    instagram: String(campaign.instagram || ""),
  };

  await saveCreation(req, { prompt: articleTitle, content: JSON.stringify(result), type: "campaign" });
  await recordUsage(req);
  res.json({ success: true, campaign: result });
});

// =========================================
// WEBSITE GENERATOR
// =========================================

export const generateWebsite = handler("Generate website", async (req, res) => {
  const prompt = requireString(req.body?.prompt, "Prompt required");
  if (prompt.length > 1000) throw new BadRequest("Prompt too long (1000 characters max)");
  const brand = await getBrandContext(req);

  const raw = await generateText(`
Generate a complete responsive website.

STRICT RULES:
- Output ONLY raw HTML, with no markdown, backticks, comments or explanations
- Use "class", not "className". No React or JSX
- Include the full HTML structure, from <!DOCTYPE html> to </html>
- Include the Tailwind CDN: <script src="https://cdn.tailwindcss.com"></script>
${brand && `- Style the site with the brand colors (e.g. bg-[#hex], text-[#hex]) and fit the brand\n${brand}`}
Description:
${prompt}
`, { maxTokens: 8000 });

  const content = extractHtml(raw);
  await saveCreation(req, { prompt, content, type: "generated_website" });
  await recordUsage(req);
  res.json({ success: true, content });
});

export const modifyWebsite = handler("Modify website", async (req, res) => {
  const code = requireString(req.body?.code, "Website code required");
  const instruction = requireString(req.body.instruction, "Instruction required");
  const { element } = req.body;

  const raw = await generateText(`
You are an expert web developer editing a website's code.

Current Website HTML Code:
${code}

Target Element:
${element ? JSON.stringify(element) : "No specific element selected. Modify globally."}

User Instruction:
"${instruction}"

STRICT RULES:
- Output ONLY the fully updated, complete HTML, from <!DOCTYPE html> to </html>
- No explanations, comments, markdown or backticks
- Preserve the layout, structure, styles and CDN imports except for the requested change
${await getBrandContext(req)}
`, { maxTokens: 10000 });

  const content = extractHtml(raw);
  await recordUsage(req);
  res.json({ success: true, content });
});

// =========================================
// IMAGE TOOLS
// =========================================

export const generateImage = handler("Generate image", async (req, res) => {
  const prompt = requireString(req.body?.prompt, "Prompt required");
  if (prompt.length > 1000) throw new BadRequest("Prompt too long (1000 characters max)");
  if (!process.env.CLIPDROP_API_KEY) throw new Error("CLIPDROP_API_KEY is not configured");

  const form = new FormData();
  form.append("prompt", prompt);
  const image = await postForm(
    "https://clipdrop-api.co/text-to-image/v1",
    form,
    { "x-api-key": process.env.CLIPDROP_API_KEY },
    "arraybuffer"
  );

  const content = await storeImage(image);
  await saveCreation(req, { prompt, content, type: "image", publish: req.body.publish === true });
  await recordUsage(req);
  res.json({ success: true, content });
});

export const removeImageBackground = handler("Remove background", async (req, res) => {
  const image = await requireImage(req);
  const file = { filename: req.file.originalname, contentType: req.file.mimetype };
  const form = new FormData();
  form.append("image_file", image, file);

  let result;
  if (process.env.REMOVEBG_API_KEY) {
    form.append("size", "auto");
    result = await postForm(
      "https://api.remove.bg/v1.0/removebg",
      form,
      { "X-Api-Key": process.env.REMOVEBG_API_KEY },
      "arraybuffer"
    );
  } else if (process.env.CLIPDROP_API_KEY) {
    result = await postForm(
      "https://clipdrop-api.co/remove-background/v1",
      form,
      { "x-api-key": process.env.CLIPDROP_API_KEY },
      "arraybuffer"
    );
  } else {
    throw new Error("Background removal is not configured. Set REMOVEBG_API_KEY or CLIPDROP_API_KEY.");
  }

  const content = await storeImage(result);
  await saveCreation(req, { prompt: "Remove background from image", content, type: "image" });
  await recordUsage(req);
  res.json({ success: true, content });
});

export const removeImageObject = handler("Remove object", async (req, res) => {
  const image = await requireImage(req);
  const object = requireString(req.body?.object, "Please specify what to remove");
  const instruction = `Remove the ${object} from the image and reconstruct the background naturally. Keep everything else unchanged.`;

  let result;
  if (process.env.OPENAI_API_KEY) {
    const form = new FormData();
    form.append("model", process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare");
    form.append("image[]", image, { filename: req.file.originalname, contentType: req.file.mimetype });
    form.append("prompt", instruction);
    const data = await postForm(
      "https://api.openai.com/v1/images/edits",
      form,
      { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      "json"
    );
    // GPT image models return base64, never a URL
    const base64 = data.data?.[0]?.b64_json;
    if (!base64) throw new Error("No image returned");
    result = { buffer: Buffer.from(base64, "base64"), mime: "image/png" };
  } else if (hasGemini()) {
    result = await editImageWithGemini(image, req.file.mimetype, instruction);
  } else {
    throw new Error("Object removal is not configured. Set OPENAI_API_KEY or GEMINI_API_KEY.");
  }

  const content = await storeImage(result.buffer, result.mime);
  await saveCreation(req, { prompt: `Removed ${object} from image`, content, type: "image" });
  await recordUsage(req);
  res.json({ success: true, content });
});

// =========================================
// RESUME TOOLS
// =========================================

const toList = (value) => (Array.isArray(value) ? value.map(String) : []);

export const resumeReview = handler("Resume review", async (req, res) => {
  if (!req.file) throw new BadRequest("No resume uploaded");
  const jd = String(req.body?.jd || "").trim();

  let text;
  try {
    // The parser misreads Node Buffers and rejects valid files, so give it a plain copy
    const data = new Uint8Array(await fs.readFile(req.file.path));
    const { default: pdf } = await import("pdf-parse/lib/pdf-parse.js");
    text = (await pdf(data)).text.trim();
  } catch {
    throw new BadRequest("Could not read this PDF. Please check that the file is valid.");
  }
  if (!text) {
    throw new BadRequest("No text found in this PDF. Scanned resumes are not supported.");
  }

  const review = await generateJson(`
You are an expert ATS (Applicant Tracking System) reviewer and hiring manager.
Analyze the following resume text.
${jd ? `Target Job Description:\n"""\n${jd}\n"""` : "Provide a general resume review."}

Resume Content:
"""
${text}
"""

Return ONLY a valid JSON object matching this structure, with atsScore from 0 to 100:
{
  "atsScore": 85,
  "matchAnalysis": "A short summary of how well the resume matches the job description...",
  "strengths": ["Strength 1", "Strength 2", "Strength 3"],
  "weaknesses": ["Weakness 1", "Weakness 2"],
  "missingKeywords": ["Keyword 1", "Keyword 2"],
  "recommendations": ["Recommendation 1", "Recommendation 2"]
}
`, { maxTokens: 2500 });

  const score = Number(review.atsScore);
  if (review.atsScore == null || !Number.isFinite(score)) {
    throw new Error("The AI did not return a score. Please try again.");
  }
  const content = {
    atsScore: Math.round(Math.min(Math.max(score, 0), 100)),
    matchAnalysis: String(review.matchAnalysis || ""),
    strengths: toList(review.strengths),
    weaknesses: toList(review.weaknesses),
    missingKeywords: toList(review.missingKeywords),
    recommendations: toList(review.recommendations),
  };

  await saveCreation(req, {
    prompt: "Review the uploaded resume",
    content: JSON.stringify(content),
    type: "resume-review",
  });
  await recordUsage(req);
  res.json({ success: true, content, resumeText: text });
});

export const tailorResume = handler("Tailor resume", async (req, res) => {
  const text = requireString(req.body?.text, "Resume text required");
  const jd = requireString(req.body.jd, "Job description required");

  const content = stripFence(await generateText(`
You are a professional resume writer. Rewrite the following resume to align with the provided Job Description.

Target Job Description:
"""
${jd}
"""

Original Resume Content:
"""
${text}
"""

STRICT RULES:
- Rewrite the Summary and Professional Experience to highlight the skills that match the job description, using its keywords where the resume supports them.
- Use strong action verbs. Keep the figures given in the resume, and never invent numbers, skills, employers or experience.
- Preserve the name, contact info, education, and dates exactly as they are.
- Output clean, professional Markdown with no commentary or backticks. Start directly with the resume text.
`, { maxTokens: 4000 }));

  await saveCreation(req, { prompt: "Tailor resume for JD", content, type: "tailored-resume" });
  await recordUsage(req);
  res.json({ success: true, content });
});

// =========================================
// EXCEL CHARTS
// =========================================

// The parser can land a few seconds before midnight, so nudge before taking the date
const formatDate = (value) => {
  const date = new Date(value.getTime() + 60_000);
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const readSpreadsheet = async (buffer) => {
  const { default: xlsx } = await import("xlsx");
  let rows;
  try {
    const workbook = xlsx.read(buffer, { cellDates: true });
    rows = xlsx.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: null });
    for (const row of rows) {
      for (const key in row) {
        if (row[key] instanceof Date) row[key] = formatDate(row[key]);
      }
    }
  } catch {
    throw new BadRequest("Could not read this spreadsheet. Please upload a valid XLSX, XLS or CSV file.");
  }
  if (!rows.length) throw new BadRequest("The spreadsheet is empty");
  return rows;
};

export const generateExcelChart = handler("Generate Excel chart", async (req, res) => {
  const question = requireString(req.body?.question, "Question required");

  // The first question uploads the file; follow-ups send the columns and a sample back
  const data = req.file ? await readSpreadsheet(await fs.readFile(req.file.path)) : undefined;
  const columns = data ? Object.keys(data[0]) : req.body.columns;
  const sample = data ? data.slice(0, 10) : req.body.sample;
  if (!Array.isArray(columns) || !columns.length || !Array.isArray(sample)) {
    throw new BadRequest("Spreadsheet required");
  }

  const chartConfig = await generateJson(`
You are a professional data analyst.
Dataset Columns:
${JSON.stringify(columns)}

Sample Rows (the full dataset is larger, so do not state totals from these):
${JSON.stringify(sample)}

User Question:
"${question}"

Map this request to a chart. xAxis and yAxis must be copied exactly from the column list.
Return ONLY a valid JSON object in this format:
{
  "chartType": "bar | line | pie | area",
  "xAxis": "column_name",
  "yAxis": "column_name",
  "aggregation": "sum | avg | count | none",
  "title": "A descriptive title for the chart",
  "insight": "One sentence on what this chart shows"
}
`, { maxTokens: 800 });

  const findColumn = (name) =>
    columns.find((column) => column === name) ??
    columns.find((column) => column.trim().toLowerCase() === String(name).trim().toLowerCase());
  chartConfig.xAxis = findColumn(chartConfig.xAxis);
  chartConfig.yAxis = findColumn(chartConfig.yAxis);
  if (!chartConfig.xAxis || !chartConfig.yAxis) {
    throw new Error("Could not match that question to your columns. Try naming the columns to compare.");
  }
  if (!["bar", "line", "pie", "area"].includes(chartConfig.chartType)) chartConfig.chartType = "bar";

  await saveCreation(req, { prompt: question, content: JSON.stringify(chartConfig), type: "excel_chart" });
  await recordUsage(req);
  res.json({ success: true, chartConfig, columns, sample, data });
});
