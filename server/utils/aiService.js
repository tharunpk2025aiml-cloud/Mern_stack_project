const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have', 'he',
  'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were', 'will',
  'with', 'what', 'when', 'where', 'which', 'who', 'why', 'how', 'can', 'could', 'should',
  'would', 'do', 'does', 'did', 'this', 'these', 'those', 'about', 'into', 'than', 'then',
  'there', 'their', 'they', 'them', 'you', 'your', 'we', 'our', 'i', 'me', 'my',
]);

const tokenize = (text) => {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
};

const splitIntoChunks = (text, maxChunkChars = 700) => {
  if (!text) return [];
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';

  for (const para of paragraphs) {
    if (para.length > maxChunkChars) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      const sentences = para.match(/[^.!?]+[.!?]?/g) || [para];
      let sentenceBuf = '';
      for (const s of sentences) {
        const trimmed = s.trim();
        if (!trimmed) continue;
        if ((sentenceBuf + ' ' + trimmed).trim().length > maxChunkChars && sentenceBuf) {
          chunks.push(sentenceBuf.trim());
          sentenceBuf = trimmed;
        } else {
          sentenceBuf = (sentenceBuf + ' ' + trimmed).trim();
        }
      }
      if (sentenceBuf) chunks.push(sentenceBuf.trim());
    } else if ((current + '\n' + para).trim().length > maxChunkChars && current) {
      chunks.push(current);
      current = para;
    } else {
      current = current ? `${current}\n${para}` : para;
    }
  }
  if (current) chunks.push(current);
  return chunks;
};

const retrieveRelevantChunks = (question, documents = [], topK = 5) => {
  const queryTokens = tokenize(question);
  if (queryTokens.length === 0) return [];

  const querySet = new Set(queryTokens);
  const scored = [];

  for (const doc of documents) {
    if (!doc.extractedText || !doc.extractedText.trim()) continue;
    const chunks = splitIntoChunks(doc.extractedText);
    for (const chunk of chunks) {
      const chunkTokens = tokenize(chunk);
      if (chunkTokens.length === 0) continue;

      let matchCount = 0;
      const matchedTerms = new Set();
      for (const tok of chunkTokens) {
        if (querySet.has(tok)) {
          matchCount += 1;
          matchedTerms.add(tok);
        }
      }

      // Bonus for exact phrase or substring match
      const lowerChunk = chunk.toLowerCase();
      const lowerQuestion = question.toLowerCase().trim();
      const phraseBonus = lowerQuestion.length > 4 && lowerChunk.includes(lowerQuestion) ? 5 : 0;

      if (matchedTerms.size > 0 || phraseBonus > 0) {
        const coverage = matchedTerms.size / querySet.size;
        const score = coverage * 10 + Math.min(matchCount, 6) * 0.5 + phraseBonus;
        scored.push({
          documentName: doc.originalName,
          chunk,
          score,
          matchedCount: matchedTerms.size,
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
};

const detectProvider = () => {
  const apiKey = (process.env.AI_API_KEY || '').trim();
  if (!apiKey) return null;

  const configured = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (configured === 'openai' || configured === 'gemini') {
    return { provider: configured, apiKey };
  }
  if (apiKey.startsWith('sk-')) {
    return { provider: 'openai', apiKey };
  }
  return { provider: 'gemini', apiKey };
};

const callExternalAI = async (systemPrompt, userPrompt) => {
  const config = detectProvider();
  if (!config) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  try {
    if (config.provider === 'openai') {
      const model = process.env.AI_MODEL || 'gpt-4o-mini';
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`OpenAI API error (${response.status}): ${errBody.slice(0, 200)}`);
      }
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error('OpenAI returned an empty response');
      return { text, provider: `openai:${model}` };
    }

    // Gemini REST API
    const model = process.env.AI_MODEL || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join('\n')
      .trim();
    if (!text) throw new Error('Gemini returned an empty response');
    return { text, provider: `gemini:${model}` };
  } finally {
    clearTimeout(timeoutId);
  }
};

const buildLocalSummary = ({ title, description, status, priority, dueDate, documents = [] }) => {
  const parts = [];
  parts.push(`Task "${title}" is currently ${status} with ${priority} priority.`);

  if (dueDate) {
    const d = new Date(dueDate);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      parts.push(`Target due date: ${dd}-${mm}-${yyyy}.`);
    }
  }

  const desc = (description || '').trim();
  if (desc) {
    const sentences = desc
      .replace(/\s+/g, ' ')
      .match(/[^.!?]+[.!?]?/g) || [desc];
    const keySentences = sentences.map((s) => s.trim()).filter(Boolean).slice(0, 3);
    if (keySentences.length > 0) {
      parts.push(`Description highlights: ${keySentences.join(' ')}`);
    }
  } else {
    parts.push('No detailed task description has been provided yet.');
  }

  const docsWithText = documents.filter((doc) => doc.extractedText && doc.extractedText.trim());
  if (docsWithText.length > 0) {
    const docHighlights = docsWithText.slice(0, 3).map((doc) => {
      const firstSentences = (doc.extractedText.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]?/g) || [])
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join(' ');
      return `${doc.originalName}: ${firstSentences.slice(0, 220)}${firstSentences.length > 220 ? '...' : ''}`;
    });
    parts.push(`Document insights (${docsWithText.length} file${docsWithText.length > 1 ? 's' : ''}): ${docHighlights.join(' | ')}`);
  }

  return parts.join('\n\n');
};

