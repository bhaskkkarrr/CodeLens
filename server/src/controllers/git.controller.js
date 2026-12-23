import axios from "axios";
import {redisClient} from "../config/redisClient.js";
import RepositoryModel from "../models/githubRepository.model.js";
import config from "../config/config.js";
import Conversation from "../models/conversations.model.js";
import { repoCloneQueue } from "../queues/repository.queue.js";
export const getAllRepositories = async (req, res) => {
  const access_token = req.githubAccessToken;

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
    });

    if (repo) {
      let conversation = await Conversation.findOne({
        userId: user._id,
        repositoryId: repo._id,
      });

      if (!conversation) {
        conversation = await Conversation.create({
          userId: user._id,
          repositoryId: repo._id,
          chatCode: crypto.randomUUID(),
          title: repo.githubName,
          githubRepoId: repo.githubRepoId,
          messages: [],
        });
      }

      return res.status(200).json({
        success: true,
        message: "Repository already cloned",
        repoId: repo.githubRepoId,
        conversation,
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
      githubRepoUrl: repoData.url,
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

    const job = await repoCloneQueue.add(
      'ingest-repo', {
      repositoryId: newRepository._id
    })
    console.log("Job",job)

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

    try {
      const aiResponse = await axios.post(
        `${config.AI_API}/ai/repository/load`,
        {
          repo_url: repoURL,
          repo_id: repoId.toString(),
          user_id: user._id.toString(),
        },
      );

      console.log("AI:", aiResponse.data);

      if (!aiResponse.data.success) {
        return res.status(400).json({
          success: false,
          message: "Repository cannot be processed",
        });
      }
    } catch (error) {
      console.log("REPOSITORY PROCESSING ERROR:", error.message);

      console.log(
        "PYTHON ERROR:",
        JSON.stringify(error.response?.data, null, 2),
      );

      return res.status(502).json({
        success: false,
        message: "Repository processing error",
        error: error.message,
      });
    }

    const chatcode = crypto.randomUUID();
    const newConversation = await Conversation.create({
      userId: user._id,
      repositoryId: newRepoClone._id,
      chatCode: chatcode,
      title: newRepoClone.githubName,
      githubRepoId: newRepoClone.githubRepoId,
      messages: [],
    });

    if (!newConversation) {
      return res.status(400).json({
        success: false,
        message: "New conversation cannot be created",
      });
    }

    const savingConversation = {
      title: newConversation.title,
      chatCode: newConversation.chatCode,
      githubRepoId: newConversation.githubRepoId,
      messages: newConversation.messages,
    };

    const oldChats = await redisClient.get(`chats:${user._id}`);
    const chats = oldChats ? JSON.parse(oldChats) : [];
    chats.push(savingConversation);
    await redisClient.set(`chats:${user._id}`, JSON.stringify(chats));

    return res.status(200).json({
      success: true,
      message: "Repository cloned successfully ",
      repoId: newRepoClone.githubRepoId,
      conversation: newConversation,
    });
  } catch (error) {
    console.log("Error", error);
    return res.status(500).json({
      success: false,
      message: "Server error while cloning repository",
    });
  }
};
