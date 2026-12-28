import useSWR from 'swr';
import { api } from '../lib/api';
import type { LLMTokenUsage as LLMTokenUsageData } from '../lib/api';
import { llmProviderLabel } from '../lib/llmProviders';
import styles from './LLMTokenUsage.module.css';

/** Which provider paid for which project over the days the server keeps. */
export function LLMTokenUsage() {
  const { data, error } = useSWR<LLMTokenUsageData>('llm-token-usage', () => api.getLLMTokenUsage());

  if (error) {
    return <p className={styles.note}>Usage by provider could not be loaded. The server may be an older version.</p>;
  }
  if (!data) {
    return <p className={styles.note}>Loading usage...</p>;
  }
  if (data.usage.length === 0) {
    return <p className={styles.note}>No LLM calls in the last 7 days.</p>;
  }

  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">Provider</th>
          <th scope="col">Project</th>
          <th scope="col" className={styles.number}>Calls</th>
          <th scope="col" className={styles.number}>Tokens</th>
        </tr>
      </thead>
      <tbody>
        {data.usage.map((row) => (
          <tr key={`${row.provider_id ?? ''}:${row.project_id}`}>
            <td>
              {row.provider_name
                ? llmProviderLabel(row.provider_name)
                : row.provider_id
                  ? 'Deleted provider'
                  : 'Not recorded'}
            </td>
            <td>{row.project_name}</td>
            <td className={styles.number}>{row.requests.toLocaleString()}</td>
            <td className={styles.number}>{row.total_tokens.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
