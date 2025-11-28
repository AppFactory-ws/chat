<script>
	import { contacts, messages, activeConversationId, currentUserId, getConversationKey, getLastMessage, groupConversations, activeConversationType, isGroupConversation, showDeletedMessages, showProfileSetup } from '$lib/stores/chatStore';
	import CreateGroupModal from './CreateGroupModal.svelte';
	import DeletedMessagesView from './DeletedMessagesView.svelte';
	import ProfileSetup from './ProfileSetup.svelte';
	
	let showCreateGroupModal = false;
	let showAIDropdown = false;
	let chatFilter = 'all'; // 'all', 'developers', 'medical'
	
	const aiAgents = [
		{ id: 'ai-hr', name: 'Human Resources', description: 'Get help with HR questions' },
		{ id: 'ai-software', name: 'Software Related Questions', description: 'Technical support and software help' },
		{ id: 'ai-scheduling', name: 'Scheduling and Payroll Questions', description: 'Schedule and payroll assistance' }
	];
	
	function logout() {
		currentUserId.set(null);
		activeConversationId.set(null);
	}
	
	function selectAIAgent(agentId) {
		activeConversationId.set(agentId);
		activeConversationType.set('direct');
		showAIDropdown = false;
	}
	
	function isPhyllipHall() {
		return $currentUserId === '6';
	}
	
	function isDeveloper(contact) {
		return contact.title && contact.title.toLowerCase().includes('software developer');
	}
	
	function isMedicalStaff(contact) {
		if (!contact.title) return false;
		const title = contact.title.toLowerCase();
		return title.includes('physician') || 
		       title.includes('doctor') || 
		       title.includes('nurse') || 
		       title.includes('cardiologist') || 
		       title.includes('emergency medicine') ||
		       title.includes('senior physician') ||
		       title.includes('charge nurse') ||
		       title.includes('registered nurse');
	}
	
	let searchQuery = '';
	let filteredContacts = [];
	let filteredGroups = [];
	let messageMatches = []; // Conversations with matching messages
	
	$: {
		const query = searchQuery.trim().toLowerCase();
		
		// Filter out current user and AI agents, apply search for contacts
		let availableContacts = $contacts.filter(contact => 
			contact.id !== $currentUserId && !contact.isAI
		);
		
		// Apply chat filter if Phyllip Hall is logged in
		if (isPhyllipHall() && chatFilter !== 'all') {
			if (chatFilter === 'developers') {
				availableContacts = availableContacts.filter(contact => isDeveloper(contact));
			} else if (chatFilter === 'medical') {
				availableContacts = availableContacts.filter(contact => isMedicalStaff(contact));
			}
		}
		
		if (query === '') {
			filteredContacts = availableContacts;
			filteredGroups = Object.entries($groupConversations)
				.filter(([key, group]) => group.participants.includes($currentUserId))
				.map(([key, group]) => ({ key, ...group }));
			messageMatches = [];
		} else {
			// Search through messages first
			const userGroups = Object.entries($groupConversations)
				.filter(([key, group]) => group.participants.includes($currentUserId))
				.map(([key, group]) => ({ key, ...group }));
			
			messageMatches = searchMessages(query, availableContacts, userGroups);
			
			// Get conversation keys that already matched via messages
			const matchedConversationKeys = new Set(messageMatches.map(m => m.conversationKey));
			const matchedContactIds = new Set(
				messageMatches.filter(m => m.type === 'contact').map(m => m.contactId)
			);
			const matchedGroupKeys = new Set(
				messageMatches.filter(m => m.type === 'group').map(m => m.conversationKey)
			);
			
			// Filter contacts by name (exclude those already matched via messages)
			filteredContacts = availableContacts.filter(contact =>
				contact.name.toLowerCase().includes(query) && !matchedContactIds.has(contact.id)
			);
			
			// Filter groups by name (exclude those already matched via messages)
			filteredGroups = userGroups.filter(group =>
				group.name.toLowerCase().includes(query) && !matchedGroupKeys.has(group.key)
			);
		}
	}
	
	function searchMessages(query, availableContacts, userGroups) {
		const matches = [];
		const processedConversations = new Set();
		
		// Search in direct message conversations
		availableContacts.forEach(contact => {
			const conversationKey = getConversationKeyForContact(contact.id);
			if (!conversationKey || processedConversations.has(conversationKey)) return;
			
			const conversation = $messages[conversationKey] || [];
			const matchingMessages = conversation.filter(msg => {
				if (!msg.text) return false;
				return msg.text.toLowerCase().includes(query);
			});
			
			if (matchingMessages.length > 0) {
				processedConversations.add(conversationKey);
				// Get the most recent matching message
				const latestMatch = matchingMessages.sort((a, b) => b.timestamp - a.timestamp)[0];
				matches.push({
					type: 'contact',
					contactId: contact.id,
					conversationKey: conversationKey,
					contact: contact,
					matchingMessage: latestMatch,
					matchCount: matchingMessages.length
				});
			}
		});
		
		// Search in group conversations
		userGroups.forEach(group => {
			const conversationKey = group.key;
			if (processedConversations.has(conversationKey)) return;
			
			const conversation = $messages[conversationKey] || [];
			const matchingMessages = conversation.filter(msg => {
				if (!msg.text) return false;
				return msg.text.toLowerCase().includes(query);
			});
			
			if (matchingMessages.length > 0) {
				processedConversations.add(conversationKey);
				// Get the most recent matching message
				const latestMatch = matchingMessages.sort((a, b) => b.timestamp - a.timestamp)[0];
				matches.push({
					type: 'group',
					conversationKey: conversationKey,
					group: group,
					matchingMessage: latestMatch,
					matchCount: matchingMessages.length
				});
			}
		});
		
		// Sort by most recent matching message
		return matches.sort((a, b) => b.matchingMessage.timestamp - a.matchingMessage.timestamp);
	}
	
	function getMatchingMessagePreview(match) {
		const text = match.matchingMessage.text || '';
		const query = searchQuery.trim().toLowerCase();
		const index = text.toLowerCase().indexOf(query);
		
		if (index === -1) return text;
		
		// Show context around the match (50 chars before and after)
		const start = Math.max(0, index - 50);
		const end = Math.min(text.length, index + query.length + 50);
		let preview = text.substring(start, end);
		
		if (start > 0) preview = '...' + preview;
		if (end < text.length) preview = preview + '...';
		
		return preview;
	}
	
	function formatTime(date) {
		if (!date) return '';
		const now = new Date();
		const diff = now - date;
		const minutes = Math.floor(diff / 60000);
		const hours = Math.floor(diff / 3600000);
		const days = Math.floor(diff / 86400000);
		
		if (minutes < 1) return 'Now';
		if (minutes < 60) return `${minutes}m`;
		if (hours < 24) return `${hours}h`;
		if (days < 7) return `${days}d`;
		return date.toLocaleDateString();
	}
	
	function selectConversation(contactId) {
		activeConversationId.set(contactId);
		activeConversationType.set('direct');
	}
	
	function selectGroupConversation(groupKey) {
		activeConversationId.set(groupKey);
		activeConversationType.set('group');
	}
	
	function getLastMessageForGroup(groupKey) {
		return getLastMessage(groupKey);
	}
	
	function getLastMessageTextForGroup(groupKey) {
		const lastMessage = getLastMessageForGroup(groupKey);
		if (!lastMessage) return 'No messages';
		if (lastMessage.image) {
			return lastMessage.text ? '📷 ' + lastMessage.text : '📷 Photo';
		}
		return lastMessage.text || 'No messages';
	}
	
	function getConversationKeyForContact(contactId) {
		if (!$currentUserId) return null;
		return getConversationKey($currentUserId, contactId);
	}
	
	function getLastMessageForContact(contactId) {
		const conversationKey = getConversationKeyForContact(contactId);
		if (!conversationKey) return null;
		return getLastMessage(conversationKey);
	}
	
	function getLastMessageText(contactId) {
		const lastMessage = getLastMessageForContact(contactId);
		if (!lastMessage) return 'No messages';
		if (lastMessage.image) {
			return lastMessage.text ? '📷 ' + lastMessage.text : '📷 Photo';
		}
		return lastMessage.text || 'No messages';
	}
	
	function getCurrentUserName() {
		if (!$currentUserId) return '';
		const user = $contacts.find(c => c.id === $currentUserId);
		return user ? user.name : '';
	}
	
	function hasUnreadMentions(contactId) {
		const conversationKey = getConversationKeyForContact(contactId);
		if (!conversationKey) return false;
		const conversation = $messages[conversationKey] || [];
		return conversation.some(msg => 
			msg.mentions && 
			msg.mentions.includes($currentUserId) && 
			msg.senderId !== $currentUserId
		);
	}
	
	function hasUnreadGroupMentions(groupKey) {
		const conversation = $messages[groupKey] || [];
		return conversation.some(msg => 
			msg.mentions && 
			msg.mentions.includes($currentUserId) && 
			msg.senderId !== $currentUserId
		);
	}
