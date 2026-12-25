import { Queue } from 'bullmq'
import { redisClient } from '../config/redisClient.js'
export const repoCloneQueue = new Queue('repo-clone', {
  connection: redisClient,
  defaultJobOptions: {
    attempts: 2
  }
})