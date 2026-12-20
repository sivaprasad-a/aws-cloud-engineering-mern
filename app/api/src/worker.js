import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from '@aws-sdk/client-sqs';
import { ObjectId } from 'mongodb';
import { loadConfig } from './config.js';
import { connect } from './db.js';
import { parseJob, ownerFilter } from './domain.js';

// This task only consumes a dedicated trusted application queue.
const config = loadConfig(process.env, { worker: true });
if (!config.queueUrl) throw new Error('QUEUE_URL required');
const { client, tasks } = await connect(config);
const sqs = new SQSClient({ region: config.region });
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopping = true; });

try {
  while (!stopping) {
    try {
      const { Messages = [] } = await sqs.send(new ReceiveMessageCommand({
        QueueUrl: config.queueUrl, MaxNumberOfMessages: 1, WaitTimeSeconds: 20,
        VisibilityTimeout: 60
      }));
      for (const message of Messages) {
        try {
          const job = parseJob(message.Body);
          // Idempotent update: repeating this job still leaves processed=true.
          // A deleted task is a no-op; malformed jobs should retry / go to DLQ.
          await tasks.updateOne(ownerFilter(new ObjectId(job.taskId), job.ownerId),
            { $set: { processed: true } });
          await sqs.send(new DeleteMessageCommand({
            QueueUrl: config.queueUrl, ReceiptHandle: message.ReceiptHandle
          }));
          console.log(JSON.stringify({ event: 'job_processed', messageId: message.MessageId }));
        } catch (err) {
          console.error(JSON.stringify({ event: 'job_retry', messageId: message.MessageId, errorType: err.name }));
        }
      }
    } catch (err) {
      console.error(JSON.stringify({ event: 'receive_failed', errorType: err.name }));
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
} finally {
  await client.close();
  sqs.destroy();
}
