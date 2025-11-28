<script>
	import { deletedMessages, contacts, currentUserId, restoreMessage, permanentlyDeleteMessage, getGroupConversation, isGroupConversation, showDeletedMessages } from '$lib/stores/chatStore';
	import { onMount } from 'svelte';
	
	let selectedMessages = new Set();
	
	function formatTime(date) {
		if (!date) return '';
		const hours = date.getHours();
		const minutes = date.getMinutes();
		const ampm = hours >= 12 ? 'PM' : 'AM';
		const displayHours = hours % 12 || 12;
		const displayMinutes = minutes.toString().padStart(2, '0');
		return `${displayHours}:${displayMinutes} ${ampm}`;
	}
	
	function formatDate(date) {
		if (!date) return '';
		return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}
	
	function getDaysUntilPermanentDeletion(deletedAt) {
		const thirtyDaysFromDeletion = new Date(deletedAt);
		thirtyDaysFromDeletion.setDate(thirtyDaysFromDeletion.getDate() + 30);
		const now = new Date();
		const diff = thirtyDaysFromDeletion - now;
		const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
		return days > 0 ? days : 0;
	}
	
	function getSenderName(senderId) {
		const contact = $contacts.find(c => c.id === senderId);
		return contact ? contact.name : 'Unknown';
	}
	
	function getConversationName(conversationKey) {
		if (isGroupConversation(conversationKey)) {
			const group = getGroupConversation(conversationKey);
			return group ? group.name : 'Group Chat';
		} else {
			// For direct messages, find the other participant
			const participants = conversationKey.split('-');
			const otherId = participants.find(id => id !== $currentUserId);
			if (otherId) {
				const contact = $contacts.find(c => c.id === otherId);
				return contact ? contact.name : 'Unknown';
			}
			return 'Unknown';
		}
	}
	
	function toggleSelect(messageId) {
		if (selectedMessages.has(messageId)) {
			selectedMessages.delete(messageId);
		} else {
			selectedMessages.add(messageId);
		}
		selectedMessages = new Set(selectedMessages); // Trigger reactivity
	}
	
	function restoreSelected() {
		selectedMessages.forEach(id => {
			restoreMessage(id);
		});
		selectedMessages.clear();
		selectedMessages = new Set();
	}
	
	function deleteSelected() {
		if (confirm(`Permanently delete ${selectedMessages.size} message(s)? This cannot be undone.`)) {
			selectedMessages.forEach(id => {
				permanentlyDeleteMessage(id);
			});
			selectedMessages.clear();
			selectedMessages = new Set();
		}
	}
	
	function handleRestore(messageId) {
		restoreMessage(messageId);
	}
	
	function handlePermanentDelete(messageId) {
		if (confirm('Permanently delete this message? This cannot be undone.')) {
			permanentlyDeleteMessage(messageId);
		}
	}
	
	$: deletedMessagesList = Object.entries($deletedMessages)
		.map(([id, data]) => ({ id, ...data }))
		.sort((a, b) => b.deletedAt - a.deletedAt);
</script>

