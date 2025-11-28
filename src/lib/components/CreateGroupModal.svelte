<script>
	import { contacts, currentUserId, createGroupConversation, activeConversationId, activeConversationType } from '$lib/stores/chatStore';
	import { createEventDispatcher } from 'svelte';
	
	export let isOpen = false;
	
	const dispatch = createEventDispatcher();
	
	let groupName = '';
	let selectedParticipants = [];
	
	$: availableContacts = $contacts.filter(c => c.id !== $currentUserId);
	
	function toggleParticipant(contactId) {
		if (selectedParticipants.includes(contactId)) {
			selectedParticipants = selectedParticipants.filter(id => id !== contactId);
		} else {
			selectedParticipants = [...selectedParticipants, contactId];
		}
	}
	
	function createGroup() {
		if (groupName.trim() && selectedParticipants.length > 0) {
			const allParticipants = [$currentUserId, ...selectedParticipants];
			const conversationKey = createGroupConversation(groupName.trim(), allParticipants);
			activeConversationId.set(conversationKey);
			activeConversationType.set('group');
			close();
		}
	}
	
	function close() {
		isOpen = false;
		groupName = '';
		selectedParticipants = [];
		dispatch('close');
	}
</script>

{#if isOpen}
	<div class="modal-overlay" on:click={close} on:click|stopPropagation>
		<div class="modal-content" on:click|stopPropagation>
			<div class="modal-header">
				<h2>New Group</h2>
				<button class="close-button" on:click={close}>
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M18 6L6 18M6 6l12 12"/>
					</svg>
				</button>
			</div>
			
			<div class="modal-body">
				<input
					type="text"
					bind:value={groupName}
					placeholder="Group Name"
					class="group-name-input"
				/>
				
				<div class="participants-section">
					<h3>Add Participants</h3>
					<div class="participants-list">
						{#each availableContacts as contact (contact.id)}
							<label class="participant-item">
								<input
									type="checkbox"
									checked={selectedParticipants.includes(contact.id)}
									on:change={() => toggleParticipant(contact.id)}
								/>
								<div class="avatar">
									{contact.name.charAt(0).toUpperCase()}
								</div>
								<span class="participant-name">{contact.name}</span>
							</label>
						{/each}
					</div>
				</div>
			</div>
			
			<div class="modal-footer">
				<button class="cancel-button" on:click={close}>Cancel</button>
				<button 
					class="create-button" 
					on:click={createGroup}
					disabled={!groupName.trim() || selectedParticipants.length === 0}
				>
					Create Group
				</button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		padding: 1rem;
	}
	
	.modal-content {
		background: white;
		border-radius: 16px;
		width: 100%;
		max-width: 500px;
		max-height: 80vh;
		display: flex;
		flex-direction: column;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
	}
	
	.modal-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 1.5rem;
		border-bottom: 1px solid var(--border-color);
	}
	
	.modal-header h2 {
		font-size: 1.5rem;
		font-weight: 700;
		margin: 0;
	}
	
	.close-button {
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
	}
	
	.close-button:hover {
		background-color: var(--secondary-background);
		color: var(--text-primary);
	}
	
	.modal-body {
		flex: 1;
		overflow-y: auto;
		padding: 1.5rem;
	}
	
	.group-name-input {
		width: 100%;
		padding: 0.75rem;
		border: 1px solid var(--border-color);
		border-radius: 10px;
		font-size: 1rem;
		margin-bottom: 1.5rem;
		outline: none;
	}
	
	.group-name-input:focus {
		border-color: var(--primary-color);
	}
	
	.participants-section h3 {
		font-size: 1rem;
		font-weight: 600;
		margin-bottom: 1rem;
	}
	
	.participants-list {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	
	.participant-item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem;
		border-radius: 10px;
		cursor: pointer;
		transition: background-color 0.2s;
	}
	
	.participant-item:hover {
		background-color: var(--secondary-background);
	}
	
	.participant-item input[type="checkbox"] {
		width: 20px;
		height: 20px;
		cursor: pointer;
	}
	
	.participant-item .avatar {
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
	}
	
	.participant-name {
		flex: 1;
		font-size: 1rem;
	}
	
	.modal-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 1.5rem;
		border-top: 1px solid var(--border-color);
	}
	
	.cancel-button,
	.create-button {
		padding: 0.75rem 1.5rem;
		border-radius: 10px;
		font-size: 1rem;
		font-weight: 600;
		cursor: pointer;
		border: none;
		transition: all 0.2s;
	}
	
	.cancel-button {
		background-color: var(--secondary-background);
		color: var(--text-primary);
	}
	
	.cancel-button:hover {
		background-color: var(--border-color);
	}
	
	.create-button {
		background-color: var(--primary-color);
		color: white;
	}
	
	.create-button:hover:not(:disabled) {
		opacity: 0.9;
	}
	
	.create-button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>


