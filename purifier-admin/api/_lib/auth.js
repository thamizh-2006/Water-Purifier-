import { getAuthAndDb } from "../firebase.js";

export async function verifyBearer(req, allowedRoles) {
  const authorization = String(req.headers.authorization || "");
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) {
    const error = new Error("Authentication required");
    error.status = 401;
    throw error;
  }

  const { auth, db } = getAuthAndDb();
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token, true);
  } catch {
    const error = new Error("Your session is invalid or has expired");
    error.status = 401;
    throw error;
  }

  const profileSnap = await db.collection("users").doc(decoded.uid).get();
  if (!profileSnap.exists) {
    const error = new Error("Account profile not found");
    error.status = 403;
    throw error;
  }

  const profile = profileSnap.data();
  if (allowedRoles?.length && !allowedRoles.includes(profile.role)) {
    const error = new Error("You do not have permission for this action");
    error.status = 403;
    throw error;
  }

  return { decoded, profile, db };
}
