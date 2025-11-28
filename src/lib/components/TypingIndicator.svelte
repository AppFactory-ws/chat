<script>
	import { typingUsers, currentUserId, contacts } from '$lib/stores/chatStore';
	
	export let conversationId;
	
	$: typingUserIds = $typingUsers[conversationId] || [];
	$: typingUsersList = typingUserIds
		.filter(id => id !== $currentUserId)
		.map(id => $contacts.find(c => c.id === id))
		.filter(Boolean);
	
	$: isVisible = typingUsersList.length > 0 && conversationId !== null;
</script>

{#if isVisible}
	<div class="typing-indicator-wrapper">
		<div class="typing-bubble">
			<div class="typing-dots">
				<span></span>
				<span></span>
				<span></span>
			</div>
			<span class="typing-text">
				{typingUsersList[0]?.name || 'Someone'} is typing...
			</span>
		</div>
	</div>
{/if}

<style>
	.typing-indicator-wrapper {
		display: flex;
		justify-content: flex-start;
		width: 100%;
		margin-bottom: 0.25rem;
	}
	
	.typing-bubble {
		background-color: var(--received-message-bg);
		border-radius: 18px;
		border-bottom-left-radius: 4px;
		padding: 0.625rem 0.875rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	
	.typing-dots {
		display: flex;
		gap: 0.25rem;
	}
	
	.typing-dots span {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: var(--text-secondary);
		animation: typing 1.4s infinite;
	}
	
	.typing-dots span:nth-child(2) {
		animation-delay: 0.2s;
	}
	
	.typing-dots span:nth-child(3) {
		animation-delay: 0.4s;
	}
	
	@keyframes typing {
		0%, 60%, 100% {
			transform: translateY(0);
			opacity: 0.7;
		}
		30% {
			transform: translateY(-8px);
			opacity: 1;
		}
	}
	
	.typing-text {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-style: italic;
	}
</style>

