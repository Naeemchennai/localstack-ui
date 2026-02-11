import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  ArrowLeft,
  MessageSquare,
  Send,
  Inbox,
  AlertTriangle,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { sqsService, SQSQueue, SQSMessage } from '../services/sqs'
import Breadcrumb from '../components/Breadcrumb'

export default function SQSPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queueUrlParam = searchParams.get('queue')

  const [queues, setQueues] = useState<SQSQueue[]>([])
  const [loading, setLoading] = useState(true)
  const [messages, setMessages] = useState<SQSMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showSendModal, setShowSendModal] = useState(false)

  // Derived state
  const selectedQueue = queues.find(q => q.url === queueUrlParam) || null

  // Create queue form
  const [queueName, setQueueName] = useState('')
  const [isFifo, setIsFifo] = useState(false)

  // Send message form
  const [messageBody, setMessageBody] = useState('')
  const [messageGroupId, setMessageGroupId] = useState('')

  const loadQueues = async () => {
    setLoading(true)
    try {
      const data = await sqsService.listQueues()
      setQueues(data)
    } catch (error) {
      toast.error('Failed to load queues')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const loadMessages = async (queueUrl: string) => {
    setMessagesLoading(true)
    try {
      const data = await sqsService.receiveMessages(queueUrl)
      setMessages(data)
    } catch (error) {
      toast.error('Failed to receive messages')
      console.error(error)
    } finally {
      setMessagesLoading(false)
    }
  }

  useEffect(() => {
    loadQueues()
  }, [])

  useEffect(() => {
    if (queueUrlParam) {
      loadMessages(queueUrlParam)
    } else {
      setMessages([])
    }
  }, [queueUrlParam])

  const navigateToQueue = (url: string) => {
    setSearchParams({ queue: url })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateQueue = async () => {
    if (!queueName.trim()) {
      toast.error('Queue name is required')
      return
    }
    try {
      await sqsService.createQueue(queueName.trim(), isFifo)
      toast.success('Queue created successfully')
      setShowCreateModal(false)
      setQueueName('')
      setIsFifo(false)
      loadQueues()
    } catch (error) {
      toast.error('Failed to create queue')
      console.error(error)
    }
  }

  const handleDeleteQueue = async (url: string, name: string) => {
    if (!confirm(`Are you sure you want to delete queue "${name}"?`)) return
    try {
      await sqsService.deleteQueue(url)
      toast.success('Queue deleted successfully')
      if (queueUrlParam === url) {
        clearSelection()
      }
      loadQueues()
    } catch (error) {
      toast.error('Failed to delete queue')
      console.error(error)
    }
  }

  const handlePurgeQueue = async () => {
    if (!selectedQueue) return
    if (!confirm('Are you sure you want to purge all messages from this queue?')) return
    try {
      await sqsService.purgeQueue(selectedQueue.url)
      toast.success('Queue purged successfully')
      setMessages([])
    } catch (error) {
      toast.error('Failed to purge queue')
      console.error(error)
    }
  }

  const handleSendMessage = async () => {
    if (!selectedQueue || !messageBody.trim()) {
      toast.error('Message body is required')
      return
    }
    try {
      const isFifoQueue = selectedQueue.name.endsWith('.fifo')
      await sqsService.sendMessage(
        selectedQueue.url,
        messageBody.trim(),
        isFifoQueue ? messageGroupId || 'default' : undefined,
        isFifoQueue ? Date.now().toString() : undefined
      )
      toast.success('Message sent successfully')
      setShowSendModal(false)
      setMessageBody('')
      setMessageGroupId('')
      loadMessages(selectedQueue.url)
    } catch (error) {
      toast.error('Failed to send message')
      console.error(error)
    }
  }

  const handleDeleteMessage = async (receiptHandle: string) => {
    if (!selectedQueue) return
    try {
      await sqsService.deleteMessage(selectedQueue.url, receiptHandle)
      toast.success('Message deleted')
      loadMessages(selectedQueue.url)
    } catch (error) {
      toast.error('Failed to delete message')
      console.error(error)
    }
  }

  if (selectedQueue) {
    const isFifoQueue = selectedQueue.name.endsWith('.fifo')

    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Queues', onClick: clearSelection },
            { label: selectedQueue.name }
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
              <h2 className="text-xl font-semibold text-gray-900">{selectedQueue.name}</h2>
              <p className="text-sm text-gray-500">
                ~{selectedQueue.approximateMessages ?? 0} messages available
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handlePurgeQueue}
              className="flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <AlertTriangle className="w-4 h-4" />
              Purge
            </button>
            <button
              onClick={() => loadMessages(selectedQueue.url)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Poll
            </button>
            <button
              onClick={() => setShowSendModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Send className="w-4 h-4" />
              Send Message
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {messagesLoading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
              <p className="mt-2 text-gray-500">Receiving messages...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center">
              <Inbox className="w-12 h-12 mx-auto text-gray-300" />
              <p className="mt-2 text-gray-500">No messages available</p>
              <p className="text-sm text-gray-400 mt-1">Click "Poll" to check for new messages</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {messages.map((msg) => (
                <div key={msg.messageId} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-gray-400 mb-1">ID: {msg.messageId}</p>
                      <pre className="text-sm text-gray-900 whitespace-pre-wrap break-words bg-gray-50 p-3 rounded-lg">
                        {msg.body}
                      </pre>
                    </div>
                    <button
                      onClick={() => msg.receiptHandle && handleDeleteMessage(msg.receiptHandle)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded flex-shrink-0"
                      title="Delete message"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Send Message Modal */}
        {showSendModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Send Message</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Message Body
                  </label>
                  <textarea
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    rows={6}
                    placeholder="Enter your message..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                {isFifoQueue && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Message Group ID
                    </label>
                    <input
                      type="text"
                      value={messageGroupId}
                      onChange={(e) => setMessageGroupId(e.target.value)}
                      placeholder="default"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowSendModal(false)
                    setMessageBody('')
                    setMessageGroupId('')
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendMessage}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Send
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
        <p className="text-gray-600">Manage your SQS queues</p>
        <div className="flex gap-2">
          <button
            onClick={loadQueues}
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
            Create Queue
          </button>
        </div>
      </div>

      {/* Queues List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading queues...</p>
          </div>
        ) : queues.length === 0 ? (
          <div className="p-8 text-center">
            <MessageSquare className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No queues found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first queue
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Queue Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Messages</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">In Flight</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {queues.map((queue) => (
                <tr key={queue.url} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigateToQueue(queue.url)}
                      className="text-primary-600 hover:underline font-medium"
                    >
                      {queue.name}
                    </button>
                    {queue.name.endsWith('.fifo') && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                        FIFO
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {queue.approximateMessages ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {queue.approximateMessagesNotVisible ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteQueue(queue.url, queue.name)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                      title="Delete queue"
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

      {/* Create Queue Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Queue</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Queue Name
                </label>
                <input
                  type="text"
                  value={queueName}
                  onChange={(e) => setQueueName(e.target.value)}
                  placeholder="my-queue"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="fifo"
                  checked={isFifo}
                  onChange={(e) => setIsFifo(e.target.checked)}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label htmlFor="fifo" className="text-sm text-gray-700">
                  FIFO Queue (guaranteed ordering)
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setQueueName('')
                  setIsFifo(false)
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateQueue}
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
