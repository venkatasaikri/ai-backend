// ai.js
const fs = require('fs');

// 1. Load the documents once when the server starts
const docs = JSON.parse(fs.readFileSync('./docs.json', 'utf8'));
const docsContext = docs.map(d => `Title: ${d.title}\nContent: ${d.content}`).join('\n\n');

async function generateAIResponse(userMessage, chatHistory) {
  // 2. Format the last 5 message pairs (10 messages)
  const historyText = chatHistory
    .map(msg => `${msg.role}: ${msg.content}`)
    .join('\n');

  // 3. Construct the Strict Prompt
  const systemPrompt = `
    You are a helpful customer support assistant. 
    You MUST answer the user's question ONLY using the information provided in the "DOCUMENT CONTENT" section below.
    If the user asks something that is NOT explicitly covered in the documents, you MUST respond exactly with:
    "Sorry, I don't have information about that."
    Do NOT hallucinate, guess, or use outside knowledge.

    --- DOCUMENT CONTENT ---
    ${docsContext}

    --- RECENT CHAT HISTORY ---
    ${historyText}
  `;

  // ======================================================================
  // REAL LLM INTEGRATION (Example using OpenAI):
  // ======================================================================
  /*
  const { OpenAI } = require('openai');
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage }
      ],
      temperature: 0.1 // Low temperature to prevent hallucinations
    });
    return response.choices[0].message.content;
  } catch (error) {
    throw new Error("LLM API failure");
  }
  */

  // ======================================================================
  // MOCK INTEGRATION (For local testing without API keys):
  // ======================================================================
  return new Promise((resolve) => {
    setTimeout(() => {
      const lowerMessage = userMessage.toLowerCase();
      if (lowerMessage.includes('password')) {
        resolve("Users can reset password from Settings > Security.");
      } else if (lowerMessage.includes('refund')) {
        resolve("Refunds are allowed within 7 days of purchase.");
      } else if (lowerMessage.includes('shipping')) {
         resolve("Standard shipping takes 3-5 business days. Expedited takes 1-2 days.");
      } else {
        // Strict fallback rule
        resolve("Sorry, I don't have information about that.");
      }
    }, 800); // Simulate network delay
  });
}

module.exports = { generateAIResponse };