<script>
	import { activeConversationId, setTyping, currentUserId, getConversationKey, activeConversationType, replyingToMessage, contacts } from '$lib/stores/chatStore';
	import { createEventDispatcher } from 'svelte';
	
	const dispatch = createEventDispatcher();
	
	let messageText = '';
	let isTyping = false;
	let typingTimeout;
	let fileInput;
	let selectedImage = null;
	let imagePreview = null;
	let isSending = false;
	
	function getConversationKeyForTyping() {
		if (!$activeConversationId || !$currentUserId) return null;
		return getConversationKey($currentUserId, $activeConversationId);
	}
	
	function handleInput(event) {
		messageText = event.target.value;
		
		const conversationKey = getConversationKeyForTyping();
		
		if (!isTyping && messageText.trim()) {
			isTyping = true;
			if (conversationKey) {
				setTyping(conversationKey, $currentUserId, true);
			}
		}
		
		clearTimeout(typingTimeout);
		typingTimeout = setTimeout(() => {
			isTyping = false;
			if (conversationKey) {
				setTyping(conversationKey, $currentUserId, false);
			}
		}, 1000);
	}
	
	let lastDispatchTime = 0;
	let lastDispatchContent = null;
	
	function handleSend() {
		if (isSending) return; // Prevent duplicate sends
		
		if (messageText.trim() || selectedImage) {
			const textToSend = messageText.trim();
			const imageToSend = selectedImage;
			const contentKey = `${textToSend}-${imageToSend ? 'img' : ''}`;
			const now = Date.now();
			
			// Prevent dispatching the same content twice in quick succession
			if (lastDispatchContent === contentKey && (now - lastDispatchTime) < 500) {
				return;
			}
			
			lastDispatchContent = contentKey;
			lastDispatchTime = now;
			isSending = true;
			
			// Clear inputs immediately
			messageText = '';
			selectedImage = null;
			imagePreview = null;
			isTyping = false;
			
			// Clear file input
			if (fileInput) {
				fileInput.value = '';
			}
			
			// Dispatch the send event only once
			dispatch('send', { text: textToSend, image: imageToSend });
			
			// Clear reply state after sending
			replyingToMessage.set(null);
			
			// Reset sending flag after a delay
			setTimeout(() => {
				isSending = false;
			}, 1000);
			
			const conversationKey = getConversationKeyForTyping();
			if (conversationKey) {
				setTyping(conversationKey, $currentUserId, false);
			}
		}
	}
	
	function handleImageSelect(event) {
		const file = event.target.files[0];
		if (file && file.type.startsWith('image/')) {
			const reader = new FileReader();
			reader.onload = (e) => {
				selectedImage = e.target.result;
				imagePreview = e.target.result;
			};
			reader.readAsDataURL(file);
		}
	}
	
	function removeImage() {
		selectedImage = null;
		imagePreview = null;
		if (fileInput) {
			fileInput.value = '';
		}
	}
	
	function handleKeyDown(event) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			event.stopPropagation();
			handleSend();
		}
	}
</script>

<div class="message-input-container">
	{#if $replyingToMessage}
		<div class="reply-preview">
			<div class="reply-preview-line"></div>
			<div class="reply-preview-content">
				<div class="reply-preview-sender">
					{$replyingToMessage.senderId === $currentUserId ? 'You' : ($contacts.find(c => c.id === $replyingToMessage.senderId)?.name || 'Unknown')}
				</div>
				<div class="reply-preview-text">
					{$replyingToMessage.text || ($replyingToMessage.image ? '📷 Photo' : '')}
				</div>
			</div>
			<button class="cancel-reply" on:click={() => replyingToMessage.set(null)} title="Cancel reply">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M18 6L6 18M6 6l12 12"/>
				</svg>
			</button>
		</div>
	{/if}
	{#if imagePreview}
		<div class="image-preview">
			<img src={imagePreview} alt="Preview" />
			<button class="remove-image" on:click={removeImage}>
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
					<path d="M18 6L6 18M6 6l12 12"/>
				</svg>
			</button>
		</div>
	{/if}
	<div class="input-wrapper">
		<input
			type="file"
			accept="image/*"
			bind:this={fileInput}
			on:change={handleImageSelect}
			class="file-input"
			id="image-input"
		/>
		<label for="image-input" class="attach-button" title="Attach photo">
			<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
			</svg>
		</label>
		<textarea
			bind:value={messageText}
			on:input={handleInput}
			on:keydown={handleKeyDown}
			placeholder="Message"
			class="message-input"
			rows="1"
		></textarea>
		<button
			class="send-button"
			on:click={(e) => {
				e.preventDefault();
				e.stopPropagation();
				handleSend();
			}}
			disabled={!messageText.trim() && !selectedImage}
		>
			<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
			</svg>
		</button>
	</div>
</div>

<style>
	.message-input-container {
		padding: 0.75rem 1rem;
		background-color: var(--background);
		border-top: 1px solid var(--border-color);
	}
	
	.input-wrapper {
		display: flex;
		align-items: flex-end;
		gap: 0.5rem;
		background-color: var(--input-background);
		border-radius: 20px;
		padding: 0.5rem 0.75rem;
	}
	
	.message-input {
		flex: 1;
		border: none;
		background: none;
		resize: none;
		font-size: 0.9375rem;
		font-family: inherit;
		outline: none;
		max-height: 100px;
		overflow-y: auto;
		line-height: 1.4;
	}
	
	.message-input::placeholder {
		color: var(--text-secondary);
	}
	
	.send-button {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: none;
		background-color: var(--primary-color);
		color: white;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: opacity 0.2s, transform 0.1s;
	}
	
	.send-button:hover:not(:disabled) {
		opacity: 0.9;
		transform: scale(1.05);
	}
	
	.send-button:active:not(:disabled) {
		transform: scale(0.95);
	}
	
	.send-button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
		background-color: var(--text-secondary);
	}
	
	.file-input {
		display: none;
	}
	
	.attach-button {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: none;
		background: none;
		color: var(--text-secondary);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: all 0.2s;
	}
	
	.attach-button:hover {
		background-color: var(--secondary-background);
		color: var(--primary-color);
	}
	
	.image-preview {
		position: relative;
		margin-bottom: 0.5rem;
		border-radius: 12px;
		overflow: hidden;
		max-width: 200px;
		max-height: 200px;
	}
	
	.image-preview img {
		width: 100%;
		height: auto;
		display: block;
	}
	
	.remove-image {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		background-color: rgba(0, 0, 0, 0.6);
		border: none;
		color: white;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: all 0.2s;
	}
	
	.remove-image:hover {
		background-color: rgba(0, 0, 0, 0.8);
		transform: scale(1.1);
	}
	
	.reply-preview {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
		margin-bottom: 0.5rem;
		background-color: var(--secondary-background);
		border-radius: 12px;
		border-left: 3px solid var(--primary-color);
		position: relative;
	}
	
	.reply-preview-line {
		width: 3px;
		background-color: var(--primary-color);
		border-radius: 2px;
		flex-shrink: 0;
		height: 100%;
	}
	
	.reply-preview-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		min-width: 0;
	}
	
	.reply-preview-sender {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--primary-color);
	}
	
	.reply-preview-text {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	
	.cancel-reply {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: none;
		background: none;
		color: var(--text-secondary);
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: all 0.2s;
		padding: 0;
	}
	
	.cancel-reply:hover {
		background-color: var(--border-color);
		color: var(--text-primary);
	}
</style>

