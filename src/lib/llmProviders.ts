import type { LLMProvider } from './api';

const TYPE_LABELS: Record<string, string> = {
  gemini: 'Gemini',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  openrouter: 'OpenRouter',
  openai_compat: 'OpenAI Compatible',
  claudecode: 'Claude Code',
  ollama: 'Ollama',
};

/** The provider's type, which is its name unless it carries a label of its own. */
export function llmProviderType(provider: Pick<LLMProvider, 'name' | 'config'>): string {
  return (provider.config?.provider_type as string | undefined) || provider.name;
}

/** A type's name reads as a product name; a label is shown as the admin wrote it. */
export function llmProviderLabel(name: string): string {
  return TYPE_LABELS[name] ?? name;
}
