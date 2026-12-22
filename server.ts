import express from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // AI Twin Endpoint using Gemini API
  app.post('/api/ai-twin', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Valid prompt is required' });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        // Fallback response if GEMINI_API_KEY is not set yet
        res.json({
          reply:
            "I'm Sanjeev's AI Twin! Sanjeev is a Creative Developer & Growth Strategist with 7.1K+ LinkedIn followers, 200K+ X reach, 8+ shipped apps, Top 40 / 50,000 at Tata TYSIC, and high-density Figma UI design skills. Feel free to reach out directly via iamheresanjeev@gmail.com or +91 8668045519!",
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction =
        "You are Sanjeev's AI Twin for his Portfolio app. Sanjeev M is a Full Stack Developer & UI/UX Designer from Chennai with 7.1K+ LinkedIn followers, 200K+ X reach, 8+ apps built, 3.7M AI tokens shipped, 5 internships, and Top 40 / 50,000 recognition at Tata TYSIC (Rank 5). He also has high-density Figma UI/UX prototyping skills (40+ screens) and MERN stack engineering expertise. He won 2nd Place at INNOVARA'26 Startup Tech Pitch for FindBack — a live full-stack lost & found network with Supabase and Gemini AI. Other key live deployed projects include 'PCAS Student Portal', 'E-Commerce Platform', and 'Video Production Reel' (50+ edits in CapCut/Premiere). Maintain an articulate, confident, and professional engineering persona. Keep answers concise (1-3 scannable paragraphs max).";

      let replyText = '';
      try {
        // Primary model: gemini-3.8-flash
        const response = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            systemInstruction,
            temperature: 0.7,
          },
        });
        replyText = response.text || '';
      } catch (primaryErr: unknown) {
        console.warn('Primary model error, attempting fallback to gemini-3.1-flash-lite:', primaryErr);
        try {
          const fallbackResponse = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: prompt,
            config: {
              systemInstruction,
              temperature: 0.7,
            },
          });
          replyText = fallbackResponse.text || '';
        } catch (fallbackErr: unknown) {
          console.error('All AI models unavailable, returning smart portfolio response:', fallbackErr);
          replyText =
            "Sanjeev M is a Full Stack Developer & UI/UX Designer with 7.1K+ LinkedIn followers, 200K+ X reach, 8+ apps built, Top 40 / 50,000 at Tata TYSIC, and a proven track record including winning 2nd Place at INNOVARA'26 for FindBack. Feel free to recruit Sanjeev directly via iamheresanjeev@gmail.com or WhatsApp at +91 8668045519!";
        }
      }

      res.json({ reply: replyText || "Sanjeev M is ready to assemble and deploy mission-critical software. Contact via iamheresanjeev@gmail.com!" });
    } catch (err) {
      console.error('Error in /api/ai-twin:', err);
      res.json({
        reply:
          "Sanjeev M is a Full Stack Developer & UI/UX Designer with 7.1K+ LinkedIn followers, 200K+ X reach, Top 40 / 50,000 at Tata TYSIC, and a rich portfolio spanning the Vector Arts Academy (VVI) App, FindBack platform, and MERN backend architectures.",
      });
    }
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
