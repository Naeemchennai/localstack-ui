import {
  SecretsManagerClient,
  ListSecretsCommand,
  CreateSecretCommand,
  DeleteSecretCommand,
  GetSecretValueCommand,
  UpdateSecretCommand,
  DescribeSecretCommand,
} from '@aws-sdk/client-secrets-manager'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new SecretsManagerClient(getAwsConfig())

export interface Secret {
  name: string
  arn?: string
  description?: string
  lastChangedDate?: Date
  lastAccessedDate?: Date
}

export const secretsService = {
  async listSecrets(): Promise<Secret[]> {
    const client = getClient()
    const response = await client.send(new ListSecretsCommand({}))
    return (response.SecretList || []).map((s) => ({
      name: s.Name || '',
      arn: s.ARN,
      description: s.Description,
      lastChangedDate: s.LastChangedDate,
      lastAccessedDate: s.LastAccessedDate,
    }))
  },

  async createSecret(name: string, value: string, description?: string): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new CreateSecretCommand({
        Name: name,
        SecretString: value,
        Description: description,
      })
    )
    return response.ARN || ''
  },

  async deleteSecret(name: string, forceDelete = false): Promise<void> {
    const client = getClient()
    await client.send(
      new DeleteSecretCommand({
        SecretId: name,
        ForceDeleteWithoutRecovery: forceDelete,
      })
    )
  },

  async getSecretValue(name: string): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new GetSecretValueCommand({ SecretId: name })
    )
    return response.SecretString || ''
  },

  async updateSecret(name: string, value: string): Promise<void> {
    const client = getClient()
    await client.send(
      new UpdateSecretCommand({
        SecretId: name,
        SecretString: value,
      })
    )
  },

  async describeSecret(name: string): Promise<Secret> {
    const client = getClient()
    const response = await client.send(
      new DescribeSecretCommand({ SecretId: name })
    )
    return {
      name: response.Name || '',
      arn: response.ARN,
      description: response.Description,
      lastChangedDate: response.LastChangedDate,
      lastAccessedDate: response.LastAccessedDate,
    }
  },
}
