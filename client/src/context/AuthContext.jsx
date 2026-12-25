import { useContext, useEffect, useState } from "react";
import { createContext } from "react";

import { fetchSignInMethodsForEmail, GithubAuthProvider, GoogleAuthProvider, linkWithCredential, signInWithPopup, signInWithRedirect } from "firebase/auth";
import {
  auth,
  githubAuthProvider,
  googleAuthProvider,
} from "../services/firebaseAuth";
import { axiosInstance } from "../services/axiosInstance";
import toast from "react-hot-toast";
import { useNavigate } from "react-router";

export const AuthContext = createContext();
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [pendingCredential, setPendingCredential] = useState(null)
  const [gettingMe, isGettingMe] = useState(true);
  const [loggingOut, isLoggingOut] = useState(false);

  function tokenAndUser(data) {
    setToken(data.token);
    setUser(data.user);
  }

  const googleSubmit = async () => {
    try {
      setIsAuthenticating(true);
      const res = await signInWithPopup(auth, googleAuthProvider);
      if (pendingCredential) {
        await linkWithCredential(res.user, pendingCredential)
        toast.success("Both accounts linked!!")
      }
      setPendingCredential(null)
      const idToken = await auth.currentUser.getIdToken();
      console.log("Current User", idToken);

      const googleResponse = await axiosInstance.post(
        "/api/auth/authenticate",
        {},
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      tokenAndUser(googleResponse.data);
      toast.success("Logged in successfully!!");
      return { success: true };
    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user') {
        return { success: false };
      } else if (error.code === "auth/account-exists-with-different-credential") {
        setPendingCredential(GoogleAuthProvider.credentialFromError(error))
        toast.error(
          "An account already exists. Please sign in with Github to connect Google",
          {
            duration: 5000,
          },
        );
      } else {
        toast.error(
          error?.response?.data?.message ||
          error.message ||
          "Something went wrong. try again !!",
        );
      }
      return { success: false };
    } finally {
      setIsAuthenticating(false);
    }
  };

  const gitHubSubmit = async () => {
    try {
      setIsAuthenticating(true);
      const res = await signInWithPopup(auth, githubAuthProvider);
      if (pendingCredential) {
        await linkWithCredential(res.user, pendingCredential)
        toast.success("Both accounts linked!!")
      }
      setPendingCredential(null)
      const idToken = await auth.currentUser.getIdToken();

      const gitResponse = await axiosInstance.post(
        "/api/auth/authenticate",
        {},
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      tokenAndUser(gitResponse.data);
      toast.success("Logged in successfully!!");
      return { success: true };

    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user') {
        return { success: false };
      } else if (error.code === "auth/account-exists-with-different-credential") {
        setPendingCredential(GithubAuthProvider.credentialFromError(error))
        toast.error(
          "An account already exists. Please sign in with Google to connect GitHub.",
          {
            duration: 5000,
          },
        );
      } else {
        toast.error(
          error?.response?.data?.message ||
          error.message ||
          "Something went wrong. try again !!",
        );
      }
      return { success: false };
    } finally {
      setIsAuthenticating(false);
    }
  };

  const getAccessToken = async () => {
    try {
      const res = await axiosInstance.get("/api/auth/me");
      tokenAndUser(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      isGettingMe(false);
    }
  };

  useEffect(() => {
    getAccessToken();
  }, []);

  console.log("User", user);
  console.log("Token", token);

  const githubDisconnect = async () => {
    try {
      setIsDisconnecting(true);
      const res = await axiosInstance.get("/api/auth/disconnect-github", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        toast.success("Github disconnected successfully ");
        window.location.reload();
      }
    } catch (error) {
      console.error("Disconnecting repo error:", error);

      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong";

      toast.error(message);
    } finally {
      setIsDisconnecting(false);
    }
  };

  const logout = async () => {
    try {
      isLoggingOut(true);
      const res = await axiosInstance.post(
        "/api/auth/logout",
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data.success) {
        setToken(null);
        setUser(null);
        navigate("/");
        toast.success("Logged out successfully");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        error.response?.message ||
        "Something went wrong while logging out",
      );
    } finally {
      isLoggingOut(false);
    }
  };

  const deleteAccount = async () => {
    try {
      isLoggingOut(true);

      const res = await axiosInstance.delete("/api/auth/delete-account", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.data.success) {
        setToken(null);
        setUser(null);

        navigate("/");
        toast.success("Account deleted successfully");
      }
    } catch (error) {
      console.error("Delete account error:", error);

      toast.error(
        error.response?.data?.message ||
        "Something went wrong while deleting account",
      );
    } finally {
      isLoggingOut(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        googleSubmit,
        gitHubSubmit,
        githubDisconnect,
        isAuthenticating,
        isDisconnecting,
        token,
        user,
        logout,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
