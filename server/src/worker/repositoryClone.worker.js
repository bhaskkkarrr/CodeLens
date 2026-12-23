import { Worker } from "bullmq";
import RepositoryModel from "../models/githubRepository.model.js";
import { bullRedisConnection } from "../config/redisClient.js";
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

    // Temporary simulation
    await new Promise(resolve => setTimeout(resolve, 2000));

    repository.status = "scanning";
    repository.indexingProgress = 20;
    await repository.save();
    await job.updateProgress(20);

    console.log("Scanning repository...");

    await new Promise(resolve => setTimeout(resolve, 2000));

    // 4. Update status: parsing
    repository.status = "parsing";
    repository.indexingProgress = 40;
    await repository.save();
    await job.updateProgress(40);
    console.log("Parsing files...");

    await new Promise(resolve => setTimeout(resolve, 2000));

    // 5. Update status: chunking
    repository.status = "chunking";
    repository.indexingProgress = 60;
    await repository.save();

    await job.updateProgress(60);

    console.log("Generating chunks...");

    await new Promise(resolve => setTimeout(resolve, 2000));

    // 6. Update status: embedding
    repository.status = "embedding";
    repository.indexingProgress = 80;
    await repository.save();

    await job.updateProgress(80);

    console.log("Generating embeddings...");

    await new Promise(resolve => setTimeout(resolve, 2000));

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