<div class="deleted-messages-view">
	<header class="header">
		<div class="header-top">
			<div>
				<h1>Deleted Messages</h1>
				<p class="subtitle">Messages are kept for 30 days before permanent deletion</p>
			</div>
			<button class="back-button" on:click={() => showDeletedMessages.set(false)} title="Back">
				<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M15 18l-6-6 6-6"/>
				</svg>
			</button>
		</div>
		{#if selectedMessages.size > 0}
			<div class="bulk-actions">
				<button class="action-button restore-button" on:click={restoreSelected}>
					Restore ({selectedMessages.size})
				</button>
				<button class="action-button delete-button" on:click={deleteSelected}>
					Delete ({selectedMessages.size})
				</button>
			</div>
		{/if}
	</header>
	
	<div class="messages-list">
		{#if deletedMessagesList.length === 0}
			<div class="empty-state">
				<p>No deleted messages</p>
			</div>
		{:else}
			{#each deletedMessagesList as item (item.id)}
				<div class="deleted-message-item">
					<input
						type="checkbox"
						checked={selectedMessages.has(item.id)}
						on:change={() => toggleSelect(item.id)}
						class="select-checkbox"
					/>
					<div class="message-content">
						<div class="message-header">
							<span class="sender-name">{getSenderName(item.message.senderId)}</span>
							<span class="conversation-name">{getConversationName(item.conversationKey)}</span>
						</div>
						<div class="message-text">
							{#if item.message.image}
								<span class="image-indicator">📷 </span>
							{/if}
							{item.message.text || (item.message.image ? 'Photo' : 'Message')}
						</div>
						<div class="message-footer">
							<span class="deleted-time">Deleted {formatDate(item.deletedAt)} at {formatTime(item.deletedAt)}</span>
							<span class="days-remaining">
								{getDaysUntilPermanentDeletion(item.deletedAt)} days until permanent deletion
							</span>
						</div>
					</div>
					<div class="message-actions">
						<button class="action-button restore-button" on:click={() => handleRestore(item.id)} title="Restore">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M3 21a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 16M21 21v-5h-5"/>
							</svg>
						</button>
						<button class="action-button delete-button" on:click={() => handlePermanentDelete(item.id)} title="Delete Permanently">
							<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
								<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
							</svg>
						</button>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<style>
	.deleted-messages-view {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: var(--background);
	}
	
	.header {
		padding: 1.5rem;
		border-bottom: 1px solid var(--border-color);
		background-color: var(--background);
		position: sticky;
		top: 0;
		z-index: 10;
	}
	
	.header-top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: 1rem;
	}
	
	.header h1 {
		font-size: 1.75rem;
		font-weight: 700;
		margin: 0 0 0.5rem 0;
	}
	
	.subtitle {
		font-size: 0.875rem;
		color: var(--text-secondary);
		margin: 0;
	}
	
	.back-button {
		background: none;
		border: none;
		cursor: pointer;
		padding: 0.5rem;
		color: var(--primary-color);
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 8px;
		transition: all 0.2s;
		flex-shrink: 0;
	}
	
	.back-button:hover {
		background-color: var(--secondary-background);
	}
	
	.bulk-actions {
		display: flex;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	
	.messages-list {
		flex: 1;
		overflow-y: auto;
		padding: 1rem;
	}
	
	.empty-state {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: var(--text-secondary);
	}
	
	.deleted-message-item {
		display: flex;
		align-items: flex-start;
		gap: 1rem;
		padding: 1rem;
		border-bottom: 1px solid var(--border-color);
		background-color: var(--background);
		transition: background-color 0.2s;
	}
	
	.deleted-message-item:hover {
		background-color: var(--secondary-background);
	}
	
	.select-checkbox {
		margin-top: 0.25rem;
		cursor: pointer;
	}
	
	.message-content {
		flex: 1;
		min-width: 0;
	}
	
	.message-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.5rem;
		gap: 1rem;
	}
	
	.sender-name {
		font-weight: 600;
		font-size: 1rem;
		color: var(--text-primary);
	}
	
	.conversation-name {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-style: italic;
	}
	
	.message-text {
		font-size: 0.9375rem;
		color: var(--text-primary);
		margin-bottom: 0.5rem;
		word-wrap: break-word;
	}
	
	.image-indicator {
		margin-right: 0.25rem;
	}
	
	.message-footer {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	
	.days-remaining {
		color: #FF9500;
		font-weight: 500;
	}
	
	.message-actions {
		display: flex;
		gap: 0.5rem;
		flex-shrink: 0;
	}
	
	.action-button {
		padding: 0.5rem;
		border: none;
		border-radius: 8px;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: all 0.2s;
		background: none;
	}
	
	.restore-button {
		color: var(--primary-color);
	}
	
	.restore-button:hover {
		background-color: rgba(0, 122, 255, 0.1);
	}
	
	.delete-button {
		color: #FF3B30;
	}
	
	.delete-button:hover {
		background-color: rgba(255, 59, 48, 0.1);
	}
	
	.bulk-actions .action-button {
		padding: 0.75rem 1.5rem;
		font-size: 0.9375rem;
		font-weight: 600;
		border-radius: 10px;
	}
	
	.bulk-actions .restore-button {
		background-color: var(--primary-color);
		color: white;
	}
	
	.bulk-actions .restore-button:hover {
		opacity: 0.9;
	}
	
	.bulk-actions .delete-button {
		background-color: #FF3B30;
		color: white;
	}
	
	.bulk-actions .delete-button:hover {
		opacity: 0.9;
	}
</style>

