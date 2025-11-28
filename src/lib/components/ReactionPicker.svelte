<script>
	import { ReactionTypes } from '$lib/stores/chatStore';
	import { createEventDispatcher } from 'svelte';
	
	export let position = { x: 0, y: 0 };
	export let isVisible = false;
	
	const dispatch = createEventDispatcher();
	
	const reactions = [
		{ type: ReactionTypes.LOVE, label: 'Love', emoji: '❤️' },
		{ type: ReactionTypes.LIKE, label: 'Like', emoji: '👍' },
		{ type: ReactionTypes.DISLIKE, label: 'Dislike', emoji: '👎' },
		{ type: ReactionTypes.HAHA, label: 'Haha', emoji: '😂' },
		{ type: ReactionTypes.EXCITED, label: '!!', emoji: '!!' },
		{ type: ReactionTypes.QUESTION, label: '?', emoji: '?' }
	];
	
	function handleReactionClick(reactionType) {
		dispatch('select', reactionType);
		isVisible = false;
	}
	
	function handleClickOutside(event) {
		// Don't close if clicking inside the picker or on message bubbles
		if (event.target.closest('.reaction-picker') || 
			event.target.closest('.message-bubble') ||
			event.target.closest('.message-wrapper')) {
			return;
		}
		// Close if clicking outside
		isVisible = false;
	}
</script>

<svelte:window on:click={handleClickOutside} />

{#if isVisible}
	<div 
		class="reaction-picker" 
		role="menu"
		aria-label="Message reactions"
		style="left: {position.x}px; top: {position.y}px"
		on:click|stopPropagation
		on:keydown={(e) => {
			if (e.key === 'Escape') {
				isVisible = false;
			}
		}}
	>
		{#each reactions as reaction (reaction.type)}
			<button
				class="reaction-button"
				role="menuitem"
				aria-label={reaction.label}
				on:click={() => handleReactionClick(reaction.type)}
				title={reaction.label}
			>
				{reaction.emoji}
			</button>
		{/each}
	</div>
{/if}

<style>
	.reaction-picker {
		position: fixed;
		background: white;
		border-radius: 24px;
		padding: 0.375rem;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
		display: flex;
		gap: 0.375rem;
		align-items: center;
		z-index: 1000;
		transform: translate(-50%, -100%) translateY(-8px);
		animation: slideUp 0.2s ease-out;
	}
	
	@keyframes slideUp {
		from {
			opacity: 0;
			transform: translate(-50%, -100%) translateY(-4px);
		}
		to {
			opacity: 1;
			transform: translate(-50%, -100%) translateY(-8px);
		}
	}
	
	.reaction-button {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		border: none;
		background: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 1.5rem;
		transition: all 0.2s;
		line-height: 1;
	}
	
	.reaction-button:hover {
		background-color: var(--secondary-background);
		transform: scale(1.2);
	}
	
	.reaction-button:active {
		transform: scale(1.1);
	}
</style>

