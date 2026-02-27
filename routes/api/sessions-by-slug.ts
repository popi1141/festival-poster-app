import type { Context } from "hono";
import { readdir, readFile } from "fs/promises";

const SESSIONS_DIR = "/home/workspace/Projects/festival-poster-app/sessions";

export default async (c: Context) => {
  try {
    const slug = c.req.param("slug");
    
    // Find session by slug (scan all session files)
    const files = await readdir(SESSIONS_DIR);
    
    for (const file of files) {
      if (file.endsWith(".json")) {
        const data = await readFile(`${SESSIONS_DIR}/${file}`, "utf-8");
        const session = JSON.parse(data);
        
        if (session.slug === slug) {
          return c.json(session);
        }
      }
    }

    return c.json({ error: "Session not found" }, 404);
  } catch (error) {
    console.error("Session lookup error:", error);
    return c.json({ error: "Failed to load session" }, 500);
  }
}
