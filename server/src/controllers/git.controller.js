import axios from "axios";
import { redisClient } from "../config/redisClient.js";
import RepositoryModel from "../models/githubRepository.model.js";
import config from "../config/config.js";
import Conversation from "../models/conversations.model.js";
import { repoCloneQueue } from "../queues/repository.queue.js";

export const getAllRepositories = async (req, res) => {
  const access_token = req.githubAccessToken
  try {
    const cacheKey = `github:repositories:${req.user._id}`;
    const cacheValue = await redisClient.get(cacheKey);
    if (cacheValue) {
      console.log("Returned response from cache");
      return res.status(200).json({
        success: true,
        repositories: JSON.parse(cacheValue),
      });
    }

    const response = await axios.get("https://api.github.com/user/repos", {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    const repositories = response.data.map((repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      isPrivate: repo.private,
      defaultBranch: repo.default_branch,
      htmlUrl: repo.html_url,
      url: repo.url,
      language: repo.language,
      updatedAt: repo.updated_at,

      owner: {
        login: repo.owner.login,
        avatarUrl: repo.owner.avatar_url,
      },
    }));

    await redisClient.set(cacheKey, JSON.stringify(repositories));
    await redisClient.expire(cacheKey, 300);

    return res.status(200).json({
      success: true,
      repositories,
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "get all repositories server error",
      error,
    });
  }
};

export const cloneRepository = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }
    const repoId = req.body.repoId;
    if (!repoId) {
      return res.status(400).json({
        success: false,
        message: "Repository ID is required",
      });
    }

    const repo = await RepositoryModel.findOne({
      userId: user._id,
      githubRepoId: repoId,
      status: "completed"
    });

    if (repo) {
      return res.status(200).json({
        success: true,
        message: "Repository already cloned",
        repository: { repoId: repo.githubRepoId, name: repo.githubName, status: repo.status },
      });
    }

    const githubAccessToken = req.githubAccessToken;
    if (!githubAccessToken) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token",
      });
    }

    const repository = await axios.get(
      `https://api.github.com/repositories/${repoId}`,
      {
        headers: { Authorization: `Bearer ${githubAccessToken}` },
      },
    );
    if (!repository) {
      return res.status(400).json({
        success: false,
        message: "Invalid repo id"
      })
    }
    const repoData = repository.data;

    const newRepository = await RepositoryModel.create({
      userId: user._id,
      githubRepoId: String(repoData.id),
      githubOwner: repoData.owner.login,
      githubName: repoData.name,
      htmlUrl: repoData.html_url,
      githubRepoUrl: repoData.clone_url,
      defaultBranch: repoData.default_branch,
      visibility: repoData.private ? "private" : "public",
      status: "queued",
      stats: {
        totalFiles: 0,
        processedFiles: 0,
        skippedFiles: 0,
        totalChunks: 0,
      },
    })

    if (!newRepository) {
      return res.status(400).json({
        success: false,
        message: "Error while saving the new repository"
      })
    }


    await redisClient.del(`github:myrepositories:${user._id}`)

    const job = await repoCloneQueue.add(
      'ingest-repo', {
      repositoryId: newRepository._id
    })

    // 3. Return response immediately
    return res.status(202).json({
      success: true,
      message: "Repository added to ingestion queue",

      repository: {
        id: repository._id,
        name: repository.name,
        fullName: repository.fullName,
        status: repository.status
      },

      jobId: job.id
    });


  } catch (error) {
    console.log("Error", error);
    return res.status(500).json({
      success: false,
      message: "Server error while cloning repository",
    });
  }
};

export const myrepositories = async (req, res) => {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "No user found"
      })
    }
    console.log("User", user)

    const cacheKey = `github:myrepositories:${req.user._id}`
    const cacheValue = await redisClient.get(cacheKey)
    if (cacheValue) {
      console.log("My repositories cached")
      return res.status(200).json({
        success: true,
        message: "My repositories cached",
        repositories: JSON.parse(cacheValue)
      })
    }

    const repositories = await RepositoryModel.find({ userId: user._id }).select(" -__v  -updatedAt")

    if (repositories.length == 0) {
      return res.status(404).json({
        success: false,
        message: "No repositories imported yet"
      })
    }

    await redisClient.set(cacheKey, JSON.stringify(repositories))

    return res.status(200).json({
      success: true,
      repositories,
      message: "Repositories fetched successfully"
    })

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "server error while fetching my repositories",
      error
    })
  }

}