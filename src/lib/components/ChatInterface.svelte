<script>
	import { activeConversationId, currentUserId } from '$lib/stores/chatStore';
	import ConversationsList from './ConversationsList.svelte';
	import ChatView from './ChatView.svelte';
	import LoginView from './LoginView.svelte';
	
	let showConversations = $activeConversationId === null;
	
	$: {
		showConversations = $activeConversationId === null;
	}
	
	$: isLoggedIn = $currentUserId !== null;
</script>

<div class="chat-interface">
	{#if !isLoggedIn}
		<LoginView />
	{:else if showConversations}
		<ConversationsList />
	{:else}
		<ChatView />
	{/if}
</div>

<style>
	.chat-interface {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: var(--background);
	}
</style>

