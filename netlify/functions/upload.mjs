import {
  validateSession, checkAdminPin, unauthorized,
  readPacks, writePacks, storeFile,
  generateUUID, sanitizeFilename, isAllowedType, MAX_FILE_SIZE,
  getViewUrl, getQrUrl,
} from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  const user = await validateSession(request);
  const isAdmin = checkAdminPin(request);
  if (!user && !isAdmin) return unauthorized();
  const userId = user ? user.id : "admin";

  let formData;
  try { formData = await request.formData(); } catch {
    return Response.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || typeof file === "string") return Response.json({ error: "No file provided" }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return Response.json({ error: `File too large. Max ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB` }, { status: 400 });
  if (!isAllowedType(file.type)) return Response.json({ error: `File type ${file.type} is not allowed` }, { status: 400 });

  const token = generateUUID();
  const buffer = await file.arrayBuffer();
  await storeFile(token, buffer);

  const viewUrl = getViewUrl(token);
  const pack = {
    token, userId,
    filename: sanitizeFilename(file.name),
    originalName: file.name,
    size: file.size,
    mimetype: file.type,
    uploadedAt: new Date().toISOString(),
    viewUrl,
  };

  const packs = await readPacks();
  packs.push(pack);
  await writePacks(packs);

  return Response.json({ ...pack, qrUrl: getQrUrl(viewUrl) });
};

export const config = { path: "/api/upload" };
