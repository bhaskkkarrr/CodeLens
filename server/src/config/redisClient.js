import IORedis from "ioredis";

export const redisClient = () => {
  return new IORedis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null
  })
}
