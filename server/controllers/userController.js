import getSql from "../configs/db.js";

const NO_DATABASE = { success: false, error: "Database not available" };

const getPaging = ({ page, limit }) => {
  const size = Math.min(Math.max(parseInt(limit) || 50, 1), 100);
  return { size, offset: (Math.max(parseInt(page) || 1, 1) - 1) * size };
};

const fail = (res, error) => {
  console.error("User route error:", error.message);
  res.status(500).json({ success: false, error: "Something went wrong. Please try again." });
};

// Large inline images are left out of lists (content is null) because a page of
// them exceeds the serverless response limit. Clients load them by id.

export const getUserCreations = async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json(NO_DATABASE);
    const { size, offset } = getPaging(req.query);

    const [creations, [{ total }]] = await Promise.all([
      sql`
        SELECT id, title, type, prompt, publish, created_at,
          CASE WHEN content LIKE 'data:%' AND length(content) > 50000 THEN NULL ELSE content END AS content,
          COALESCE(likes, ARRAY[]::text[]) AS likes
        FROM creations
        WHERE user_id = ${req.userId}
        ORDER BY created_at DESC, id DESC
        LIMIT ${size} OFFSET ${offset}
      `,
      sql`SELECT count(*)::int AS total FROM creations WHERE user_id = ${req.userId}`,
    ]);

    res.json({ success: true, creations, total });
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
