import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../firebase";
import { getAdminProfile } from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadingTimeout = window.setTimeout(() => {
      setLoading(false);
      setError("Firebase is taking too long to respond. Check your connection and configuration.");
    }, 10000);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      window.clearTimeout(loadingTimeout);
      if (!currentUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        setError("");
        return;
      }

      try {
        const adminProfile = await getAdminProfile(currentUser);
        if (!adminProfile) {
          await signOut(auth);
          setUser(null);
          setProfile(null);
          setError("This account does not have admin access.");
        } else {
          setUser(currentUser);
          setProfile(adminProfile);
          setError("");
        }
      } catch (profileError) {
        await signOut(auth);
        setUser(null);
        setProfile(null);
        setError(profileError?.message || "Unable to load the admin account.");
      } finally {
        setLoading(false);
      }
    });

    return () => {
      window.clearTimeout(loadingTimeout);
      unsubscribe();
    };
  }, []);

  const logout = () => signOut(auth);

  return (
    <AuthContext.Provider value={{ user, profile, loading, error, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
