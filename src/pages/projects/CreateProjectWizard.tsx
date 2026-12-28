import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { api, API_BASE } from '../../lib/api';
import type { ConnectedAccount, GitHubRepo, GitHubBranch, AuthProvider } from '../../lib/api';
import { useAuth, formatAuthUserLabel } from '../../stores/auth';
import { Modal } from '../../components/ui';
import styles from '../Projects.module.css';

interface CreateProjectWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  groupNames: string[];
}

export default function CreateProjectWizard({ isOpen, onClose, onCreated, groupNames }: CreateProjectWizardProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Provider
  const [provider, setProvider] = useState<string>('local');

  // Step 2: Auth
  const [authMethod, setAuthMethod] = useState<'account' | 'token'>('account');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [connections, setConnections] = useState<ConnectedAccount[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [pollingForConnection, setPollingForConnection] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectionsCountRef = useRef(0);
  const connectionsSnapshotRef = useRef('');
  const [manualToken, setManualToken] = useState('');
  const [authProviders, setAuthProviders] = useState<AuthProvider[]>([]);
  const [repoFetchKey, setRepoFetchKey] = useState(0);

  // Step 3: Repository
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);

  // Step 4: Branch
  const [branches, setBranches] = useState<GitHubBranch[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  // Step 5: Project details
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [includePatterns, setIncludePatterns] = useState('');
  const [excludePatterns, setExcludePatterns] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [projectGroup, setProjectGroup] = useState('');

  const { token, user, sessionUser } = useAuth();
  const hasBrowserSession = Boolean(sessionUser);
  const hasUserMismatch = Boolean(token && user && sessionUser && user.id !== sessionUser.id);
  const sessionUserLabel = sessionUser ? formatAuthUserLabel(sessionUser) : null;
  const tokenUserLabel = token && user ? formatAuthUserLabel(user) : null;

  // Account linking requires a browser session cookie (never pass an API token in the URL).
  const connectUrl = (prov: string) => `${API_BASE}/auth/connect/${prov}`;

  // Determine if auth is resolved
  const authResolved = provider === 'local' || (
    authMethod === 'account' ? !!selectedAccountId : !!manualToken
  );

  // Determine if repo is selected
  const repoResolved = provider === 'local' || authMethod === 'token' || !!selectedRepo;

  const fetchConnections = useCallback(() => {
    return api.getConnections()
      .then((res) => {
        const filtered = res.connections.filter((c) => c.provider === provider);
        setConnections(filtered);
        if (filtered.length > 0 && !selectedAccountId) {
          setSelectedAccountId(filtered[0].id);
        }
        return filtered;
      })
      .catch(() => {
        setConnections([]);
        return [] as ConnectedAccount[];
      });
  }, [provider, selectedAccountId]);

  // Fetch connected accounts and auth providers when modal opens with a remote provider
  useEffect(() => {
    if (isOpen && provider !== 'local') {
      setLoadingConnections(true);
      fetchConnections().finally(() => setLoadingConnections(false));
      api.getAuthProviders()
        .then((res) => setAuthProviders(res.providers))
        .catch(() => {});
    }
  }, [isOpen, provider]);

  const handleConnectClick = () => {
    connectionsCountRef.current = connections.length;
    connectionsSnapshotRef.current = connections.map((c) => c.updated_at).sort().join(',');
    setPollingForConnection(true);
  };

  // Poll for new connections after connect click
  useEffect(() => {
    if (!pollingForConnection) return;

    pollingRef.current = setInterval(() => {
      api.getConnections()
        .then((res) => {
          const filtered = res.connections.filter((c) => c.provider === provider);
          const newSnapshot = filtered.map((c) => c.updated_at).sort().join(',');
          const changed = filtered.length > connectionsCountRef.current
            || newSnapshot !== connectionsSnapshotRef.current;
          if (changed) {
            setConnections(filtered);
            setSelectedAccountId(filtered[filtered.length - 1].id);
            setRepoFetchKey((k) => k + 1);
            setPollingForConnection(false);
          }
        })
        .catch(() => {});
    }, 1000);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [pollingForConnection, provider]);

  // Stop polling when modal closes
  useEffect(() => {
    if (!isOpen) {
      setPollingForConnection(false);
    }
  }, [isOpen]);

  // Fetch repos when auth is resolved
  useEffect(() => {
    if (provider === 'local') return;
    if (authMethod !== 'account' || !selectedAccountId) {
      setRepos([]);
      return;
    }

    setLoadingRepos(true);
    setSelectedRepo(null);
    setBranches([]);
    setSelectedBranch('');
    api.getConnectionRepos(selectedAccountId, { per_page: 100 })
      .then((res) => setRepos(res.repos))
      .catch(() => setRepos([]))
      .finally(() => setLoadingRepos(false));
  }, [selectedAccountId, authMethod, provider, repoFetchKey]);

  // Filter repos by search
  const filteredRepos = useMemo(() => {
    if (!repoSearch) return repos;
    const q = repoSearch.toLowerCase();
    return repos.filter(
      (r) => r.full_name.toLowerCase().includes(q) || (r.description && r.description.toLowerCase().includes(q))
    );
  }, [repos, repoSearch]);

  // Fetch branches when a repo is selected
  useEffect(() => {
    if (!selectedRepo || !selectedAccountId) {
      setBranches([]);
      setSelectedBranch('');
      return;
    }

    const [owner, repo] = selectedRepo.full_name.split('/');
    setLoadingBranches(true);
    api.getConnectionRepoBranches(selectedAccountId, owner, repo)
      .then((res) => {
        setBranches(res.branches);
        setSelectedBranch(selectedRepo.default_branch);
      })
      .catch(() => setBranches([]))
      .finally(() => setLoadingBranches(false));
  }, [selectedRepo, selectedAccountId]);

  // Auto-fill project name/slug when repo is selected
  useEffect(() => {
    if (selectedRepo) {
      setProjectName(selectedRepo.name);
      setProjectSlug(selectedRepo.name.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'));
    }
  }, [selectedRepo]);

  const resetForm = () => {
    setProvider('local');
    setAuthMethod('account');
    setSelectedAccountId('');
    setManualToken('');
    setConnections([]);
    setRepos([]);
    setRepoSearch('');
    setSelectedRepo(null);
    setBranches([]);
    setSelectedBranch('');
    setProjectName('');
    setProjectSlug('');
    setProjectDescription('');
    setProjectGroup('');
    setIncludePatterns('');
    setExcludePatterns('');
    setShowAdvanced(false);
    setError(null);
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    const includeArr = includePatterns.trim()
      ? includePatterns.split('\n').map((s) => s.trim()).filter(Boolean)
      : undefined;
    const excludeArr = excludePatterns.trim()
      ? excludePatterns.split('\n').map((s) => s.trim()).filter(Boolean)
      : undefined;

    const data: Record<string, unknown> = {
      name: projectName,
      slug: projectSlug,
      description: projectDescription || undefined,
      provider,
      project_group: projectGroup || undefined,
      include: includeArr,
      exclude: excludeArr,
    };

    const formData = new FormData(e.currentTarget);

    if (provider === 'local') {
      data.root_path = formData.get('root_path') as string;
    } else {
      if (authMethod === 'account' && selectedRepo) {
        const [owner, repo] = selectedRepo.full_name.split('/');
        data.remote_owner = owner;
        data.remote_repo = repo;
        data.remote_branch = selectedBranch || undefined;
        data.connected_account_id = selectedAccountId;
      } else if (authMethod === 'token') {
        data.remote_owner = formData.get('remote_owner') as string || undefined;
        data.remote_repo = formData.get('remote_repo') as string || undefined;
        data.remote_branch = formData.get('remote_branch') as string || undefined;
        data.access_token = manualToken || undefined;
      }
    }

    try {
      await api.createProject(data as any);
      onCreated();
      onClose();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const handleClose = () => {
    onClose();
    resetForm();
  };

  const providerLabel = provider === 'github' ? 'GitHub' : provider === 'gitlab' ? 'GitLab' : 'Local';
  const githubProvider = authProviders.find((p) => p.id === 'github');
  const appSlug = githubProvider?.app_slug;
  const providerClientId = githubProvider?.client_id;
  const manageAccessUrl = provider === 'github'
    ? appSlug
      ? hasBrowserSession ? `${connectUrl('github')}?install=true` : `https://github.com/apps/${appSlug}/installations/new`
      : providerClientId
        ? `https://github.com/settings/connections/applications/${providerClientId}`
        : null
    : null;
  const manageAccessLabel = appSlug
    ? 'Manage repository access on GitHub'
    : 'Manage organisation access on GitHub';
  const manageAccessHint = appSlug
    ? 'After updating access, reconnect to refresh permissions'
    : 'After granting access, reconnect to refresh permissions';

  const canSubmit = !!projectName && !!projectSlug && (
    provider === 'local' || (authResolved && repoResolved)
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Project"
      footer={
        <div className={styles.formActions}>
          <button className={styles.cancelBtn} onClick={handleClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="create-project-form"
            className={styles.submitBtn}
            disabled={creating || !canSubmit}
          >
            {creating ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      }
    >
      <form id="create-project-form" className={styles.form} onSubmit={handleCreate}>
        {error && <div className={styles.error}>{error}</div>}

        {/* Step 1: Provider */}
        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="provider">
            Provider
          </label>
          <select
            id="provider"
            name="provider"
            className={styles.input}
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setSelectedRepo(null);
              setBranches([]);
              setSelectedBranch('');
              setSelectedAccountId('');
              setRepoSearch('');
            }}
            required
          >
            <option value="local">Local (filesystem)</option>
            <option value="github">GitHub</option>
            <option value="gitlab">GitLab</option>
          </select>
        </div>

        {/* Step 2: Auth (remote only) */}
        {provider !== 'local' && (
          <>
            <div className={styles.formGroup}>
              <label className={styles.label}>
                Authentication
              </label>
              <div className={styles.authToggle}>
                <button
                  type="button"
                  className={`${styles.authToggleBtn} ${authMethod === 'account' ? styles.authToggleActive : ''}`}
                  onClick={() => setAuthMethod('account')}
                >
                  Connected Account
                </button>
                <button
                  type="button"
                  className={`${styles.authToggleBtn} ${authMethod === 'token' ? styles.authToggleActive : ''}`}
                  onClick={() => setAuthMethod('token')}
                >
                  Manual Token
                </button>
              </div>
            </div>

            {authMethod === 'account' ? (
              <div className={styles.formGroup}>
                {loadingConnections ? (
                  <div className={styles.hint}>Loading accounts...</div>
                ) : connections.length > 0 ? (
                  <>
                    <select
                      className={styles.input}
                      value={selectedAccountId}
                      onChange={(e) => setSelectedAccountId(e.target.value)}
                    >
                      {connections.map((conn) => (
                        <option key={conn.id} value={conn.id}>
                          {conn.username} ({conn.provider})
                        </option>
                      ))}
                    </select>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      {hasBrowserSession ? (
                        <>
                          <a
                            href={connectUrl(provider)}
                            target="_blank"
                            rel="noopener"
                            className={styles.connectLink}
                            onClick={handleConnectClick}
                          >
                            + Connect another {providerLabel} account
                          </a>
                          {hasUserMismatch && (
                            <span className={styles.hint}>
                              Links to browser session user <strong>{sessionUserLabel}</strong> (your saved API token belongs to <strong>{tokenUserLabel}</strong>, so accounts linked to {sessionUserLabel} will not appear here).
                            </span>
                          )}
                        </>
                      ) : (
                        <span className={styles.hint}>
                          To connect another {providerLabel} account, sign in through GitHub/GitLab in Settings (OAuth Login — your API token stays saved), or switch to Manual Token to paste a personal access token.
                        </span>
                      )}
                      {manageAccessUrl && (
                        <>
                          <a
                            href={manageAccessUrl}
                            target="_blank"
                            rel="noopener"
                            className={styles.connectLink}
                            onClick={appSlug && hasBrowserSession ? handleConnectClick : undefined}
                          >
                            {manageAccessLabel}
                          </a>
                          <span className={styles.hint}>{manageAccessHint}</span>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className={styles.connectPrompt}>
                    <p className={styles.hint}>No {providerLabel} accounts connected.</p>
                    {hasBrowserSession ? (
                      <>
                        {hasUserMismatch && (
                          <p className={styles.hint}>
                            Your browser session is signed in as <strong>{sessionUserLabel}</strong>, while your API token belongs to <strong>{tokenUserLabel}</strong>. Connecting below links the account to <strong>{sessionUserLabel}</strong>, not <strong>{tokenUserLabel}</strong>, so it will not appear in this list while using {tokenUserLabel}&apos;s token.
                          </p>
                        )}
                        <a
                          href={connectUrl(provider)}
                          target="_blank"
                          rel="noopener"
                          className={styles.connectBtn}
                          onClick={handleConnectClick}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
                          </svg>
                          Connect {providerLabel}
                        </a>
                        {pollingForConnection && (
                          <p className={styles.hint}>Waiting for authorisation...</p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className={styles.hint}>
                          One-click {providerLabel} connect requires a browser session (sign in through GitHub/GitLab in Settings &rarr; OAuth Login; your API token stays saved). If you are signed in with an API token only, paste a personal access token instead.
                        </p>
                        <button
                          type="button"
                          className={styles.connectBtn}
                          onClick={() => setAuthMethod('token')}
                        >
                          Use Manual Token
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="access_token">
                  Access Token
                </label>
                <input
                  type="password"
                  id="access_token"
                  name="access_token"
                  className={styles.input}
                  placeholder="ghp_xxxxx or glpat-xxxxx"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                />
                <small className={styles.hint}>Personal access token for private repositories</small>
              </div>
            )}
          </>
        )}

        {/* Step 3: Repository picker (remote + account auth only) */}
        {provider !== 'local' && authMethod === 'account' && selectedAccountId && (
          <div className={styles.formGroup}>
            <label className={styles.label}>Repository</label>
            {loadingRepos ? (
              <div className={styles.hint}>Loading repositories...</div>
            ) : repos.length > 0 ? (
              <>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Search repositories..."
                  value={repoSearch}
                  onChange={(e) => setRepoSearch(e.target.value)}
                />
                <div className={styles.repoList}>
                  {filteredRepos.slice(0, 50).map((repo) => (
                    <button
                      key={repo.id}
                      type="button"
                      className={`${styles.repoItem} ${selectedRepo?.id === repo.id ? styles.repoItemSelected : ''}`}
                      onClick={() => setSelectedRepo(repo)}
                    >
                      <div className={styles.repoItemMain}>
                        <span className={styles.repoName}>{repo.full_name}</span>
                        {repo.private && <span className={styles.repoBadge}>private</span>}
                      </div>
                      {repo.description && (
                        <span className={styles.repoDescription}>{repo.description}</span>
                      )}
                    </button>
                  ))}
                  {filteredRepos.length === 0 && (
                    <div className={styles.hint} style={{ padding: '0.75rem' }}>No matching repositories</div>
                  )}
                </div>
              </>
            ) : (
              <div className={styles.hint}>No repositories found for this account</div>
            )}
          </div>
        )}

        {/* For manual token: show owner/repo fields */}
        {provider !== 'local' && authMethod === 'token' && (
          <>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="remote_owner">
                Owner *
              </label>
              <input
                type="text"
                id="remote_owner"
                name="remote_owner"
                className={styles.input}
                placeholder="username or organisation"
                required
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="remote_repo">
                Repository *
              </label>
              <input
                type="text"
                id="remote_repo"
                name="remote_repo"
                className={styles.input}
                placeholder="repository-name"
                required
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="remote_branch">
                Branch
              </label>
              <input
                type="text"
                id="remote_branch"
                name="remote_branch"
                className={styles.input}
                placeholder="main"
              />
            </div>
          </>
        )}

        {/* Step 4: Branch picker (remote + account + repo selected) */}
        {provider !== 'local' && authMethod === 'account' && selectedRepo && (
          <div className={styles.formGroup}>
            <label className={styles.label}>Branch</label>
            {loadingBranches ? (
              <div className={styles.hint}>Loading branches...</div>
            ) : branches.length > 0 ? (
              <select
                className={styles.input}
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}{b.name === selectedRepo.default_branch ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className={styles.hint}>No branches found</div>
            )}
          </div>
        )}

        {/* Divider before project details */}
        {(provider === 'local' || repoResolved) && (
          <div className={styles.divider} />
        )}

        {/* Step 5: Project details */}
        {provider === 'local' && (
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="root_path">
              Root Path *
            </label>
            <input
              type="text"
              id="root_path"
              name="root_path"
              className={styles.input}
              placeholder="/path/to/project"
              required
            />
            <small className={styles.hint}>Local path where the project (and fold/ directory) lives</small>
          </div>
        )}

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="name">
            Name *
          </label>
          <input
            type="text"
            id="name"
            name="name"
            className={styles.input}
            placeholder="My Project"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            required
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="slug">
            Slug *
          </label>
          <input
            type="text"
            id="slug"
            name="slug"
            className={styles.input}
            placeholder="my-project"
            value={projectSlug}
            onChange={(e) => setProjectSlug(e.target.value)}
            required
            pattern="[a-z0-9-]+"
            title="Lowercase letters, numbers, and hyphens only"
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            className={styles.textarea}
            placeholder="What's this project about?"
            value={projectDescription}
            onChange={(e) => setProjectDescription(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.label} htmlFor="project_group">
            Group
          </label>
          <input
            type="text"
            id="project_group"
            name="project_group"
            className={styles.input}
            placeholder="e.g. Frontend, Backend, Infrastructure"
            value={projectGroup}
            onChange={(e) => setProjectGroup(e.target.value)}
            list="project-group-options"
          />
          <datalist id="project-group-options">
            {groupNames.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
          <small className={styles.hint}>Optional -- group related projects together</small>
        </div>

        <div className={styles.formGroup}>
          <button
            type="button"
            className={styles.advancedToggle}
            onClick={() => setShowAdvanced(!showAdvanced)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '4px 0',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <span style={{ transform: showAdvanced ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', display: 'inline-block' }}>&#9654;</span>
            Advanced -- File Filtering
          </button>
          {showAdvanced && (
            <>
              <div className={styles.formGroup} style={{ marginTop: '8px' }}>
                <label className={styles.label} htmlFor="include_patterns">
                  Include Patterns
                </label>
                <textarea
                  id="include_patterns"
                  className={styles.textarea}
                  placeholder="**/*"
                  value={includePatterns}
                  onChange={(e) => setIncludePatterns(e.target.value)}
                  rows={3}
                />
                <small className={styles.hint}>
                  One glob pattern per line. Defaults to <code>**/*</code> (all files).
                </small>
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label} htmlFor="exclude_patterns">
                  Exclude Patterns
                </label>
                <textarea
                  id="exclude_patterns"
                  className={styles.textarea}
                  placeholder={'docs/**\ntest/**'}
                  value={excludePatterns}
                  onChange={(e) => setExcludePatterns(e.target.value)}
                  rows={3}
                />
                <small className={styles.hint}>
                  One glob per line. Safety ignores (node_modules, .git, target, etc.) always apply.
                </small>
              </div>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}
