import {
  SSMClient,
  GetParameterCommand,
  GetParametersCommand,
  PutParameterCommand,
  DeleteParameterCommand,
  DescribeParametersCommand,
  ParameterType,
} from '@aws-sdk/client-ssm'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new SSMClient(getAwsConfig())

export interface Parameter {
  name: string
  type: string
  value?: string
  version?: number
  lastModifiedDate?: Date
  description?: string
}

export const ssmService = {
  async listParameters(): Promise<Parameter[]> {
    const client = getClient()
    const response = await client.send(new DescribeParametersCommand({}))
    return (response.Parameters || []).map((p) => ({
      name: p.Name || '',
      type: p.Type || '',
      version: p.Version,
      lastModifiedDate: p.LastModifiedDate,
      description: p.Description,
    }))
  },

  async getParameter(name: string, withDecryption = true): Promise<Parameter | null> {
    const client = getClient()
    try {
      const response = await client.send(
        new GetParameterCommand({
          Name: name,
          WithDecryption: withDecryption,
        })
      )
      const param = response.Parameter
      return {
        name: param?.Name || '',
        type: param?.Type || '',
        value: param?.Value,
        version: param?.Version,
        lastModifiedDate: param?.LastModifiedDate,
      }
    } catch {
      return null
    }
  },

  async getParameters(
    names: string[],
    withDecryption = true
  ): Promise<Parameter[]> {
    const client = getClient()
    const response = await client.send(
      new GetParametersCommand({
        Names: names,
        WithDecryption: withDecryption,
      })
    )
    return (response.Parameters || []).map((p) => ({
      name: p.Name || '',
      type: p.Type || '',
      value: p.Value,
      version: p.Version,
      lastModifiedDate: p.LastModifiedDate,
    }))
  },

  async putParameter(
    name: string,
    value: string,
    type: 'String' | 'StringList' | 'SecureString' = 'String',
    description?: string,
    overwrite = true
  ): Promise<number> {
    const client = getClient()
    const response = await client.send(
      new PutParameterCommand({
        Name: name,
        Value: value,
        Type: type as ParameterType,
        Description: description,
        Overwrite: overwrite,
      })
    )
    return response.Version || 0
  },

  async deleteParameter(name: string): Promise<void> {
    const client = getClient()
    await client.send(new DeleteParameterCommand({ Name: name }))
  },
}
