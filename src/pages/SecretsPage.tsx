import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  Key,
  Eye,
  EyeOff,
  Edit,
  ArrowLeft,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { secretsService, Secret } from '../services/secrets'
import Breadcrumb from '../components/Breadcrumb'

export default function SecretsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const secretNameParam = searchParams.get('secret')

  const [secrets, setSecrets] = useState<Secret[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showValueModal, setShowValueModal] = useState(false)

  // Derived state
  const selectedSecret = secrets.find(s => s.name === secretNameParam) || null

  const [secretValue, setSecretValue] = useState('')
  const [valueVisible, setValueVisible] = useState(false)

  // Create form
  const [secretName, setSecretName] = useState('')
  const [newSecretValue, setNewSecretValue] = useState('')
  const [secretDescription, setSecretDescription] = useState('')

  // Edit form
  const [editValue, setEditValue] = useState('')

  const loadSecrets = async () => {
    setLoading(true)
    try {
      const data = await secretsService.listSecrets()
      setSecrets(data)
    } catch (error) {
      toast.error('Failed to load secrets')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSecrets()
  }, [])

  const navigateToSecret = (name: string) => {
    setSearchParams({ secret: name })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateSecret = async () => {
    if (!secretName.trim() || !newSecretValue.trim()) {
      toast.error('Secret name and value are required')
      return
    }
    try {
      await secretsService.createSecret(
        secretName.trim(),
        newSecretValue.trim(),
        secretDescription.trim() || undefined
      )
      toast.success('Secret created successfully')
      setShowCreateModal(false)
      setSecretName('')
      setNewSecretValue('')
      setSecretDescription('')
      loadSecrets()
    } catch (error) {
      toast.error('Failed to create secret')
      console.error(error)
    }
  }

  const handleDeleteSecret = async (name: string) => {
    if (!confirm(`Are you sure you want to delete secret "${name}"?`)) return
    try {
      await secretsService.deleteSecret(name, true)
      toast.success('Secret deleted successfully')
      if (secretNameParam === name) {
        clearSelection()
      }
      loadSecrets()
    } catch (error) {
      toast.error('Failed to delete secret')
      console.error(error)
    }
  }

  const handleViewSecret = async (secret: Secret) => {
    // Ensure we are navigated to the secret
    if (secretNameParam !== secret.name) {
      navigateToSecret(secret.name)
    }

    try {
      const value = await secretsService.getSecretValue(secret.name)
      setSecretValue(value)
      setValueVisible(false)
      setShowValueModal(true)
    } catch (error) {
      toast.error('Failed to retrieve secret value')
      console.error(error)
    }
  }

  const handleEditSecret = async (secret: Secret) => {
    // Ensure we are navigated to the secret
    if (secretNameParam !== secret.name) {
      navigateToSecret(secret.name)
    }

    try {
      const value = await secretsService.getSecretValue(secret.name)
      setEditValue(value)
      setShowEditModal(true)
    } catch (error) {
      toast.error('Failed to retrieve secret value')
      console.error(error)
    }
  }

  const handleUpdateSecret = async () => {
    if (!selectedSecret || !editValue.trim()) {
      toast.error('Secret value is required')
      return
    }
    try {
      await secretsService.updateSecret(selectedSecret.name, editValue.trim())
      toast.success('Secret updated successfully')
      setShowEditModal(false)
      setEditValue('')
      loadSecrets()
    } catch (error) {
      toast.error('Failed to update secret')
      console.error(error)
    }
  }

  if (selectedSecret && !showValueModal && !showEditModal) {
    // Detailed view logic can be added here if needed, or we can just show the list 
    // and rely on modals. But to support "navigation", let's show a detail view 
    // that then allows opening modals.

    // For consistency with other pages, let's show a detail pane.
    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Secrets', onClick: clearSelection },
            { label: selectedSecret.name }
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
              <h2 className="text-xl font-semibold text-gray-900">{selectedSecret.name}</h2>
              <p className="text-sm text-gray-500">
                Last changed: {selectedSecret.lastChangedDate?.toLocaleString() || '-'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleViewSecret(selectedSecret)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4" />
              View Value
            </button>
            <button
              onClick={() => handleEditSecret(selectedSecret)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Edit className="w-4 h-4" />
              Edit Value
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Secret Details</h3>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Description</label>
              <p className="mt-1 text-sm text-gray-900">{selectedSecret.description || '-'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">ARN</label>
              <p className="mt-1 text-sm text-gray-900 break-all">{selectedSecret.arn}</p>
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
        <p className="text-gray-600">Manage your secrets</p>
        <div className="flex gap-2">
          <button
            onClick={loadSecrets}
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
            Create Secret
          </button>
        </div>
      </div>

      {/* Secrets List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading secrets...</p>
          </div>
        ) : secrets.length === 0 ? (
          <div className="p-8 text-center">
            <Key className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No secrets found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first secret
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Secret Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Description</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Last Changed</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {secrets.map((secret) => (
                <tr key={secret.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Key className="w-4 h-4 text-gray-400" />
                      <button
                        onClick={() => navigateToSecret(secret.name)}
                        className="font-medium text-primary-600 hover:underline text-left"
                      >
                        {secret.name}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">
                    {secret.description || '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {secret.lastChangedDate?.toLocaleString() || '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleViewSecret(secret)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="View value"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEditSecret(secret)}
                        className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteSecret(secret.name)}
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

      {/* Create Secret Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Secret</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Secret Name
                </label>
                <input
                  type="text"
                  value={secretName}
                  onChange={(e) => setSecretName(e.target.value)}
                  placeholder="my-secret"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Secret Value
                </label>
                <textarea
                  value={newSecretValue}
                  onChange={(e) => setNewSecretValue(e.target.value)}
                  rows={4}
                  placeholder="Enter secret value..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={secretDescription}
                  onChange={(e) => setSecretDescription(e.target.value)}
                  placeholder="Secret description"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setSecretName('')
                  setNewSecretValue('')
                  setSecretDescription('')
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateSecret}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Secret Modal */}
      {showValueModal && selectedSecret && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {selectedSecret.name}
            </h3>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  Secret Value
                </label>
                <button
                  onClick={() => setValueVisible(!valueVisible)}
                  className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
                >
                  {valueVisible ? (
                    <>
                      <EyeOff className="w-4 h-4" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" /> Show
                    </>
                  )}
                </button>
              </div>
              <div className="relative">
                <pre className={`bg-gray-50 p-3 rounded-lg text-sm overflow-auto max-h-48 ${!valueVisible && 'filter blur-sm select-none'}`}>
                  {secretValue}
                </pre>
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <button
                onClick={() => {
                  setShowValueModal(false)
                  setSecretValue('')
                  setValueVisible(false)
                  // Close modal but keep selection as we are in detail view
                }}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Secret Modal */}
      {showEditModal && selectedSecret && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Edit: {selectedSecret.name}
            </h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Secret Value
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
                onClick={handleUpdateSecret}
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
