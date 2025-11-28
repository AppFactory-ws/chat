<script>
	import { currentUserId, MessageStatus, deleteMessage, toggleReaction, editMessage, ReactionTypes, replyingToMessage, contacts, readReceiptsEnabled } from '$lib/stores/chatStore';
	import { createEventDispatcher } from 'svelte';
	import { tick } from 'svelte';
	import ReactionPicker from './ReactionPicker.svelte';
	
	export let message;
	export let conversationKey;
	export let originalMessage = null; // The message this one is replying to
	
	const dispatch = createEventDispatcher();
	
	$: isSent = message.senderId === $currentUserId;
	$: reactions = message.reactions || {};
	
	let showDeleteButton = false;
	let showContextMenu = false;
	let showReactionPicker = false;
	let isEditing = false;
	let editText = '';
	let editInput;
	let reactionPickerPosition = { x: 0, y: 0 };
	let contextMenuPosition = { x: 0, y: 0 };
	let longPressTimer = null;
	
	function formatTime(date) {
		if (!date) return '';
		const hours = date.getHours();
		const minutes = date.getMinutes();
		const ampm = hours >= 12 ? 'PM' : 'AM';
		const displayHours = hours % 12 || 12;
		const displayMinutes = minutes.toString().padStart(2, '0');
		return `${displayHours}:${displayMinutes} ${ampm}`;
	}
	
	function getStatusIcon(status) {
		if (status === MessageStatus.SENDING) {
			return '⏱';
		} else if (status === MessageStatus.SENT) {
			return '✓';
		} else if (status === MessageStatus.DELIVERED) {
			return '✓✓';
		} else if (status === MessageStatus.READ) {
			return '✓✓';
		}
		return '';
	}
	
	function formatMessageWithMentions(text) {
		if (!text) return '';
		// Replace @mentions with highlighted spans
		// Match @ followed by any text (allows "@Sarah", "@Dr. Sarah Johnson", etc.)
		const mentionRegex = /@([^\s@]+(?:\s+[^\s@]+)*)/g;
		return text.replace(mentionRegex, (match, name) => {
			const mentionedText = name.trim();
			if (!mentionedText) return match;
			
			// Find contact by matching the mention text to any part of their name
			const contact = $contacts.find(c => {
				const contactNameLower = c.name.toLowerCase();
				const contactNameNoPunct = contactNameLower.replace(/[^\w\s]/g, '');
				const mentionLower = mentionedText.toLowerCase();
				const mentionNoPunct = mentionLower.replace(/[^\w\s]/g, '');
				
				// Check if mention matches full name or any significant part
				if (contactNameLower.includes(mentionLower) || contactNameNoPunct.includes(mentionNoPunct)) {
					return true;
				}
				
				// Check word-by-word matching
				const contactWords = contactNameNoPunct.split(/\s+/);
				const mentionWords = mentionNoPunct.split(/\s+/);
				if (mentionWords.length > 0 && mentionWords.every(word => 
					contactWords.some(cw => cw.includes(word) || word.includes(cw))
				)) {
					return true;
				}
				
				return false;
			});
			
			if (contact) {
				// Highlight if current user is mentioned
				const isMentioned = message.mentions && message.mentions.includes($currentUserId);
				return `<span class="mention ${isMentioned ? 'mentioned' : ''}">${match}</span>`;
			}
			return match;
		});
	}
	
	function formatReadTime(date) {
		if (!date) return '';
		const hours = date.getHours();
		const minutes = date.getMinutes();
		const ampm = hours >= 12 ? 'PM' : 'AM';
		const displayHours = hours % 12 || 12;
		const displayMinutes = minutes.toString().padStart(2, '0');
		return `Message seen at ${displayHours}:${displayMinutes} ${ampm}`;
	}
	
	let clickTimer = null;
	let mouseDownTime = 0;
	
	function handleLongPress() {
		mouseDownTime = Date.now();
		longPressTimer = setTimeout(() => {
			showDeleteButton = true;
			showReactionPicker = false;
			if (clickTimer) {
				clearTimeout(clickTimer);
				clickTimer = null;
			}
		}, 500);
	}
	
	function handleLongPressEnd() {
		if (longPressTimer) {
			clearTimeout(longPressTimer);
			longPressTimer = null;
		}
	}
	
	function handleClick(event) {
		// Guard against SSR
		if (typeof window === 'undefined') return;
		
		// Don't do anything if editing
		if (isEditing) {
			return;
		}
		
		// Don't show reaction picker if clicking delete button, menu, or reactions
		if (event.target.closest('.delete-button') || 
			event.target.closest('.more-menu-button') || 
			event.target.closest('.reply-button') ||
			event.target.closest('.context-menu') ||
			event.target.closest('.reaction-badge') ||
			event.target.closest('.reactions-container') ||
			event.target.closest('.reaction-picker') ||
			event.target.closest('.reaction-icon-button') ||
			event.target.closest('.edit-container')) {
			return;
		}
		
		// If it was a long press (delete button showing), don't show reaction picker
		if (showDeleteButton || (Date.now() - mouseDownTime) > 400) {
			return;
		}
		
		// Prevent event from bubbling to window
		event.stopPropagation();
		
		// Show reaction picker on click
		if (event.currentTarget?.getBoundingClientRect) {
			const rect = event.currentTarget.getBoundingClientRect();
			reactionPickerPosition = {
				x: rect.left + rect.width / 2,
				y: rect.top
			};
		}
		showReactionPicker = !showReactionPicker; // Toggle
		showContextMenu = false;
	}
	
	function handleReactionIconClick(event) {
		// Guard against SSR
		if (typeof window === 'undefined') return;
		
		event.stopPropagation();
		const messageBubble = event.currentTarget.closest('.message-bubble');
		if (messageBubble?.getBoundingClientRect) {
			const rect = messageBubble.getBoundingClientRect();
			reactionPickerPosition = {
				x: rect.left + rect.width / 2,
				y: rect.top
			};
		}
		showReactionPicker = !showReactionPicker;
		showContextMenu = false;
		showDeleteButton = false;
	}
	
	function handleReactionSelect(event) {
		const reactionType = event.detail;
		if (conversationKey && message.id) {
			toggleReaction(conversationKey, message.id, reactionType);
		}
		showReactionPicker = false;
	}
	
	function handleRightClick(event) {
		event.preventDefault();
		contextMenuPosition = { x: event.clientX, y: event.clientY };
		showContextMenu = true;
		showReactionPicker = false;
	}
	
	function handleContextMenuDelete() {
		handleDelete();
		showContextMenu = false;
	}
	
	async function handleContextMenuEdit(event) {
		if (event) {
			event.stopPropagation();
			event.preventDefault();
		}
		showContextMenu = false;
		isEditing = true;
		editText = message.text || '';
		// Wait for DOM to update before focusing
		await tick();
		requestAnimationFrame(() => {
			if (editInput) {
				editInput.focus();
				editInput.select();
			}
		});
	}
	
	function handleEditSave() {
		if (editText.trim() && editText.trim() !== message.text) {
			if (conversationKey && message.id) {
				editMessage(conversationKey, message.id, editText);
			}
		}
		isEditing = false;
		editText = '';
	}
	
	function handleEditCancel() {
		isEditing = false;
		editText = '';
	}
	
	function handleEditKeydown(event) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			handleEditSave();
		} else if (event.key === 'Escape') {
			handleEditCancel();
		}
	}
	
	function closeContextMenu() {
		showContextMenu = false;
	}
	
	function handleReply() {
		if (conversationKey && message.id) {
			replyingToMessage.set({
				messageId: message.id,
				conversationKey: conversationKey,
				text: message.text,
				senderId: message.senderId,
				image: message.image
			});
		}
	}
	
	function hasUserReacted(reactionType) {
		if (!reactions[reactionType]) return false;
		return reactions[reactionType].includes($currentUserId);
	}
	
	function getReactionCount(reactionType) {
		return reactions[reactionType] ? reactions[reactionType].length : 0;
	}
	
	function getSortedReactions() {
		return Object.entries(reactions)
			.filter(([_, users]) => users && users.length > 0)
			.sort((a, b) => b[1].length - a[1].length);
	}
	
	function handleDelete() {
		if (conversationKey && message.id) {
			deleteMessage(conversationKey, message.id);
			showDeleteButton = false;
			dispatch('deleted');
		}
	}
	
	function handleClickOutside(event) {
		if (showDeleteButton && !event.target.closest('.message-bubble')) {
			showDeleteButton = false;
		}
		if (showContextMenu && !event.target.closest('.context-menu') && !event.target.closest('.message-bubble')) {
			showContextMenu = false;
		}
		if (showReactionPicker && !event.target.closest('.reaction-picker') && !event.target.closest('.message-bubble')) {
			showReactionPicker = false;
		}
		// Don't auto-save on blur - let user explicitly save or cancel
		// The blur handler on the textarea will handle saving
	}
	
	$: statusIcon = getStatusIcon(message.status);
	$: isRead = message.status === MessageStatus.READ;
