import dotenv from "dotenv";
import express, { Request, Response } from "express";
import cors from "cors";
import { Groq } from "groq-sdk";
import path from "path";

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();
app.use(cors());
app.use(express.json());

const apiKey = process.env.GROQ_API_KEY;

console.log("API Key loaded:", apiKey ? "✅ YES" : "❌ NO");

if (!apiKey) {
  console.warn(
    "⚠️  GROQ_API_KEY not set! Get one free at https://console.groq.com"
  );
}

const groq = new Groq({
  apiKey: apiKey || "dummy-key",
});

// Store conversation context per user
interface UserContext {
  partner1Name?: string;
  partner2Name?: string;
  talkingPerson?: string;
  relationship?: string;
  conversationHistory: Array<{ role: string; content: string }>;
}

const userContexts: Map<string, UserContext> = new Map();

function getUserContext(userId: string): UserContext {
  if (!userContexts.has(userId)) {
    userContexts.set(userId, {
      conversationHistory: [],
    });
  }
  return userContexts.get(userId)!;
}

app.post("/api/chat", async (req: Request, res: Response) => {
  const { message, userId = "default" } = req.body;

  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  try {
    if (!apiKey) {
      res.json({
        reply: "I'm here to help! (Please set GROQ_API_KEY)",
      });
      return;
    }

    const context = getUserContext(userId);

    // Check if we have all required info
    if (!context.partner1Name || !context.partner2Name || !context.talkingPerson || !context.relationship) {
      // Ask for missing information
      if (!context.partner1Name) {
        context.conversationHistory.push({ role: "user", content: message });
        context.partner1Name = message;
        context.conversationHistory.push({
          role: "assistant",
          content: "Thank you! What's your partner's name?",
        });
        res.json({ reply: "Thank you! What's your partner's name?" });
        return;
      }

      if (!context.partner2Name) {
        context.conversationHistory.push({ role: "user", content: message });
        context.partner2Name = message;
        context.conversationHistory.push({
          role: "assistant",
          content: `Nice to meet you both! Who is asking this question - ${context.partner1Name} or ${context.partner2Name}?`,
        });
        res.json({
          reply: `Nice to meet you both! Who is asking this question - ${context.partner1Name} or ${context.partner2Name}?`,
        });
        return;
      }

      if (!context.talkingPerson) {
        context.conversationHistory.push({ role: "user", content: message });
        context.talkingPerson = message;
        context.conversationHistory.push({
          role: "assistant",
          content: `Perfect! What is your current relationship status? (Dating, Engaged, Married, etc.)`,
        });
        res.json({
          reply: `Perfect! What is your current relationship status? (Dating, Engaged, Married, etc.)`,
        });
        return;
      }

      if (!context.relationship) {
        context.conversationHistory.push({ role: "user", content: message });
        context.relationship = message;
        context.conversationHistory.push({
          role: "assistant",
          content: `Wonderful! Now I have all the information I need. I'm ready to help you both with marriage and love consultancy. What's your question?`,
        });
        res.json({
          reply: `Wonderful! Now I have all the information I need. I'm ready to help you both with marriage and love consultancy. What's your question?`,
        });
        return;
      }
    }

    // Now we have all context, provide consultancy
    context.conversationHistory.push({ role: "user", content: message });

    const systemPrompt = `You are an expert marriage and love consultancy advisor. You are helping two people: ${context.partner1Name} and ${context.partner2Name}. 
${context.talkingPerson} is the one currently talking to you. They are in a ${context.relationship} relationship.
Provide wise, supportive, and compassionate guidance on their relationship, marriage planning, love matters, conflict resolution, and building a strong, lasting partnership. 
Give thoughtful advice that honors their love and helps them grow together. Be warm, understanding, and encouraging. 
Keep responses concise but helpful (2-3 sentences). Always celebrate their love and commitment.
Remember the context of this couple and refer to them by their names when appropriate.`;

    const messages = [
      { role: "system" as const, content: systemPrompt },
      ...context.conversationHistory.map((msg) => ({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      })),
    ];

    const chatCompletion = await groq.chat.completions.create({
      messages: messages,
      model: "llama-3.1-8b-instant",
      temperature: 0.7,
      max_tokens: 200,
    });

    const reply =
      chatCompletion.choices[0].message.content ||
      "I'm here to help your relationship flourish. 💕";

    context.conversationHistory.push({ role: "assistant", content: reply });
    res.json({ reply });
  } catch (error) {
    console.error("❌ Error calling Groq API:");
    console.error(error);
    if (error instanceof Error) {
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }
    res.status(500).json({
      reply: "I'm here to help! Please try again. 💕",
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

app.get("/api", (req: Request, res: Response) => {
  res.send("Welcome to Marriage & Love Consultancy Bot API");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Love Bot running on http://localhost:${PORT}`);
  if (!process.env.GROQ_API_KEY) {
    console.log("⚠️  GROQ_API_KEY not set. Get one free at https://console.groq.com");
  }
});
