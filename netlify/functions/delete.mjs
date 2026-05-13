import {
  validateSession, checkAdminPin, unauthorized,
  readPacks, writePacks, deleteFile, isValidUUID,
} from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  const user = await validateSession(request);
  const isAdmin = checkAdminPin(request);
  if (!user && !isAdmin) return unauthorized();

  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const token = body.token;
  if (!token || !isValidUUID(token)) return Response.json({ error: "Invalid token" }, { status: 400 });

  const packs = await readPacks();
  const idx = packs.findIndex(p => p.token === token);
  if (idx === -1) return Response.json({ error: "Pack not found" }, { status: 404 });
  if (!isAdmin && packs[idx].userId !== user.id) return Response.json({ error: "Forbidden" }, { status: 403 });

  await deleteFile(token);
  packs.splice(idx, 1);
  await writePacks(packs);
  return Response.json({ success: true });
};

export const config = { path: "/api/delete" };
