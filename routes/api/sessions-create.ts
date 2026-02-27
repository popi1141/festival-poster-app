import type { Context } from "hono";
import { writeFile, readFile } from "fs/promises";
import { randomBytes } from "crypto";

const SESSIONS_DIR = "/home/workspace/Projects/festival-poster-app/sessions";

function generateSlug(): string {
  return randomBytes(6).toString("base64url").slice(0, 8);
}

export default async (c: Context) => {
  if (c.req.method === "POST") {
    try {
      const body = await c.req.json();
      const id = randomBytes(16).toString("hex");
      const slug = generateSlug();
      const now = new Date().toISOString();

      const session = {
        id,
        slug,
        created_at: now,
        updated_at: now,
        config: body.config || {
          aspect_ratio: "3/4",
          header: { dates: "", venue: "", logo_url: "" },
          background: { image_url: "", overlay_color: "#000000", overlay_opacity: 0.4 },
          typography: {
            font_family: "Bebas Neue",
            header_color: "#ffffff",
            tier_label_color: "#ffffff",
            artist_name_bg: "#000000",
            artist_name_color: "#ffffff",
          },
          tiers: [],
        },
      };

      const filepath = `${SESSIONS_DIR}/${id}.json`;
      await writeFile(filepath, JSON.stringify(session, null, 2));

      return c.json(session);
    } catch (error) {
      console.error("Session creation error:", error);
      return c.json({ error: "Failed to create session" }, 500);
    }
  }

  return c.json({ error: "Method not allowed" }, 405);
}
