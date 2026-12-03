import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Cloud Run container has nginx listening on 8080 proxying to 3000; Node must listen on 3000
const PORT = 3000;

// Generous payload limit to handle base64 image data
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Initialize Google GenAI client on the server with v1beta for full structured schema and model support
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Helper for calling Gemini with retry and fallback models on 503/429
async function generateContentWithRetryAndFallback(params: {
  contents: any[];
  config: any;
}) {
  // Use primary gemini-3.8-flash with fallback to gemini-2.5-flash and gemini-3.1-flash-lite
  const candidateModels = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-3.1-flash-lite'];
  let lastError: any = null;

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });

        if (response?.text) {
          return response;
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = String(err?.message || err);
        const isTransient =
          errMsg.includes('503') ||
          errMsg.includes('high demand') ||
          errMsg.includes('UNAVAILABLE') ||
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          errMsg.includes('fetch failed');

        console.warn(`[Gemini] ${model} attempt ${attempt} failed: ${errMsg}`);

        if (isTransient && attempt < 2) {
          // Exponential backoff
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        } else {
          // Proceed to next candidate model
          break;
        }
      }
    }
  }

  throw lastError;
}

// Endpoint to analyze image and generate detailed prompt data
app.post(['/api/analyze-image', '/api/analyze-image/'], async (req, res) => {
  try {
    const { base64Image, mimeType, userPrompt } = req.body;

    if (!base64Image) {
      return res.status(400).json({ error: 'Missing image data' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
    }

    // Extract raw base64 string if data URL prefix is included
    const rawBase64 = base64Image.includes(',')
      ? base64Image.split(',')[1]
      : base64Image;

    // Check if the input is mistakenly an HTML page instead of an image
    if (
      mimeType === 'text/html' ||
      base64Image.startsWith('data:text/html') ||
      rawBase64.startsWith('PCFET0') // Base64 for <!DO...
    ) {
      return res.status(400).json({
        error: 'The provided data is an HTML document, not an image. Please provide a direct image link or file.',
      });
    }

    const detectedMimeType = mimeType || 'image/png';

    const promptText = userPrompt
      ? `Analyze this image and the user's request: "${userPrompt}". Generate a detailed AI image generation prompt template that captures the design, color structure, and other aspects of the photo. Extract the primary colors and key attributes (background, climate, angle, tone, aspect ratio). If there is any text written in the image, extract it and include it in the template using a placeholder like [TEXT]. Provide alternative options for the attributes.`
      : `Analyze this image. Generate a detailed AI image generation prompt template that captures the design, color structure, and other aspects of the photo. Extract the primary colors and key attributes (background, climate, angle, tone, aspect ratio). If there is any text written in the image, extract it and include it in the template using a placeholder like [TEXT]. Provide alternative options for the attributes.`;

    const config = {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          template: {
            type: Type.STRING,
            description:
              'The prompt template with placeholders like [COLOR_1], [BACKGROUND], [CLIMATE], [ANGLE], [TONE], [ASPECT_RATIO], and [TEXT] if applicable.',
          },
          colors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: {
                  type: Type.STRING,
                  description: 'The placeholder ID, e.g., [COLOR_1]',
                },
                name: {
                  type: Type.STRING,
                  description: 'Description of the color, e.g., Primary Subject Color',
                },
                hex: {
                  type: Type.STRING,
                  description: 'Hex code of the color, e.g., #FF0000',
                },
              },
              required: ['id', 'name', 'hex'],
            },
          },
          attributes: {
            type: Type.OBJECT,
            properties: {
              background: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'The placeholder ID, e.g., [BACKGROUND]' },
                  value: {
                    type: Type.STRING,
                    description: 'The current background value extracted from the image',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '5 alternative background options',
                  },
                },
                required: ['id', 'value', 'options'],
              },
              climate: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'The placeholder ID, e.g., [CLIMATE]' },
                  value: {
                    type: Type.STRING,
                    description: 'The current climate/weather value extracted from the image',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '5 alternative climate options',
                  },
                },
                required: ['id', 'value', 'options'],
              },
              angle: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'The placeholder ID, e.g., [ANGLE]' },
                  value: {
                    type: Type.STRING,
                    description: 'The current camera angle extracted from the image',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '5 alternative angle options',
                  },
                },
                required: ['id', 'value', 'options'],
              },
              tone: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'The placeholder ID, e.g., [TONE]' },
                  value: {
                    type: Type.STRING,
                    description: 'The current tone/style extracted from the image',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: '5 alternative tone options',
                  },
                },
                required: ['id', 'value', 'options'],
              },
              aspectRatio: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING, description: 'The placeholder ID, e.g., [ASPECT_RATIO]' },
                  value: {
                    type: Type.STRING,
                    description: 'The current aspect ratio extracted from the image (e.g., 16:9, 1:1, 4:3, 9:16)',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Alternative aspect ratio options like 16:9, 1:1, 4:3, 9:16, 21:9',
                  },
                },
                required: ['id', 'value', 'options'],
              },
            },
            required: ['background', 'climate', 'angle', 'tone', 'aspectRatio'],
          },
          textInImage: {
            type: Type.OBJECT,
            description: 'Extracted text from the image, if any. Omit if no text is present.',
            properties: {
              id: { type: Type.STRING, description: 'The placeholder ID, e.g., [TEXT]' },
              value: { type: Type.STRING, description: 'The actual text written in the image' },
            },
            required: ['id', 'value'],
          },
        },
        required: ['template', 'colors', 'attributes'],
      },
    };

    const response = await generateContentWithRetryAndFallback({
      contents: [
        {
          inlineData: {
            data: rawBase64,
            mimeType: detectedMimeType,
          },
        },
        promptText,
      ],
      config,
    });

    const responseText = response.text;
    if (!responseText) {
      return res.status(500).json({ error: 'Failed to generate prompt data from model.' });
    }

    const parsedData = JSON.parse(responseText);
    return res.json(parsedData);
  } catch (error: any) {
    console.error('Gemini image analysis error:', error);
    const rawMsg = error?.message || '';
    let clientMessage = rawMsg || 'Failed to analyze image with Gemini';

    if (rawMsg.includes('503') || rawMsg.includes('high demand') || rawMsg.includes('UNAVAILABLE')) {
      clientMessage = 'The AI service is currently experiencing high demand. Please try again in a few moments.';
    } else if (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      clientMessage = 'Rate limit reached. Please wait a moment before trying again.';
    } else if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('403')) {
      clientMessage = 'Authentication error. Please check your API key in Settings > Secrets.';
    }

    return res.status(500).json({
      error: clientMessage,
    });
  }
});

// Health check endpoint
app.get(['/api/health', '/api/health/'], (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Explicit 404 for any unhandled /api route so it never returns SPA HTML
app.all('/api/*', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Setup Vite in development or static serving in production
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distPath, 'index.html');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not Found: dist/index.html is missing. Please run "npm run build".');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
