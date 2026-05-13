import { checkPin } from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  if (checkPin(request)) {
    return Response.json({ success: true });
  }
  return Response.json({ error: "Invalid PIN" }, { status: 401 });
};

export const config = { path: "/api/login" };
