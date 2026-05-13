import { checkPin, unauthorized, readPacks, getViewUrl } from "../../lib/db.mjs";

export default async (request) => {
  if (!checkPin(request)) return unauthorized();

  const packs = await readPacks();

  // Recalculate view URLs with current base URL
  const updated = packs.map((p) => ({
    ...p,
    viewUrl: getViewUrl(p.token),
  }));

  return Response.json(updated);
};

export const config = { path: "/api/list" };
