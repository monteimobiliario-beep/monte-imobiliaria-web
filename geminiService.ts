import { supabase } from './supabaseClient';

const FALLBACK_DEFAULT =
  "Monte AI: Indicadores operacionais estáveis. Prossiga com o acompanhamento de projetos e tesouraria.";

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }
  } catch {
    // Proceed without token; server will enforce auth
  }

  return headers;
}

/**
 * Executa chamadas ao endpoint server-side do Monte AI mantendo chaves e prompts protegidos no servidor.
 */
async function postGeminiEndpoint(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackMessage: string = FALLBACK_DEFAULT
): Promise<string> {
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return fallbackMessage;
    }

    const data = (await response.json()) as { text?: string };
    return data?.text || fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

/**
 * Executa chamadas estritas ao endpoint server-side do Monte AI para geração de conteúdo editorial,
 * propagando erros claros ao utilizador sem sobrescrever o texto existente.
 */
async function postGeminiStrict(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as { text?: string; message?: string; error?: string };

  if (!response.ok) {
    throw new Error(data?.message || data?.error || 'Não foi possível gerar a descrição com IA.');
  }

  if (!data?.text) {
    throw new Error('A IA não devolveu conteúdo válido.');
  }

  return data.text;
}

export const getStrategicInsight = async (context: string) => {
  return await postGeminiEndpoint('/api/gemini/strategic-insight', { context });
};

export const getFinancialInsights = async (financialData: any) => {
  return await postGeminiEndpoint('/api/gemini/financial-insights', { financialData });
};

export const chatWithMonteAI = async (userMessage: string, businessData: any) => {
  return await postGeminiEndpoint('/api/gemini/chat', { userMessage, businessData });
};

export interface PropertyAIDescriptionInput {
  title?: string;
  type?: string;
  dealType?: string;
  price?: number;
  oldPrice?: number;
  isPromo?: boolean;
  area?: number;
  location?: string;
  bedrooms?: number;
  bathrooms?: number;
  status?: string;
  amenities?: string[];
  nearby?: { label: string; distance: string }[];
  currentDescription?: string;
}

export const generatePropertyDescription = async (propertyData: PropertyAIDescriptionInput) => {
  return await postGeminiStrict('/api/gemini/property-description', propertyData as Record<string, unknown>);
};

export interface JobAIDescriptionInput {
  jobTitle: string;
  area?: string;
  type?: string;
  location?: string;
  salary?: string;
  currentDescription?: string;
}

export const generateJobDescription = async (
  input: JobAIDescriptionInput | string,
  legacyArea?: string,
  legacyLocation?: string
) => {
  const payload: JobAIDescriptionInput =
    typeof input === 'string'
      ? { jobTitle: input, area: legacyArea, location: legacyLocation }
      : input;
  return await postGeminiStrict('/api/gemini/job-description', payload as unknown as Record<string, unknown>);
};

export const suggestTaskFromPrompt = async (userPrompt: string) => {
  return await postGeminiEndpoint('/api/gemini/suggest-task', { userPrompt });
};

export const enrichTaskDescription = async (title: string, currentDesc: string) => {
  return await postGeminiEndpoint('/api/gemini/enrich-task', { title, currentDesc });
};
