import getSql from "../configs/db.js";

const CHANNELS = ["linkedin", "twitter", "instagram"];
const MAX_CONTENT = 10_000;
const MAX_IMPORT = 200;

const isDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Rejects dates that roll over, such as 2026-02-31
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

// Returns an error message, or null when the post is valid
const validate = (post) => {
  if (!post || typeof post !== "object") return "Invalid post";
  if (typeof post.content !== "string" || !post.content.trim()) return "Post content is required";
  if (post.content.length > MAX_CONTENT) return "Post content is too long";
  if (!isDate(post.date)) return "A valid date is required";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(post.time)) return "A valid time is required";
  if (!CHANNELS.includes(post.channel)) return "Unknown channel";
  return null;
};

const handler = (fn) => async (req, res) => {
  try {
    const sql = getSql();
    if (!sql) return res.status(503).json({ success: false, error: "Database not available" });
    await fn(req, res, sql);
  } catch (error) {
    console.error("Calendar route error:", error.message);
    res.status(500).json({ success: false, error: "Something went wrong. Please try again." });
  }
};

const getId = (req) => (/^\d{1,9}$/.test(req.params.id) ? Number(req.params.id) : null);

const notFound = (res) => res.status(404).json({ success: false, error: "Post not found" });

export const getPosts = handler(async (req, res, sql) => {
  const posts = await sql`
    SELECT id, post_date AS date, post_time AS time, channel, content
    FROM scheduled_posts
    WHERE user_id = ${req.userId}
    ORDER BY post_date, post_time, id
  `;
  res.json({ success: true, posts });
});

export const createPost = handler(async (req, res, sql) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ success: false, error });
  const { date, time, channel, content } = req.body;

  const [post] = await sql`
    INSERT INTO scheduled_posts (user_id, post_date, post_time, channel, content)
    VALUES (${req.userId}, ${date}, ${time}, ${channel}, ${content})
    RETURNING id, post_date AS date, post_time AS time, channel, content
  `;
  res.status(201).json({ success: true, post });
});

// Moves posts that older versions kept in the browser into the account.
// import_key makes a repeated import harmless.
export const importPosts = handler(async (req, res, sql) => {
  const posts = req.body?.posts;
  if (!Array.isArray(posts) || posts.length > MAX_IMPORT) {
    return res.status(400).json({ success: false, error: `Send up to ${MAX_IMPORT} posts` });
  }
  const valid = posts.filter((post) => !validate(post) && typeof post.id === "string" && post.id.length <= 100);

  if (valid.length) {
    await sql`
      INSERT INTO scheduled_posts (user_id, import_key, post_date, post_time, channel, content)
      SELECT ${req.userId}, item->>'id', item->>'date', item->>'time', item->>'channel', item->>'content'
      FROM jsonb_array_elements(${JSON.stringify(valid)}::jsonb) AS item
      ON CONFLICT (user_id, import_key) DO NOTHING
    `;
  }
  res.json({ success: true, accepted: valid.map((post) => post.id) });
});

export const updatePost = handler(async (req, res, sql) => {
  const id = getId(req);
  if (id === null) return notFound(res);
  const error = validate(req.body);
  if (error) return res.status(400).json({ success: false, error });
  const { date, time, channel, content } = req.body;

  const [post] = await sql`
    UPDATE scheduled_posts
    SET post_date = ${date}, post_time = ${time}, channel = ${channel}, content = ${content}
    WHERE id = ${id} AND user_id = ${req.userId}
    RETURNING id, post_date AS date, post_time AS time, channel, content
  `;
  if (!post) return notFound(res);
  res.json({ success: true, post });
});

export const deletePost = handler(async (req, res, sql) => {
  const id = getId(req);
  if (id === null) return notFound(res);
  const [post] = await sql`
    DELETE FROM scheduled_posts WHERE id = ${id} AND user_id = ${req.userId} RETURNING id
  `;
  if (!post) return notFound(res);
  res.json({ success: true });
});
