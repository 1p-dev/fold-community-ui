import { useState } from 'react';
import useSWR from 'swr';
import { api } from '../lib/api';
import type { LLMProvider, ProjectLLMProvider as ProjectLLMProviderChoice } from '../lib/api';
import { llmProviderLabel } from '../lib/llmProviders';
import { useToast } from './ToastContext';
import styles from './ProjectSettings.module.css';

interface ProjectLLMProviderProps {
  projectId: string;
}

/** Admin only: which LLM provider, and so whose account, pays for this project. */
export function ProjectLLMProvider({ projectId }: ProjectLLMProviderProps) {
  const { showToast } = useToast();
  const { data: choice, error: choiceError, mutate: mutateChoice } = useSWR<ProjectLLMProviderChoice>(
    `project-llm-provider-${projectId}`,
    () => api.getProjectLLMProvider(projectId)
  );
  const { data: providers, error: providersError } = useSWR<LLMProvider[]>(
    'llm-providers',
    () => api.listLLMProviders()
  );
  // undefined until the admin picks something else than the saved choice
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  if (choiceError || providersError) {
    return <div className={styles.error}>Failed to load the project's LLM provider</div>;
  }
  if (!choice || !providers) {
    return <div className={styles.loading}>Loading LLM provider...</div>;
  }

  const saved = choice.provider?.id ?? '';
  const selected = draft ?? saved;
  // The server refuses a disabled provider, so offer only the one already saved
  const options = providers.filter((provider) => provider.enabled || provider.id === saved);
  const selectedProvider = providers.find((provider) => provider.id === selected);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.setProjectLLMProvider(projectId, selected || null);
      await mutateChoice(updated, { revalidate: false });
      setDraft(undefined);
      showToast('LLM provider saved. It applies from the next call.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save the LLM provider', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <span className={styles.cardTitle}>LLM Provider</span>
        </div>
        <div className={styles.cardContent}>
          <p className={styles.description}>
            Choose which provider writes this project's summaries, and so which account pays for them.
          </p>
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="project-llm-provider">Provider</label>
            <select
              id="project-llm-provider"
              className={styles.select}
              value={selected}
              onChange={(e) => setDraft(e.target.value)}
              disabled={saving}
            >
              <option value="">Server default</option>
              {options.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {llmProviderLabel(provider.name)}
                  {provider.enabled ? '' : ' (disabled)'}
                </option>
              ))}
            </select>
            <p className={styles.hint}>
              {selected
                ? 'Only this provider is used. If it fails, summaries for this project wait until it answers.'
                : "The server's providers are used in priority order, falling back from one to the next."}
            </p>
            {selectedProvider && !selectedProvider.enabled && (
              <p className={styles.hint}>
                This provider is disabled, so this project's summaries are waiting.
              </p>
            )}
            {selectedProvider && selectedProvider.enabled && !selectedProvider.projects_only && (
              <p className={styles.hint}>
                Other projects can use this provider too. To keep it for chosen projects, edit it under
                Settings, LLM Providers.
              </p>
            )}
            <p className={styles.hint}>Search embeddings always use the server's embedding provider.</p>
          </div>
        </div>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || selected === saved}
          className={styles.primaryBtn}
        >
          {saving ? 'Saving...' : 'Save Provider'}
        </button>
      </div>
    </div>
  );
}
