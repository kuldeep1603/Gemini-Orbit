require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Debug logging
console.log('API Key loaded:', process.env.GEMINI_API_KEY ? 'YES' : 'NO');
console.log('First 10 chars:', process.env.GEMINI_API_KEY?.substring(0, 10));
// router 
app.get('/', (req, res) => res.json({ ok: true }));

app.post('/api/analyze', async (req, res) => {
    try {
        const { text = '', role = 'assistant' } = req.body;
        if (!text || text.trim().length === 0) {
            return res.status(400).json({ error: "No text provided" });
        }

        console.log('Analyzing text:', text.substring(0, 50) + '...');
        console.log('Role:', role);

        const stressKeywords = ["stressed", "anxious", "overwhelmed", "panic", "can't", "cannot", "help me", "urgent"];
        const lower = text.toLowerCase();
        let stressScore = stressKeywords.reduce((s, k) => (lower.includes(k) ? Math.min(1, s + 0.25) : s), 0);
        if ((text.match(/[!?]{2,}/g) || []).length) stressScore = Math.min(1, stressScore + 0.15);
        if ((text.match(/[A-Z]{3,}/g) || []).length) stressScore = Math.min(1, stressScore + 0.1);

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            console.log('No API key found, using fallback');
            return res.json({
                emotion: stressScore > 0.3 ? "stressed" : "neutral",
                stressScore,
                reply: `(⚠ server not configured) Local analysis: detected ${stressScore > 0.3 ? "possible stress" : "no strong stress signals"}. Role "${role}" reply not available until server is configured with GEMINI_API_KEY.`
            });
        }

        // 2) Use Gemini API
        const systemPrompt = `You are a ${role} assistant. Analyze the user's message and respond with a JSON object containing:
1. emotion: a simple emotion label (like 'happy', 'sad', 'angry', 'anxious', 'neutral', 'excited', etc.)
2. stressScore: a number between 0 and 1 indicating stress level
3. reply: a helpful response in the style of a ${role}

Only respond with valid JSON. Example format:
{"emotion": "anxious", "stressScore": 0.7, "reply": "I understand you're feeling anxious about this. As your ${role}, I'd suggest..."}`;

        const userPrompt = `User message: "${text}"`;

        // Gemini API endpoint
        const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`;

        const payload = {
            contents: [{
                parts: [{
                    text: `${systemPrompt}\n\n${userPrompt}`
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 500,
            }
        };

        console.log('Making request to Gemini API...');

        const aiRes = await fetch(geminiEndpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload)
        });

        if (!aiRes.ok) {
            const errText = await aiRes.text();
            console.error("Gemini API error:", aiRes.status, errText);
            return res.json({
                emotion: stressScore > 0.3 ? "stressed" : "neutral",
                stressScore,
                reply: `Error from Gemini API (${aiRes.status}). Heuristic detected ${stressScore > 0.3 ? "possible stress" : "no strong stress signals"}.`
            });
        }

        const aiJson = await aiRes.json();
        console.log('Gemini API response:', JSON.stringify(aiJson, null, 2));

        // Extract text from Gemini response
        const assistantText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text || "No response from Gemini";

        console.log('Assistant text:', assistantText);

        // Try to parse JSON returned by the model
        let parsed = null;
        try {
            // Clean the response -
            const cleanText = assistantText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            parsed = JSON.parse(cleanText);
        } catch (e) {
            console.log('Failed to parse as JSON, trying to extract...');
            // attempt to extract JSON from text
            const maybeJson = assistantText.match(/\{[\s\S]*\}/);
            if (maybeJson) {
                try {
                    parsed = JSON.parse(maybeJson[0]);
                    console.log('Successfully extracted JSON');
                } catch (e2) {
                    console.log('JSON extraction also failed');
                    parsed = null;
                }
            }
        }

        if (parsed && parsed.reply) {
            console.log('Returning parsed response');
            return res.json({
                emotion: parsed.emotion || (stressScore > 0.3 ? "stressed" : "neutral"),
                stressScore: typeof parsed.stressScore === 'number' ? parsed.stressScore : stressScore,
                reply: parsed.reply
            });
        } else {
            console.log('Using fallback - raw assistant text');
            return res.json({
                emotion: stressScore > 0.3 ? "stressed" : "neutral",
                stressScore,
                reply: assistantText
            });
        }
    } catch (err) {
        console.error('Server error:', err);
        res.status(500).json({ error: "Server error", details: err.message });
    }
});

// listen 
app.listen(PORT, () => console.log(`Agentic backend listening on ${PORT}`));