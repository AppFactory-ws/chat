# OpenAI API Setup Guide

## API Key Configuration

You only need **ONE OpenAI API key** for all three AI agents. The same key will be used for:
- Human Resources AI
- Software Support AI
- Scheduling & Payroll AI

## Where to Put Your API Key

You have two options:

### Option 1: Environment Variable (Recommended for Production)

1. Create a `.env` file in the root directory of the project
2. Add your OpenAI API key:
   ```
   VITE_OPENAI_API_KEY=sk-your-actual-api-key-here
   ```
3. Restart your development server

**Note:** The `.env` file is already in `.gitignore` so it won't be committed to version control.

### Option 2: Browser LocalStorage (For Development/Testing)

The API key can also be stored in browser localStorage. You can set it programmatically:

```javascript
localStorage.setItem('openai_api_key', 'sk-your-actual-api-key-here');
```

Or we can add a UI component to set it if you prefer.

## Getting Your OpenAI API Key

1. Go to https://platform.openai.com/
2. Sign up or log in
3. Navigate to API Keys section: https://platform.openai.com/api-keys
4. Click "Create new secret key"
5. Copy the key (it starts with `sk-`)
6. Add it to your `.env` file or localStorage

## File Structure

The AI agent integration consists of:

- **`src/lib/config/aiAgents.js`** - Agent configurations and system prompts
- **`src/lib/services/openai.js`** - OpenAI API communication
- **`src/lib/services/aiAgentService.js`** - AI agent message processing
- **`.env`** - Your API key (create this file)

## Agent Prompts

Each agent has a specific system prompt defined in `src/lib/config/aiAgents.js`:

1. **Human Resources AI** - Answers HR questions for University of Michigan Hospital
2. **Software Support AI** - Provides software and IT support
3. **Scheduling & Payroll AI** - Helps with scheduling and payroll questions

You can modify these prompts in `src/lib/config/aiAgents.js` if needed.

## Testing

Once you've added your API key:
1. Start a conversation with any AI agent from the dropdown
2. Send a message
3. The AI agent should respond using OpenAI's API

## Troubleshooting

- **"AI Agent is not configured"** - Your API key is missing or invalid
- **API errors** - Check your API key and ensure you have credits in your OpenAI account
- **Rate limits** - OpenAI has rate limits; if you hit them, wait a moment and try again


