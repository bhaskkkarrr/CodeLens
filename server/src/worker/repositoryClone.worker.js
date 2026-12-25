import { Worker } from "bullmq";
import RepositoryModel from "../models/githubRepository.model.js";
import { bullRedisConnection } from "../config/redisClient.js";
import config from "../config/config.js";
import axios from "axios";
import Conversation from "../models/conversations.model.js";

const worker = new Worker('repo-clone', async (job) => {
  const { repositoryId } = job.data
  const repository = await RepositoryModel.findById(repositoryId)
  if (!repository) {
    throw new Error(`Repository ${repositoryId} not found`)
  }
  try {
    // 2. Update status: cloning
    repository.status = "cloning";
    repository.indexingProgress = 5;
    await repository.save();

    await job.updateProgress(5);

    console.log("Cloning repository...");

    try {
      const aiResponse = await axios.post(
        `${config.AI_API}/ai/repository/load`,
        {
          job_id: job.id,
          repo_url: repository.htmlUrl,
          repo_id: repository.githubRepoId,
          user_id: repository.userId,
        },
        {
          timeout: 30 * 60 * 1000
        }
      );

      console.log("AI:", aiResponse.data);

      if (!aiResponse.data.success) {
        throw new Error(aiResponse.data.message || "Error while ingesting the repository")
      }
    } catch (error) {
      console.log("REPOSITORY PROCESSING ERROR:", error.message);

      console.log(
        "PYTHON ERROR:",
        JSON.stringify(error.response?.data, null, 2),
      );

      throw new Error(error.response?.data || "Error while ingesting the repository")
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

    // 7. Update status: completed
    repository.status = "completed";
    repository.indexingProgress = 100;
    repository.lastIndexedAt = new Date();

    await repository.save();

    await job.updateProgress(100);

    console.log("Repository ingestion completed!");

    return {
      success: true,
      repositoryId
    };

  } catch (error) {
    repository.status = "failed";

    repository.error = {
      message: error.message,
      occurredAt: new Date()
    };

    await repository.save();

    throw error;
  }
},

  {
    connection: bullRedisConnection,
    concurrency: 2
  }
);

// Worker events

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
});

worker.on("error", (error) => {
  console.error("Worker error:", error);
});

export default worker;