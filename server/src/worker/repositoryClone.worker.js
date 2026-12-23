import { Worker } from "bullmq";
import RepositoryModel from "../models/githubRepository.model.js";
import { bullRedisConnection } from "../config/redisClient.js";
const worker = new Worker('repository-cloner', async (job) => {
  const { repositoryId } = job.data
  const repository = await RepositoryModel.findById(repositoryId)
  if (!repository) {
    throw new Error(`Repository ${repositoryId} not found`)
  }
  try {
    repository.status = "cloning"
    await repository.save()
    console.log("Cloning repository...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 3. Update status: scanning
    repository.status = "scanning";
    await repository.save();
    console.log("Scanning repository...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 4. Update status: parsing
    repository.status = "parsing";
    await repository.save();
    console.log("Parsing files...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 5. Update status: chunking
    repository.status = "chunking";
    await repository.save();
    console.log("Generating chunks...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 6. Update status: embedding
    repository.status = "embedding";
    await repository.save();
    console.log("Generating embeddings...");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 7. Update status: completed
    repository.status = "completed";
    repository.lastIndexedAt = new Date();
    await repository.save();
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