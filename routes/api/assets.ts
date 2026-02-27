import type { Context } from "hono";
import { readFile } from "fs/promises";
import { extname } from "path";

const UPLOAD_DIR = "/home/workspace/Projects/festival-poster-app/assets";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

export default async (c: Context) => {
  try {
    const filename = c.req.param("filename");
    
    if (!filename || filename.includes("..")) {
      return c.json({ error: "Invalid filename" }, 400);
    }

    const filepath = `${UPLOAD_DIR}/${filename}`;
    const buffer = await readFile(filepath);
    const ext = extname(filename).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    return c.json({ error: "File not found" }, 404);
  }
}
