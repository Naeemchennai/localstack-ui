import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Use Vite dev proxy to avoid CORS issues (proxies to LocalStack)
const DEFAULT_ENDPOINT = import.meta.env.VITE_API_ENDPOINT || 'http://localhost:3000/api'
const DEFAULT_REGION = import.meta.env.VITE_AWS_REGION || 'us-east-1'
const DEFAULT_ACCESS_KEY = import.meta.env.VITE_AWS_ACCESS_KEY_ID || 'test'
const DEFAULT_SECRET_KEY = import.meta.env.VITE_AWS_SECRET_ACCESS_KEY || 'test'

interface ConfigState {
  endpoint: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  setEndpoint: (endpoint: string) => void
  setRegion: (region: string) => void
  setCredentials: (accessKeyId: string, secretAccessKey: string) => void
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set) => ({
      endpoint: DEFAULT_ENDPOINT,
      region: DEFAULT_REGION,
      accessKeyId: DEFAULT_ACCESS_KEY,
      secretAccessKey: DEFAULT_SECRET_KEY,
      setEndpoint: (endpoint) => set({ endpoint }),
      setRegion: (region) => set({ region }),
      setCredentials: (accessKeyId, secretAccessKey) =>
        set({ accessKeyId, secretAccessKey }),
    }),
    {
      name: 'localstack-config',
      // Migrate from old endpoints to dev proxy
      migrate: (persistedState: unknown) => {
        const state = persistedState as ConfigState
        if (state && (state.endpoint === 'http://localhost:3001' || state.endpoint === 'http://localhost:4566')) {
          return { ...state, endpoint: DEFAULT_ENDPOINT }
        }
        return state
      },
      version: 3,
    }
  )
)

export const getAwsConfig = () => {
  const state = useConfigStore.getState()
  return {
    endpoint: state.endpoint,
    region: state.region,
    credentials: {
      accessKeyId: state.accessKeyId,
      secretAccessKey: state.secretAccessKey,
    },
    forcePathStyle: true,
  }
}
