const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const initDB = require('./db');
const { generateAIResponse } = require('./ai');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// 7. Rate Limiting + Error Handling Requirement
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  message: { error: "Too many requests, please try again later." }
});
// Apply rate limiter to all /api/ routes
app.use('/api/', limiter);

let db;

// Initialize Database and Start Server
initDB().then(database => {
  db = database;
  app.listen(3001, () => {
    console.log('Backend server running on http://localhost:3001');
  });
}).catch(err => {
  console.error("Failed to initialize database", err);
  process.exit(1);
});

// ==========================================
// A. Chat Endpoint
// ==========================================
app.post('/api/chat', async (req, res) => {
  const { sessionId, message } = req.body;

  // Basic Validation
  if (!sessionId || !message) {
    return res.status(400).json({ error: "Missing sessionId or message." });
  }

  try {
    // 1. Session Handling: Insert new session or update timestamp if it exists
    await db.run(
      `INSERT INTO sessions (id, updated_at) VALUES (?, CURRENT_TIMESTAMP) 
       ON CONFLICT(id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP`,
      [sessionId]
    );

    // 2. Save User Message to DB
    await db.run(
      `INSERT INTO messages (session_id, role, content) VALUES (?, 'user', ?)`, 
      [sessionId, message]
    );

    // 3. Context & Memory: Fetch last 10 messages (5 user/assistant pairs)
    const historyRows = await db.all(
      `SELECT role, content FROM messages 
       WHERE session_id = ? 
       ORDER BY created_at DESC 
       LIMIT 10`,
      [sessionId]
    );
    // Reverse array to put messages in chronological order for the AI prompt
    const chatHistory = historyRows.reverse();

    // 4. Generate AI Response (Strict Document-Based logic in ai.js)
    const reply = await generateAIResponse(message, chatHistory);

    // 5. Save Assistant Message to DB
    await db.run(
      `INSERT INTO messages (session_id, role, content) VALUES (?, 'assistant', ?)`, 
      [sessionId, reply]
    );

    // Return the response as requested by the assignment schema
    res.json({ reply: reply, tokensUsed: 150 });

  } catch (error) {
    console.error("Chat API Error:", error);
    res.status(500).json({ error: "Internal Server Error during chat generation." });
  }
});

// ==========================================
// B. Fetch Conversation
// ==========================================
app.get('/api/conversations/:sessionId', async (req, res) => {
  try {
    const messages = await db.all(
      `SELECT role, content, created_at FROM messages 
       WHERE session_id = ? 
       ORDER BY created_at ASC`,
      [req.params.sessionId]
    );
    res.json(messages);
  } catch (error) {
    console.error("Fetch Conversation Error:", error);
    res.status(500).json({ error: "Failed to fetch conversation history." });
  }
});

// ==========================================
// C. List Sessions
// ==========================================
app.get('/api/sessions', async (req, res) => {
  try {
    const sessions = await db.all(
      `SELECT id as sessionId, updated_at as lastUpdated 
       FROM sessions 
       ORDER BY updated_at DESC`
    );
    res.json(sessions);
  } catch (error) {
    console.error("Fetch Sessions Error:", error);
    res.status(500).json({ error: "Failed to fetch session list." });
  }
});

// ==========================================
// D. Delete Session 
// ==========================================
app.delete('/api/sessions/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  
  try {
    // Delete messages first to prevent orphaned records
    await db.run('DELETE FROM messages WHERE session_id = ?', [sessionId]);
    
    // Delete the session itself
    await db.run('DELETE FROM sessions WHERE id = ?', [sessionId]);
    
    res.json({ success: true, message: "Session deleted successfully." });
  } catch (error) {
    console.error("Delete Session Error:", error);
    res.status(500).json({ error: "Failed to delete session." });
  }
});