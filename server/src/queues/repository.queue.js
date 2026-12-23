import { Queue } from 'bullmq'
import { bullRedisConnection } from '../config/redisClient.js'
export const repoCloneQueue = new Queue('repo-clone', {
  connection: bullRedisConnection,
  defaultJobOptions: {
    attempts: 2
  }
})