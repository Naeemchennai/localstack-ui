import {
  S3Client,
  ListBucketsCommand,
  CreateBucketCommand,
  DeleteBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3'
import { getAwsConfig } from '../store/configStore'

const getClient = () => new S3Client({
  ...getAwsConfig(),
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
})

export interface S3Bucket {
  name: string
  creationDate?: Date
}

export interface S3Object {
  key: string
  size?: number
  lastModified?: Date
  storageClass?: string
}

// Simple mime type lookup to avoid large dependencies
const getMimeType = (filename: string): string | undefined => {
  const ext = filename.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'html': return 'text/html'
    case 'css': return 'text/css'
    case 'js': return 'application/javascript'
    case 'json': return 'application/json'
    case 'png': return 'image/png'
    case 'jpg':
    case 'jpeg': return 'image/jpeg'
    case 'gif': return 'image/gif'
    case 'svg': return 'image/svg+xml'
    case 'txt': return 'text/plain'
    case 'pdf': return 'application/pdf'
    default: return undefined
  }
}

export const s3Service = {
  async listBuckets(): Promise<S3Bucket[]> {
    const client = getClient()
    const response = await client.send(new ListBucketsCommand({}))
    return (response.Buckets || []).map((b) => ({
      name: b.Name || '',
      creationDate: b.CreationDate,
    }))
  },

  async createBucket(name: string): Promise<void> {
    const client = getClient()
    await client.send(new CreateBucketCommand({ Bucket: name }))
  },

  async deleteBucket(name: string): Promise<void> {
    const client = getClient()
    await client.send(new DeleteBucketCommand({ Bucket: name }))
  },

  async listObjects(bucket: string, prefix?: string): Promise<S3Object[]> {
    const client = getClient()
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix || undefined,
      })
    )
    return (response.Contents || []).map((obj) => ({
      key: obj.Key || '',
      size: obj.Size,
      lastModified: obj.LastModified,
      storageClass: obj.StorageClass,
    }))
  },
  async uploadObject(bucket: string, key: string, body: Blob | File | string): Promise<void> {
    const client = getClient()
    // Convert Blob/File to Uint8Array for browser compatibility with AWS SDK
    let uploadBody: Uint8Array | string
    let contentType: string | undefined

    if (body instanceof Blob) {
      const arrayBuffer = await body.arrayBuffer()
      uploadBody = new Uint8Array(arrayBuffer)

      // 1. Try browser-detected type
      contentType = body.type || undefined

      // 2. If empty, try file name extension (if it's a File object)
      if (!contentType && 'name' in body) {
        contentType = getMimeType((body as File).name)
      }
    } else {
      uploadBody = body
    }

    // 3. If still empty, try key extension
    if (!contentType) {
      contentType = getMimeType(key)
    }

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: uploadBody,
        ContentType: contentType, // Will be undefined if no match, forcing S3 default
      })
    )
  },

  async deleteObject(bucket: string, key: string): Promise<void> {
    const client = getClient()
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: key,
      })
    )
  },

  async getObjectUrl(bucket: string, key: string): Promise<string> {
    const config = getAwsConfig()
    // Return direct URL for LocalStack (no auth required)
    return `${config.endpoint}/${bucket}/${encodeURIComponent(key)}`
  },

  async bucketExists(name: string): Promise<boolean> {
    const client = getClient()
    try {
      await client.send(new HeadBucketCommand({ Bucket: name }))
      return true
    } catch {
      return false
    }
  },

  async getObjectMetadata(bucket: string, key: string): Promise<S3Object | null> {
    const client = getClient()
    try {
      const response = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
      return {
        key,
        size: response.ContentLength,
        lastModified: response.LastModified,
        storageClass: response.StorageClass,
      }
    } catch (e) {
      console.error('Error fetching object metadata', e)
      return null
    }
  },
}
