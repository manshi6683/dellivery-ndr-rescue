const evalSessions = new Map();

export const saveEvalSession = (conversationId, apiKey) => {
  evalSessions.set(String(conversationId), apiKey);
};

export const getEvalSession = (conversationId) => {
  return evalSessions.get(String(conversationId)) || null;
};

export const deleteEvalSession = (conversationId) => {
  evalSessions.delete(String(conversationId));
};