import { neon } from '@neondatabase/serverless'

let sql = null;
let ready = null;

const initDb = async (connection) => {
  try {
    // One quick check on a cold start instead of a round trip per table. The index
    // is created last, so it stands for the creations table too.
    const [found] = await connection`
      SELECT to_regclass('creations_user_recent_idx') IS NOT NULL
        AND to_regclass('subscribers') IS NOT NULL
        AND to_regclass('brand_profiles') IS NOT NULL
        AND to_regclass('scheduled_posts') IS NOT NULL AS ready
    `;
    if (found.ready) return true;

    console.log("🔄 Initializing database tables...");
    
    // Create creations table
    await connection`
      CREATE TABLE IF NOT EXISTS creations (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        title TEXT,
        prompt TEXT,
        content TEXT,
        type VARCHAR(100),
        publish BOOLEAN DEFAULT FALSE,
        likes TEXT[] DEFAULT ARRAY[]::TEXT[],
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Create subscribers table
    await connection`
      CREATE TABLE IF NOT EXISTS subscribers (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Create brand_profiles table
    await connection`
      CREATE TABLE IF NOT EXISTS brand_profiles (
        user_id VARCHAR(255) PRIMARY KEY,
        brand_name VARCHAR(255) NOT NULL,
        brand_description TEXT,
        tone_of_voice VARCHAR(100),
        target_audience TEXT,
        primary_color VARCHAR(10),
        secondary_color VARCHAR(10),
        logo_url TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `;
    
    // Dates and times are kept as text: they are the user's local calendar values
    await connection`
      CREATE TABLE IF NOT EXISTS scheduled_posts (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        import_key VARCHAR(100),
        post_date VARCHAR(10) NOT NULL,
        post_time VARCHAR(5) NOT NULL,
        channel VARCHAR(20) NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, import_key)
      )
    `;

    // Lets the dashboard find a user's newest creations without scanning the table
    await connection`
      CREATE INDEX IF NOT EXISTS creations_user_recent_idx
      ON creations (user_id, created_at DESC, id DESC)
    `;

    console.log("✅ Database tables initialized successfully");
    return true;
  } catch (error) {
    console.error("❌ Database initialization failed:", error.message);
    return false;
  }
};

// Lazy initialization of database connection
export const getSql = () => {
  if (!sql && process.env.DATABASE_URL) {
    sql = neon(process.env.DATABASE_URL);
  }
  return sql;
};

// Resolves once the tables exist, so the first request cannot race their creation
export const ensureDb = async () => {
  const connection = getSql();
  if (!connection) return;
  if (!ready) ready = initDb(connection);
  if (!(await ready)) ready = null; // retry on the next request
};

export default getSql;
