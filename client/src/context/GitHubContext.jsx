import { useState } from "react";
import { useContext } from "react";
import { createContext } from "react";
import toast from "react-hot-toast";
import { axiosInstance } from "../services/axiosInstance";
import { useAuth } from "./AuthContext";
import { useNavigate } from "react-router";
export const GithubContext = createContext();
export const GithubProvider = ({ children }) => {
  const { token } = useAuth();
  const [isGettingRepos, setIsGettingRepos] = useState(true);
  const [isImportingRepository, setIsImportingRepository] = useState(false);
  const [selectedRepository, setSelectedRepository] = useState(null);
  const [repositories, setRepositories] = useState(null);
  const [gettingMyRepos, setGettingMyRepos] = useState(false)
  const [myRepositories, setMyRepositories] = useState(null)
  const navigate = useNavigate();

  const getAllRepositories = async () => {
    try {
      const res = await axiosInstance.get("/api/git/repositories", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      console.log(res.data);
      setRepositories(res.data.repositories);
    } catch (error) {
      console.error("Getting all repositories error:", error);

      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong";

      toast.error(message);
    } finally {
      setIsGettingRepos(false);
    }
  };

  const repositoryImport = async (repo) => {
    try {
      setIsImportingRepository(true);
      const res = await axiosInstance.post(
        "/api/git/clone",
        {
          repoId: repo.id,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      if (res.data.success) {
        toast.success(res.data.message);
        navigate(`/myrepositories`)
        return {
          success: true,
        };
      }
    } catch (error) {
      console.error("Repository import error:", error);

      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong";

      toast.error(message);
      return {
        success: false,
      };
    } finally {
      setIsImportingRepository(false);
    }
  };

  const getMyRepositories = async () => {
    try {
      setGettingMyRepos(true)
      const res = await axiosInstance.get('/api/git/my-repos', { headers: { Authorization: `Bearer ${token}` } })
      if (res.data.success) {
        console.log(res.data)
        setMyRepositories(res.data.repositories)
      }
    } catch (error) {
      console.error("Getting my repositories error:", error);

      const message =
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong";

      toast.error(message);
      return {
        success: false,
      };
    } finally {
      setGettingMyRepos(false);
    }
  }

  return (
    <GithubContext.Provider
      value={{
        getAllRepositories,
        repositoryImport,
        getMyRepositories,
        gettingMyRepos,
        myRepositories,
        isGettingRepos,
        isImportingRepository,
        repositories,
        // selectedRepository,
      }}
    >
      {children}
    </GithubContext.Provider>
  );
};

export const useGithub = () => {
  return useContext(GithubContext);
};
