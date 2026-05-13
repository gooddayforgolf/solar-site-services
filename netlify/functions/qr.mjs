import {
  validateSession, checkAdminPin, unauthorized,
  findPack, isValidUUID, getViewUrl, getQrUrl,
} from "../../lib/db.mjs";

export default async (request) => {
  const user = await validateSession(request);
  const isAdmin = checkAdminPin(request);
  if (!user && !isAdmin) return unauthorized();

  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token || !isValidUUID(token)) return Response.json({ error: "Invalid token" }, { status: 400 });

  const pack = await findPack(token);
  if (!pack) return Response.json({ error: "Pack not found" }, { status: 404 });
  if (!isAdmin && pack.userId !== user.id) return Response.json({ error: "Forbidden" }, { status: 403 });

  const viewUrl = getViewUrl(token);
  return Response.json({ qrUrl: getQrUrl(viewUrl), viewUrl });
};

export const config = { path: "/api/qr" };
