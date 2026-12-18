/**
 * Üretim bağımlılıkları: Supabase (service_role) + Graph API + Gemini. Yalnız sunucuda kullanılır.
 */
import { createServiceRoleClient } from '../supabase/service-role';
import { getWhatsappConfig } from './config';
import { ruleExtractor } from './extract';
import { createGeminiExtractor, transcribeAudio } from './gemini';
import { createGraphClient } from './graph';
import type { ProcessorDeps } from './processor';
import { createSupabaseGeo, createSupabaseMediaStore, createSupabaseStore, loadCategories } from './supabase-store';

export function createProductionDeps(): ProcessorDeps {
  const cfg = getWhatsappConfig();
  const db = createServiceRoleClient();
  const graph = createGraphClient(cfg);
  const llmReady = !!cfg.llmApiKey;
  return {
    store: createSupabaseStore(db),
    sender: graph,
    media: graph,
    mediaStore: createSupabaseMediaStore(db),
    loadCategories: () => loadCategories(db),
    geo: createSupabaseGeo(db),
    extractor: llmReady ? createGeminiExtractor(cfg.llmApiKey, cfg.llmModel) : ruleExtractor,
    transcribe: (audio) => (llmReady ? transcribeAudio(cfg.llmApiKey, cfg.llmModel, audio) : Promise.resolve(null)),
    dailyLimit: cfg.dailyLimit,
  };
}
