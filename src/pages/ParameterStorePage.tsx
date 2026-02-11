import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  FileText,
  Eye,
  Edit,
  Lock,
  ArrowLeft,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { ssmService, Parameter } from '../services/ssm'
import Breadcrumb from '../components/Breadcrumb'

export default function ParameterStorePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramNameParam = searchParams.get('parameter')

  const [parameters, setParameters] = useState<Parameter[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showValueModal, setShowValueModal] = useState(false)

  // Derived state
  const selectedParam = parameters.find(p => p.name === paramNameParam) || null

  // We need to fetch full parameter details when selected
  const [fullSelectedParam, setFullSelectedParam] = useState<Parameter | null>(null)

  // Create form
  const [paramName, setParamName] = useState('')
  const [paramValue, setParamValue] = useState('')
  const [paramType, setParamType] = useState<'String' | 'StringList' | 'SecureString'>('String')
  const [paramDescription, setParamDescription] = useState('')

  // Edit form
  const [editValue, setEditValue] = useState('')

  const loadParameters = async () => {
    setLoading(true)
    try {
      const data = await ssmService.listParameters()
      // We don't fetch values for all parameters on list to avoid performance issues
      // and excessive API calls. We'll fetch on demand or when selected.
      setParameters(data)
    } catch (error) {
      toast.error('Failed to load parameters')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadParameters()
  }, [])

  // valid effect to load full param details when selected
  useEffect(() => {
    const loadFullParam = async () => {
      if (selectedParam) {
        try {
          const full = await ssmService.getParameter(selectedParam.name)
          setFullSelectedParam(full || selectedParam)
        } catch (error) {
          console.error(error)
          setFullSelectedParam(selectedParam)
        }
      } else {
        setFullSelectedParam(null)
      }
    }
    loadFullParam()
  }, [selectedParam])

  const navigateToParam = (name: string) => {
    setSearchParams({ parameter: name })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateParameter = async () => {
    if (!paramName.trim() || !paramValue.trim()) {
      toast.error('Parameter name and value are required')
      return
    }
    try {
      await ssmService.putParameter(
        paramName.trim(),
        paramValue.trim(),
        paramType,
        paramDescription.trim() || undefined
      )
      toast.success('Parameter created successfully')
      setShowCreateModal(false)
      setParamName('')
      setParamValue('')
      setParamType('String')
      setParamDescription('')
      loadParameters()
    } catch (error) {
      toast.error('Failed to create parameter')
      console.error(error)
    }
  }

  const handleDeleteParameter = async (name: string) => {
    if (!confirm(`Are you sure you want to delete parameter "${name}"?`)) return
    try {
      await ssmService.deleteParameter(name)
      toast.success('Parameter deleted successfully')
      if (paramNameParam === name) {
        clearSelection()
      }
      loadParameters()
    } catch (error) {
      toast.error('Failed to delete parameter')
      console.error(error)
    }
  }

  const handleViewParameter = async (param: Parameter) => {
    if (paramNameParam !== param.name) {
      navigateToParam(param.name)
    }
    setShowValueModal(true)
  }

  const handleEditParameter = async (param: Parameter) => {
    if (paramNameParam !== param.name) {
      navigateToParam(param.name)
    }

    // We need to make sure we have the full value
    try {
      const full = await ssmService.getParameter(param.name)
      if (full) {
        setEditValue(full.value || '')
        setShowEditModal(true)
      }
    } catch (error) {
      toast.error('Failed to retrieve parameter value')
    }
  }

  const handleUpdateParameter = async () => {
    if (!fullSelectedParam || !editValue.trim()) {
      toast.error('Parameter value is required')
      return
    }
    try {
      await ssmService.putParameter(
        fullSelectedParam.name,
        editValue.trim(),
        fullSelectedParam.type as 'String' | 'StringList' | 'SecureString'
      )
      toast.success('Parameter updated successfully')
      setShowEditModal(false)
      setEditValue('')
      // Reload to get updates
      loadParameters()
      // Also update full param
      const full = await ssmService.getParameter(fullSelectedParam.name)
      setFullSelectedParam(full || fullSelectedParam)

    } catch (error) {
      toast.error('Failed to update parameter')
      console.error(error)
    }
  }


  const getTypeColor = (type: string) => {
    switch (type) {
      case 'SecureString':
        return 'bg-red-100 text-red-800'
      case 'StringList':
        return 'bg-purple-100 text-purple-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  if (fullSelectedParam && !showValueModal && !showEditModal) {
    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Parameters', onClick: clearSelection },
            { label: fullSelectedParam.name }
          ]}
        />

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
              <h2 className="text-xl font-semibold text-gray-900">{fullSelectedParam.name}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(fullSelectedParam.type)}`}>
                  {fullSelectedParam.type}
                </span>
                <span className="text-sm text-gray-500">
                  v{fullSelectedParam.version || 1}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleViewParameter(fullSelectedParam)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4" />
              View Value
            </button>
            <button
              onClick={() => handleEditParameter(fullSelectedParam)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Edit className="w-4 h-4" />
              Edit Value
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Parameter Details</h3>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Value</label>
              <pre className="mt-1 bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 font-mono">
                {fullSelectedParam.type === 'SecureString' && !showValueModal ? '••••••••' : fullSelectedParam.value}
              </pre>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Last Modified</label>
              <p className="mt-1 text-sm text-gray-900">{fullSelectedParam.lastModifiedDate ? new Date(fullSelectedParam.lastModifiedDate).toLocaleString() : '-'}</p>
            </div>
            {/* Add description if available in type */}
          </div>
        </div>
      </div>
    )
  }



  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-gray-600">Manage your SSM parameters</p>
        <div className="flex gap-2">
          <button
            onClick={loadParameters}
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
            Create Parameter
          </button>
        </div>
      </div>

      {/* Parameters List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading parameters...</p>
          </div>
        ) : parameters.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No parameters found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first parameter
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Parameter Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Type</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Value</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Version</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {parameters.map((param) => (
                <tr key={param.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {param.type === 'SecureString' ? (
                        <Lock className="w-4 h-4 text-red-500" />
                      ) : (
                        <FileText className="w-4 h-4 text-gray-400" />
                      )}
                      <button
                        onClick={() => navigateToParam(param.name)}
                        className="font-medium text-primary-600 hover:underline text-left"
                      >
                        {param.name}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(param.type)}`}>
                      {param.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate font-mono">
                    {param.type === 'SecureString' ? '••••••••' : (param.value || '-')}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">v{param.version || 1}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleViewParameter(param)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="View"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEditParameter(param)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteParameter(param.name)}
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

      {/* Create Parameter Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Parameter</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Parameter Name
                </label>
                <input
                  type="text"
                  value={paramName}
                  onChange={(e) => setParamName(e.target.value)}
                  placeholder="/my/parameter"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
                <p className="mt-1 text-xs text-gray-500">Use forward slashes to create a hierarchy</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Type
                </label>
                <select
                  value={paramType}
                  onChange={(e) => setParamType(e.target.value as typeof paramType)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="String">String</option>
                  <option value="StringList">StringList</option>
                  <option value="SecureString">SecureString (encrypted)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Value
                </label>
                <textarea
                  value={paramValue}
                  onChange={(e) => setParamValue(e.target.value)}
                  rows={4}
                  placeholder={paramType === 'StringList' ? 'value1,value2,value3' : 'Enter value...'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={paramDescription}
                  onChange={(e) => setParamDescription(e.target.value)}
                  placeholder="Parameter description"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setParamName('')
                  setParamValue('')
                  setParamType('String')
                  setParamDescription('')
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateParameter}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Parameter Modal */}
      {showValueModal && fullSelectedParam && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {fullSelectedParam.name}
            </h3>
            <div className="space-y-3">
              <div>
                <span className="text-sm font-medium text-gray-500">Type:</span>
                <span className={`ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(fullSelectedParam.type)}`}>
                  {fullSelectedParam.type}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500">Version:</span>
                <span className="ml-2 text-sm text-gray-900">v{fullSelectedParam.version || 1}</span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">Value:</label>
                <pre className="bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 font-mono">
                  {fullSelectedParam.value}
                </pre>
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <button
                onClick={() => {
                  setShowValueModal(false)
                  // Close modal but keep selection
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Parameter Modal */}
      {showEditModal && fullSelectedParam && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Edit: {fullSelectedParam.name}
            </h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Value
              </label>
              <textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditValue('')
                  // Close modal but keep selection
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateParameter}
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
