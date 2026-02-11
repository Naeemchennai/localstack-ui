import {
  SQSClient,
  ListQueuesCommand,
  CreateQueueCommand,
  DeleteQueueCommand,
  GetQueueAttributesCommand,
  SendMessageCommand,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  PurgeQueueCommand,
  GetQueueUrlCommand,
} from '@aws-sdk/client-sqs'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new SQSClient(getAwsConfig())

export interface SQSQueue {
  name: string
  url: string
  approximateMessages?: number
  approximateMessagesNotVisible?: number
}

export interface SQSMessage {
  messageId?: string
  receiptHandle?: string
  body?: string
  attributes?: Record<string, string>
}

export const sqsService = {
  async listQueues(): Promise<SQSQueue[]> {
    const client = getClient()
    const response = await client.send(new ListQueuesCommand({}))
    const queues: SQSQueue[] = []

    for (const url of response.QueueUrls || []) {
      const name = url.split('/').pop() || ''
      try {
        const attrs = await client.send(
          new GetQueueAttributesCommand({
            QueueUrl: url,
            AttributeNames: ['ApproximateNumberOfMessages', 'ApproximateNumberOfMessagesNotVisible'],
          })
        )
        queues.push({
          name,
          url,
          approximateMessages: parseInt(attrs.Attributes?.ApproximateNumberOfMessages || '0'),
          approximateMessagesNotVisible: parseInt(
            attrs.Attributes?.ApproximateNumberOfMessagesNotVisible || '0'
          ),
        })
      } catch {
        queues.push({ name, url })
      }
    }

    return queues
  },

  async createQueue(name: string, fifo = false): Promise<string> {
    const client = getClient()
    const queueName = fifo && !name.endsWith('.fifo') ? `${name}.fifo` : name
    const response = await client.send(
      new CreateQueueCommand({
        QueueName: queueName,
        Attributes: fifo
          ? {
              FifoQueue: 'true',
              ContentBasedDeduplication: 'true',
            }
          : undefined,
      })
    )
    return response.QueueUrl || ''
  },

  async deleteQueue(url: string): Promise<void> {
    const client = getClient()
    await client.send(new DeleteQueueCommand({ QueueUrl: url }))
  },

  async sendMessage(
    queueUrl: string,
    body: string,
    messageGroupId?: string,
    deduplicationId?: string
  ): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: body,
        MessageGroupId: messageGroupId,
        MessageDeduplicationId: deduplicationId,
      })
    )
    return response.MessageId || ''
  },

  async receiveMessages(queueUrl: string, maxMessages = 10): Promise<SQSMessage[]> {
    const client = getClient()
    const response = await client.send(
      new ReceiveMessageCommand({
        QueueUrl: queueUrl,
        MaxNumberOfMessages: maxMessages,
        WaitTimeSeconds: 1,
        AttributeNames: ['All'],
      })
    )
    return (response.Messages || []).map((m) => ({
      messageId: m.MessageId,
      receiptHandle: m.ReceiptHandle,
      body: m.Body,
      attributes: m.Attributes,
    }))
  },

  async deleteMessage(queueUrl: string, receiptHandle: string): Promise<void> {
    const client = getClient()
    await client.send(
      new DeleteMessageCommand({
        QueueUrl: queueUrl,
        ReceiptHandle: receiptHandle,
      })
    )
  },

  async purgeQueue(queueUrl: string): Promise<void> {
    const client = getClient()
    await client.send(new PurgeQueueCommand({ QueueUrl: queueUrl }))
  },

  async getQueueUrl(queueName: string): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new GetQueueUrlCommand({ QueueName: queueName })
    )
    return response.QueueUrl || ''
  },
}
