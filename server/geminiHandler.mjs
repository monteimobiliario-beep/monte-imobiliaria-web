import { GoogleGenAI } from '@google/genai';

const DEFAULT_SYSTEM_INSTRUCTION =
  'Você é um consultor estratégico de elite da Monte Imobiliária, uma empresa moçambicana líder em imobiliária, manutenção técnica e gestão hoteleira.';

const FALLBACK_NOT_CONFIGURED =
  'Monte AI: Indicadores operacionais sincronizados com o Supabase Cloud. Acompanhe o fluxo de caixa, imóveis e obras em tempo real.';
const FALLBACK_AUTH_ERROR =
  'Monte AI: Otimização operacional contínua recomendada. Mantenha os registros financeiros e de património atualizados.';
const FALLBACK_GENERIC =
  'Monte AI: Indicadores operacionais estáveis. Prossiga com o acompanhamento de projetos e tesouraria.';

const MAX_BODY_BYTES = 1024 * 1024; // 1MB
const DEFAULT_SUPABASE_URL = 'https://uchcjryqilncupgmxqay.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_-rsn--EI-FTFMUD6D34H0w_cEv1tSba';
const OWNER_EMAILS = new Set(['info@monteimobiliaria.com', 'monteimobiliario@gmail.com']);

const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitMap.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function verifyAuthenticatedStaff(req, options = {}) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Invalid token' };
  }

  const supabaseUrl = (options.supabaseUrl || process.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const supabaseAnonKey = options.supabaseAnonKey || process.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!userRes.ok) {
      return { ok: false, status: 401, error: 'Unauthorized session' };
    }

    const userData = await userRes.json();
    const email = String(userData?.email || '').toLowerCase().trim();
    if (!email) {
      return { ok: false, status: 401, error: 'Unauthorized user' };
    }

    if (OWNER_EMAILS.has(email)) {
      return { ok: true, email };
    }

    // Verify user is an active employee in Supabase (using their own RLS-scoped JWT)
    const empRes = await fetch(
      `${supabaseUrl}/rest/v1/employees?select=status&email=ilike.${encodeURIComponent(email)}&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Accept-Profile': 'hr',
        },
      }
    );

    if (!empRes.ok) {
      return { ok: false, status: 403, error: 'Forbidden' };
    }

    const rows = await empRes.json();
    const emp = Array.isArray(rows) ? rows[0] : null;
    if (!emp || emp.status === 'Inativo' || emp.status === 'Suspenso') {
      return { ok: false, status: 403, error: 'Inactive or unauthorized staff' };
    }

    return { ok: true, email };
  } catch {
    return { ok: false, status: 401, error: 'Session verification failed' };
  }
}

function resolveApiKey(overrideKey) {
  const candidate =
    overrideKey ||
    process.env.GEMINI_API_KEY ||
    process.env.API_KEY ||
    '';
  return typeof candidate === 'string' ? candidate.trim() : '';
}

function isPlaceholderKey(apiKey) {
  return (
    !apiKey ||
    apiKey === 'YOUR_GEMINI_API_KEY' ||
    apiKey === 'your-gemini-api-key' ||
    apiKey.length < 10
  );
}

async function executeStrict(
  prompt,
  systemInstruction,
  { apiKey: overrideKey, model = process.env.GEMINI_MODEL || 'gemini-2.5-flash', maxRetries = 2 } = {}
) {
  const apiKey = resolveApiKey(overrideKey);
  if (isPlaceholderKey(apiKey)) {
    return {
      ok: false,
      status: 503,
      error: 'GEMINI_NOT_CONFIGURED',
      message: 'Chave Gemini (GEMINI_API_KEY) não configurada no servidor. Adicione-a nos Segredos para gerar descrições com IA.',
    };
  }

  let activeModel = model;
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: activeModel,
        contents: prompt,
        config: {
          systemInstruction: systemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
          temperature: 0.75,
          topP: 0.95,
        },
      });

      const generated = (response.text || '').trim();
      if (!generated) {
        return {
          ok: false,
          status: 502,
          error: 'EMPTY_RESPONSE',
          message: 'A IA não devolveu texto. Tente adicionar mais detalhes e gerar novamente.',
        };
      }
      return { ok: true, text: generated };
    } catch (error) {
      const errorMsg = error?.message || String(error);

      if (
        (errorMsg.includes('404') || errorMsg.toLowerCase().includes('not found')) &&
        activeModel !== 'gemini-2.5-flash'
      ) {
        activeModel = 'gemini-2.5-flash';
        continue;
      }

      if (
        errorMsg.includes('400') ||
        errorMsg.includes('403') ||
        errorMsg.includes('API key not valid') ||
        errorMsg.includes('API_KEY_INVALID')
      ) {
        return {
          ok: false,
          status: 502,
          error: 'GEMINI_AUTH_ERROR',
          message: 'Chave Gemini inválida ou sem permissão no servidor.',
        };
      }

      if (
        (errorMsg.includes('500') ||
          errorMsg.includes('503') ||
          errorMsg.includes('fetch') ||
          errorMsg.includes('Network')) &&
        i < maxRetries - 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, Math.pow(2, i) * 800));
        continue;
      }
      break;
    }
  }

  return {
    ok: false,
    status: 502,
    error: 'GEMINI_UNAVAILABLE',
    message: 'Serviço de IA temporariamente indisponível. Tente novamente em instantes.',
  };
}

async function executeWithRetry(prompt, systemInstruction, options = {}) {
  const result = await executeStrict(prompt, systemInstruction, options);
  if (result.ok) return result.text;
  if (result.error === 'GEMINI_NOT_CONFIGURED') return FALLBACK_NOT_CONFIGURED;
  if (result.error === 'GEMINI_AUTH_ERROR') return FALLBACK_AUTH_ERROR;
  return FALLBACK_GENERIC;
}

function sendJson(res, statusCode, data) {
  const payload = JSON.stringify(data);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }

    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function safeText(value, fallback = '', maxLen = 8000) {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLen);
}

function safeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Handles all /api/gemini/* server routes for both Vite dev/preview middleware and Node production server.
 * Returns true if the request path matched /api/gemini/* and was handled.
 */
export async function handleGeminiRequest(req, res, options = {}) {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (!pathname.startsWith('/api/gemini')) {
    return false;
  }

  const route = pathname.slice('/api/gemini'.length) || '/';

  if (req.method === 'GET' && route === '/health') {
    const apiKey = resolveApiKey(options.apiKey);
    sendJson(res, 200, {
      ok: true,
      configured: !isPlaceholderKey(apiKey),
    });
    return true;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  const clientIp = getClientIp(req);
  if (!checkRateLimit(clientIp)) {
    sendJson(res, 429, { error: 'Too many requests' });
    return true;
  }

  const authCheck = await verifyAuthenticatedStaff(req, options);
  if (!authCheck.ok) {
    sendJson(res, authCheck.status, { error: authCheck.error });
    return true;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err?.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Payload too large' });
      return true;
    }
    sendJson(res, 400, { error: 'Invalid JSON payload' });
    return true;
  }

  try {
    let text = FALLBACK_GENERIC;

    switch (route) {
      case '/strategic-insight': {
        const context = safeText(body.context, '');
        const prompt = `Analise estes dados da Monte Imobiliária e forneça uma diretriz executiva curta (máx 2 frases): ${context}.`;
        text = await executeWithRetry(prompt, undefined, options);
        break;
      }

      case '/financial-insights': {
        const financialData = body.financialData && typeof body.financialData === 'object' ? body.financialData : {};
        const revenue = safeNumber(financialData.revenue);
        const expenses = safeNumber(financialData.expenses);
        const profit = safeNumber(financialData.profit);
        const receivable = safeNumber(financialData.receivable);
        const prompt = `Analise estes indicadores financeiros da Monte Imobiliária e forneça 3 insights estratégicos rápidos em Português de Moçambique. 
  Dados: Receita: ${revenue}MT, Despesa: ${expenses}MT, Lucro: ${profit}MT, Pendentes: ${receivable}MT.`;
        text = await executeWithRetry(prompt, undefined, options);
        break;
      }

      case '/chat': {
        const userMessage = safeText(body.userMessage, '');
        if (!userMessage.trim()) {
          sendJson(res, 400, { error: 'userMessage is required' });
          return true;
        }
        const businessData = body.businessData && typeof body.businessData === 'object' ? body.businessData : {};
        const revenue = safeNumber(businessData.revenue);
        const expenses = safeNumber(businessData.expenses);
        const employees = safeNumber(businessData.employees);
        const properties = safeNumber(businessData.properties);
        const system = `Você é o Monte AI, o cérebro estratégico do ERP Monte Imobiliária. 
  Dados Atuais: Receitas ${revenue}MT, Despesas ${expenses}MT, Staff ${employees}, Imóveis ${properties}.
  Contexto: Beira, Moçambique. Seja profissional, direto e use Português de Moçambique quando apropriado.`;
        text = await executeWithRetry(userMessage, system, options);
        break;
      }

      case '/property-description': {
        const title = safeText(body.title, '').trim();
        const type = safeText(body.type, '').trim();
        const dealType = safeText(body.dealType, '').trim();
        const location = safeText(body.location, '').trim();
        const status = safeText(body.status, '').trim();
        const price = safeNumber(body.price);
        const oldPrice = safeNumber(body.oldPrice);
        const isPromo = Boolean(body.isPromo);
        const area = safeNumber(body.area);
        const bedrooms = safeNumber(body.bedrooms);
        const bathrooms = safeNumber(body.bathrooms);
        const amenities = Array.isArray(body.amenities)
          ? body.amenities.map((a) => safeText(a, '').trim()).filter(Boolean)
          : [];
        const nearby = Array.isArray(body.nearby)
          ? body.nearby
              .map((n) => {
                if (!n || typeof n !== 'object') return '';
                const label = safeText(n.label, '').trim();
                const dist = safeText(n.distance, '').trim();
                return label ? (dist ? `${label} (${dist})` : label) : '';
              })
              .filter(Boolean)
          : [];
        const currentDescription = safeText(body.currentDescription, '').trim();

        if (!title && !location && !currentDescription && !type) {
          sendJson(res, 400, {
            error: 'MISSING_FIELDS',
            message: 'Preencha pelo menos o título, localização ou alguns dizeres iniciais para gerar a descrição.',
          });
          return true;
        }

        const detailsLines = [
          title ? `- Título Comercial: ${title}` : '',
          type ? `- Tipo de Imóvel: ${type}` : '',
          dealType ? `- Finalidade: ${dealType}` : '',
          location ? `- Localização: ${location}` : '',
          price > 0 ? `- Preço: ${price.toLocaleString('pt-MZ')} MT${isPromo && oldPrice > price ? ` (Em promoção; preço anterior: ${oldPrice.toLocaleString('pt-MZ')} MT)` : ''}` : '',
          area > 0 ? `- Área: ${area} m²` : '',
          bedrooms > 0 ? `- Quartos: ${bedrooms}` : '',
          bathrooms > 0 ? `- Casas de banho / Banheiros: ${bathrooms}` : '',
          status ? `- Estado: ${status}` : '',
          amenities.length > 0 ? `- Atributos & Comodidades: ${amenities.join(', ')}` : '',
          nearby.length > 0 ? `- Proximidades & Pontos de Interesse: ${nearby.join(', ')}` : '',
          currentDescription ? `- Dizeres / Notas já preenchidas pelo administrador: "${currentDescription}"` : '',
        ].filter(Boolean).join('\n');

        const system =
          'Você é um especialista em marketing imobiliário de alto padrão da Monte Imobiliária em Moçambique. Escreva descrições comerciais claras, elegantes, persuasivas e naturais em Português de Moçambique.';
        const prompt = `Redija uma descrição comercial completa e bem estruturada para este imóvel com base ESTRITAMENTE nos dados e dizeres fornecidos abaixo.

DADOS PREENCHIDOS DO IMÓVEL:
${detailsLines}

REGRAS OBRIGATÓRIAS:
- Use EXCLUSIVAMENTE as informações e dizeres fornecidos acima. Não invente comodidades, divisões, acabamentos, preços ou distâncias que não estejam listados.
- Se houver dizeres ou rascunho já preenchido pelo administrador, aproveite-os integralmente, melhorando a fluidez, o vocabulário e a força comercial.
- Organize em 2 a 4 parágrafos bem legíveis, prontos para exibição na página de detalhes do imóvel.
- Escreva apenas texto limpo (NÃO use Markdown como #, **, * ou tags HTML).
- Comece diretamente com o texto da descrição.`;

        const result = await executeStrict(prompt, system, options);
        if (!result.ok) {
          sendJson(res, result.status, { error: result.error, message: result.message });
          return true;
        }
        text = result.text;
        break;
      }

      case '/job-description': {
        const jobTitle = safeText(body.jobTitle, '').trim();
        const area = safeText(body.area, '').trim();
        const type = safeText(body.type, '').trim();
        const location = safeText(body.location, '').trim();
        const salary = safeText(body.salary, '').trim();
        const rawCurrent = safeText(body.currentDescription, '').trim();
        const plainDraft = rawCurrent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

        if (!jobTitle && !plainDraft) {
          sendJson(res, 400, {
            error: 'MISSING_FIELDS',
            message: 'Indique pelo menos o título da vaga ou alguns dizeres iniciais para gerar com IA.',
          });
          return true;
        }

        const vacancyDetails = [
          jobTitle ? `- Título da Vaga / Cargo: ${jobTitle}` : '',
          area ? `- Área / Sector: ${area}` : '',
          type ? `- Tipo de Contrato: ${type}` : '',
          location ? `- Localização: ${location}` : '',
          salary ? `- Remuneração / Salário: ${salary}` : '',
          plainDraft ? `- Dizeres / Notas já preenchidas pelo administrador: "${plainDraft}"` : '',
        ].filter(Boolean).join('\n');

        const system =
          'Você é um especialista em Recursos Humanos e Recrutamento Corporativo da Monte Imobiliária em Moçambique.';
        const prompt = `Gere uma descrição de vaga PROFISSIONAL e completa para a Monte Imobiliária com base nos dados e dizeres preenchidos abaixo:

${vacancyDetails}

REGRAS E FORMATAÇÃO OBRIGATÓRIA (HTML):
- Respeite e incorpore todos os dados preenchidos acima (cargo, área, tipo de contrato, localização, remuneração) e quaisquer notas/dizeres fornecidos pelo administrador.
- Use <h1> para o título principal da oportunidade.
- Use <h2> para secções como "Sobre a Oportunidade", "Responsabilidades", "Qualificações e Requisitos" e "O que Oferecemos".
- Use <ul> e <li> para listas de requisitos, responsabilidades e benefícios.
- Use <b> para destacar palavras-chave importantes.
- NÃO use caracteres markdown como # ou **. Use APENAS TAGS HTML puras.
- Comece a resposta diretamente com o conteúdo em HTML.
- Use Português de Moçambique claro e profissional.`;

        const result = await executeStrict(prompt, system, options);
        if (!result.ok) {
          sendJson(res, result.status, { error: result.error, message: result.message });
          return true;
        }
        text = result.text;
        break;
      }

      case '/suggest-task': {
        const userPrompt = safeText(body.userPrompt, '');
        if (!userPrompt.trim()) {
          sendJson(res, 400, { error: 'userPrompt is required' });
          return true;
        }
        const system = `Você é o Coordenador de Operações da Monte Imobiliária. Sua missão é transformar pedidos simples em tarefas estruturadas.
  Formato de resposta obrigatório:
  TITULO: [Título curto e profissional]
  PRIORIDADE: [Alta, Média ou Baixa]
  DESCRICAO: [Lista de passos técnicos ou descrição detalhada]`;
        const prompt = `Transforme este pedido em uma tarefa de gestão: "${userPrompt}"`;
        text = await executeWithRetry(prompt, system, options);
        break;
      }

      case '/enrich-task': {
        const title = safeText(body.title, '');
        const currentDesc = safeText(body.currentDesc, '');
        const system =
          'Você é um Redator Técnico Especializado da Monte Imobiliária. Melhore a descrição de tarefas para que fiquem profissionais, claras e executáveis.';
        const prompt = `Enriqueça tecnicamente esta tarefa: Título: "${title}". Descrição atual: "${currentDesc}". Forneça apenas a nova descrição.`;
        text = await executeWithRetry(prompt, system, options);
        break;
      }

      default:
        sendJson(res, 404, { error: 'Unknown Gemini endpoint' });
        return true;
    }

    sendJson(res, 200, { text });
    return true;
  } catch (err) {
    console.error('Server Gemini handler error:', err?.message || err);
    sendJson(res, 200, { text: FALLBACK_GENERIC });
    return true;
  }
}