</script>

{#if $showDeletedMessages}
	<DeletedMessagesView />
{:else}
<div class="conversations-list">
	<header class="header">
		<div class="header-top">
			<div>
				<h1>Messages</h1>
				<p class="current-user">Logged in as: {getCurrentUserName()}</p>
			</div>
			<div class="header-actions">
				<button class="profile-button" on:click={() => showProfileSetup.set(true)} title="Edit Profile">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
					</svg>
				</button>
				<button class="deleted-messages-button" on:click={() => showDeletedMessages.set(true)} title="Deleted Messages">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
					</svg>
				</button>
				<button class="new-group-button" on:click={() => showCreateGroupModal = true} title="New Group">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
					</svg>
				</button>
				<button class="logout-button" on:click={logout} title="Logout">
					<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>
					</svg>
				</button>
			</div>
		</div>
		{#if isPhyllipHall()}
			<div class="filter-container">
				<select 
					bind:value={chatFilter}
					class="chat-filter-dropdown"
					aria-label="Filter conversations"
				>
					<option value="all">All Conversations</option>
					<option value="developers">Software Developers</option>
					<option value="medical">Nurses & Doctors</option>
				</select>
			</div>
		{/if}
		<div class="header-middle">
			<div class="ai-dropdown-container">
				<button 
					class="ai-dropdown-button"
					on:click={() => showAIDropdown = !showAIDropdown}
					on:blur={() => setTimeout(() => showAIDropdown = false, 200)}
					aria-expanded={showAIDropdown}
					aria-haspopup="true"
				>
					<span>Chat with AI Agent</span>
					<svg 
						class="dropdown-arrow" 
						class:open={showAIDropdown}
						width="16" 
						height="16" 
						viewBox="0 0 24 24" 
						fill="none" 
						stroke="currentColor" 
						stroke-width="2"
					>
						<path d="M6 9l6 6 6-6"/>
					</svg>
				</button>
				{#if showAIDropdown}
					<div class="ai-dropdown-menu" role="menu">
						{#each aiAgents as agent (agent.id)}
							<button
								class="ai-agent-option"
								on:click={() => selectAIAgent(agent.id)}
								role="menuitem"
							>
								<div class="ai-agent-info">
									<span class="ai-agent-name">{agent.name}</span>
									<span class="ai-agent-description">{agent.description}</span>
								</div>
								<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M5 12h14M12 5l7 7-7 7"/>
								</svg>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>
		<div class="search-container">
			<input
				type="text"
				placeholder="Search"
				bind:value={searchQuery}
				class="search-input"
			/>
		</div>
	</header>
	
	<div class="conversations">
		{#if searchQuery.trim() !== ''}
			<!-- Show message matches first when searching -->
			{#each messageMatches as match (match.conversationKey)}
				{#if match.type === 'group'}
					<button
						class="conversation-item group-item message-match"
						on:click={() => selectGroupConversation(match.conversationKey)}
					>
						<div class="avatar-container">
							<div class="avatar group-avatar">
								<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
								</svg>
							</div>
						</div>
						<div class="conversation-info">
							<div class="conversation-header">
								<span class="contact-name">{match.group.name}</span>
								<span class="timestamp">
									{formatTime(match.matchingMessage?.timestamp)}
								</span>
							</div>
							<div class="group-members-preview">
								{match.group.participants
									.map(id => {
										const contact = $contacts.find(c => c.id === id);
										return contact ? contact.name : id;
									})
									.join(', ')}
							</div>
							<div class="last-message message-match-text">
								{getMatchingMessagePreview(match)}
							</div>
						</div>
					</button>
				{:else}
					<button
						class="conversation-item message-match"
						on:click={() => selectConversation(match.contactId)}
					>
						<div class="avatar-container">
							<div class="avatar">
								{match.contact.name.charAt(0).toUpperCase()}
							</div>
							{#if match.contact.isOnline}
								<div class="online-indicator"></div>
							{/if}
						</div>
						<div class="conversation-info">
							<div class="conversation-header">
								<span class="contact-name">{match.contact.name}</span>
								<span class="timestamp">
									{formatTime(match.matchingMessage?.timestamp)}
								</span>
							</div>
							<div class="last-message message-match-text">
								{getMatchingMessagePreview(match)}
							</div>
						</div>
					</button>
				{/if}
			{/each}
		{/if}
		
		{#each filteredGroups as group (group.key)}
			<button
				class="conversation-item group-item"
				on:click={() => selectGroupConversation(group.key)}
			>
				<div class="avatar-container">
					<div class="avatar group-avatar">
						<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
							<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
						</svg>
					</div>
				</div>
				<div class="conversation-info">
					<div class="conversation-header">
						<span class="contact-name">
							{group.name}
							{#if hasUnreadGroupMentions(group.key)}
								<span class="mention-indicator" title="You were mentioned">@</span>
							{/if}
						</span>
						<span class="timestamp">
							{formatTime(getLastMessageForGroup(group.key)?.timestamp)}
						</span>
					</div>
					<div class="group-members-preview">
						{group.participants
							.map(id => {
								const contact = $contacts.find(c => c.id === id);
								return contact ? contact.name : id;
							})
							.join(', ')}
					</div>
					<div class="last-message">
						{getLastMessageTextForGroup(group.key)}
					</div>
				</div>
			</button>
		{/each}
		{#each filteredContacts as contact (contact.id)}
			<button
				class="conversation-item"
				on:click={() => selectConversation(contact.id)}
			>
				<div class="avatar-container">
					<div class="avatar">
						{#if contact.profilePicture}
							<img src={contact.profilePicture} alt={contact.name} />
						{:else}
							{contact.name.charAt(0).toUpperCase()}
						{/if}
					</div>
					{#if contact.isOnline}
						<div class="online-indicator"></div>
					{/if}
				</div>
				<div class="conversation-info">
					<div class="conversation-header">
						<div class="contact-name-section">
							<span class="contact-name">
								{contact.name}
								{#if hasUnreadMentions(contact.id)}
									<span class="mention-indicator" title="You were mentioned">@</span>
								{/if}
							</span>
							{#if contact.title}
								<span class="contact-title">{contact.title}</span>
							{/if}
						</div>
						<span class="timestamp">
							{formatTime(getLastMessageForContact(contact.id)?.timestamp)}
						</span>
					</div>
					<div class="last-message">
						{getLastMessageText(contact.id)}
					</div>
				</div>
			</button>
		{/each}
	</div>
	
	<CreateGroupModal bind:isOpen={showCreateGroupModal} />
	<ProfileSetup />
</div>
{/if}

<style>
	.conversations-list {
		height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: var(--background);
	}
	
	.header {
		padding: 1rem;
		border-bottom: 1px solid var(--border-color);
		background-color: var(--background);
		position: sticky;
		top: 0;
		z-index: 10;
	}
	
	.header-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.75rem;
	}
	
	.header h1 {
		font-size: 1.75rem;
		font-weight: 700;
		margin: 0 0 0.25rem 0;
	}
	
	.current-user {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		margin: 0;
	}
	
	.header-actions {
		display: flex;
		gap: 0.5rem;
	}
	
	.deleted-messages-button,
	.new-group-button,
	.logout-button {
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
	
	.profile-button:hover,
	.deleted-messages-button:hover,
	.new-group-button:hover,
	.logout-button:hover {
		background-color: var(--secondary-background);
		color: var(--primary-color);
	}
	
	.filter-container {
		display: flex;
		justify-content: center;
		align-items: center;
		margin-bottom: 0.75rem;
		padding: 0 1rem;
	}
	
	.chat-filter-dropdown {
		padding: 0.625rem 1rem;
		background-color: var(--background);
		border: 1px solid var(--border-color);
		border-radius: 10px;
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--text-primary);
		cursor: pointer;
		outline: none;
		transition: all 0.2s;
		min-width: 200px;
	}
	
	.chat-filter-dropdown:hover {
		border-color: var(--primary-color);
	}
	
	.chat-filter-dropdown:focus {
		border-color: var(--primary-color);
		box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.1);
	}
	
	.header-middle {
		display: flex;
		justify-content: center;
		align-items: center;
		margin-bottom: 0.75rem;
	}
	
	.ai-dropdown-container {
		position: relative;
		width: 100%;
		max-width: 300px;
	}
	
	.ai-dropdown-button {
		width: 100%;
		padding: 0.625rem 1rem;
		background-color: var(--primary-color);
		color: white;
		border: none;
		border-radius: 10px;
		font-size: 0.9375rem;
		font-weight: 500;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		transition: all 0.2s;
	}
	
	.ai-dropdown-button:hover {
		background-color: #0051D5;
	}
	
	.ai-dropdown-button:active {
		transform: scale(0.98);
	}
	
	.dropdown-arrow {
		transition: transform 0.2s;
		flex-shrink: 0;
	}
	
	.dropdown-arrow.open {
		transform: rotate(180deg);
	}
	
	.ai-dropdown-menu {
		position: absolute;
		top: calc(100% + 0.5rem);
		left: 0;
		right: 0;
		background-color: var(--background);
		border: 1px solid var(--border-color);
		border-radius: 10px;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
		z-index: 100;
		overflow: hidden;
		margin-top: 0.25rem;
	}
	
	.ai-agent-option {
		width: 100%;
		padding: 1rem;
		background: none;
		border: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		text-align: left;
		transition: background-color 0.2s;
		border-bottom: 1px solid var(--border-color);
	}
	
	.ai-agent-option:last-child {
		border-bottom: none;
	}
	
	.ai-agent-option:hover {
		background-color: var(--secondary-background);
	}
	
	.ai-agent-option:active {
		background-color: var(--border-color);
	}
	
	.ai-agent-info {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	
	.ai-agent-name {
		font-weight: 600;
		font-size: 0.9375rem;
		color: var(--text-primary);
	}
	
	.ai-agent-description {
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	
	.search-container {
		position: relative;
	}
	
	.search-input {
		width: 100%;
		padding: 0.5rem 1rem;
		border: none;
		border-radius: 10px;
		background-color: var(--input-background);
		font-size: 0.9375rem;
		outline: none;
	}
	
	.search-input::placeholder {
		color: var(--text-secondary);
	}
	
	.conversations {
		flex: 1;
		overflow-y: auto;
	}
	
	.conversation-item {
		width: 100%;
		display: flex;
		align-items: center;
		padding: 0.75rem 1rem;
		border: none;
		background: none;
		cursor: pointer;
		text-align: left;
		border-bottom: 1px solid var(--border-color);
		transition: background-color 0.2s;
	}
	
	.conversation-item:hover {
		background-color: var(--secondary-background);
	}
	
	.conversation-item:active {
		background-color: #E5E5EA;
	}
	
	.avatar-container {
		position: relative;
		margin-right: 0.75rem;
	}
	
	.avatar {
		width: 50px;
		height: 50px;
		border-radius: 50%;
		background: linear-gradient(135deg, var(--primary-color), #5AC8FA);
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		font-weight: 600;
		font-size: 1.25rem;
		flex-shrink: 0;
		overflow: hidden;
	}
	
	.avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	
	.group-avatar {
		background: linear-gradient(135deg, #8E44AD, #9B59B6);
	}
	
	.group-item {
		border-left: 3px solid #8E44AD;
	}
	
	.online-indicator {
		position: absolute;
		bottom: 0;
		right: 0;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background-color: var(--online-indicator);
		border: 2px solid var(--background);
	}
	
	.conversation-info {
		flex: 1;
		min-width: 0;
	}
	
	.conversation-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.25rem;
	}
	
	.contact-name-section {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	
	.contact-name {
		font-weight: 600;
		font-size: 1rem;
		color: var(--text-primary);
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	
	.contact-title {
		font-size: 0.75rem;
		color: var(--text-secondary);
		opacity: 0.8;
	}
	
	.mention-indicator {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-left: 0.25rem;
		color: var(--primary-color);
		font-weight: 700;
		font-size: 0.75rem;
		background-color: rgba(0, 122, 255, 0.1);
		padding: 0.125rem 0.375rem;
		border-radius: 10px;
		min-width: 18px;
		height: 18px;
	}
	
	.timestamp {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		flex-shrink: 0;
		margin-left: 0.5rem;
	}
	
	.group-members-preview {
		font-size: 0.75rem;
		color: var(--text-secondary);
		opacity: 0.8;
		margin: 0.125rem 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 100%;
	}
	
	.last-message {
		font-size: 0.875rem;
		color: var(--text-secondary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	
	.message-match {
		background-color: rgba(0, 122, 255, 0.05);
	}
	
	.message-match:hover {
		background-color: rgba(0, 122, 255, 0.1);
	}
	
	.message-match-text {
		color: var(--primary-color);
		font-weight: 500;
	}
</style>

