import { findPack, isValidUUID } from "../../lib/db.mjs";

export default async (request) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token || !isValidUUID(token)) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const pack = await findPack(token);
  if (!pack) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json({
    filename: pack.originalName,
    size: pack.size,
    mimetype: pack.mimetype,
    uploadedAt: pack.uploadedAt,
  });
};

export const config = { path: "/api/view-info" };
