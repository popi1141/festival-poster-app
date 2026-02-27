import type { Context } from "hono";
import { writeFile } from "fs/promises";
import { randomBytes } from "crypto";
import { extname } from "path";

const UPLOAD_DIR = "/home/workspace/Projects/festival-poster-app/assets";

export default async (c: Context) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get("file") as File;
    
    if (!file) {
      return c.json({ error: "No file provided" }, 400);
    }

    // Generate unique filename
    const ext = extname(file.name);
    const hash = randomBytes(16).toString("hex");
    const filename = `${hash}${ext}`;
    const filepath = `${UPLOAD_DIR}/${filename}`;

    // Save file
    const buffer = await file.arrayBuffer();
    await writeFile(filepath, Buffer.from(buffer));

    // Return CDN-style URL (we'll serve from /api/festival-poster/assets/:filename)
    const url = `/api/festival-poster/assets/${filename}`;

    return c.json({ url });
  } catch (error) {
    console.error("Upload error:", error);
    return c.json({ error: "Upload failed" }, 500);
  }
}
