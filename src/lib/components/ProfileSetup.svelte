<script>
	import { currentUserId, contacts, updateUserProfile, showProfileSetup } from '$lib/stores/chatStore';
	
	let profilePicture = null;
	let profilePicturePreview = null;
	let name = '';
	let title = '';
	let fileInput;
	
	$: {
		if (typeof window !== 'undefined' && $currentUserId) {
			const user = $contacts.find(c => c.id === $currentUserId);
			if (user) {
				name = user.name || '';
				title = user.title || '';
				profilePicturePreview = user.profilePicture || null;
			}
		}
	}
	
	function handleFileSelect(event) {
		if (typeof window === 'undefined') return;
		const file = event.target.files[0];
		if (file && file.type.startsWith('image/')) {
			const reader = new FileReader();
			reader.onload = (e) => {
				profilePicturePreview = e.target.result;
				profilePicture = e.target.result;
			};
			reader.readAsDataURL(file);
		}
	}
	
	function handleSave() {
		if (!$currentUserId || !name.trim()) return;
		
		updateUserProfile($currentUserId, {
			name: name.trim(),
			title: title.trim(),
			profilePicture: profilePicture
		});
		
		showProfileSetup.set(false);
	}
	
	function handleCancel() {
		showProfileSetup.set(false);
	}
	
	function removeProfilePicture() {
		profilePicture = null;
		profilePicturePreview = null;
		if (fileInput) {
			fileInput.value = '';
		}
	}
</script>

{#if $showProfileSetup}
	<!-- svelte-ignore a11y-click-events-have-key-events -->
	<!-- svelte-ignore a11y-no-static-element-interactions -->
	<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
	<div 
		class="modal-overlay" 
		on:click={handleCancel} 
		on:keydown={(e) => e.key === 'Escape' && handleCancel()}
		role="dialog"
		aria-modal="true"
		aria-label="Profile Setup"
		tabindex="-1"
	>
		<!-- svelte-ignore a11y-click-events-have-key-events -->
		<!-- svelte-ignore a11y-no-static-element-interactions -->
		<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
		<div class="modal-content" on:click|stopPropagation role="document">
			<div class="modal-header">
				<h2>Business Profile Setup</h2>
				<button class="close-button" on:click={handleCancel} aria-label="Close">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
						<path d="M18 6L6 18M6 6l12 12"/>
					</svg>
				</button>
			</div>
			
			<div class="modal-body">
				<div class="profile-picture-section">
					<div class="section-label">Profile Picture</div>
					<div class="profile-picture-container">
						{#if profilePicturePreview}
							<div class="profile-picture-preview" role="img" aria-label="Profile picture preview">
								<img src={profilePicturePreview} alt="Profile" />
								<button 
									class="remove-picture" 
									on:click={removeProfilePicture} 
									title="Remove picture"
									aria-label="Remove profile picture"
								>
									<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
										<path d="M18 6L6 18M6 6l12 12"/>
									</svg>
								</button>
							</div>
						{:else}
							<div class="profile-picture-placeholder">
								<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
									<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/>
								</svg>
							</div>
						{/if}
						<label class="upload-button">
							<input
								type="file"
								accept="image/*"
								bind:this={fileInput}
								on:change={handleFileSelect}
								style="display: none;"
							/>
							<span>{profilePicturePreview ? 'Change Picture' : 'Upload Picture'}</span>
						</label>
					</div>
				</div>
				
				<div class="form-group">
					<label for="name" class="section-label">Name *</label>
					<input
						id="name"
						type="text"
						bind:value={name}
						placeholder="Enter your name"
						class="form-input"
						required
					/>
				</div>
				
				<div class="form-group">
					<label for="title" class="section-label">Title</label>
					<input
						id="title"
						type="text"
						bind:value={title}
						placeholder="e.g., Senior Physician, Registered Nurse"
						class="form-input"
					/>
				</div>
			</div>
			
			<div class="modal-footer">
				<button class="button cancel" on:click={handleCancel}>Cancel</button>
				<button class="button save" on:click={handleSave} disabled={!name.trim()}>Save Profile</button>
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
		background-color: var(--background);
		border-radius: 16px;
		width: 100%;
		max-width: 500px;
		max-height: 90vh;
		overflow-y: auto;
		box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
	}
	
	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1.5rem;
		border-bottom: 1px solid var(--border-color);
	}
	
	.modal-header h2 {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 600;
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
		padding: 1.5rem;
	}
	
	.profile-picture-section {
		margin-bottom: 1.5rem;
	}
	
	.section-label {
		display: block;
		font-weight: 600;
		font-size: 0.875rem;
		color: var(--text-primary);
		margin-bottom: 0.75rem;
	}
	
	.profile-picture-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
	}
	
	.profile-picture-preview {
		position: relative;
		width: 120px;
		height: 120px;
		border-radius: 50%;
		overflow: hidden;
		border: 3px solid var(--primary-color);
	}
	
	.profile-picture-preview img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	
	.remove-picture {
		position: absolute;
		top: 4px;
		right: 4px;
		background-color: rgba(0, 0, 0, 0.7);
		border: none;
		border-radius: 50%;
		width: 28px;
		height: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		color: white;
		transition: all 0.2s;
	}
	
	.remove-picture:hover {
		background-color: rgba(0, 0, 0, 0.9);
		transform: scale(1.1);
	}
	
	.profile-picture-placeholder {
		width: 120px;
		height: 120px;
		border-radius: 50%;
		background: linear-gradient(135deg, var(--primary-color), #5AC8FA);
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		border: 3px solid var(--border-color);
	}
	
	.upload-button {
		padding: 0.625rem 1.25rem;
		background-color: var(--primary-color);
		color: white;
		border: none;
		border-radius: 8px;
		cursor: pointer;
		font-weight: 500;
		font-size: 0.875rem;
		transition: all 0.2s;
		display: inline-block;
	}
	
	.upload-button:hover {
		background-color: #0051D5;
		transform: translateY(-1px);
	}
	
	.form-group {
		margin-bottom: 1.5rem;
	}
	
	.form-input {
		width: 100%;
		padding: 0.75rem;
		border: 1px solid var(--border-color);
		border-radius: 8px;
		font-size: 1rem;
		background-color: var(--input-background);
		color: var(--text-primary);
		outline: none;
		transition: border-color 0.2s;
	}
	
	.form-input:focus {
		border-color: var(--primary-color);
	}
	
	.form-input::placeholder {
		color: var(--text-secondary);
	}
	
	.modal-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		padding: 1.5rem;
		border-top: 1px solid var(--border-color);
	}
	
	.button {
		padding: 0.75rem 1.5rem;
		border: none;
		border-radius: 8px;
		font-weight: 500;
		font-size: 0.9375rem;
		cursor: pointer;
		transition: all 0.2s;
	}
	
	.button.cancel {
		background-color: var(--secondary-background);
		color: var(--text-primary);
	}
	
	.button.cancel:hover {
		background-color: var(--border-color);
	}
	
	.button.save {
		background-color: var(--primary-color);
		color: white;
	}
	
	.button.save:hover:not(:disabled) {
		background-color: #0051D5;
	}
	
	.button.save:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>

