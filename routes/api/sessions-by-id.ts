import type { Context } from "hono";
import { writeFile, readFile, unlink } from "fs/promises";

const SESSIONS_DIR = "/home/workspace/Projects/festival-poster-app/sessions";

export default async (c: Context) => {
  const id = c.req.param("id");

  if (c.req.method === "GET") {
    try {
      const filepath = `${SESSIONS_DIR}/${id}.json`;
      const data = await readFile(filepath, "utf-8");
      return c.json(JSON.parse(data));
    } catch (error) {
      return c.json({ error: "Session not found" }, 404);
    }
  }

  if (c.req.method === "PUT") {
    try {
      const body = await c.req.json();
      const filepath = `${SESSIONS_DIR}/${id}.json`;
      
      // Load existing session
      const data = await readFile(filepath, "utf-8");
      const session = JSON.parse(data);

      // Update config and timestamp
      session.config = body.config;
      session.updated_at = new Date().toISOString();

      await writeFile(filepath, JSON.stringify(session, null, 2));
      return c.json(session);
    } catch (error) {
      return c.json({ error: "Failed to update session" }, 500);
    }
  }

  if (c.req.method === "DELETE") {
    try {
      const filepath = `${SESSIONS_DIR}/${id}.json`;
      await unlink(filepath);
      return c.json({ success: true });
    } catch (error) {
      return c.json({ error: "Failed to delete session" }, 500);
    }
  }

  return c.json({ error: "Method not allowed" }, 405);
}
