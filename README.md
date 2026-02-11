# LocalStack UI

A modern web interface for managing LocalStack services. Built with React, TypeScript, and Tailwind CSS.

## Features

- **Dashboard** - Overview of all services with health status monitoring
- **S3** - Create/delete buckets, upload/download/delete objects
- **DynamoDB** - Create/delete tables, add/view/delete items
- **SQS** - Create/delete queues, send/receive/delete messages, purge queues
- **SNS** - Create/delete topics, manage subscriptions, publish messages
- **Lambda** - Create/delete functions, invoke with custom payloads, update configuration
- **Secrets Manager** - Create/view/edit/delete secrets
- **Parameter Store (SSM)** - Create/view/edit/delete parameters with different types
- **Settings** - Configure LocalStack endpoint, region, and credentials

## Prerequisites

- Node.js 18 or higher
- LocalStack running in Docker (default port: 4566)

## Getting Started

1. **Start LocalStack with CORS enabled** (required for browser access):

```bash
docker run --rm -it -p 4566:4566 \
  -e LOCALSTACK_CORS_ALLOWED_ORIGINS=http://localhost:3000 \
  -e LOCALSTACK_CORS_ALLOWED_HEADERS=* \
  localstack/localstack
```

Or with Docker Compose:

```yaml
services:
  localstack:
    image: localstack/localstack
    ports:
      - "4566:4566"
    environment:
      - LOCALSTACK_CORS_ALLOWED_ORIGINS=http://localhost:3000
      - LOCALSTACK_CORS_ALLOWED_HEADERS=*
```

> **Important:** The CORS environment variables are required to allow the browser to connect to LocalStack directly.

2. **Install dependencies**:

```bash
npm install
```

3. **Start the development server**:

```bash
npm run dev
```

4. **Open your browser** and navigate to `http://localhost:3000`

## Configuration

By default, the UI connects directly to LocalStack at `http://localhost:4566`. You can change these settings in the Settings page.

### Default Settings

- **Endpoint**: `http://localhost:4566`
- **Region**: `us-east-1`
- **Access Key ID**: `test`
- **Secret Access Key**: `test`

## Project Structure

```
src/
├── components/      # Shared UI components
│   └── Layout.tsx   # Main layout with sidebar navigation
├── pages/           # Page components for each service
│   ├── Dashboard.tsx
│   ├── S3Page.tsx
│   ├── DynamoDBPage.tsx
│   ├── SQSPage.tsx
│   ├── SNSPage.tsx
│   ├── LambdaPage.tsx
│   ├── SecretsPage.tsx
│   ├── ParameterStorePage.tsx
│   └── SettingsPage.tsx
├── services/        # AWS SDK service wrappers
│   ├── s3.ts
│   ├── dynamodb.ts
│   ├── sqs.ts
│   ├── sns.ts
│   ├── lambda.ts
│   ├── secrets.ts
│   └── ssm.ts
├── store/           # Zustand state management
│   └── configStore.ts
├── App.tsx          # Main app with routing
├── main.tsx         # Entry point
└── index.css        # Global styles with Tailwind
```

## Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first styling
- **React Router** - Client-side routing
- **Zustand** - State management
- **AWS SDK v3** - AWS service clients
- **Lucide React** - Icons
- **React Hot Toast** - Toast notifications

## Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## License

MIT
