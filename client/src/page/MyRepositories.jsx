import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  FaGithub,
  FaSearch,
  FaCodeBranch,
  FaArrowRight,
  FaPlus,
} from "react-icons/fa";
import { useNavigate } from "react-router";
import { InlineLoader } from "../components/Loaders";
import { useGithub } from "../context/GitHubContext";
import { useChat } from "../context/ChatContext";

const MyRepositories = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const navigate = useNavigate();
  const { getConversation } = useChat()

  const {
    getMyRepositories,
    gettingMyRepos,
    myRepositories,
  } = useGithub();

  useEffect(() => {
    getMyRepositories();
  }, []);

  // Filter repositories using actual MongoDB fields
  const filteredRepositories =
    myRepositories?.filter((repo) => {
      const fullName = `${repo.githubOwner}/${repo.githubName}`;

      return fullName
        .toLowerCase()
        .includes(searchQuery.toLowerCase().trim());
    }) || [];

  // Status styling
  const getStatusStyle = (status) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-700";

      case "failed":
        return "bg-red-100 text-red-700";

      case "cloning":
        return "bg-yellow-100 text-yellow-700";

      case "queued":
        return "bg-blue-100 text-blue-700";

      default:
        return "bg-gray-100 text-gray-700";
    }
  };

  const handleChat = async (repoId) => {
    await getConversation(repoId)
  }

  return (
    <div className="h-[calc(100vh-64px)] w-full overflow-y-auto bg-hunter-green-50">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45 }}
        className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:px-8 md:py-8 lg:px-12"
      >
        {/* Header */}
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-wider text-hunter-green-600">
              CodeLens workspace
            </p>

            <h1 className="text-3xl font-semibold text-hunter-green-950 sm:text-4xl">
              Imported repositories
            </h1>

            <p className="mt-3 text-sm text-hunter-green-700 md:text-base">
              Open a repository to start asking questions about its code.
            </p>
          </div>

          <button
            onClick={() => navigate("/repositories")}
            className="flex w-fit cursor-pointer items-center gap-2 rounded-xl bg-hunter-green-700 px-5 py-3 text-sm font-medium text-norway-50 hover:bg-hunter-green-800"
          >
            <FaPlus />
            Import repository
          </button>
        </div>

        {gettingMyRepos ? (
          <div className="flex min-h-80 items-center justify-center">
            <InlineLoader theme="light" />
          </div>
        ) : (
          <div>
            {/* Search */}
            <div className="relative mb-6 w-full sm:max-w-md">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-hunter-green-600" />

              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search imported repositories..."
                className="w-full rounded-xl border border-hunter-green-300 bg-white py-3 pl-11 pr-4 text-sm text-hunter-green-950 outline-none focus:border-hunter-green-600"
              />
            </div>

            {filteredRepositories.length > 0 ? (
              <div className="grid gap-4 pb-8 md:grid-cols-2 lg:grid-cols-3">
                {filteredRepositories.map((repo) => (
                  <div
                    key={repo.githubRepoId}
                    className="flex flex-col rounded-2xl border border-hunter-green-300 bg-white p-5 hover:border-hunter-green-500 hover:shadow-lg"
                  >
                    {/* Repository header */}
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-hunter-green-200 text-hunter-green-800">
                        <FaGithub size={21} />
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${getStatusStyle(repo.status)}`}
                      >
                        {repo.status || "unknown"}
                      </span>
                    </div>

                    {/* Repository name */}
                    <h2 className="mt-4 truncate text-lg font-semibold text-hunter-green-950">
                      {repo.githubName}
                    </h2>

                    {/* Repository owner */}
                    <p className="truncate text-sm text-hunter-green-600">
                      {repo.githubOwner}/{repo.githubName}
                    </p>

                    {/* Repository details */}
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-hunter-green-700">
                      {repo.defaultBranch && (
                        <span className="flex items-center gap-2">
                          <FaCodeBranch />
                          {repo.defaultBranch}
                        </span>
                      )}

                      {repo.visibility && (
                        <span className="capitalize">
                          {repo.visibility}
                        </span>
                      )}
                    </div>

                    {/* Error message */}
                    {repo.status === "failed" && repo.error?.message && (
                      <p className="mt-3 line-clamp-2 text-xs text-red-600">
                        {repo.error.message}
                      </p>
                    )}

                    {/* Open chat */}
                    <button
                      disabled={repo.status !== "completed"}
                      onClick={() => handleChat(repo._id)}
                      className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-hunter-green-700 py-2.5 text-sm font-medium text-hunter-green-800 hover:bg-hunter-green-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-hunter-green-800"
                    >
                      {repo.status === "completed"
                        ? "Open chat"
                        : repo.status === "failed"
                          ? "Indexing failed"
                          : "Indexing in progress"}

                      {repo.status === "completed" && <FaArrowRight />}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              /* Empty state */
              <div className="rounded-2xl border border-dashed border-hunter-green-300 bg-white px-6 py-16 text-center">
                <h2 className="text-xl font-semibold text-hunter-green-950">
                  {searchQuery
                    ? "No matching repositories"
                    : "Nothing imported yet"}
                </h2>

                <p className="mt-2 text-sm text-hunter-green-700">
                  {searchQuery
                    ? "Try a different repository name."
                    : "Import a repository to see it here."}
                </p>

                {!searchQuery && (
                  <button
                    onClick={() => navigate("/repositories")}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-hunter-green-700 px-5 py-3 text-sm font-medium text-white hover:bg-hunter-green-800"
                  >
                    <FaPlus />
                    Import repository
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default MyRepositories;
