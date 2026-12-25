# CodeLens

CodeLens is a web application that helps you understand a GitHub repository by asking questions about its code in a chat interface. It reads supported files from a repository, organizes their contents for search, and gives an AI model relevant code when you ask a question.

For example, you might ask *Where is the main page rendered?* or *How does the app save a conversation?* CodeLens is designed to answer using the indexed files and return the file paths used as sources.

## What you can do

- Sign in and connect a GitHub account.
- Browse repositories available through the connected account.
- Import a repository and track its processing status.
- Ask questions about an indexed repository in a chat.
- View saved conversations and the source file paths returned with answers.

## How it works

1. **Select a repository.** The client requests the repository list from the Express API.
2. **Queue the import.** The API creates a repository record in MongoDB and adds a job to a BullMQ queue backed by Redis.
3. **Prepare the code.** A separate Node.js worker calls the Python service. The service clones the repository, reads supported files and splits their text into smaller pieces.
4. **Build a searchable index.** An Ollama embedding model turns each piece into a list of numbers representing its content. Chroma stores these numbers alongside the text and file information.
5. **Ask a question.** The Python service searches the index for pieces similar to the question. It sends the retrieved text to an Ollama chat model with instructions to answer from that context.
6. **Save the result.** The API stores the question, answer and source paths in the conversation record.

This approach is called retrieval-augmented generation, or RAG. Retrieval finds relevant text first. Generation uses that text to produce a readable answer. The current implementation retrieves up to five pieces per question. Answers can be incomplete if the relevant code was not indexed or retrieved.

## Project structure

```text
CodeLens/
├── client/                 # React and Vite web interface
│   └── src/
│       ├── components/     # Shared interface components
│       ├── context/        # Shared application state
│       ├── page/           # Home, login, repository and chat pages
│       └── services/       # Client service integrations
├── server/                 # Express API and background worker
│   ├── index.js            # API entry point
│   ├── worker.js           # Worker entry point
│   └── src/
│       ├── config/         # Service configuration
│       ├── controllers/    # Request handling
│       ├── models/         # MongoDB models
│       ├── queues/         # BullMQ queue definitions
│       ├── routes/         # API routes
│       └── worker/         # Repository processing worker
└── ai/                     # Python FastAPI service
    ├── main.py             # FastAPI entry point
    ├── routers/            # HTTP endpoints
    ├── controllers/        # Question handling
    ├── services/           # Indexing and answer generation
    └── utils/              # Model and retrieval setup
```

## Technology stack

| Part | Tools | Purpose |
| --- | --- | --- |
| Client | React, Vite, Tailwind CSS | Browser interface and styling |
| API | Node.js, Express | Handles requests and coordinates services |
| Database | MongoDB, Mongoose | Stores users, repositories and conversations |
| Background jobs | Redis, BullMQ | Runs imports outside the main request |
| AI service | Python, FastAPI, LangChain | Indexes code and generates answers |
| Search | Chroma, Ollama embeddings | Finds text related to a question |
| Chat model | Ollama | Produces answers from retrieved context |
| Integrations | Firebase, GitHub, Cloudinary | Sign-in, repository access and media integration |

## Run locally

### 1. Install prerequisites

Install Git, Node.js with npm, Python with pip, and Ollama. You also need MongoDB and Redis, either locally or through hosted services. Use a Node.js version supported by the Vite version in `client/package.json`.

For sign-in and GitHub integration, configure the corresponding Firebase and GitHub applications. The server also expects Cloudinary and email configuration values at startup.

### 2. Install dependencies

Run these commands from the repository root in PowerShell.

```powershell
Set-Location client
npm ci
Set-Location ../server
npm ci
Set-Location ../ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Set-Location ..
```

### 3. Configure environment variables

Create `client/.env.development` for the client and `server/.env` for the server. Use your own values in place of the placeholders below. Keep real credentials out of Git and do not include them in screenshots or issues.

Client example

```dotenv
VITE_BACKEND_URL=http://localhost:5001
VITE_GITHUB_CLIENT_ID=your_github_client_id
VITE_FIREBASE_API_KEY=your_firebase_api_key
```

The current client also contains Firebase project settings in `client/src/services/firebaseAuth.js`. To use your own Firebase project, update those settings to match your project and enable the sign-in providers you intend to use.

Server example

