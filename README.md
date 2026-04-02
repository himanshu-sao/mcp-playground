# MCP Playground

A modern desktop application for chatting with locally-running Ollama models and managing an MCP (Model-Control-Proxy) server. Built with Tauri + React/TypeScript.

## Features

- **Chat Interface**: Stream token-by-token responses from Ollama models
- **Model Selector**: Easily switch between installed models
- **Generation Options**: Configure temperature and top-p sampling
- **System Prompt**: Customize assistant behavior with custom system prompts
- **Conversation Persistence**: Save and load chat histories as JSON files
- **MCP Server Manager**: Install, start, stop, and monitor MCP server
- **Environment Variable Support**: Pass environment variables to MCP at runtime
- **Theme Support**: Light/Dark theme following OS preference
- **Auto-Update Check**: Notifies when new versions are available
- **Cross-Platform**: Runs on Windows, macOS, and Linux

## Prerequisites

Before running the application, ensure you have the following installed:

- **Node.js** >= 18.0.0
- **Rust** toolchain (latest stable)
- **Cargo** (comes with Rust)
- **Tauri CLI** v2.0.0

### Installing Rust

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

### Installing Tauri CLI

```bash
npm install -g @tauri-apps/cli@2.0.0
```

## Quick Start

### 1. Start Ollama

The application requires Ollama to be running locally:

```bash
ollama serve
```

This starts the Ollama API server at `http://127.0.0.1:11434`.

### 2. Launch the Development Server

```bash
cd mcp-playground
npm install
npm run tauri dev
```

### 3. Build for Production

```bash
npm run tauri build
```

The built application will be in `src-tauri/target/release/bundle/`.

## Using the Application

### Chat Window

- Type your message in the input box at the bottom
- Press **Enter** to send, **Shift+Enter** for a new line
- Responses stream token-by-token in real-time
- Messages are timestamped and displayed with user/assistant avatars

### Model Selector

- Click the dropdown to see all installed Ollama models
- Use the **Refresh** button to reload the model list
- The selected model is persisted between app launches

### Generation Options

- **Temperature** (0-2, default 0.7): Controls randomness
  - Lower = more focused/deterministic
  - Higher = more creative/random
- **Top-P** (0-1, default 1.0): Nucleus sampling threshold
  - Set to 1.0 to disable

### System Prompt

- Enter a custom system prompt at the top of the sidebar
- This is sent as the first message with each request
- Leave empty to use the default model behavior

### Saving/Loading Conversations

- Click **Save** to export the current chat as JSON
- Click **Load** to import a previously saved conversation

## MCP Server Manager

The MCP Server Manager allows you to work with the Ollama MCP server.

### Installing MCP

1. Click **Install MCP** in the MCP Server Manager section
2. The application will:
   - Clone the MCP repository
   - Build the binary with Cargo
   - Install it to the application directory

### Starting MCP

1. Ensure any required environment variables are set (see below)
2. Click **Start MCP**
3. The status will change to "Running on http://localhost:8080 (PID ...)"

### Stopping MCP

Click **Stop MCP** to gracefully terminate the server.

### Viewing Logs

Click the **eye icon** to open the log viewer modal, showing the last 500 lines of the MCP log.

## Environment Variables

MCP may require environment variables like API keys.

### Option 1: System Environment Variables

Set them in your shell before starting the app:

```bash
export MCP_API_KEY=your_api_key_here
export MCP_SECRET=your_secret_here
./mcp-playground
```

### Option 2: Runtime Environment Variables (Settings)

1. Open **Settings** (gear icon in the app bar)
2. Scroll to "Environment Variables (Runtime Only)"
3. Add key/value pairs
4. These are only used for the current session and not saved to disk

### Required Environment Variables

If MCP requires `MCP_API_KEY`, you'll see a warning if you try to start without it.

## Theme

The application follows your OS theme by default:

- **System** (default): Follows OS preference
- **Light**: Always light mode
- **Dark**: Always dark mode

Change this in Settings.

## Auto-Update Check

On startup, the application checks GitHub for new releases:

1. Checks `https://api.github.com/repos/<YOUR_GITHUB_USER>/mcp-playground/releases/latest`
2. If a newer version is available, shows a notification in Settings
3. Click the download link to get the new version

To enable this feature, replace `<YOUR_GITHUB_USER>` in `src/hooks/useOllama.ts` with your GitHub username.

## Running Tests

```bash
npm test
```

This runs the Jest unit tests, including the payload conversion test that verifies the Ollama request format.

## Project Structure

```
mcp-playground/
├── src/                      # React frontend source
│   ├── components/           # React components
│   │   ├── Chat.tsx          # Chat window
│   │   ├── ModelSelector.tsx # Model dropdown
│   │   ├── GenerationOptions.tsx # Temperature/Top-P sliders
│   │   ├── SystemPrompt.tsx # System prompt editor
│   │   ├── McpManager.tsx   # MCP server manager
│   │   ├── Settings.tsx      # Settings dialog
│   │   ├── LogViewer.tsx     # Log viewer modal
│   │   ├── ErrorModal.tsx    # Error dialogs
│   │   └── ConversationActions.tsx # Save/Load buttons
│   ├── hooks/                # Custom React hooks
│   │   └── useOllama.ts      # Ollama API and MCP hooks
│   ├── utils/                # Utility functions
│   │   ├── helpers.ts        # Helper functions
│   │   └── theme.ts          # Theme configuration
│   ├── types.ts              # TypeScript type definitions
│   ├── App.tsx               # Main application component
│   ├── main.tsx              # Entry point
│   └── __tests__/            # Test files
│       └── payload.test.ts   # Unit tests
├── src-tauri/                # Tauri backend source
│   ├── src/
│   │   ├── lib.rs            # Tauri commands
│   │   └── main.rs           # Main entry point
│   ├── Cargo.toml            # Rust dependencies
│   ├── tauri.conf.json       # Tauri configuration
│   └── build.rs              # Build script
├── package.json              # Node dependencies
├── tsconfig.json             # TypeScript configuration
├── vite.config.ts            # Vite configuration
├── jest.config.js            # Jest configuration
└── README.md                 # This file
```

## Troubleshooting

### "Cannot connect to Ollama"

1. Ensure Ollama is running: `ollama serve`
2. Check that Ollama is accessible at `http://127.0.0.1:11434`
3. Try refreshing the model list

### "Model not found"

The selected model is not installed. Pull it with:

```bash
ollama pull <model_name>
```

### MCP installation fails

- Ensure Rust and Cargo are installed: `rustc --version && cargo --version`
- For Go build fallback, ensure Go is installed: `go version`

### MCP crashes

1. Check the logs via the **View Log** button
2. Ensure required environment variables are set
3. Check that port 8080 is not in use

## Development

### Running Linter

```bash
npm run lint
```

### TypeScript Check

```bash
npx tsc --noEmit
```

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `npm test`
5. Run linter: `npm run lint`
6. Submit a pull request

## Version Bumping

To bump the version:

1. Update `version` in `package.json`
2. Update `version` in `src-tauri/Cargo.toml`
3. Update `version` in `src-tauri/tauri.conf.json`
4. Update `APP_VERSION` in `src-tauri/src/lib.rs`

## CI/CD

The GitHub Actions workflow (`.github/workflows/ci.yml`) builds the application for:

- Windows (x86_64-pc-windows-msvc)
- macOS (x86_64-apple-darwin, aarch64-apple-darwin)
- Linux (x86_64-unknown-linux-gnu)

Artifacts are uploaded to the workflow run.
