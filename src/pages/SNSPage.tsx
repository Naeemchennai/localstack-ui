import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Trash2,
  RefreshCw,
  ArrowLeft,
  Bell,
  Send,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { snsService, SNSTopic, SNSSubscription } from '../services/sns'
import Breadcrumb from '../components/Breadcrumb'

export default function SNSPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const topicArnParam = searchParams.get('topic')

  const [topics, setTopics] = useState<SNSTopic[]>([])
  const [loading, setLoading] = useState(true)
  const [subscriptions, setSubscriptions] = useState<SNSSubscription[]>([])
  const [subsLoading, setSubsLoading] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showPublishModal, setShowPublishModal] = useState(false)
  const [showSubscribeModal, setShowSubscribeModal] = useState(false)

  // Derived state
  const selectedTopic = topics.find(t => t.arn === topicArnParam) || null

  // Create topic form
  const [topicName, setTopicName] = useState('')

  // Publish form
  const [publishMessage, setPublishMessage] = useState('')
  const [publishSubject, setPublishSubject] = useState('')

  // Subscribe form
  const [subscribeProtocol, setSubscribeProtocol] = useState<'email' | 'sqs' | 'http' | 'https'>('email')
  const [subscribeEndpoint, setSubscribeEndpoint] = useState('')

  const loadTopics = async () => {
    setLoading(true)
    try {
      const data = await snsService.listTopics()
      setTopics(data)
    } catch (error) {
      toast.error('Failed to load topics')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  const loadSubscriptions = async (topicArn: string) => {
    setSubsLoading(true)
    try {
      const data = await snsService.listSubscriptions(topicArn)
      setSubscriptions(data)
    } catch (error) {
      toast.error('Failed to load subscriptions')
      console.error(error)
    } finally {
      setSubsLoading(false)
    }
  }

  useEffect(() => {
    loadTopics()
  }, [])

  useEffect(() => {
    if (topicArnParam) {
      loadSubscriptions(topicArnParam)
    } else {
      setSubscriptions([])
    }
  }, [topicArnParam])

  const navigateToTopic = (arn: string) => {
    setSearchParams({ topic: arn })
  }

  const clearSelection = () => {
    setSearchParams({})
  }

  const handleCreateTopic = async () => {
    if (!topicName.trim()) {
      toast.error('Topic name is required')
      return
    }
    try {
      await snsService.createTopic(topicName.trim())
      toast.success('Topic created successfully')
      setShowCreateModal(false)
      setTopicName('')
      loadTopics()
    } catch (error) {
      toast.error('Failed to create topic')
      console.error(error)
    }
  }

  const handleDeleteTopic = async (arn: string, name: string) => {
    if (!confirm(`Are you sure you want to delete topic "${name}"?`)) return
    try {
      await snsService.deleteTopic(arn)
      toast.success('Topic deleted successfully')
      if (topicArnParam === arn) {
        clearSelection()
      }
      loadTopics()
    } catch (error) {
      toast.error('Failed to delete topic')
      console.error(error)
    }
  }

  const handlePublish = async () => {
    if (!selectedTopic || !publishMessage.trim()) {
      toast.error('Message is required')
      return
    }
    try {
      await snsService.publish(
        selectedTopic.arn,
        publishMessage.trim(),
        publishSubject.trim() || undefined
      )
      toast.success('Message published successfully')
      setShowPublishModal(false)
      setPublishMessage('')
      setPublishSubject('')
    } catch (error) {
      toast.error('Failed to publish message')
      console.error(error)
    }
  }

  const handleSubscribe = async () => {
    if (!selectedTopic || !subscribeEndpoint.trim()) {
      toast.error('Endpoint is required')
      return
    }
    try {
      await snsService.subscribe(selectedTopic.arn, subscribeProtocol, subscribeEndpoint.trim())
      toast.success('Subscription created successfully')
      setShowSubscribeModal(false)
      setSubscribeProtocol('email')
      setSubscribeEndpoint('')
      loadSubscriptions(selectedTopic.arn)
    } catch (error) {
      toast.error('Failed to create subscription')
      console.error(error)
    }
  }

  const handleUnsubscribe = async (subscriptionArn: string) => {
    if (!confirm('Remove this subscription?')) return
    try {
      await snsService.unsubscribe(subscriptionArn)
      toast.success('Subscription removed')
      if (selectedTopic) {
        loadSubscriptions(selectedTopic.arn)
      }
    } catch (error) {
      toast.error('Failed to remove subscription')
      console.error(error)
    }
  }

  if (selectedTopic) {
    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[
            { label: 'Topics', onClick: clearSelection },
            { label: selectedTopic.name }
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
              <h2 className="text-xl font-semibold text-gray-900">{selectedTopic.name}</h2>
              <p className="text-sm text-gray-500">
                {subscriptions.length} subscription(s)
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => loadSubscriptions(selectedTopic.arn)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={() => setShowSubscribeModal(true)}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <Users className="w-4 h-4" />
              Subscribe
            </button>
            <button
              onClick={() => setShowPublishModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Send className="w-4 h-4" />
              Publish
            </button>
          </div>
        </div>

        {/* Topic ARN */}
        <div className="bg-gray-50 rounded-lg p-3 text-sm">
          <span className="font-medium text-gray-700">ARN: </span>
          <code className="text-gray-600 break-all">{selectedTopic.arn}</code>
        </div>

        {/* Subscriptions */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
            <h3 className="font-medium text-gray-900">Subscriptions</h3>
          </div>
          {subsLoading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
              <p className="mt-2 text-gray-500">Loading subscriptions...</p>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 mx-auto text-gray-300" />
              <p className="mt-2 text-gray-500">No subscriptions</p>
              <button
                onClick={() => setShowSubscribeModal(true)}
                className="mt-4 text-primary-600 hover:underline"
              >
                Add a subscription
              </button>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Protocol</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Endpoint</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Status</th>
                  <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {subscriptions.map((sub) => (
                  <tr key={sub.subscriptionArn} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 uppercase">
                        {sub.protocol}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 max-w-xs truncate">
                      {sub.endpoint}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {sub.subscriptionArn === 'PendingConfirmation' ? (
                        <span className="text-yellow-600">Pending</span>
                      ) : (
                        <span className="text-green-600">Confirmed</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleUnsubscribe(sub.subscriptionArn)}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                        title="Unsubscribe"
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

        {/* Publish Modal */}
        {showPublishModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-lg">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Publish Message</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Subject (optional)
                  </label>
                  <input
                    type="text"
                    value={publishSubject}
                    onChange={(e) => setPublishSubject(e.target.value)}
                    placeholder="Message subject"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Message
                  </label>
                  <textarea
                    value={publishMessage}
                    onChange={(e) => setPublishMessage(e.target.value)}
                    rows={6}
                    placeholder="Enter your message..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowPublishModal(false)
                    setPublishMessage('')
                    setPublishSubject('')
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePublish}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Publish
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subscribe Modal */}
        {showSubscribeModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 w-full max-w-md">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Subscription</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Protocol
                  </label>
                  <select
                    value={subscribeProtocol}
                    onChange={(e) => setSubscribeProtocol(e.target.value as typeof subscribeProtocol)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="email">Email</option>
                    <option value="sqs">SQS</option>
                    <option value="http">HTTP</option>
                    <option value="https">HTTPS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Endpoint
                  </label>
                  <input
                    type="text"
                    value={subscribeEndpoint}
                    onChange={(e) => setSubscribeEndpoint(e.target.value)}
                    placeholder={
                      subscribeProtocol === 'email'
                        ? 'user@example.com'
                        : subscribeProtocol === 'sqs'
                          ? 'arn:aws:sqs:...'
                          : 'https://example.com/webhook'
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowSubscribeModal(false)
                    setSubscribeProtocol('email')
                    setSubscribeEndpoint('')
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubscribe}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                >
                  Subscribe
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
        <p className="text-gray-600">Manage your SNS topics and subscriptions</p>
        <div className="flex gap-2">
          <button
            onClick={loadTopics}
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
            Create Topic
          </button>
        </div>
      </div>

      {/* Topics List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-gray-400" />
            <p className="mt-2 text-gray-500">Loading topics...</p>
          </div>
        ) : topics.length === 0 ? (
          <div className="p-8 text-center">
            <Bell className="w-12 h-12 mx-auto text-gray-300" />
            <p className="mt-2 text-gray-500">No topics found</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 text-primary-600 hover:underline"
            >
              Create your first topic
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Topic Name</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-600">Subscriptions</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {topics.map((topic) => (
                <tr key={topic.arn} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigateToTopic(topic.arn)}
                      className="text-primary-600 hover:underline font-medium"
                    >
                      {topic.name}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {topic.subscriptionCount ?? '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteTopic(topic.arn, topic.name)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                      title="Delete topic"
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

      {/* Create Topic Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Create Topic</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Topic Name
              </label>
              <input
                type="text"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                placeholder="my-topic"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false)
                  setTopicName('')
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateTopic}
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
