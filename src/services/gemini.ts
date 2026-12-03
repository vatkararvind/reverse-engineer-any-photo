export interface GeneratedPromptData {
  template: string;
  colors: {
    id: string;
    name: string;
    hex: string;
  }[];
  attributes: {
    background: { id: string; value: string; options: string[] };
    climate: { id: string; value: string; options: string[] };
    angle: { id: string; value: string; options: string[] };
    tone: { id: string; value: string; options: string[] };
    aspectRatio: { id: string; value: string; options: string[] };
  };
  textInImage?: {
    id: string;
    value: string;
  };
}

export async function analyzeImageAndGeneratePrompt(
  base64Image: string,
  mimeType: string,
  userPrompt?: string
): Promise<GeneratedPromptData> {
  const response = await fetch('/api/analyze-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      base64Image,
      mimeType,
      userPrompt,
    }),
  });

  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();

  // If the server returned an HTML page (e.g. during warmup, Nginx proxy error, or invalid route)
  if (!contentType.includes('application/json')) {
    if (rawText.includes('<!doctype') || rawText.includes('<html') || rawText.includes('<!DOCTYPE')) {
      throw new Error(
        'The server returned a webpage instead of JSON. The service may still be warming up or restarting. Please click "Try Again".'
      );
    }
    throw new Error(
      `Unexpected server response (${response.status}): ${rawText.slice(0, 150)}`
    );
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    throw new Error(
      'Failed to parse server response as JSON. Please click "Try Again".'
    );
  }

  if (!response.ok) {
    throw new Error(parsed?.error || `Request failed with status ${response.status}`);
  }

  return parsed as GeneratedPromptData;
}