```dotenv
PORT=5001
FRONTEND_URL=http://localhost:5173
AI_API=http://localhost:8000
MONGODB_URI=your_mongodb_connection_string
REDIS_URL=your_redis_connection_string
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
JWT_SECRET=your_session_secret
ENCRYPTION_SECRET_KEY=your_encryption_key
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_CLIENT_EMAIL=your_firebase_service_account_email
FIREBASE_PRIVATE_KEY="your_firebase_private_key"
CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_SECRET_KEY=your_cloudinary_api_secret
GOOGLE_USER=your_email_address
GOOGLE_APP_PASSWORD=your_email_app_password
```

Use the URLs and credentials for your own services. The server checks that the listed configuration values are present. Configure the GitHub OAuth callback to match the callback used by the application and your local server address.

### 4. Prepare the local AI models

The Python configuration currently points to Ollama at `http://localhost:11434` and uses these models.

```powershell
ollama pull qwen3-embedding:0.6b
ollama pull qwen2.5-coder:7b
```

Start Ollama if it is not already running. Model downloads and inference require disk space and memory. The 7B chat model may take time to answer on a machine without a capable GPU.

### 5. Start the services

Make sure MongoDB and Redis are running. Open separate terminals from the repository root for each process.

**Python AI service**

```powershell
Set-Location ai
.\.venv\Scripts\Activate.ps1
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Express API**

```powershell
Set-Location server
npm run dev
```

**Repository worker**

```powershell
Set-Location server
npm run worker
```

**Web client**

```powershell
Set-Location client
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`. The AI service exposes a health endpoint at `http://localhost:8000/health`.

## Using CodeLens

1. Open the web interface and sign in.
2. Connect GitHub if it is not already connected.
3. Browse the repository list and select a repository to import.
4. Wait for processing to finish. The worker needs the AI service and Ollama to be available.
5. Open the completed repository and ask a question. Review the returned source paths to find the relevant files.

Example questions include *What happens when the user opens the dashboard?*, *Which file defines the database model?* and *How are chat messages saved?*

## Supported files and indexing limits

The current importer reads `.js`, `.jsx`, `.ts`, `.tsx`, `.py`, `.java`, `.html`, `.css`, `.md`, `.mdx` and `.json` files. It skips files larger than 1 MiB, files it cannot decode as UTF-8, and files inside several generated or dependency directories such as `node_modules`, `.git`, `dist`, `build` and `.venv`.

The importer uses a shallow Git clone of the default branch. It splits text into chunks of up to 2,000 characters with a 200-character overlap. The overlap helps preserve context near a boundary. Changes made to GitHub after an import are not automatically reflected by this indexing flow.

## API overview

The Express API groups routes under `/api/auth`, `/api/git` and `/api/chat`. Common application routes include

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/authenticate` | Authenticate using a Firebase token |
| GET | `/api/auth/me` | Get the current account information |
| GET | `/api/git/repositories` | List repositories from GitHub |
| POST | `/api/git/clone` | Queue a repository import |
| GET | `/api/git/my-repos` | List imported repositories |
| GET | `/api/chat/c/:repoId` | Get or create a repository conversation |
| GET | `/api/chat/chats` | List conversations |
| POST | `/api/chat/ask-question` | Ask a question with `query` and `repoId` |

The Python service provides `POST /ai/repository/load` for ingestion and `POST /ai/rag/question` for retrieval and answer generation. The worker and API call these endpoints as part of the normal application flow.

## Troubleshooting

- **The API stops at startup.** Check `server/.env` for missing values and confirm MongoDB and Redis are reachable.
- **The client cannot reach the API.** Check `VITE_BACKEND_URL` and make sure `FRONTEND_URL` matches the browser address. Restart Vite after changing environment variables.
- **An import stays queued.** Confirm the worker is running and connected to the same Redis instance as the API.
- **An import fails.** Check worker and Python logs. Confirm Git can access the repository and Ollama is running with the embedding model installed. The current clone flow may not be able to access private repositories without additional Git credentials.
- **Answers have little context.** Check that indexing completed and that the relevant files use a supported extension. Try a question naming a file or component.
- **The AI service cannot find a model.** Check `ollama list` and the model names in `ai/utils/ai_resources.py`.

## Development commands

From `client/`, use `npm run dev` for local development, `npm run build` for a production build, `npm run preview` to preview that build, and `npm run lint` to run the configured linter.

From `server/`, use `npm run dev` for the API and `npm run worker` for the worker during development. The non-watching equivalents are `npm start` and `npm run startworker`.

## Contributing

If you find a bug or have an improvement, open an issue describing the behavior and steps to reproduce it. For code changes, create a branch, make the change, verify the affected service locally and open a pull request explaining what changed.

## License

No repository-wide license is specified in this README. Add a `LICENSE` file and update this section if you want to publish the project under a particular license.
