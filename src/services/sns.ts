import {
  SNSClient,
  ListTopicsCommand,
  CreateTopicCommand,
  DeleteTopicCommand,
  ListSubscriptionsByTopicCommand,
  SubscribeCommand,
  UnsubscribeCommand,
  PublishCommand,
  GetTopicAttributesCommand,
} from '@aws-sdk/client-sns'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new SNSClient(getAwsConfig())

export interface SNSTopic {
  name: string
  arn: string
  subscriptionCount?: number
}

export interface SNSSubscription {
  subscriptionArn: string
  protocol: string
  endpoint: string
  topicArn: string
}

export const snsService = {
  async listTopics(): Promise<SNSTopic[]> {
    const client = getClient()
    const response = await client.send(new ListTopicsCommand({}))
    const topics: SNSTopic[] = []

    for (const topic of response.Topics || []) {
      const arn = topic.TopicArn || ''
      const name = arn.split(':').pop() || ''
      try {
        const subs = await client.send(
          new ListSubscriptionsByTopicCommand({ TopicArn: arn })
        )
        topics.push({
          name,
          arn,
          subscriptionCount: subs.Subscriptions?.length || 0,
        })
      } catch {
        topics.push({ name, arn })
      }
    }

    return topics
  },

  async createTopic(name: string): Promise<string> {
    const client = getClient()
    const response = await client.send(new CreateTopicCommand({ Name: name }))
    return response.TopicArn || ''
  },

  async deleteTopic(arn: string): Promise<void> {
    const client = getClient()
    await client.send(new DeleteTopicCommand({ TopicArn: arn }))
  },

  async listSubscriptions(topicArn: string): Promise<SNSSubscription[]> {
    const client = getClient()
    const response = await client.send(
      new ListSubscriptionsByTopicCommand({ TopicArn: topicArn })
    )
    return (response.Subscriptions || []).map((s) => ({
      subscriptionArn: s.SubscriptionArn || '',
      protocol: s.Protocol || '',
      endpoint: s.Endpoint || '',
      topicArn: s.TopicArn || '',
    }))
  },

  async subscribe(
    topicArn: string,
    protocol: 'email' | 'sqs' | 'lambda' | 'http' | 'https' | 'sms',
    endpoint: string
  ): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new SubscribeCommand({
        TopicArn: topicArn,
        Protocol: protocol,
        Endpoint: endpoint,
      })
    )
    return response.SubscriptionArn || ''
  },

  async unsubscribe(subscriptionArn: string): Promise<void> {
    const client = getClient()
    await client.send(new UnsubscribeCommand({ SubscriptionArn: subscriptionArn }))
  },

  async publish(topicArn: string, message: string, subject?: string): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new PublishCommand({
        TopicArn: topicArn,
        Message: message,
        Subject: subject,
      })
    )
    return response.MessageId || ''
  },

  async getTopicAttributes(topicArn: string): Promise<Record<string, string>> {
    const client = getClient()
    const response = await client.send(
      new GetTopicAttributesCommand({ TopicArn: topicArn })
    )
    return response.Attributes || {}
  },
}
