import { checkPin, unauthorized, findPack, isValidUUID, getViewUrl, getQrUrl } from "../../lib/db.mjs";

export default async (request) => {
  if (!checkPin(request)) return unauthorized();

  const url = new URL(request.url);
  const token = url.searchParams.get("token");

  if (!token || !isValidUUID(token)) {
    return Response.json({ error: "Invalid token" }, { status: 400 });
  }

  const pack = await findPack(token);
  if (!pack) {
    return Response.json({ error: "Pack not found" }, { status: 404 });
  }

  const viewUrl = getViewUrl(token);
  return Response.json({ qrUrl: getQrUrl(viewUrl), viewUrl });
};

export const config = { path: "/api/qr" };
