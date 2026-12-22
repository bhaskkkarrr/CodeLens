import { useContext, useEffect, useState } from "react";
import { createContext } from "react";

import { signInWithPopup, signInWithRedirect } from "firebase/auth";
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
      const idToken = await auth.currentUser.getIdToken();
      console.log("Current User", idToken);
      const googleResponse = await axiosInstance.post(
        "/api/auth/firebase-auth",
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
        toast.error(
          "Use your original sign in method to sign in and try again",
          {
            duration: 3000,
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
      const idToken = await auth.currentUser.getIdToken();
      console.log("Current User", idToken);
      const gitResponse = await axiosInstance.post(
        "/api/auth/firebase-auth",
        {},
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      tokenAndUser(gitResponse.data);
      toast.success("Logged in successfully!!");
      return { success: true };
    } catch (error) {
      console.log(error);
      if (error.code === "auth/account-exists-with-different-credential") {
        toast.error(
          "Use your original sign in method to sign in and try again",
          {
            duration: 7000,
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

  const verifyOTP = async (otp) => {
    try {
      setIsAuthenticating(true);
      const idToken = await auth.currentUser.getIdToken();
      console.log("idToken", idToken);
      const res = await axiosInstance.post(
        "/api/auth/verify-otp",
        { otp },
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        },
      );
      console.log(res.data);
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        error.message ||
        "Something went wrong. try again !!",
      );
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
        await getAccessToken();
        toast.success("Github disconnected successfully ");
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
        navigate("/home");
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

        navigate("/home");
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
        verifyOTP,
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
