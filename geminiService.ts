import { supabase } from './supabaseClient';

const FALLBACK_DEFAULT =
  "Monte AI: Indicadores operacionais estáveis. Prossiga com o acompanhamento de projetos e tesouraria.";

/**
 * Executa chamadas ao endpoint server-side do Monte AI mantendo chaves e prompts protegidos no servidor.
 */
async function postGeminiEndpoint(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackMessage: string = FALLBACK_DEFAULT
): Promise<string> {
  try {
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

export const getStrategicInsight = async (context: string) => {
  return await postGeminiEndpoint('/api/gemini/strategic-insight', { context });
};

export const getFinancialInsights = async (financialData: any) => {
  return await postGeminiEndpoint('/api/gemini/financial-insights', { financialData });
};

export const chatWithMonteAI = async (userMessage: string, businessData: any) => {
  return await postGeminiEndpoint('/api/gemini/chat', { userMessage, businessData });
};

export const generateJobDescription = async (jobTitle: string, area: string, location: string) => {
  return await postGeminiEndpoint('/api/gemini/job-description', { jobTitle, area, location });
};

export const suggestTaskFromPrompt = async (userPrompt: string) => {
  return await postGeminiEndpoint('/api/gemini/suggest-task', { userPrompt });
};

export const enrichTaskDescription = async (title: string, currentDesc: string) => {
  return await postGeminiEndpoint('/api/gemini/enrich-task', { title, currentDesc });
};
