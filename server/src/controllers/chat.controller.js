import { redisClient } from "../config/redisClient.js";
import Conversation from "../models/conversations.model.js";
import config from "../config/config.js";
import axios from "axios";
import RepositoryModel from "../models/githubRepository.model.js";

export const getChat = async (req, res) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    const { repoId } = req.params;
    if (!repoId) {
      return res.status(400).json({
        success: false,
        message: "Repository ID not provided",
      });
    }

    let conversation = await Conversation.findOne({
      userId: user._id,
      repositoryId: repoId,
    }).select("-_id -__v -createdAt -updatedAt -userId");
    console.log(3)

    if (!conversation) {
      const repository = await RepositoryModel.findOne({
        _id: repoId,
        userId: user._id,
        status: "completed",
      });

      if (!repository) {
        return res.status(404).json({
          success: false,
          message: "No completed repository found with these credentials",
        });
      }

      conversation = await Conversation.create({
        userId: user._id,
        repositoryId: repository._id,
        title: repository.githubName,
        githubRepoId: repository.githubRepoId,
        messages: [],
      });

      if (!conversation) {
        return res.status(400).json({
          success: false,
          message: "Error while creating new chat"
        })
      }
      await redisClient.del(`chats:${user._id}`)

      // Exclude unnecessary fields from the response
      conversation = await Conversation.findById(conversation._id)
        .select("-_id -__v -createdAt -updatedAt -userId");

    }

    return res.status(200).json({
      success: true,
      message: "Conversation found",
      conversation,
    });

  } catch (error) {
    console.error("getConversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching chat",
    });
  }
};

export const allChats = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    const cacheKey = `chats:${user._id}`;
    const cachedValue = await redisClient.get(cacheKey);
    if (cachedValue) {
      return res.status(200).json({
        success: true,
        message: "Chats cached",
        conversations: JSON.parse(cachedValue),
      });
    }

    const chats = await Conversation.find({
      userId: user._id,
    }).select("title githubRepoId repositoryId");

    if (chats.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No conversations started yet",
      });
    }

    await redisClient.set(cacheKey, JSON.stringify(chats));

    return res.status(200).json({
      success: true,
      message: "All chats retrieved",
      conversations: chats,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching chats",
      error,
    });
  }
};

export const ask_questions = async (req, res) => {
  const { query, repoId } = req.body;

  console.log("Question", query);

  if (!query) {
    return res.status(404).json({
      success: false,
      message: "No question asked",
    });
  }

  const user = req.user;
  if (!user) {
    return res.status(401).json({
      success: false,
      message: "No user found",
    });
  }

  if (!repoId) {
    return res.status(401).json({
      success: false,
      message: "Repo id is required",
    });
  }

  try {
    const repository = await RepositoryModel.findOne({
      userId: user._id,
      _id: repoId,
    });

    if (!repository) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to this repository",
      });
    }

    console.log("Question from which repository", repository);

    const conversation = await Conversation.findOne({
      userId: user._id,
      repositoryId: repoId,

    });

    if (!conversation) {
      return res.status(400).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const ai_response = await axios.post(`${config.AI_API}/ai/rag/question`, {
      repo_id: repository.githubRepoId,
      question: query,
      user_id: user._id,
    });

    const response_data = ai_response.data;

    console.log("RES:", response_data);
    if (response_data.success) {
      conversation.messages.push({
        question: query,
        answer: response_data.answer,
        sources: response_data?.source,
      });

      await conversation.save();

      return res.status(200).json({
        success: true,
        message: "AI response generated successfully",
        answer: response_data.answer,
        source: response_data.source,
      });
    } else {
      return res.status(400).json({
        success: false,
        message: "AI response generation error",
        error: response_data.message,
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unexpected server error occured",
      error,
    });
  }
};