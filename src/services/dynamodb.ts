import {
  DynamoDBClient,
  ListTablesCommand,
  CreateTableCommand,
  DeleteTableCommand,
  DescribeTableCommand,
  AttributeDefinition,
  KeySchemaElement,
  KeyType,
  ScalarAttributeType,
  BillingMode,
} from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  DeleteCommand,
  GetCommand,
} from '@aws-sdk/lib-dynamodb'
import { getAwsConfig } from '../store/configStore'

const getClient = () => {
  const baseClient = new DynamoDBClient(getAwsConfig())
  return DynamoDBDocumentClient.from(baseClient)
}

const getRawClient = () => new DynamoDBClient(getAwsConfig())

export interface DynamoTable {
  name: string
  status?: string
  itemCount?: number
  sizeBytes?: number
  keySchema?: { attributeName: string; keyType: string }[]
}

export interface TableItem {
  [key: string]: unknown
}

export const dynamoService = {
  async listTables(): Promise<DynamoTable[]> {
    const client = getRawClient()
    const response = await client.send(new ListTablesCommand({}))
    const tables: DynamoTable[] = []

    for (const tableName of response.TableNames || []) {
      try {
        const desc = await client.send(
          new DescribeTableCommand({ TableName: tableName })
        )
        tables.push({
          name: tableName,
          status: desc.Table?.TableStatus,
          itemCount: desc.Table?.ItemCount,
          sizeBytes: desc.Table?.TableSizeBytes,
          keySchema: desc.Table?.KeySchema?.map((k) => ({
            attributeName: k.AttributeName || '',
            keyType: k.KeyType || '',
          })),
        })
      } catch {
        tables.push({ name: tableName })
      }
    }

    return tables
  },

  async createTable(
    tableName: string,
    partitionKey: string,
    partitionKeyType: 'S' | 'N' | 'B' = 'S',
    sortKey?: string,
    sortKeyType?: 'S' | 'N' | 'B'
  ): Promise<void> {
    const client = getRawClient()

    const attributeDefinitions: AttributeDefinition[] = [
      { AttributeName: partitionKey, AttributeType: partitionKeyType as ScalarAttributeType },
    ]

    const keySchema: KeySchemaElement[] = [
      { AttributeName: partitionKey, KeyType: KeyType.HASH },
    ]

    if (sortKey) {
      attributeDefinitions.push({
        AttributeName: sortKey,
        AttributeType: (sortKeyType || 'S') as ScalarAttributeType,
      })
      keySchema.push({ AttributeName: sortKey, KeyType: KeyType.RANGE })
    }

    await client.send(
      new CreateTableCommand({
        TableName: tableName,
        AttributeDefinitions: attributeDefinitions,
        KeySchema: keySchema,
        BillingMode: BillingMode.PAY_PER_REQUEST,
      })
    )
  },

  async deleteTable(tableName: string): Promise<void> {
    const client = getRawClient()
    await client.send(new DeleteTableCommand({ TableName: tableName }))
  },

  async describeTable(tableName: string): Promise<DynamoTable> {
    const client = getRawClient()
    const response = await client.send(
      new DescribeTableCommand({ TableName: tableName })
    )
    return {
      name: tableName,
      status: response.Table?.TableStatus,
      itemCount: response.Table?.ItemCount,
      sizeBytes: response.Table?.TableSizeBytes,
      keySchema: response.Table?.KeySchema?.map((k) => ({
        attributeName: k.AttributeName || '',
        keyType: k.KeyType || '',
      })),
    }
  },

  async scanTable(tableName: string, limit = 100): Promise<TableItem[]> {
    const client = getClient()
    const response = await client.send(
      new ScanCommand({
        TableName: tableName,
        Limit: limit,
      })
    )
    return (response.Items || []) as TableItem[]
  },

  async putItem(tableName: string, item: TableItem): Promise<void> {
    const client = getClient()
    await client.send(
      new PutCommand({
        TableName: tableName,
        Item: item,
      })
    )
  },

  async deleteItem(tableName: string, key: TableItem): Promise<void> {
    const client = getClient()
    await client.send(
      new DeleteCommand({
        TableName: tableName,
        Key: key,
      })
    )
  },

  async getItem(tableName: string, key: TableItem): Promise<TableItem | null> {
    const client = getClient()
    const response = await client.send(
      new GetCommand({
        TableName: tableName,
        Key: key,
      })
    )
    return (response.Item as TableItem) || null
  },
}
