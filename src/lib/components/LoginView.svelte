<script>
	import { currentUserId } from '$lib/stores/chatStore';
	
	const users = [
		{ id: '1', name: 'Dr. Sarah Johnson', role: 'Doctor', avatar: null },
		{ id: '2', name: 'Nurse Emily Chen', role: 'Nurse', avatar: null },
		{ id: '3', name: 'Dr. Michael Brown', role: 'Doctor', avatar: null },
		{ id: '4', name: 'Nurse Lisa Anderson', role: 'Nurse', avatar: null },
		{ id: '5', name: 'Dr. James Wilson', role: 'Doctor', avatar: null },
		{ id: '6', name: 'Phyllip Hall', role: 'Director', avatar: null },
		{ id: '7', name: 'Nathan Ponder', role: 'Software Developer', avatar: null },
		{ id: '8', name: 'David Grivas', role: 'Software Developer', avatar: null }
	];
	
	function login(userId) {
		currentUserId.set(userId);
	}
</script>

<div class="login-view">
	<div class="login-container">
		<h1>Welcome to Svetlite Chat</h1>
		<p class="subtitle">Select a user to log in</p>
		
		<div class="users-list">
			{#each users as user (user.id)}
				<button class="user-card" on:click={() => login(user.id)}>
					<div class="user-avatar">
						{user.name.charAt(0).toUpperCase()}
					</div>
					<div class="user-info">
						<div class="user-name">{user.name}</div>
						<div class="user-role">{user.role}</div>
					</div>
					<svg class="arrow" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M5 12h14M12 5l7 7-7 7"/>
					</svg>
				</button>
			{/each}
		</div>
	</div>
</div>

<style>
	.login-view {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
		padding: 2rem;
		overflow-y: auto;
	}
	
	.login-container {
		background: white;
		border-radius: 20px;
		padding: 2.5rem;
		max-width: 500px;
		width: 100%;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
		box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
	}
	
	h1 {
		font-size: 2rem;
		font-weight: 700;
		margin-bottom: 0.5rem;
		text-align: center;
		color: var(--text-primary);
	}
	
	.subtitle {
		text-align: center;
		color: var(--text-secondary);
		margin-bottom: 2rem;
		font-size: 0.9375rem;
	}
	
	.users-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		overflow-y: auto;
		flex: 1;
		min-height: 0;
		padding-right: 0.5rem;
	}
	
	.users-list::-webkit-scrollbar {
		width: 6px;
	}
	
	.users-list::-webkit-scrollbar-track {
		background: transparent;
	}
	
	.users-list::-webkit-scrollbar-thumb {
		background: var(--border-color);
		border-radius: 3px;
	}
	
	.users-list::-webkit-scrollbar-thumb:hover {
		background: var(--text-secondary);
	}
	
	.user-card {
		display: flex;
		align-items: center;
		padding: 1rem;
		border: 2px solid var(--border-color);
		border-radius: 12px;
		background: white;
		cursor: pointer;
		transition: all 0.2s;
		text-align: left;
		width: 100%;
	}
	
	.user-card:hover {
		border-color: var(--primary-color);
		background-color: var(--secondary-background);
		transform: translateX(4px);
	}
	
	.user-card:active {
		transform: translateX(2px);
	}
	
	.user-avatar {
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
		margin-right: 1rem;
		flex-shrink: 0;
	}
	
	.user-info {
		flex: 1;
	}
	
	.user-name {
		font-weight: 600;
		font-size: 1rem;
		color: var(--text-primary);
		margin-bottom: 0.25rem;
	}
	
	.user-role {
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
	
	.arrow {
		color: var(--text-secondary);
		flex-shrink: 0;
	}
	
	.user-card:hover .arrow {
		color: var(--primary-color);
	}
</style>

