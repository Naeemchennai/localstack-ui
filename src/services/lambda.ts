import {
  LambdaClient,
  ListFunctionsCommand,
  CreateFunctionCommand,
  DeleteFunctionCommand,
  GetFunctionCommand,
  InvokeCommand,
  UpdateFunctionCodeCommand,
  UpdateFunctionConfigurationCommand,
  Runtime,
} from '@aws-sdk/client-lambda'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new LambdaClient(getAwsConfig())

export interface LambdaFunction {
  name: string
  arn?: string
  runtime?: string
  handler?: string
  codeSize?: number
  memorySize?: number
  timeout?: number
  lastModified?: string
  description?: string
}

export const lambdaService = {
  async listFunctions(): Promise<LambdaFunction[]> {
    const client = getClient()
    const response = await client.send(new ListFunctionsCommand({}))
    return (response.Functions || []).map((f) => ({
      name: f.FunctionName || '',
      arn: f.FunctionArn,
      runtime: f.Runtime,
      handler: f.Handler,
      codeSize: f.CodeSize,
      memorySize: f.MemorySize,
      timeout: f.Timeout,
      lastModified: f.LastModified,
      description: f.Description,
    }))
  },

  async getFunction(name: string): Promise<LambdaFunction | null> {
    const client = getClient()
    try {
      const response = await client.send(
        new GetFunctionCommand({ FunctionName: name })
      )
      const config = response.Configuration
      return {
        name: config?.FunctionName || '',
        arn: config?.FunctionArn,
        runtime: config?.Runtime,
        handler: config?.Handler,
        codeSize: config?.CodeSize,
        memorySize: config?.MemorySize,
        timeout: config?.Timeout,
        lastModified: config?.LastModified,
        description: config?.Description,
      }
    } catch {
      return null
    }
  },

  async createFunction(
    name: string,
    runtime: string,
    handler: string,
    zipFile: Uint8Array,
    memorySize = 128,
    timeout = 30,
    description?: string
  ): Promise<string> {
    const client = getClient()
    const response = await client.send(
      new CreateFunctionCommand({
        FunctionName: name,
        Runtime: runtime as Runtime,
        Handler: handler,
        Code: { ZipFile: zipFile },
        MemorySize: memorySize,
        Timeout: timeout,
        Description: description,
        Role: 'arn:aws:iam::000000000000:role/lambda-role',
      })
    )
    return response.FunctionArn || ''
  },

  async deleteFunction(name: string): Promise<void> {
    const client = getClient()
    await client.send(new DeleteFunctionCommand({ FunctionName: name }))
  },

  async invokeFunction(
    name: string,
    payload?: string
  ): Promise<{ statusCode: number; payload: string }> {
    const client = getClient()
    const response = await client.send(
      new InvokeCommand({
        FunctionName: name,
        Payload: payload ? new TextEncoder().encode(payload) : undefined,
      })
    )
    return {
      statusCode: response.StatusCode || 0,
      payload: response.Payload ? new TextDecoder().decode(response.Payload) : '',
    }
  },

  async updateFunctionCode(name: string, zipFile: Uint8Array): Promise<void> {
    const client = getClient()
    await client.send(
      new UpdateFunctionCodeCommand({
        FunctionName: name,
        ZipFile: zipFile,
      })
    )
  },

  async updateFunctionConfiguration(
    name: string,
    config: {
      memorySize?: number
      timeout?: number
      handler?: string
      description?: string
    }
  ): Promise<void> {
    const client = getClient()
    await client.send(
      new UpdateFunctionConfigurationCommand({
        FunctionName: name,
        MemorySize: config.memorySize,
        Timeout: config.timeout,
        Handler: config.handler,
        Description: config.description,
      })
    )
  },

  getSupportedRuntimes(): string[] {
    return [
      'nodejs18.x',
      'nodejs16.x',
      'nodejs14.x',
      'python3.11',
      'python3.10',
      'python3.9',
      'python3.8',
      'java17',
      'java11',
      'java8.al2',
      'dotnet6',
      'go1.x',
      'ruby3.2',
      'ruby2.7',
    ]
  },
}
