import { useEffect, useState, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  Code,
  Play,
  Settings,
  ArrowLeft,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { lambdaService, LambdaFunction } from '../services/lambda'
import Breadcrumb from '../components/Breadcrumb'

export default function LambdaPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const functionNameParam = searchParams.get('function')

  const [functions, setFunctions] = useState<LambdaFunction[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showInvokeModal, setShowInvokeModal] = useState(false)
  const [showConfigModal, setShowConfigModal] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Derived state
  const selectedFunction = functions.find(f => f.name === functionNameParam) || null

  // Create function form
  const [functionName, setFunctionName] = useState('')
  const [runtime, setRuntime] = useState('nodejs18.x')
  const [handler, setHandler] = useState('index.handler')
  const [memorySize, setMemorySize] = useState(128)
  const [timeout, setTimeout] = useState(30)
  const [description, setDescription] = useState('')
  const [zipFile, setZipFile] = useState<File | null>(null)

  // Invoke form
  const [invokePayload, setInvokePayload] = useState('{}')
  const [invokeResult, setInvokeResult] = useState<string | null>(null)
  const [invoking, setInvoking] = useState(false)

  // Config form
  const [configMemory, setConfigMemory] = useState(128)
  const [configTimeout, setConfigTimeout] = useState(30)
  const [configHandler, setConfigHandler] = useState('')
  const [configDescription, setConfigDescription] = useState('')

  const loadFunctions = async () => {
    setLoading(true)
    try {
      const data = await lambdaService.listFunctions()
      setFunctions(data)
    } catch (error) {
      toast.error('Failed to load functions')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFunctions()
  }, [])

  const navigateToFunction = (name: string) => {
    setSearchParams({ function: name })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateFunction = async () => {
    if (!functionName.trim() || !handler.trim() || !zipFile) {
      toast.error('Function name, handler, and ZIP file are required')
      return
    }
    try {
      const arrayBuffer = await zipFile.arrayBuffer()
      await lambdaService.createFunction(
        functionName.trim(),
        runtime,
        handler.trim(),
        new Uint8Array(arrayBuffer),
        memorySize,
        timeout,
        description.trim() || undefined
      )
      toast.success('Function created successfully')
      setShowCreateModal(false)
      resetCreateForm()
      loadFunctions()
    } catch (error) {
      toast.error('Failed to create function')
      console.error(error)
    }
  }

  const handleDeleteFunction = async (name: string) => {
    if (!confirm(`Are you sure you want to delete function "${name}"?`)) return
    try {
      await lambdaService.deleteFunction(name)
      toast.success('Function deleted successfully')
      if (functionNameParam === name) {
        clearSelection()
      }
      loadFunctions()
    } catch (error) {
      toast.error('Failed to delete function')
      console.error(error)
    }
  }

  const handleInvoke = async () => {
    if (!selectedFunction) return
    setInvoking(true)
    setInvokeResult(null)
    try {
      const result = await lambdaService.invokeFunction(
        selectedFunction.name,
        invokePayload.trim() || undefined
      )
      setInvokeResult(result.payload)
      toast.success(`Function invoked (status: ${result.statusCode})`)
    } catch (error) {
      toast.error('Failed to invoke function')
      console.error(error)
    } finally {
      setInvoking(false)
    }
  }

  const handleUpdateConfig = async () => {
    if (!selectedFunction) return
    try {
      await lambdaService.updateFunctionConfiguration(selectedFunction.name, {
        memorySize: configMemory,
        timeout: configTimeout,
        handler: configHandler.trim() || undefined,
        description: configDescription.trim() || undefined,
      })
      toast.success('Configuration updated')
      setShowConfigModal(false)
      loadFunctions()
    } catch (error) {
      toast.error('Failed to update configuration')
      console.error(error)
    }
  }

  const openInvokeModal = (fn: LambdaFunction) => {
    // Navigate to function if not already selected, then open modal
    if (functionNameParam !== fn.name) {
      navigateToFunction(fn.name)
    }
    setInvokePayload('{}')
    setInvokeResult(null)
    setShowInvokeModal(true)
  }

  const openConfigModal = (fn: LambdaFunction) => {
    // Navigate to function if not already selected, then open modal
    if (functionNameParam !== fn.name) {
      navigateToFunction(fn.name)
    }
    setConfigMemory(fn.memorySize || 128)
    setConfigTimeout(fn.timeout || 30)
    setConfigHandler(fn.handler || '')
    setConfigDescription(fn.description || '')
    setShowConfigModal(true)
  }

  const resetCreateForm = () => {
    setFunctionName('')
    setRuntime('nodejs18.x')
    setHandler('index.handler')
    setMemorySize(128)
    setTimeout(30)
    setDescription('')
    setZipFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '-'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  if (selectedFunction && !showInvokeModal && !showConfigModal) {
    // If a function is selected but no modal is open, we could show a details view.
    // However, the current design shows modals on top of the list or detailed view.
    // Let's implement a detailed view for the selected function to utilize the URL param.
    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Functions', onClick: clearSelection },
            { label: selectedFunction.name }
          ]}
        />

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={clearSelection}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">{selectedFunction.name}</h2>
              <p className="text-sm text-gray-500">
                {selectedFunction.runtime} • {selectedFunction.memorySize} MB • {formatBytes(selectedFunction.codeSize)}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => openInvokeModal(selectedFunction)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Play className="w-4 h-4" />
              Invoke
            </button>
            <button
              onClick={() => openConfigModal(selectedFunction)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Settings className="w-4 h-4" />
              Configure
            </button>
          </div>
        </div>

        {/* Function Details */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Function Details</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Description</label>
              <p className="mt-1 text-sm text-gray-900">{selectedFunction.description || '-'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Handler</label>
              <p className="mt-1 text-sm text-gray-900">{selectedFunction.handler}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Last Modified</label>
              <p className="mt-1 text-sm text-gray-900">{selectedFunction.lastModified ? new Date(selectedFunction.lastModified).toLocaleString() : '-'}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-gray-600">Manage your Lambda functions</p>
        <div className="flex gap-2">
          <button
            onClick={loadFunctions}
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
            Create Function
          </button>
        </div>
      </div>

      {/* Functions List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading functions...</p>
          </div>
        ) : functions.length === 0 ? (
          <div className="p-8 text-center">
            <Code className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No functions found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first function
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Function Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Runtime</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Memory</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Code Size</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {functions.map((fn) => (
                <tr key={fn.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div>
                      <button
                        onClick={() => navigateToFunction(fn.name)}
                        className="font-medium text-primary-600 hover:underline text-left"
                      >
                        {fn.name}
                      </button>
                      {fn.description && (
                        <p className="text-xs text-gray-500 mt-0.5">{fn.description}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                      {fn.runtime || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{fn.memorySize} MB</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{formatBytes(fn.codeSize)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openInvokeModal(fn)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="Invoke"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openConfigModal(fn)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="Configure"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteFunction(fn.name)}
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

      {/* Create Function Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Function</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Function Name
                </label>
                <input
                  type="text"
                  value={functionName}
                  onChange={(e) => setFunctionName(e.target.value)}
                  placeholder="my-function"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Runtime
                </label>
                <select
                  value={runtime}
                  onChange={(e) => setRuntime(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  {lambdaService.getSupportedRuntimes().map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Handler
                </label>
                <input
                  type="text"
                  value={handler}
                  onChange={(e) => setHandler(e.target.value)}
                  placeholder="index.handler"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Memory (MB)
                  </label>
                  <input
                    type="number"
                    value={memorySize}
                    onChange={(e) => setMemorySize(parseInt(e.target.value))}
                    min={128}
                    max={10240}
                    step={64}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Timeout (sec)
                  </label>
                  <input
                    type="number"
                    value={timeout}
                    onChange={(e) => setTimeout(parseInt(e.target.value))}
                    min={1}
                    max={900}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Function description"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Code (ZIP file)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip"
                  onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  resetCreateForm()
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateFunction}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoke Modal */}
      {showInvokeModal && selectedFunction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Invoke: {selectedFunction.name}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Payload (JSON)
                </label>
                <textarea
                  value={invokePayload}
                  onChange={(e) => setInvokePayload(e.target.value)}
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              {invokeResult && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Response
                  </label>
                  <pre className="bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48">
                    {invokeResult}
                  </pre>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowInvokeModal(false)
                  setInvokePayload('{}')
                  setInvokeResult(null)
                  // If we are in detailed view (URL param exists), we stay there.
                  // If we were in list view and somehow opened modal (not current flow but possible), we just close modal.
                  // The previous logic tried to clear selectedFunction, which is now derived.
                  // So we just close the modal.
                  if (!functionNameParam) {
                    // If we weren't using URL params, we might want to clear the selection, 
                    // but since selectedFunction is derived from URL, we can't 'set' it to null directly 
                    // without clearing URL.
                    clearSelection()
                  }
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Close
              </button>
              <button
                onClick={handleInvoke}
                disabled={invoking}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {invoking ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Invoking...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Invoke
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Config Modal */}
      {showConfigModal && selectedFunction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Configure: {selectedFunction.name}
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Memory (MB)
                  </label>
                  <input
                    type="number"
                    value={configMemory}
                    onChange={(e) => setConfigMemory(parseInt(e.target.value))}
                    min={128}
                    max={10240}
                    step={64}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Timeout (sec)
                  </label>
                  <input
                    type="number"
                    value={configTimeout}
                    onChange={(e) => setConfigTimeout(parseInt(e.target.value))}
                    min={1}
                    max={900}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Handler
                </label>
                <input
                  type="text"
                  value={configHandler}
                  onChange={(e) => setConfigHandler(e.target.value)}
                  placeholder="index.handler"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={configDescription}
                  onChange={(e) => setConfigDescription(e.target.value)}
                  placeholder="Function description"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowConfigModal(false)
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateConfig}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
