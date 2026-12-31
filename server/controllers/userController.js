import getSql from "../configs/db.js";
import { deleteImage } from "../configs/cloudinary.js";
import { FREE_LIMIT, getFreeUsage } from "../middleware/auth.js";

const NO_DATABASE = { success: false, error: "Database not available" };

const getPaging = ({ page, limit, offset }) => {
  const size = Math.min(Math.max(parseInt(limit) || 50, 1), 100);
  const start = parseInt(offset);
  return { size, offset: start >= 0 ? start : (Math.max(parseInt(page) || 1, 1) - 1) * size };
};

const getText = (value) => (typeof value === "string" ? value.trim().slice(0, 200) : "");

const getId = (value) => (/^\d{1,9}$/.test(value) ? Number(value) : null);

const fail = (res, error) => {
  console.error("User route error:", error.message);
  res.status(500).json({ success: false, error: "Something went wrong. Please try again." });
};

// Lists leave out content that is slow to send (content is null) and clients load
// it by id. The dashboard only needs it once a creation is opened. The community
// shows images straight away, so there only large inline ones are left out.

export const getUserCreations = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const { size, offset } = getPaging(req.query);

    const type = getText(req.query.type);
    const search = getText(req.query.search);
    // % and _ are wildcards in LIKE, so they are escaped to match literally
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;

    const [creations, counts] = await Promise.all([
      sql`
        SELECT id, title, type, prompt, publish, created_at,
          CASE WHEN octet_length(content) > 1000 THEN NULL ELSE content END AS content,
          COALESCE(likes, ARRAY[]::text[]) AS likes
        FROM creations
        WHERE user_id = ${req.userId}
          AND (${type}::text = '' OR type = ${type})
          AND (${search}::text = '' OR prompt ILIKE ${pattern} OR title ILIKE ${pattern})
        ORDER BY created_at DESC, id DESC
        LIMIT ${size} OFFSET ${offset}
      `,
      sql`
        SELECT type, count(*)::int AS total,
          (count(*) FILTER (
            WHERE ${search}::text = '' OR prompt ILIKE ${pattern} OR title ILIKE ${pattern}
          ))::int AS matches
        FROM creations
        WHERE user_id = ${req.userId}
        GROUP BY type
        ORDER BY type
      `,
    ]);

    res.json({
      success: true,
      creations,
      total: counts.reduce((sum, row) => sum + row.total, 0),
      matches: counts
        .filter((row) => !type || row.type === type)
        .reduce((sum, row) => sum + row.matches, 0),
      types: counts.map((row) => row.type).filter(Boolean),
    });
  } catch (error) {
    fail(res, error);
  }
};

export const getPublishedCreations = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const { size, offset } = getPaging(req.query);

    const creations = await sql`
      SELECT id, title, type, prompt, created_at,
        CASE WHEN content LIKE 'data:%' AND length(content) > 50000 THEN NULL ELSE content END AS content,
        COALESCE(likes, ARRAY[]::text[]) AS likes
      FROM creations
      WHERE publish = true AND type = 'image'
      ORDER BY created_at DESC, id DESC
      LIMIT ${size} OFFSET ${offset}
    `;

    res.json({ success: true, creations });
  } catch (error) {
    fail(res, error);
  }
};

export const getCreationContent = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ success: false, error: "Invalid creation id" });
    }

    const [creation] = await sql`
      SELECT content FROM creations
      WHERE id = ${id} AND (publish = true OR user_id = ${req.userId})
    `;
    if (!creation) return res.status(404).json({ success: false, error: "Creation not found" });

    res.json({ success: true, content: creation.content });
  } catch (error) {
    fail(res, error);
  }
};

// Only images are shown in the community, so only they can be published
export const setCreationPublished = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const id = getId(req.params.id);
    const publish = req.body?.publish;
    if (id === null || typeof publish !== "boolean") {
      return res.status(400).json({ success: false, error: "Invalid request" });
    }

    const [creation] = await sql`
      UPDATE creations SET publish = ${publish}
      WHERE id = ${id} AND user_id = ${req.userId} AND (type = 'image' OR ${publish}::boolean = false)
      RETURNING id, publish
    `;
    if (!creation) return res.status(404).json({ success: false, error: "Creation not found" });

    res.json({ success: true, publish: creation.publish });
  } catch (error) {
    fail(res, error);
  }
};

export const deleteCreation = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const id = getId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, error: "Invalid creation id" });
    }

    const [creation] = await sql`
      DELETE FROM creations
      WHERE id = ${id} AND user_id = ${req.userId}
      RETURNING CASE WHEN type = 'image' AND content LIKE 'https://%' THEN content END AS url
    `;
    if (!creation) return res.status(404).json({ success: false, error: "Creation not found" });

    await deleteImage(creation.url);
    res.json({ success: true });
  } catch (error) {
    fail(res, error);
  }
};

export const getUsage = async (req, res) => {
  try {
    const premium = req.plan === "premium";
    const used = premium ? 0 : Math.min(await getFreeUsage(req.userId), FREE_LIMIT);
    res.json({ success: true, plan: req.plan, used, limit: premium ? null : FREE_LIMIT });
  } catch (error) {
    fail(res, error);
  }
};

export const toggleLikeCreations = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const id = Number(req.body?.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ success: false, error: "Invalid creation id" });
    }

    const [creation] = await sql`
      UPDATE creations
      SET likes = CASE
        WHEN ${req.userId}::text = ANY(COALESCE(likes, ARRAY[]::text[]))
          THEN array_remove(likes, ${req.userId}::text)
        ELSE array_append(likes, ${req.userId}::text)
      END
      WHERE id = ${id} AND publish = true
      RETURNING likes
    `;
    if (!creation) return res.status(404).json({ success: false, error: "Creation not found" });

    const liked = creation.likes.includes(req.userId);
    res.json({
      success: true,
      message: liked ? "Liked creation" : "Unliked creation",
      likes: creation.likes,
      liked,
    });
  } catch (error) {
    fail(res, error);
  }
};
