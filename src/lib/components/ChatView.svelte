<script>
	import { activeConversationId, contacts, messages, sendMessage, typingUsers, currentUserId, getConversationKey, getConversationMessages, activeConversationType, isGroupConversation, getGroupConversation, replyingToMessage, readReceiptsEnabled, markMessagesAsRead } from '$lib/stores/chatStore';
	
	let isSending = false;
	import MessageBubble from './MessageBubble.svelte';
	import MessageInput from './MessageInput.svelte';
	import TypingIndicator from './TypingIndicator.svelte';
	import { onMount, onDestroy } from 'svelte';
	
	let messagesContainer;
	let activeContact = null;
	let activeGroup = null;
	let conversationMessages = [];
	let conversationKey = null;
	
	$: {
		if ($activeConversationId && $currentUserId) {
			if (isGroupConversation($activeConversationId)) {
				activeGroup = getGroupConversation($activeConversationId);
				conversationKey = $activeConversationId;
				activeContact = null;
			} else {
				activeContact = $contacts.find(c => c.id === $activeConversationId);
				conversationKey = getConversationKey($currentUserId, $activeConversationId);
				activeGroup = null;
			}
		} else {
			activeContact = null;
			activeGroup = null;
			conversationKey = null;
		}
	}
	
	// Use a more stable approach to prevent reactive duplicates
	let lastMessageIds = new Set();
	let lastUpdateTime = 0;
	
	$: {
		// Update messages when store changes - make it reactive to messages store
		if ($activeConversationId && $currentUserId && conversationKey) {
			// Access messages store to make it reactive
			const msgs = $messages[conversationKey] || [];
			
			// Filter out duplicates by ID - use a Map to ensure uniqueness
			const messageMap = new Map();
			msgs.forEach(msg => {
				if (!messageMap.has(msg.id)) {
					messageMap.set(msg.id, msg);
				}
			});
			
			const uniqueMessages = Array.from(messageMap.values());
			
			// Additional check: if we've seen these exact message IDs before, don't update
			const currentIds = new Set(uniqueMessages.map(m => m.id));
			const idsChanged = currentIds.size !== lastMessageIds.size || 
				!Array.from(currentIds).every(id => lastMessageIds.has(id));
			
			// Also check timing to prevent rapid updates
			const now = Date.now();
			const timeSinceLastUpdate = now - lastUpdateTime;
			
			if (idsChanged && timeSinceLastUpdate > 50) { // Only update if IDs changed and at least 50ms passed
				lastMessageIds = currentIds;
				lastUpdateTime = now;
				conversationMessages = uniqueMessages;
			}
		} else {
			conversationMessages = [];
			lastMessageIds = new Set();
			lastUpdateTime = 0;
		}
	}
	
	// Scroll to bottom when new messages arrive (only on client)
	$: {
		if (typeof window !== 'undefined' && messagesContainer && conversationMessages.length > 0) {
			setTimeout(() => {
				if (messagesContainer) {
					messagesContainer.scrollTop = messagesContainer.scrollHeight;
				}
			}, 100);
		}
	}
	
	// Mark messages as read when conversation is viewed
	let readTimeoutId = null;
	$: if (conversationKey && $currentUserId) {
		// Clear any existing timeout
		if (readTimeoutId) {
			clearTimeout(readTimeoutId);
			readTimeoutId = null;
		}
		
		// Mark messages as read when viewing conversation (after a short delay)
		if (typeof window !== 'undefined') {
			readTimeoutId = setTimeout(() => {
				markMessagesAsRead(conversationKey, $currentUserId);
				readTimeoutId = null;
			}, 1000);
		}
	}
	
	// Cleanup on destroy
	onDestroy(() => {
		if (readTimeoutId) {
			clearTimeout(readTimeoutId);
		}
	});
	
	let lastSentContent = null;
	let lastSentTime = 0;
	
	function handleSendMessage(event) {
		if (isSending) return; // Prevent duplicate sends
		
		const { text, image } = event.detail;
		if (!$activeConversationId || (!text?.trim() && !image)) return;
		
		// Get replyTo message ID if replying
		const replyToId = $replyingToMessage?.messageId || null;
		
		// Create content-based hash (without timestamp)
		const contentKey = `${$activeConversationId}-${text || ''}-${image ? 'img' : ''}`;
		const now = Date.now();
		
		// Prevent sending the exact same content twice in quick succession (within 1 second)
		if (lastSentContent === contentKey && (now - lastSentTime) < 1000) {
			return;
		}
		
		lastSentContent = contentKey;
		lastSentTime = now;
		isSending = true;
		
		// Send the message directly (no requestAnimationFrame to avoid timing issues)
		if ($activeConversationType === 'group' && conversationKey) {
			sendMessage(null, text, null, image, conversationKey, replyToId);
		} else if ($activeConversationId) {
			sendMessage($activeConversationId, text, null, image, null, replyToId);
		}
		
		// Clear reply state after sending
		replyingToMessage.set(null);
		
		// Reset sending flag after a delay
		setTimeout(() => {
			isSending = false;
		}, 1000);
	}
	
	function goBack() {
		activeConversationId.set(null);
	}
</script>

