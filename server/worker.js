import connectDB from "./src/config/connectDB.js";

const startWorker = async () => {
  try {
    connectDB()
    await import("./src/worker/repositoryClone.worker.js")
    console.log("Repository worker started");
  } catch (error) {
    console.error("Worker startup failed:", error);
    process.exit(1);
  }
}

startWorker()