import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  ArrowLeft,
  Database,
  Eye,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { dynamoService, DynamoTable, TableItem } from '../services/dynamodb'
import Breadcrumb from '../components/Breadcrumb'

export default function DynamoDBPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tableNameParam = searchParams.get('table')

  const [tables, setTables] = useState<DynamoTable[]>([])
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<TableItem[]>([])
  const [itemsLoading, setItemsLoading] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAddItemModal, setShowAddItemModal] = useState(false)
  const [showViewItemModal, setShowViewItemModal] = useState(false)
  const [selectedItem, setSelectedItem] = useState<TableItem | null>(null)

  // Derived state
  const selectedTable = tables.find(t => t.name === tableNameParam) || null

  // Create table form
  const [tableName, setTableName] = useState('')
  const [partitionKey, setPartitionKey] = useState('')
  const [partitionKeyType, setPartitionKeyType] = useState<'S' | 'N'>('S')
  const [sortKey, setSortKey] = useState('')
  const [sortKeyType, setSortKeyType] = useState<'S' | 'N'>('S')

  // Add item form
  const [newItemJson, setNewItemJson] = useState('{\n  \n}')

  const loadTables = async () => {
    setLoading(true)
    try {
      const data = await dynamoService.listTables()
      setTables(data)
    } catch (error) {
      toast.error('Failed to load tables')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const loadItems = async (name: string) => {
    setItemsLoading(true)
    try {
      const data = await dynamoService.scanTable(name)
      setItems(data)
    } catch (error) {
      toast.error('Failed to load items')
      console.error(error)
    } finally {
      setItemsLoading(false)
    }
  }

  useEffect(() => {
    loadTables()
  }, [])

  useEffect(() => {
    if (tableNameParam) {
      loadItems(tableNameParam)
    } else {
      setItems([])
    }
  }, [tableNameParam])

  const navigateToTable = (name: string) => {
    setSearchParams({ table: name })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateTable = async () => {
    if (!tableName.trim() || !partitionKey.trim()) {
      toast.error('Table name and partition key are required')
      return
    }
    try {
      await dynamoService.createTable(
        tableName.trim(),
        partitionKey.trim(),
        partitionKeyType,
        sortKey.trim() || undefined,
        sortKey.trim() ? sortKeyType : undefined
      )
      toast.success('Table created successfully')
      setShowCreateModal(false)
      resetCreateForm()
      loadTables()
    } catch (error) {
      toast.error('Failed to create table')
      console.error(error)
    }
  }

  const handleDeleteTable = async (name: string) => {
    if (!confirm(`Are you sure you want to delete table "${name}"?`)) return
    try {
      await dynamoService.deleteTable(name)
      toast.success('Table deleted successfully')
      if (tableNameParam === name) {
        clearSelection()
      }
      loadTables()
    } catch (error) {
      toast.error('Failed to delete table')
      console.error(error)
    }
  }

  const handleAddItem = async () => {
    if (!selectedTable) return
    try {
      const item = JSON.parse(newItemJson)
      await dynamoService.putItem(selectedTable.name, item)
      toast.success('Item added successfully')
      setShowAddItemModal(false)
      setNewItemJson('{\n  \n}')
      loadItems(selectedTable.name)
    } catch (error) {
      if (error instanceof SyntaxError) {
        toast.error('Invalid JSON')
      } else {
        toast.error('Failed to add item')
      }
      console.error(error)
    }
  }

  const handleDeleteItem = async (item: TableItem) => {
    if (!selectedTable) return
    const keySchema = selectedTable.keySchema
    if (!keySchema) {
      toast.error('Cannot determine key schema')
      return
    }

    const key: TableItem = {}
    for (const k of keySchema) {
      const attrName = k.attributeName
      if (item[attrName] !== undefined) {
        key[attrName] = item[attrName]
      }
    }

    if (!confirm('Delete this item?')) return
    try {
      await dynamoService.deleteItem(selectedTable.name, key)
      toast.success('Item deleted')
      loadItems(selectedTable.name)
    } catch (error) {
      toast.error('Failed to delete item')
      console.error(error)
    }
  }

  const resetCreateForm = () => {
    setTableName('')
    setPartitionKey('')
    setPartitionKeyType('S')
    setSortKey('')
    setSortKeyType('S')
  }

  const getItemColumns = () => {
    if (items.length === 0) return []
    const allKeys = new Set<string>()
    items.forEach((item) => Object.keys(item).forEach((k) => allKeys.add(k)))
    return Array.from(allKeys)
  }

  if (selectedTable) {
    const columns = getItemColumns()

    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Tables', onClick: clearSelection },
            { label: selectedTable.name }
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
              <h2 className="text-xl font-semibold text-gray-900">{selectedTable.name}</h2>
              <p className="text-sm text-gray-500">
                {selectedTable.itemCount ?? 0} items • Status: {selectedTable.status}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => loadItems(selectedTable.name)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={() => setShowAddItemModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>
        </div>

        {/* Key Schema */}
        {selectedTable.keySchema && (
          <div className="bg-gray-50 rounded-lg p-3 text-sm">
            <span className="font-medium text-gray-700">Key Schema: </span>
            {selectedTable.keySchema.map((k, i) => (
              <span key={k.attributeName} className="text-gray-600">
                {i > 0 && ', '}
                <code className="bg-white px-1.5 py-0.5 rounded border">{k.attributeName}</code>
                <span className="text-gray-400 text-xs ml-1">({k.keyType})</span>
              </span>
            ))}
          </div>
        )}

        {/* Items Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {itemsLoading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
              <p className="mt-2 text-gray-500">Loading items...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center">
              <Database className="w-12 h-12 mx-auto text-gray-300" />
              <p className="mt-2 text-gray-500">No items in this table</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    {columns.slice(0, 5).map((col) => (
                      <th key={col} className="text-left px-4 py-3 text-sm font-medium text-gray-600">
                        {col}
                      </th>
                    ))}
                    {columns.length > 5 && (
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">
                        +{columns.length - 5} more
                      </th>
                    )}
                    <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      {columns.slice(0, 5).map((col) => (
                        <td key={col} className="px-4 py-3 text-sm text-gray-900 max-w-xs truncate">
                          {typeof item[col] === 'object'
                            ? JSON.stringify(item[col])
                            : String(item[col] ?? '')}
                        </td>
                      ))}
                      {columns.length > 5 && <td className="px-4 py-3 text-sm text-gray-400">...</td>}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setSelectedItem(item)
                              setShowViewItemModal(true)
                            }}
                            className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-gray-100 rounded"
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item)}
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
            </div>
          )}
        </div>

        {/* Add Item Modal */}
        {showAddItemModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Item</h3>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Item (JSON)
                </label>
                <textarea
                  value={newItemJson}
                  onChange={(e) => setNewItemJson(e.target.value)}
                  rows={10}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowAddItemModal(false)
                    setNewItemJson('{\n  \n}')
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddItem}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Item Modal */}
        {showViewItemModal && selectedItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg max-h-[80vh] overflow-auto">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Item Details</h3>
              <pre className="bg-gray-50 p-4 rounded-lg overflow-auto text-sm">
                {JSON.stringify(selectedItem, null, 2)}
              </pre>
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => {
                    setShowViewItemModal(false)
                    setSelectedItem(null)
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Close
                </button>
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
        <p className="text-gray-600">Manage your DynamoDB tables</p>
        <div className="flex gap-2">
          <button
            onClick={loadTables}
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
            Create Table
          </button>
        </div>
      </div>

      {/* Tables List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading tables...</p>
          </div>
        ) : tables.length === 0 ? (
          <div className="p-8 text-center">
            <Database className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No tables found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first table
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Table Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Items</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Key Schema</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tables.map((table) => (
                <tr key={table.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigateToTable(table.name)}
                      className="text-primary-600 hover:underline font-medium"
                    >
                      {table.name}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${table.status === 'ACTIVE'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-yellow-100 text-yellow-800'
                      }`}>
                      {table.status || 'Unknown'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{table.itemCount ?? '-'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {table.keySchema?.map((k) => k.attributeName).join(', ') || '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteTable(table.name)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                      title="Delete table"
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

      {/* Create Table Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Table</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Table Name
                </label>
                <input
                  type="text"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder="my-table"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Partition Key
                  </label>
                  <input
                    type="text"
                    value={partitionKey}
                    onChange={(e) => setPartitionKey(e.target.value)}
                    placeholder="id"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type
                  </label>
                  <select
                    value={partitionKeyType}
                    onChange={(e) => setPartitionKeyType(e.target.value as 'S' | 'N')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="S">String</option>
                    <option value="N">Number</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sort Key (optional)
                  </label>
                  <input
                    type="text"
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value)}
                    placeholder="timestamp"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type
                  </label>
                  <select
                    value={sortKeyType}
                    onChange={(e) => setSortKeyType(e.target.value as 'S' | 'N')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="S">String</option>
                    <option value="N">Number</option>
                  </select>
                </div>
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
                onClick={handleCreateTable}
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