{#if activeContact || activeGroup}
	<div class="chat-view">
		<header class="chat-header">
			<button class="back-button" on:click={goBack}>
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M15 18l-6-6 6-6"/>
				</svg>
			</button>
			<div class="avatar-container">
				<div class="avatar">
					{#if activeGroup}
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
						</svg>
					{:else if activeContact}
						{#if activeContact.profilePicture}
							<img src={activeContact.profilePicture} alt={activeContact.name} />
						{:else}
							{activeContact.name.charAt(0).toUpperCase()}
						{/if}
					{/if}
				</div>
				{#if activeContact && activeContact.isOnline}
					<div class="online-indicator"></div>
				{/if}
			</div>
			<div class="header-info">
				<div class="header-name-section">
					<h2>{activeGroup ? activeGroup.name : activeContact.name}</h2>
					{#if activeContact && activeContact.title}
						<span class="header-title">{activeContact.title}</span>
					{/if}
				</div>
				<span class="status">
					{#if activeGroup}
						<div class="group-participants">
							<span class="participant-count">{activeGroup.participants.length} participants</span>
							<span class="participant-names">
								{activeGroup.participants
									.map(id => {
										const contact = $contacts.find(c => c.id === id);
										return contact ? contact.name : id;
									})
									.join(', ')}
							</span>
						</div>
					{:else if activeContact}
						{#if activeContact.isOnline}
							Online
						{:else}
							Offline
						{/if}
					{/if}
				</span>
			</div>
			<div class="header-actions">
				<button 
					class="read-receipts-toggle" 
					class:enabled={conversationKey && ($readReceiptsEnabled[conversationKey] || false)}
					on:click={() => {
						if (!conversationKey) return;
						readReceiptsEnabled.update(receipts => {
							const updated = { ...receipts };
							updated[conversationKey] = !(updated[conversationKey] || false);
							return updated;
						});
					}}
					title={conversationKey && $readReceiptsEnabled[conversationKey] ? 'Disable read receipts' : 'Enable read receipts'}
				>
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
						<circle cx="12" cy="12" r="3"/>
					</svg>
				</button>
			</div>
			<div class="header-actions">
				<button 
					class="read-receipts-toggle" 
					class:enabled={conversationKey && ($readReceiptsEnabled[conversationKey] || false)}
					on:click={() => {
						if (!conversationKey) return;
						readReceiptsEnabled.update(receipts => {
							const updated = { ...receipts };
							updated[conversationKey] = !(updated[conversationKey] || false);
							return updated;
						});
					}}
					title={conversationKey && $readReceiptsEnabled[conversationKey] ? 'Disable read receipts' : 'Enable read receipts'}
				>
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
						<circle cx="12" cy="12" r="3"/>
					</svg>
				</button>
			</div>
		</header>
		
		<div class="messages-container" bind:this={messagesContainer}>
			<div class="messages">
				{#each conversationMessages as message (message.id)}
					<MessageBubble 
						{message} 
						{conversationKey} 
						originalMessage={message.replyTo ? conversationMessages.find(m => m.id === message.replyTo) : null}
					/>
				{/each}
				<TypingIndicator conversationId={conversationKey} />
			</div>
		</div>
		
		<MessageInput on:send={handleSendMessage} />
	</div>
{/if}

<style>
	.chat-view {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: var(--background);
	}
	
	.chat-header {
		display: flex;
		align-items: center;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--border-color);
		background-color: var(--background);
		position: sticky;
		top: 0;
		z-index: 10;
	}
	
	.back-button {
		background: none;
		border: none;
		cursor: pointer;
		padding: 0.5rem;
		margin-right: 0.5rem;
		color: var(--primary-color);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	
	.back-button:hover {
		opacity: 0.7;
	}
	
	.chat-header .avatar-container {
		position: relative;
		margin-right: 0.75rem;
	}
	
	.chat-header .avatar {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: linear-gradient(135deg, var(--primary-color), #5AC8FA);
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		font-weight: 600;
		font-size: 1rem;
		overflow: hidden;
	}
	
	.chat-header .avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	
	.chat-header .online-indicator {
		position: absolute;
		bottom: 0;
		right: 0;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background-color: var(--online-indicator);
		border: 2px solid var(--background);
	}
	
	.header-info {
		flex: 1;
	}
	
	.header-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	
	.read-receipts-toggle {
		background: none;
		border: none;
		cursor: pointer;
		padding: 0.5rem;
		color: var(--text-secondary);
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 8px;
		transition: all 0.2s;
		opacity: 0.6;
	}
	
	.read-receipts-toggle.enabled {
		color: var(--primary-color);
		opacity: 1;
	}
	
	.read-receipts-toggle:hover {
		background-color: var(--secondary-background);
		opacity: 1;
	}
	
	.header-name-section {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	
	.header-info h2 {
		font-size: 1rem;
		font-weight: 600;
		margin: 0;
	}
	
	.header-title {
		font-size: 0.75rem;
		color: var(--text-secondary);
		opacity: 0.8;
	}
	
	.status {
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	
	.group-participants {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	
	.participant-count {
		font-weight: 500;
	}
	
	.participant-names {
		font-size: 0.75rem;
		opacity: 0.8;
		max-width: 300px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	
	.messages-container {
		flex: 1;
		overflow-y: auto;
		overflow-x: hidden;
		padding: 1rem;
		background-color: var(--background);
	}
	
	.messages {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 100%;
		justify-content: flex-end;
	}
</style>

