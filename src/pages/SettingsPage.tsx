import { useState, useEffect } from 'react'
import { Save, RefreshCw, CheckCircle, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useConfigStore, getAwsConfig } from '../store/configStore'
import { s3Service } from '../services/s3'

export default function SettingsPage() {
  const { endpoint, region, accessKeyId, secretAccessKey, setEndpoint, setRegion, setCredentials } =
    useConfigStore()
  const [debugInfo, setDebugInfo] = useState<string>('')
  
  useEffect(() => {
    // Show current config being used
    const config = getAwsConfig()
    setDebugInfo(JSON.stringify(config, null, 2))
  }, [endpoint, region, accessKeyId, secretAccessKey])

  const [formEndpoint, setFormEndpoint] = useState(endpoint)
  const [formRegion, setFormRegion] = useState(region)
  const [formAccessKey, setFormAccessKey] = useState(accessKeyId)
  const [formSecretKey, setFormSecretKey] = useState(secretAccessKey)
  const [healthStatus, setHealthStatus] = useState<'idle' | 'checking' | 'healthy' | 'error'>('idle')

  const handleSave = () => {
    setEndpoint(formEndpoint.trim())
    setRegion(formRegion.trim())
    setCredentials(formAccessKey.trim(), formSecretKey.trim())
    toast.success('Settings saved successfully')
  }

  const handleTestConnection = async () => {
    setHealthStatus('checking')
    try {
      const response = await fetch(`${formEndpoint.trim()}/_localstack/health`)
      if (response.ok) {
        setHealthStatus('healthy')
        toast.success('Connection successful!')
      } else {
        setHealthStatus('error')
        toast.error('LocalStack responded with an error')
      }
    } catch {
      setHealthStatus('error')
      toast.error('Could not connect to LocalStack. Make sure CORS is enabled (see instructions below)')
    }
  }

  const handleReset = () => {
    setFormEndpoint('http://localhost:4566')
    setFormRegion('us-east-1')
    setFormAccessKey('test')
    setFormSecretKey('test')
  }

  const regions = [
    'us-east-1',
    'us-east-2',
    'us-west-1',
    'us-west-2',
    'eu-west-1',
    'eu-west-2',
    'eu-central-1',
    'ap-northeast-1',
    'ap-northeast-2',
    'ap-southeast-1',
    'ap-southeast-2',
    'ap-south-1',
    'sa-east-1',
  ]

  return (
    <div className="max-w-2xl space-y-6">
      {/* Connection Settings */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Connection Settings</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              LocalStack Endpoint
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formEndpoint}
                onChange={(e) => setFormEndpoint(e.target.value)}
                placeholder="http://localhost:4566"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <button
                onClick={handleTestConnection}
                disabled={healthStatus === 'checking'}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                {healthStatus === 'checking' ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : healthStatus === 'healthy' ? (
                  <CheckCircle className="w-4 h-4 text-green-500" />
                ) : healthStatus === 'error' ? (
                  <XCircle className="w-4 h-4 text-red-500" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                Test
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              LocalStack endpoint (default: http://localhost:4566)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              AWS Region
            </label>
            <select
              value={formRegion}
              onChange={(e) => setFormRegion(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              The AWS region to use for API calls (LocalStack supports all regions)
            </p>
          </div>
        </div>
      </div>

      {/* Credentials */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">AWS Credentials</h2>
        <p className="text-sm text-gray-600 mb-4">
          LocalStack accepts any credentials by default. These are only used for signing requests.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Access Key ID
            </label>
            <input
              type="text"
              value={formAccessKey}
              onChange={(e) => setFormAccessKey(e.target.value)}
              placeholder="test"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Secret Access Key
            </label>
            <input
              type="password"
              value={formSecretKey}
              onChange={(e) => setFormSecretKey(e.target.value)}
              placeholder="test"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono"
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={handleReset}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Reset to Defaults
          </button>
          <button
            onClick={() => {
              localStorage.removeItem('localstack-config')
              window.location.reload()
            }}
            className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            Clear Cache & Reload
          </button>
        </div>
        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Save className="w-4 h-4" />
          Save Settings
        </button>
      </div>

      {/* Debug Info */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <h3 className="font-medium text-gray-900 mb-2">Debug: Current Configuration</h3>
        <pre className="bg-gray-100 p-3 rounded-lg text-xs overflow-auto">
          {debugInfo}
        </pre>
        <button
          onClick={async () => {
            try {
              toast.loading('Testing S3 connection...')
              const buckets = await s3Service.listBuckets()
              toast.dismiss()
              toast.success(`Success! Found ${buckets.length} buckets`)
            } catch (e: unknown) {
              toast.dismiss()
              const error = e as Error
              toast.error('S3 Error: ' + error.message)
              console.error('Full error:', e)
            }
          }}
          className="mt-3 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors text-sm"
        >
          Test S3 Connection
        </button>
      </div>

      {/* CORS Requirement */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
        <h3 className="font-medium text-yellow-900 mb-2">Required: Enable CORS in LocalStack</h3>
        <p className="text-sm text-yellow-800 mb-3">
          Start LocalStack with this command to enable browser access:
        </p>
        <div className="bg-yellow-100 p-3 rounded-lg text-sm text-yellow-900 font-mono break-all">
          docker run --rm -it -p 4566:4566 -e LOCALSTACK_CORS_ALLOWED_ORIGINS=http://localhost:3000 -e LOCALSTACK_CORS_ALLOWED_HEADERS=* localstack/localstack
        </div>
        <p className="text-sm text-yellow-700 mt-3">
          Or with Docker Compose:
        </p>
        <pre className="bg-yellow-100 p-3 rounded-lg text-sm text-yellow-900 mt-2">{`environment:
  - LOCALSTACK_CORS_ALLOWED_ORIGINS=http://localhost:3000
  - LOCALSTACK_CORS_ALLOWED_HEADERS=*`}</pre>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <h3 className="font-medium text-blue-900 mb-2">About LocalStack</h3>
        <p className="text-sm text-blue-800">
          LocalStack is a cloud service emulator that runs in a single container on your local machine.
          It provides an easy-to-use test/mocking framework for developing cloud applications.
        </p>
        <ul className="mt-3 text-sm text-blue-700 space-y-1">
          <li>• Default endpoint: <code className="bg-blue-100 px-1 rounded">http://localhost:4566</code></li>
          <li>• Default credentials: <code className="bg-blue-100 px-1 rounded">test</code> / <code className="bg-blue-100 px-1 rounded">test</code></li>
          <li>• Supports S3, DynamoDB, SQS, SNS, Lambda, Secrets Manager, SSM, and more</li>
        </ul>
      </div>
    </div>
  )
}
