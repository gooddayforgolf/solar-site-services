import {
  validateSession, checkAdminPin, unauthorized,
  readPacks, getUserPacks, getViewUrl,
} from "../../lib/db.mjs";

export default async (request) => {
  const user = await validateSession(request);
  const isAdmin = checkAdminPin(request);
  if (!user && !isAdmin) return unauthorized();

  let packs;
  if (isAdmin) {
    packs = await readPacks();
  } else {
    packs = await getUserPacks(user.id);
  }

  const updated = packs.map(p => ({ ...p, viewUrl: getViewUrl(p.token) }));
  return Response.json(updated);
};

export const config = { path: "/api/list" };
