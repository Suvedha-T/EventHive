const { GoogleGenAI } = require('@google/genai');
const { EVENT_CATEGORIES, EVENT_SCOPES } = require('../models/Event');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

const getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_google_gemini_api_key') {
    const err = new Error(
      'Google Gemini API key is not configured on the server.'
    );
    err.statusCode = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({ apiKey });
};

/**
 * Safely parse JSON returned by Gemini even if wrapped in markdown fences
 */
const parseJsonSafe = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_err) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_inner) {
        return null;
      }
    }
    return null;
  }
};

/**
 * Validate and normalize Gemini-extracted filters against strict allowlists
 */
const validateExtractedFilters = (rawFilters = {}, departments = [], userContext = {}) => {
  const validated = {
    keywords: [],
    category: null,
    eventScope: null,
    isFree: null,
    departmentIds: [],
    excludeDepartmentId: null,
    eligibleYear: null,
    startDate: null,
    endDate: null,
  };

  if (Array.isArray(rawFilters.keywords)) {
    validated.keywords = rawFilters.keywords
      .filter((k) => typeof k === 'string' && k.trim().length > 1)
      .map((k) => k.trim().slice(0, 50))
      .slice(0, 6);
  }

  if (
    typeof rawFilters.category === 'string' &&
    EVENT_CATEGORIES.includes(rawFilters.category)
  ) {
    validated.category = rawFilters.category;
  }

  if (
    typeof rawFilters.eventScope === 'string' &&
    EVENT_SCOPES.includes(rawFilters.eventScope)
  ) {
    validated.eventScope = rawFilters.eventScope;
  }

  if (typeof rawFilters.isFree === 'boolean') {
    validated.isFree = rawFilters.isFree;
  }

  if (Array.isArray(rawFilters.departmentCodes) && departments.length > 0) {
    const codeMap = new Map(
      departments.map((d) => [d.code.toUpperCase(), String(d._id)])
    );
    rawFilters.departmentCodes.forEach((code) => {
      if (typeof code === 'string') {
        const matched = codeMap.get(code.toUpperCase().trim());
        if (matched && !validated.departmentIds.includes(matched)) {
          validated.departmentIds.push(matched);
        }
      }
    });
  }

  if (rawFilters.excludeUserDepartment === true && userContext.departmentId) {
    validated.excludeDepartmentId = String(userContext.departmentId);
  }

  if (
    Number.isInteger(rawFilters.eligibleYear) &&
    rawFilters.eligibleYear >= 1 &&
    rawFilters.eligibleYear <= 5
  ) {
    validated.eligibleYear = rawFilters.eligibleYear;
  }

  if (typeof rawFilters.startDate === 'string') {
    const d = new Date(rawFilters.startDate);
    if (!Number.isNaN(d.getTime())) validated.startDate = d;
  }
  if (typeof rawFilters.endDate === 'string') {
    const d = new Date(rawFilters.endDate);
    if (!Number.isNaN(d.getTime())) {
      d.setHours(23, 59, 59, 999);
      validated.endDate = d;
    }
  }

  return validated;
};

/**
 * Step 1: Use Gemini Interactions API to extract structured MongoDB query filters from natural language
 */
const extractFiltersFromQuery = async ({ query, departments, userContext }) => {
  const client = getGenAIClient();
  const todayIso = new Date().toISOString().split('T')[0];
  const deptListText = departments
    .map((d) => `${d.code} (${d.name})`)
    .join(', ');

  const systemInstruction = `You are a search filter extractor for EventHive, a college event discovery platform.
Today's date is ${todayIso}.
Available departments: ${deptListText || 'CSE, AIML, ECE, EEE, MECH, CIVIL'}.
Allowed categories: ${EVENT_CATEGORIES.join(', ')}.
Allowed eventScopes: ${EVENT_SCOPES.join(', ')}.
User profile: departmentCode=${userContext.departmentCode || 'Unknown'}, year=${userContext.year || 'Unknown'}.

Extract ONLY a valid JSON object with these exact keys (use null or [] if not specified by user):
{
  "keywords": string[],
  "category": string | null,
  "eventScope": string | null,
  "isFree": boolean | null,
  "departmentCodes": string[],
  "excludeUserDepartment": boolean,
  "eligibleYear": number | null,
  "startDate": "YYYY-MM-DD" | null,
  "endDate": "YYYY-MM-DD" | null
}

Rules:
- For "next week", compute the exact YYYY-MM-DD startDate and endDate relative to ${todayIso}.
- For "from departments other than mine", set "excludeUserDepartment": true.
- For "second-year" or "2nd year", set "eligibleYear": 2.
- Output ONLY raw JSON, no extra prose.`;

  const interaction = await client.interactions.create({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    system_instruction: systemInstruction,
    input: query,
    store: false,
    generation_config: {
      temperature: 0.1,
    },
  });

  const parsed = parseJsonSafe(interaction.output_text);
  return validateExtractedFilters(parsed || {}, departments, userContext);
};

/**
 * Step 2: Use Gemini Interactions API to generate a grounded response using ONLY retrieved MongoDB events
 */
const generateGroundedRecommendation = async ({ query, events, userContext }) => {
  if (!events || events.length === 0) {
    return 'I searched all approved upcoming events in EventHive, and no matching events were found for your criteria. Try broadening your keywords, category, or date range.';
  }

  const client = getGenAIClient();

  const groundedCatalog = events.map((ev) => ({
    id: String(ev._id),
    title: ev.title,
    department: ev.department?.name || ev.department?.code || 'College',
    departmentCode: ev.department?.code || '',
    category: ev.category,
    eventScope: ev.eventScope,
    eventDate: new Date(ev.eventDate).toISOString().split('T')[0],
    startTime: ev.startTime,
    venue: ev.venue,
    registrationFee: ev.registrationFee,
    availableSeats: Math.max(0, (ev.maxCapacity || 0) - (ev.registeredCount || 0)),
    registrationDeadline: new Date(ev.registrationDeadline).toISOString().split('T')[0],
    eligibleYears: ev.eligibleYears,
    eligibilityCriteria: ev.eligibilityCriteria,
  }));

  const systemInstruction = `You are EventHive's AI Event Discovery Assistant for college students.
CRITICAL GROUNDING RULES:
1. You MUST ONLY mention and recommend events from the PROVIDED_EVENTS JSON list below.
2. NEVER invent events, dates, venues, fees, or URLs.
3. If an event has specific eligibility restrictions or limited seats, accurately reflect what is in PROVIDED_EVENTS.
4. Keep your response friendly, concise, and helpful (bullet points or short summary), referencing the exact event titles, dates, venues, and fees from PROVIDED_EVENTS.`;

  const prompt = `Student query: "${query}"
Student context: Department=${userContext.departmentCode || 'N/A'}, Year=${userContext.year || 'N/A'}

PROVIDED_EVENTS (ground truth from database):
${JSON.stringify(groundedCatalog, null, 2)}

Write a concise recommendation grounded strictly in PROVIDED_EVENTS.`;

  const interaction = await client.interactions.create({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: {
      temperature: 0.3,
    },
  });

  return interaction.output_text || 'Here are the matching approved events found in EventHive.';
};

module.exports = {
  extractFiltersFromQuery,
  generateGroundedRecommendation,
  validateExtractedFilters,
  parseJsonSafe,
};
