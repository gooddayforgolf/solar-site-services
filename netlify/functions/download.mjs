import { findPack, getFile, isValidUUID } from "../../lib/db.mjs";

export default async (request) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const mode = url.searchParams.get("mode") || "inline";

  if (!token || !isValidUUID(token)) {
    return new Response("Not found", { status: 404 });
  }

  const pack = await findPack(token);
  if (!pack) {
    return new Response("Not found", { status: 404 });
  }

  const fileData = await getFile(token);
  if (!fileData) {
    return new Response("File not found", { status: 404 });
  }

  const disposition = mode === "download" ? "attachment" : "inline";
  const encodedName = encodeURIComponent(pack.originalName);

  return new Response(fileData, {
    status: 200,
    headers: {
      "Content-Type": pack.mimetype,
      "Content-Disposition": `${disposition}; filename="${encodedName}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
};

export const config = { path: "/api/download" };
