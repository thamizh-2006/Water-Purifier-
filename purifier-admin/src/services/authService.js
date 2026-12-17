import { getDoc, doc } from "firebase/firestore";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth, db } from "../firebase";

export async function loginAdmin(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const profile = await getDoc(doc(db, "users", credential.user.uid));

  if (!profile.exists() || profile.data().role !== "admin") {
    await signOut(auth);
    throw new Error("This account does not have admin access.");
  }

  return { user: credential.user, profile: profile.data() };
}

export async function getAdminProfile(user) {
  if (!user) return null;
  const profile = await getDoc(doc(db, "users", user.uid));
  if (!profile.exists() || profile.data().role !== "admin") return null;
  return profile.data();
}
