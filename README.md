# Svetlite Chat

A modern, iPhone Messages-style chat interface built with SvelteKit for business communication (e.g., nurses and doctors messaging).

## Features

- 📱 **iPhone Messages-style UI** - Beautiful, familiar interface
- 💬 **Real-time messaging** - Send and receive messages instantly
- ✅ **Message status indicators** - See when messages are sending, sent, delivered, or read
- ⌨️ **Typing indicators** - Know when someone is typing
- 🔍 **Search functionality** - Quickly find conversations
- 👥 **Contact list** - View all your contacts with online status
- 📅 **Timestamps** - See when messages were sent
- 🎨 **Modern design** - Clean, professional interface perfect for business use

## Getting Started

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build

```bash
npm run build
```

### Preview

```bash
npm run preview
```

## Project Structure

```
src/
├── lib/
│   ├── components/
│   │   ├── ChatInterface.svelte      # Main chat interface container
│   │   ├── ConversationsList.svelte  # List of conversations
│   │   ├── ChatView.svelte           # Individual chat view
│   │   ├── MessageBubble.svelte      # Message bubble component
│   │   ├── MessageInput.svelte       # Message input field
│   │   └── TypingIndicator.svelte   # Typing indicator component
│   └── stores/
│       └── chatStore.js              # State management for chat
├── routes/
│   ├── +layout.svelte
│   └── +page.svelte
└── app.css                           # Global styles
```

## Features in Detail

### Message Status
- **Sending** (⏱) - Message is being sent
- **Sent** (✓) - Message has been sent
- **Delivered** (✓✓) - Message has been delivered
- **Read** (✓✓ blue) - Message has been read

### Typing Indicators
When someone is typing, you'll see an animated typing indicator with their name.

### Search
Use the search bar in the conversations list to quickly find specific contacts.

## Customization

The app uses CSS variables for easy theming. You can customize colors in `src/app.css`:

```css
:root {
  --primary-color: #007AFF;
  --sent-message-bg: #007AFF;
  --received-message-bg: #E5E5EA;
  /* ... */
}
```

## Integration with Backend

The current implementation uses mock data. To connect to a real backend:

1. Update `src/lib/stores/chatStore.js` to connect to your WebSocket or API
2. Replace the mock data functions with real API calls
3. Implement authentication as needed

## Technologies Used

- **SvelteKit** - Framework
- **Svelte** - UI framework
- **Vite** - Build tool

## License

MIT

