import { Worker } from "bullmq";
import RepositoryModel from "../models/githubRepository.model.js";
import { bullRedisConnection, redisClient } from "../config/redisClient.js";
import config from "../config/config.js";
import axios from "axios";

const worker = new Worker('repo-clone', async (job) => {
  const { repositoryId } = job.data
  const repository = await RepositoryModel.findById(repositoryId)
  if (!repository) {
    throw new Error(`Repository ${repositoryId} not found`)
  }
  try {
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
          repo_url: repository.githubRepoUrl,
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
      repository.status = "completed"
      repository.indexingProgress = 100
      await repository.save()
      await redisClient.del(`github:myrepositories:${repository.userId}`)

    } catch (error) {
      console.log("REPOSITORY PROCESSING ERROR:", error.message);

      console.log(
        "PYTHON ERROR:",
        JSON.stringify(error.response?.data, null, 2),
      );

      throw new Error(error.response?.data || "Error while ingesting the repository")
    }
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