</script>

<svelte:window on:click={handleClickOutside} />

<div class="message-wrapper" class:sent={isSent} class:received={!isSent}>
	<div 
		class="message-bubble" 
		class:sent={isSent} 
		class:received={!isSent}
		on:mousedown={handleLongPress}
		on:mouseup={handleLongPressEnd}
		on:mouseleave={handleLongPressEnd}
		on:click={handleClick}
		on:touchstart={handleLongPress}
		on:touchend={handleLongPressEnd}
		on:contextmenu={handleRightClick}
	>
		{#if message.replyTo && originalMessage}
			<div class="reply-to-message">
				<div class="reply-line"></div>
				<div class="reply-content">
					<div class="reply-sender">{originalMessage.senderId === $currentUserId ? 'You' : ($contacts.find(c => c.id === originalMessage.senderId)?.name || 'Unknown')}</div>
					<div class="reply-text">{originalMessage.text || (originalMessage.image ? '📷 Photo' : '')}</div>
				</div>
			</div>
		{/if}
		{#if message.image}
			<div class="message-image-container">
				<img src={message.image} alt="Shared image" class="message-image" />
			</div>
		{/if}
		{#if isEditing}
			<div class="edit-container" on:click|stopPropagation>
				<textarea
					bind:this={editInput}
					bind:value={editText}
					class="edit-input"
					on:keydown={handleEditKeydown}
					on:click|stopPropagation
					rows="1"
				></textarea>
				<div class="edit-actions" on:click|stopPropagation>
					<button class="edit-button save" on:click={handleEditSave} on:mousedown|preventDefault on:click|stopPropagation>Save</button>
					<button class="edit-button cancel" on:click={handleEditCancel} on:mousedown|preventDefault on:click|stopPropagation>Cancel</button>
				</div>
			</div>
		{:else if message.text}
			<div class="message-text">
				{@html formatMessageWithMentions(message.text)}
			</div>
		{/if}
		<div class="message-footer">
			<span class="timestamp">{formatTime(message.timestamp)}</span>
			{#if message.isEdited}
				<span class="edited-indicator">edited</span>
			{/if}
			{#if isSent}
				<span class="status-icon" class:read={isRead}>
					{statusIcon}
				</span>
			{/if}
		</div>
		{#if !isSent && conversationKey && ($readReceiptsEnabled[conversationKey] || false) && message.readAt}
			<div class="read-receipt">
				{formatReadTime(message.readAt)}
			</div>
		{/if}
		{#if showDeleteButton}
			<button class="delete-button" on:click={handleDelete} on:click|stopPropagation title="Delete message">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
				</svg>
			</button>
		{/if}
		
		<!-- Reply button - always visible on hover -->
		<button 
			class="reply-button" 
			on:click={(e) => {
				e.stopPropagation();
				handleReply();
			}}
			title="Reply"
		>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
			</svg>
		</button>
		
		<!-- Reaction icon button - always visible on hover -->
		<button 
			class="reaction-icon-button" 
			on:click={handleReactionIconClick}
			title="Add reaction"
		>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
			</svg>
		</button>
		
		<!-- More menu button - always visible on hover -->
		<button 
			class="more-menu-button" 
			on:click={(e) => {
				e.stopPropagation();
				contextMenuPosition = { x: e.clientX, y: e.clientY };
				showContextMenu = true;
				showReactionPicker = false;
			}}
			title="More options"
		>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<circle cx="12" cy="5" r="1"/>
				<circle cx="12" cy="12" r="1"/>
				<circle cx="12" cy="19" r="1"/>
			</svg>
		</button>
	</div>
	
	<!-- Reactions display -->
	{#if getSortedReactions().length > 0}
		<div class="reactions-container" class:sent={isSent} class:received={!isSent}>
			{#each getSortedReactions() as [reactionType, users] (reactionType)}
				<button
					class="reaction-badge"
					class:user-reacted={hasUserReacted(reactionType)}
					on:click={(e) => {
						e.stopPropagation();
						toggleReaction(conversationKey, message.id, reactionType);
					}}
					title={`${users.length} ${users.length === 1 ? 'reaction' : 'reactions'}`}
				>
					<span class="reaction-emoji">{reactionType}</span>
					{#if users.length > 1}
						<span class="reaction-count">{users.length}</span>
					{/if}
				</button>
			{/each}
		</div>
	{/if}
	
	{#if showContextMenu}
		<div 
			class="context-menu" 
			style="left: {contextMenuPosition.x}px; top: {contextMenuPosition.y}px"
			on:click|stopPropagation
		>
			{#if isSent && message.text}
				<button 
					class="context-menu-item edit-item" 
					on:click|stopPropagation={(e) => {
						e.preventDefault();
						e.stopPropagation();
						handleContextMenuEdit(e);
					}}
					on:mousedown|stopPropagation
				>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
						<path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
					</svg>
					<span>Edit</span>
				</button>
			{/if}
			<button class="context-menu-item delete-item" on:click={handleContextMenuDelete}>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
				</svg>
				<span>Delete</span>
			</button>
		</div>
	{/if}
	
	<ReactionPicker 
		bind:isVisible={showReactionPicker}
		position={reactionPickerPosition}
		on:select={handleReactionSelect}
	/>
</div>

<style>
	.message-wrapper {
		display: flex;
		width: 100%;
		margin-bottom: 0.25rem;
	}
	
	.message-wrapper.sent {
		justify-content: flex-end;
	}
	
	.message-wrapper.received {
		justify-content: flex-start;
	}
	
	.message-bubble {
		max-width: 75%;
		padding: 0.625rem 0.875rem;
		border-radius: 18px;
		word-wrap: break-word;
		position: relative;
		cursor: pointer;
		user-select: none;
	}
	
	.message-image-container {
		margin-bottom: 0.5rem;
		border-radius: 12px;
		overflow: hidden;
		max-width: 250px;
	}
	
	.message-image {
		width: 100%;
		height: auto;
		display: block;
		max-height: 300px;
		object-fit: cover;
	}
	
	.message-bubble.sent {
		background-color: var(--sent-message-bg);
		color: var(--sent-message-text);
		border-bottom-right-radius: 4px;
	}
	
	.message-bubble.received {
		background-color: var(--received-message-bg);
		color: var(--received-message-text);
		border-bottom-left-radius: 4px;
	}
	
	.message-text {
		font-size: 0.9375rem;
		line-height: 1.4;
		margin-bottom: 0.25rem;
	}
	
	.message-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.25rem;
		margin-top: 0.125rem;
		flex-wrap: wrap;
	}
	
	.timestamp {
		font-size: 0.6875rem;
		opacity: 0.7;
	}
	
	.status-icon {
		font-size: 0.75rem;
		opacity: 0.7;
	}
	
	.status-icon.read {
		color: #4FC3F7;
		opacity: 1;
	}
	
	.message-bubble.sent .status-icon.read {
		color: #4FC3F7;
	}
	
	.delete-button {
		position: absolute;
		top: -8px;
		right: -8px;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background-color: #FF3B30;
		border: 2px solid white;
		color: white;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
		z-index: 10;
	}
	
	.delete-button:hover {
		background-color: #FF2D20;
		transform: scale(1.1);
	}
	
	.delete-button:active {
		transform: scale(0.95);
	}
	
	.reply-button,
	.reaction-icon-button,
	.more-menu-button {
		position: absolute;
		top: 0.5rem;
		width: 20px;
		height: 20px;
		border-radius: 4px;
		background-color: rgba(0, 0, 0, 0.05);
		border: none;
		color: var(--text-secondary);
		cursor: pointer;
		display: none;
		align-items: center;
		justify-content: center;
		opacity: 0.7;
		transition: all 0.2s;
		z-index: 5;
	}
	
	.message-wrapper.sent .reply-button {
		left: -75px;
	}
	
	.message-wrapper.sent .reaction-icon-button,
	.message-wrapper.sent .more-menu-button {
		left: -50px;
	}
	
	.message-wrapper.sent .more-menu-button {
		left: -25px;
	}
	
	.message-wrapper.received .reply-button {
		right: -75px;
	}
	
	.message-wrapper.received .reaction-icon-button,
	.message-wrapper.received .more-menu-button {
		right: -50px;
	}
	
	.message-wrapper.received .more-menu-button {
		right: -25px;
	}
	
	.message-wrapper:hover .reply-button,
	.message-wrapper:hover .reaction-icon-button,
	.message-wrapper:hover .more-menu-button {
		display: flex;
	}
	
	.more-menu-button:hover {
		background-color: rgba(0, 0, 0, 0.15);
		opacity: 1;
	}
	
	.more-menu-button:active {
		transform: translateY(-50%) scale(0.9);
	}
	
	.context-menu {
		position: fixed;
		background: white;
		border-radius: 8px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
		padding: 0.25rem;
		z-index: 1000;
		min-width: 150px;
	}
	
	.context-menu-item {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		border: none;
		background: none;
		cursor: pointer;
		border-radius: 6px;
		color: var(--text-primary);
		transition: background-color 0.2s;
	}
	
	.context-menu-item:hover {
		background-color: var(--secondary-background);
	}
	
	.context-menu-item.edit-item {
		color: var(--primary-color);
	}
	
	.context-menu-item.edit-item:hover {
		background-color: rgba(0, 122, 255, 0.1);
	}
	
	.context-menu-item.delete-item {
		color: #FF3B30;
	}
	
	.context-menu-item.delete-item:hover {
		background-color: rgba(255, 59, 48, 0.1);
	}
	
	.edit-container {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	
	.edit-input {
		width: 100%;
		min-height: 40px;
		padding: 0.625rem 0.875rem;
		border: 2px solid var(--primary-color);
		border-radius: 18px;
		font-family: inherit;
		font-size: inherit;
		resize: none;
		outline: none;
		background: white;
		color: var(--text-primary);
		line-height: 1.4;
	}
	
	.edit-actions {
		display: flex;
		gap: 0.5rem;
		justify-content: flex-end;
	}
	
	.edit-button {
		padding: 0.375rem 0.75rem;
		border: none;
		border-radius: 6px;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: all 0.2s;
	}
	
	.edit-button.save {
		background-color: var(--primary-color);
		color: white;
	}
	
	.edit-button.save:hover {
		opacity: 0.9;
	}
	
	.edit-button.cancel {
		background-color: var(--secondary-background);
		color: var(--text-secondary);
	}
	
	.edit-button.cancel:hover {
		background-color: var(--border-color);
	}
	
	.edited-indicator {
		font-size: 0.6875rem;
		color: var(--text-secondary);
		margin-right: 0.25rem;
		font-style: italic;
		opacity: 0.8;
	}
	
	.reply-to-message {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		padding-left: 0.5rem;
		border-left: 3px solid var(--primary-color);
	}
	
	.reply-line {
		width: 3px;
		background-color: var(--primary-color);
		border-radius: 2px;
		flex-shrink: 0;
	}
	
	.reply-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	
	.reply-sender {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--text-secondary);
		opacity: 0.8;
	}
	
	.reply-text {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		opacity: 0.7;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 200px;
	}
	
	.reactions-container {
		margin-top: 0.25rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		max-width: 75%;
	}
	
	.reactions-container.sent {
		justify-content: flex-end;
	}
	
	.reactions-container.received {
		justify-content: flex-start;
	}
	
	.reaction-badge {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.25rem 0.5rem;
		border-radius: 12px;
		background-color: white;
		border: 1px solid var(--border-color);
		cursor: pointer;
		transition: all 0.2s;
		font-size: 0.75rem;
		line-height: 1;
	}
	
	.reaction-badge:hover {
		background-color: var(--secondary-background);
		transform: scale(1.05);
	}
	
	.reaction-badge.user-reacted {
		background-color: #E3F2FD;
		border-color: var(--primary-color);
	}
	
	.reaction-emoji {
		font-size: 0.875rem;
		line-height: 1;
	}
	
	.reaction-count {
		font-size: 0.6875rem;
		color: var(--text-secondary);
		font-weight: 600;
	}
	
	.read-receipt {
		font-size: 0.6875rem;
		color: var(--text-secondary);
		margin-top: 0.125rem;
		font-style: italic;
		opacity: 0.8;
		padding-left: 0.25rem;
	}
	
	.message-wrapper.sent .read-receipt {
		text-align: right;
		padding-right: 0.25rem;
		padding-left: 0;
	}
	
	.mention {
		color: var(--primary-color);
		font-weight: 600;
		background-color: rgba(0, 122, 255, 0.1);
		padding: 0.125rem 0.25rem;
		border-radius: 4px;
	}
	
	.mention.mentioned {
		background-color: rgba(255, 193, 7, 0.2);
		color: #F57C00;
		animation: pulse 1s ease-in-out;
	}
	
	@keyframes pulse {
		0%, 100% {
			background-color: rgba(255, 193, 7, 0.2);
		}
		50% {
			background-color: rgba(255, 193, 7, 0.4);
		}
	}
</style>

