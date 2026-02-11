import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import S3Page from './pages/S3Page'
import DynamoDBPage from './pages/DynamoDBPage'
import SQSPage from './pages/SQSPage'
import SNSPage from './pages/SNSPage'
import LambdaPage from './pages/LambdaPage'
import SecretsPage from './pages/SecretsPage'
import ParameterStorePage from './pages/ParameterStorePage'
import SettingsPage from './pages/SettingsPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="s3" element={<S3Page />} />
        <Route path="dynamodb" element={<DynamoDBPage />} />
        <Route path="sqs" element={<SQSPage />} />
        <Route path="sns" element={<SNSPage />} />
        <Route path="lambda" element={<LambdaPage />} />
        <Route path="secrets" element={<SecretsPage />} />
        <Route path="parameters" element={<ParameterStorePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
