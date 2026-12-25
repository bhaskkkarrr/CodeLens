import IORedis, { Redis } from "ioredis";

const redisClient = new Redis(process.env.REDIS_URL);
redisClient.on("connect", () => {
  console.log("Redis connected successfully");
});

redisClient.on("error", (error) => {
  console.error("Redis connection error:", error);
});


const bullRedisConnection = () => {
  return new IORedis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null
  })
}

export { redisClient, bullRedisConnection };