const summarizeTaskContent = async ({ title, description, status, priority, dueDate, documents = [] }) => {
  const hasKey = Boolean((process.env.AI_API_KEY || '').trim());

  const docContext = documents
    .filter((d) => d.extractedText && d.extractedText.trim())
    .map((d) => `Document: ${d.originalName}\n${d.extractedText.slice(0, 4000)}`)
    .join('\n\n---\n\n');

  if (!hasKey) {
    const summary = buildLocalSummary({ title, description, status, priority, dueDate, documents });
    return {
      summary,
      provider: 'local-fallback',
      isFallback: true,
      notice: 'Local extractive summary generated because AI_API_KEY is not configured.',
    };
  }

  const systemPrompt =
    'You are a concise project assistant inside PulseWorks AI. Summarize the provided task and any attached document excerpts clearly in 3-5 bullet points or short paragraphs. Only state facts present in the provided content. Do not invent details.';

  const userPrompt = [
    `Title: ${title}`,
    `Status: ${status}`,
    `Priority: ${priority}`,
    dueDate ? `Due Date: ${new Date(dueDate).toISOString().split('T')[0]}` : 'Due Date: Not set',
    `Description:\n${description || 'No description provided.'}`,
    docContext ? `\nAttached Queryable Documents:\n${docContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const result = await callExternalAI(systemPrompt, userPrompt);
  return {
    summary: result.text,
    provider: result.provider,
    isFallback: false,
    notice: null,
  };
};

const answerDocumentQuestion = async ({ question, documents = [] }) => {
  const docsWithText = documents.filter((d) => d.extractedText && d.extractedText.trim());
  const hasKey = Boolean((process.env.AI_API_KEY || '').trim());

  if (docsWithText.length === 0) {
    return {
      answer:
        'No queryable documents with extracted text are attached to this task. Upload a PDF, DOCX, TXT, or Markdown document in the Ask Your Documents panel to ask questions.',
      sources: [],
      sufficientInformation: false,
      provider: hasKey ? 'grounding-check' : 'local-fallback',
      isFallback: !hasKey,
    };
  }

  const relevantChunks = retrieveRelevantChunks(question, docsWithText, 5);

  if (relevantChunks.length === 0) {
    return {
      answer:
        'The uploaded documents do not contain sufficient information to answer this question.',
      sources: [],
      sufficientInformation: false,
      provider: hasKey ? 'grounding-check' : 'local-fallback',
      isFallback: !hasKey,
    };
  }

  const uniqueSourcesMap = new Map();
  for (const item of relevantChunks) {
    if (!uniqueSourcesMap.has(item.documentName)) {
      uniqueSourcesMap.set(item.documentName, {
        documentName: item.documentName,
        excerpt: item.chunk.slice(0, 280) + (item.chunk.length > 280 ? '...' : ''),
      });
    }
  }
  const sources = Array.from(uniqueSourcesMap.values());

  if (!hasKey) {
    // Local grounded extractive answer
    const topSnippets = relevantChunks
      .slice(0, 3)
      .map((item) => `[${item.documentName}] ${item.chunk}`)
      .join('\n\n');

    return {
      answer: `Based on the uploaded document content (local retrieval fallback — AI_API_KEY not configured):\n\n${topSnippets}`,
      sources,
      sufficientInformation: true,
      provider: 'local-fallback',
      isFallback: true,
    };
  }

  const contextBlock = relevantChunks
    .map((c, idx) => `[Source ${idx + 1}: ${c.documentName}]\n${c.chunk}`)
    .join('\n\n---\n\n');

  const systemPrompt =
    'You are a strictly grounded document Q&A assistant. Answer the user question using ONLY the provided document excerpts. If the excerpts do not contain enough information to answer the question, respond: "The uploaded documents do not contain sufficient information to answer this question." Never invent facts or cite documents not listed in the excerpts.';

  const userPrompt = `Question: ${question}\n\nDocument Excerpts:\n${contextBlock}`;
  const aiResult = await callExternalAI(systemPrompt, userPrompt);

  const insufficient = /do not contain sufficient information|cannot be determined from the/i.test(
    aiResult.text
  );

  return {
    answer: aiResult.text,
    sources: insufficient ? [] : sources,
    sufficientInformation: !insufficient,
    provider: aiResult.provider,
    isFallback: false,
  };
};

module.exports = {
  summarizeTaskContent,
  answerDocumentQuestion,
  retrieveRelevantChunks,
};

