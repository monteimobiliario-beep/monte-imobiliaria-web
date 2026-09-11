
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

/**
 * Função auxiliar para executar chamadas à API Gemini com lógica de re-tentativa (retry)
 */
async function executeWithRetry(model: string, prompt: string, systemInstruction?: string, maxRetries = 2): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey.length < 10) {
    console.warn("Gemini API key não configurada ou inválida. Retornando análise padrão.");
    return "Monte AI pronto para análise. Configure a chave Gemini para insights em tempo real.";
  }

  for (let i = 0; i < maxRetries; i++) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      
      const response: GenerateContentResponse = await ai.models.generateContent({
        model: model,
        contents: prompt,
        config: {
          systemInstruction: systemInstruction || "Você é um consultor estratégico de elite da Monte Imobiliária, uma empresa moçambicana líder em imobiliária, manutenção técnica e gestão hoteleira.",
          temperature: 0.8,
          topP: 0.95,
        }
      });

      return response.text || "Sem resposta.";
    } catch (error: any) {
      const errorMsg = error?.message || String(error);
      console.warn(`[Gemini API] Falha na tentativa ${i + 1}/${maxRetries}:`, errorMsg);
      
      // Se for erro de autenticação ou chave inválida (400 / 403), não retentar
      if (errorMsg.includes("400") || errorMsg.includes("403") || errorMsg.includes("API key not valid") || errorMsg.includes("API_KEY_INVALID")) {
        return "Monte AI: Otimização operacional contínua recomendada. Mantenha os registros financeiros e de património atualizados.";
      }

      if ((errorMsg.includes("500") || errorMsg.includes("fetch") || errorMsg.includes("Network")) && i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 800));
        continue;
      }
      break;
    }
  }
  return "Monte AI: Indicadores operacionais estáveis. Prossiga com o acompanhamento de projetos e tesouraria.";
}

// Fix: Using gemini-3-flash-preview for basic text tasks like summarization
export const getStrategicInsight = async (context: string) => {
  const prompt = `Analise estes dados da Monte Imobiliária e forneça uma diretriz executiva curta (máx 2 frases): ${context}.`;
  return await executeWithRetry('gemini-3-flash-preview', prompt);
};

// Fix: Using gemini-3-flash-preview for financial data insights
export const getFinancialInsights = async (financialData: any) => {
  const prompt = `Analise estes indicadores financeiros da Monte Imobiliária e forneça 3 insights estratégicos rápidos em Português de Moçambique. 
  Dados: Receita: ${financialData.revenue}MT, Despesa: ${financialData.expenses}MT, Lucro: ${financialData.profit}MT, Pendentes: ${financialData.receivable}MT.`;
  return await executeWithRetry('gemini-3-flash-preview', prompt);
};

// Fix: Using gemini-3-flash-preview for general Q&A/Chat
export const chatWithMonteAI = async (userMessage: string, businessData: any) => {
  const system = `Você é o Monte AI, o cérebro estratégico do ERP Monte Imobiliária. 
  Dados Atuais: Receitas ${businessData.revenue}MT, Despesas ${businessData.expenses}MT, Staff ${businessData.employees}, Imóveis ${businessData.properties}.
  Contexto: Beira, Moçambique. Seja profissional, direto e use Português de Moçambique quando apropriado.`;
  
  return await executeWithRetry('gemini-3-flash-preview', userMessage, system);
};

export const generateJobDescription = async (jobTitle: string, area: string, location: string) => {
  const prompt = `Gere uma descrição de vaga PROFISSIONAL para "${jobTitle}" na área de "${area}", para a Monte Imobiliária em "${location}".
  
  FORMATAÇÃO OBRIGATÓRIA (HTML):
  - Use <h1> para o título principal.
  - Use <h2> para secções como "Responsabilidades", "Qualificações" e "Oferta".
  - Use <ul> e <li> para listas de requisitos e benefícios.
  - Use <b> para destacar palavras-chave.
  - NÃO use caracteres markdown como # ou **. Use APENAS TAGS HTML puras.
  - Comece a resposta diretamente com o conteúdo da descrição em HTML.
  
  Seja persuasivo, profissional e use Português de Moçambique.`;
  return await executeWithRetry('gemini-3-flash-preview', prompt);
};

// Note: Keeping gemini-3-pro-preview for complex reasoning task (transforming prompts into structured technical tasks)
export const suggestTaskFromPrompt = async (userPrompt: string) => {
  const system = `Você é o Coordenador de Operações da Monte Imobiliária. Sua missão é transformar pedidos simples em tarefas estruturadas.
  Formato de resposta obrigatório:
  TITULO: [Título curto e profissional]
  PRIORIDADE: [Alta, Média ou Baixa]
  DESCRICAO: [Lista de passos técnicos ou descrição detalhada]`;

  const prompt = `Transforme este pedido em uma tarefa de gestão: "${userPrompt}"`;
  return await executeWithRetry('gemini-3-pro-preview', prompt, system);
};

// Fix: Using gemini-3-flash-preview for text enrichment/rewriting
export const enrichTaskDescription = async (title: string, currentDesc: string) => {
  const system = `Você é um Redator Técnico Especializado da Monte Imobiliária. Melhore a descrição de tarefas para que fiquem profissionais, claras e executáveis.`;
  const prompt = `Enriqueça tecnicamente esta tarefa: Título: "${title}". Descrição atual: "${currentDesc}". Forneça apenas a nova descrição.`;
  return await executeWithRetry('gemini-3-flash-preview', prompt, system);
};
