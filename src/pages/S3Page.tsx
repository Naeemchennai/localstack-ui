import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  FolderOpen,
  Upload,
  Download,
  ArrowLeft,
  File,
  Folder,
  HardDrive,
  Info,
  Copy,
  ExternalLink,
  Check,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { s3Service, S3Bucket, S3Object } from '../services/s3'
import Breadcrumb from '../components/Breadcrumb'

export default function S3Page() {
  const [searchParams, setSearchParams] = useSearchParams()

  // State from URL
  const selectedBucket = searchParams.get('bucket')
  const currentPrefix = searchParams.get('prefix') || ''
  const selectedKey = searchParams.get('key')

  const [buckets, setBuckets] = useState<S3Bucket[]>([])
  const [loading, setLoading] = useState(true)
  const [objects, setObjects] = useState<S3Object[]>([])
  const [objectsLoading, setObjectsLoading] = useState(false)

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedObjectForDetails, setSelectedObjectForDetails] = useState<S3Object | null>(null)

  const [newBucketName, setNewBucketName] = useState('')
  const [uploadKey, setUploadKey] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)

  // Copy feedback state
  const [copiedField, setCopiedField] = useState<string | null>(null)

  const loadBuckets = async () => {
    setLoading(true)
    try {
      const data = await s3Service.listBuckets()
      setBuckets(data)
      setLoading(false)
    } catch (error) {
      toast.error('Failed to load buckets')
      console.error(error)
      setLoading(false)
    }
  }

  const loadObjects = async (bucket: string, prefix?: string) => {
    setObjectsLoading(true)
    try {
      const data = await s3Service.listObjects(bucket, prefix)
      setObjects(data)
      setObjectsLoading(false)
    } catch (error) {
      toast.error('Failed to load objects')
      console.error(error)
      setObjectsLoading(false)
    }
  }

  // Load buckets on mount
  useEffect(() => {
    loadBuckets()
  }, [])

  // Load objects when bucket or prefix changes in URL
  useEffect(() => {
    if (selectedBucket) {
      loadObjects(selectedBucket, currentPrefix)
    } else {
      setObjects([])
    }
  }, [selectedBucket, currentPrefix])

  // Handle deep linking for object details
  useEffect(() => {
    const loadObjectDetails = async () => {
      if (selectedBucket && selectedKey) {
        // If we already have the object in the list and it matches, use it (optimization)
        const existingObj = objects.find(o => o.key === selectedKey)
        if (existingObj) {
          setSelectedObjectForDetails(existingObj)
          setShowDetailsModal(true)
          return
        }

        // Otherwise fetch metadata
        try {
          const metadata = await s3Service.getObjectMetadata(selectedBucket, selectedKey)
          if (metadata) {
            setSelectedObjectForDetails(metadata)
            setShowDetailsModal(true)
          } else {
            toast.error('Object not found')
            // Clear invalid key
            const newParams = new URLSearchParams(searchParams)
            newParams.delete('key')
            setSearchParams(newParams)
          }
        } catch (error) {
          console.error(error)
        }
      } else if (!selectedKey && showDetailsModal) {
        // If key is removed but modal is open, close it
        setShowDetailsModal(false)
        setSelectedObjectForDetails(null)
      }
    }

    loadObjectDetails()
  }, [selectedBucket, selectedKey]) // Removed 'objects' dependency to avoid infinite loops or race conditions if list loads later

  // Navigation handlers
  const navigateToBucket = (bucketName: string) => {
    setSearchParams({ bucket: bucketName })
  }

  const navigateToFolder = (prefix: string) => {
    setSearchParams({ bucket: selectedBucket!, prefix })
  }

  const navigateUp = () => {
    if (!currentPrefix) {
      // Go back to bucket list
      setSearchParams({})
      return
    }

    // Remove last folder from prefix
    const parts = currentPrefix.split('/').filter(Boolean)
    parts.pop()
    const newPrefix = parts.length > 0 ? parts.join('/') + '/' : ''

    if (newPrefix) {
      setSearchParams({ bucket: selectedBucket!, prefix: newPrefix })
    } else {
      setSearchParams({ bucket: selectedBucket! })
    }
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  // Generate breadcrumbs based on URL state
  const getBreadcrumbs = () => {
    const items = [{ label: 'Buckets', onClick: clearSelection }]

    if (selectedBucket) {
      items.push({
        label: selectedBucket,
        onClick: () => setSearchParams({ bucket: selectedBucket })
      })

      if (currentPrefix) {
        let path = ''
        const parts = currentPrefix.split('/').filter(Boolean)

        parts.forEach((part, index) => {
          path += part + '/'
          const isLast = index === parts.length - 1
          const prefixPath = path // Capture current value

          const item = {
            label: part,
          } as any

          if (!isLast) {
            item.onClick = () => setSearchParams({ bucket: selectedBucket, prefix: prefixPath })
          }

          items.push(item)
        })
      }
    }

    return items
  }

  const handleCreateBucket = async () => {
    if (!newBucketName.trim()) {
      toast.error('Bucket name is required')
      return
    }
    try {
      await s3Service.createBucket(newBucketName.trim())
      toast.success('Bucket created successfully')
      setShowCreateModal(false)
      setNewBucketName('')
      loadBuckets()
    } catch (error) {
      toast.error('Failed to create bucket')
      console.error(error)
    }
  }

  const handleDeleteBucket = async (name: string) => {
    if (!confirm(`Are you sure you want to delete bucket "${name}"?`)) return
    try {
      await s3Service.deleteBucket(name)
      toast.success('Bucket deleted successfully')
      if (selectedBucket === name) {
        clearSelection()
      }
      loadBuckets()
    } catch (error) {
      toast.error('Failed to delete bucket. Make sure it is empty.')
      console.error(error)
    }
  }

  const handleUpload = async () => {
    if (!uploadFile || !uploadKey.trim() || !selectedBucket) {
      toast.error('Please provide a key and select a file')
      return
    }
    try {
      const key = currentPrefix ? `${currentPrefix}${uploadKey.trim()}` : uploadKey.trim()
      await s3Service.uploadObject(selectedBucket, key, uploadFile)
      toast.success('File uploaded successfully')
      setShowUploadModal(false)
      setUploadKey('')
      setUploadFile(null)
      loadObjects(selectedBucket, currentPrefix)
    } catch (error) {
      toast.error('Failed to upload file')
      console.error(error)
    }
  }

  const handleDeleteObject = async (key: string) => {
    if (!selectedBucket || !confirm(`Delete "${key}"?`)) return
    try {
      await s3Service.deleteObject(selectedBucket, key)
      toast.success('Object deleted')
      loadObjects(selectedBucket, currentPrefix)
    } catch (error) {
      toast.error('Failed to delete object')
      console.error(error)
    }
  }

  const handleDownload = async (key: string) => {
    if (!selectedBucket) return
    try {
      const url = await s3Service.getObjectUrl(selectedBucket, key)
      window.open(url, '_blank')
    } catch (error) {
      toast.error('Failed to get download URL')
      console.error(error)
    }
  }

  const handleShowDetails = (obj: S3Object) => {
    // Update URL w/ key
    setSearchParams(prev => {
      const newParams = new URLSearchParams(prev)
      newParams.set('key', obj.key)
      return newParams
    })
    // The effect will handle opening the modal
  }

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text)
    setCopiedField(field)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedField(null), 2000)
  }

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  if (selectedBucket) {
    return (
      <div className="space-y-4">
        <Breadcrumb items={getBreadcrumbs()} />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={navigateUp}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{selectedBucket}</h2>
              {currentPrefix && (
                <p className="text-sm text-gray-500">/{currentPrefix}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => loadObjects(selectedBucket, currentPrefix)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Upload
            </button>
          </div>
        </div>

        {/* Objects List */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {objectsLoading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
              <p className="mt-2 text-gray-500">Loading objects...</p>
            </div>
          ) : objects.length === 0 ? (
            <div className="p-8 text-center">
              <Folder className="w-12 h-12 mx-auto text-gray-300" />
              <p className="mt-2 text-gray-500">No objects in this location</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Name</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Size</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Last Modified</th>
                  <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {objects.map((obj) => (
                  <tr key={obj.key} className="hover:bg-gray-50 group">
                    <td className="px-4 py-3">
                      {obj.key.endsWith('/') ? (
                        <button
                          onClick={() => navigateToFolder(obj.key)}
                          className="flex items-center gap-2 w-full text-left"
                        >
                          <Folder className="w-4 h-4 text-yellow-500" />
                          <span className="text-sm text-gray-900 font-medium hover:text-primary-600 hover:underline">
                            {/* Show only folder name part relative to current prefix */}
                            {obj.key.slice(currentPrefix.length)}
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <File className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-900">
                            {obj.key.slice(currentPrefix.length)}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{formatBytes(obj.size)}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {obj.lastModified?.toLocaleString() || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!obj.key.endsWith('/') && (
                          <>
                            <button
                              onClick={() => handleShowDetails(obj)}
                              className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                              title="Details & URLs"
                            >
                              <Info className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDownload(obj.key)}
                              className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                              title="Download"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleDeleteObject(obj.key)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Upload Modal - same as before */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-md">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Object</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Object Key
                  </label>
                  <input
                    type="text"
                    value={uploadKey}
                    onChange={(e) => setUploadKey(e.target.value)}
                    placeholder="e.g., file.txt"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {currentPrefix && (
                    <p className="mt-1 text-xs text-gray-500">
                      Will be uploaded to: {currentPrefix}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    File
                  </label>
                  <input
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null
                      setUploadFile(file)
                      if (file && !uploadKey) {
                        setUploadKey(file.name)
                      }
                    }}
                    className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowUploadModal(false)
                    setUploadKey('')
                    setUploadFile(null)
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Upload
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Details Modal */}
        {showDetailsModal && selectedObjectForDetails && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-2xl">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 break-all pr-4">
                  {selectedObjectForDetails.key}
                </h3>
                <button
                  onClick={() => {
                    const newParams = new URLSearchParams(searchParams)
                    newParams.delete('key')
                    setSearchParams(newParams)
                    setShowDetailsModal(false)
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <span className="sr-only">Close</span>
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Network URL (LocalStack)
                  </label>
                  <div className="flex gap-2">
                    <code className="flex-1 p-3 bg-gray-50 rounded-lg text-sm font-mono break-all border border-gray-200 text-gray-800">
                      {`http://localhost:4566/${selectedBucket}/${selectedObjectForDetails.key}`}
                    </code>
                    <button
                      onClick={() => copyToClipboard(`http://localhost:4566/${selectedBucket}/${selectedObjectForDetails.key}`, 'network')}
                      className="p-2 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded-lg border border-gray-200"
                      title="Copy URL"
                    >
                      {copiedField === 'network' ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Accessible to other services in the docker network or you if port 4566 is exposed.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Browser/Proxy URL (App)
                  </label>
                  <div className="flex gap-2">
                    <code className="flex-1 p-3 bg-gray-50 rounded-lg text-sm font-mono break-all border border-gray-200 text-gray-800">
                      {`${window.location.origin}/api/${selectedBucket}/${selectedObjectForDetails.key}`}
                    </code>
                    <button
                      onClick={() => copyToClipboard(`${window.location.origin}/api/${selectedBucket}/${selectedObjectForDetails.key}`, 'app')}
                      className="p-2 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded-lg border border-gray-200"
                      title="Copy URL"
                    >
                      {copiedField === 'app' ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5" />}
                    </button>
                    <a
                      href={`${window.location.origin}/api/${selectedBucket}/${selectedObjectForDetails.key}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded-lg border border-gray-200"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-5 h-5" />
                    </a>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    Accessible via this application's proxy. Use this for testing in browser.
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-200 flex justify-end">
                  <button
                    onClick={() => {
                      const newParams = new URLSearchParams(searchParams)
                      newParams.delete('key')
                      setSearchParams(newParams)
                      setShowDetailsModal(false)
                    }}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-gray-600">Manage your S3 buckets and objects</p>
        <div className="flex gap-2">
          <button
            onClick={loadBuckets}
            className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Bucket
          </button>
        </div>
      </div>

      {/* Buckets List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading buckets...</p>
          </div>
        ) : buckets.length === 0 ? (
          <div className="p-8 text-center">
            <HardDrive className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No buckets found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first bucket
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Bucket Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Created</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {buckets.map((bucket) => (
                <tr key={bucket.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigateToBucket(bucket.name)}
                      className="flex items-center gap-2 text-primary-600 hover:underline"
                    >
                      <FolderOpen className="w-4 h-4" />
                      {bucket.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {bucket.creationDate?.toLocaleString() || '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteBucket(bucket.name)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                      title="Delete bucket"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Bucket</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Bucket Name
              </label>
              <input
                type="text"
                value={newBucketName}
                onChange={(e) => setNewBucketName(e.target.value)}
                placeholder="my-bucket"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500">
                Use lowercase letters, numbers, and hyphens only
              </p>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setNewBucketName('')
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateBucket}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
