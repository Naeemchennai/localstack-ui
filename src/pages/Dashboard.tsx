import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  HardDrive,
  Database,
  MessageSquare,
  Bell,
  Code,
  Key,
  FileText,
  RefreshCw,
  CheckCircle,
  XCircle,
} from 'lucide-react'
import { useConfigStore } from '../store/configStore'
import { s3Service } from '../services/s3'
import { dynamoService } from '../services/dynamodb'
import { sqsService } from '../services/sqs'
import { snsService } from '../services/sns'
import { lambdaService } from '../services/lambda'
import { secretsService } from '../services/secrets'
import { ssmService } from '../services/ssm'

interface ServiceStatus {
  name: string
  icon: typeof HardDrive
  path: string
  count: number | null
  loading: boolean
  error: boolean
}

export default function Dashboard() {
  const { endpoint } = useConfigStore()
  const [healthStatus, setHealthStatus] = useState<'checking' | 'healthy' | 'error'>('checking')
  const [services, setServices] = useState<ServiceStatus[]>([
    { name: 'S3 Buckets', icon: HardDrive, path: '/s3', count: null, loading: true, error: false },
    { name: 'DynamoDB Tables', icon: Database, path: '/dynamodb', count: null, loading: true, error: false },
    { name: 'SQS Queues', icon: MessageSquare, path: '/sqs', count: null, loading: true, error: false },
    { name: 'SNS Topics', icon: Bell, path: '/sns', count: null, loading: true, error: false },
    { name: 'Lambda Functions', icon: Code, path: '/lambda', count: null, loading: true, error: false },
    { name: 'Secrets', icon: Key, path: '/secrets', count: null, loading: true, error: false },
    { name: 'Parameters', icon: FileText, path: '/parameters', count: null, loading: true, error: false },
  ])

  const checkHealth = async () => {
    setHealthStatus('checking')
    try {
      const response = await fetch(`${endpoint}/_localstack/health`)
      if (response.ok) {
        setHealthStatus('healthy')
      } else {
        setHealthStatus('error')
      }
    } catch {
      setHealthStatus('error')
    }
  }

  const loadServiceCounts = async () => {
    const updaters = [
      async () => {
        try {
          const buckets = await s3Service.listBuckets()
          return { index: 0, count: buckets.length, error: false }
        } catch (e) {
          console.error('S3 error:', e)
          return { index: 0, count: null, error: true }
        }
      },
      async () => {
        try {
          const tables = await dynamoService.listTables()
          return { index: 1, count: tables.length, error: false }
        } catch (e) {
          console.error('DynamoDB error:', e)
          return { index: 1, count: null, error: true }
        }
      },
      async () => {
        try {
          const queues = await sqsService.listQueues()
          return { index: 2, count: queues.length, error: false }
        } catch {
          return { index: 2, count: null, error: true }
        }
      },
      async () => {
        try {
          const topics = await snsService.listTopics()
          return { index: 3, count: topics.length, error: false }
        } catch {
          return { index: 3, count: null, error: true }
        }
      },
      async () => {
        try {
          const functions = await lambdaService.listFunctions()
          return { index: 4, count: functions.length, error: false }
        } catch {
          return { index: 4, count: null, error: true }
        }
      },
      async () => {
        try {
          const secrets = await secretsService.listSecrets()
          return { index: 5, count: secrets.length, error: false }
        } catch {
          return { index: 5, count: null, error: true }
        }
      },
      async () => {
        try {
          const params = await ssmService.listParameters()
          return { index: 6, count: params.length, error: false }
        } catch {
          return { index: 6, count: null, error: true }
        }
      },
    ]

    const results = await Promise.all(updaters.map((fn) => fn()))

    setServices((prev) =>
      prev.map((service, i) => {
        const result = results.find((r) => r.index === i)
        return result
          ? { ...service, count: result.count, loading: false, error: result.error }
          : service
      })
    )
  }

  const refresh = () => {
    setServices((prev) => prev.map((s) => ({ ...s, loading: true, error: false })))
    checkHealth()
    loadServiceCounts()
  }

  useEffect(() => {
    checkHealth()
    loadServiceCounts()
  }, [endpoint])

  return (
    <div className="space-y-6">
      {/* Health Status Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">LocalStack Status</h2>
          <button
            onClick={refresh}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        <div className="flex items-center gap-3">
          {healthStatus === 'checking' && (
            <>
              <div className="w-3 h-3 bg-yellow-400 rounded-full animate-pulse" />
              <span className="text-gray-600">Checking connection...</span>
            </>
          )}
          {healthStatus === 'healthy' && (
            <>
              <CheckCircle className="w-5 h-5 text-green-500" />
              <span className="text-green-700 font-medium">Connected to LocalStack</span>
            </>
          )}
          {healthStatus === 'error' && (
            <>
              <XCircle className="w-5 h-5 text-red-500" />
              <div>
                <span className="text-red-700 font-medium">Cannot connect to LocalStack</span>
                <p className="text-sm text-red-600 mt-1">
                  Make sure LocalStack is running with CORS enabled. See Settings page for instructions.
                </p>
              </div>
            </>
          )}
        </div>

        <p className="mt-2 text-sm text-gray-500">Endpoint: {endpoint}</p>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {services.map((service) => {
          const Icon = service.icon
          return (
            <Link
              key={service.path}
              to={service.path}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:border-primary-300 hover:shadow-md transition-all group"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center group-hover:bg-primary-100 transition-colors">
                  <Icon className="w-6 h-6 text-primary-600" />
                </div>
                <div>
                  <h3 className="font-medium text-gray-900">{service.name}</h3>
                  {service.loading ? (
                    <div className="h-5 w-12 bg-gray-200 rounded animate-pulse mt-1" />
                  ) : service.error ? (
                    <p className="text-sm text-red-500">Error loading</p>
                  ) : (
                    <p className="text-2xl font-semibold text-primary-600">{service.count}</p>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/s3"
            className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <HardDrive className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Create S3 Bucket</span>
          </Link>
          <Link
            to="/dynamodb"
            className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <Database className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Create DynamoDB Table</span>
          </Link>
          <Link
            to="/sqs"
            className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <MessageSquare className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Create SQS Queue</span>
          </Link>
          <Link
            to="/sns"
            className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            <Bell className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Create SNS Topic</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
