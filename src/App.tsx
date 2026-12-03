import React, { useState } from 'react';
import { ImageInput } from './components/ImageInput';
import { PromptEditor } from './components/PromptEditor';
import { analyzeImageAndGeneratePrompt, GeneratedPromptData } from './services/gemini';
import { Sparkles, RotateCcw } from 'lucide-react';

export default function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [promptData, setPromptData] = useState<GeneratedPromptData | null>(null);
  const [lastSubmission, setLastSubmission] = useState<{
    base64: string;
    mimeType: string;
    userPrompt: string;
  } | null>(null);

  const handleImageReady = async (base64: string, mimeType: string, userPrompt: string) => {
    setIsLoading(true);
    setError(null);
    setOriginalImage(base64);
    setPromptData(null);
    setLastSubmission({ base64, mimeType, userPrompt });

    try {
      const data = await analyzeImageAndGeneratePrompt(base64, mimeType, userPrompt);
      setPromptData(data);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to analyze image');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    if (lastSubmission) {
      handleImageReady(lastSubmission.base64, lastSubmission.mimeType, lastSubmission.userPrompt);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight text-gray-900">PromptCrafter AI</h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {!promptData && (
          <div className="max-w-2xl mx-auto text-center space-y-4 mb-8">
            <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              Reverse Engineer Any Image
            </h2>
            <p className="text-lg text-gray-600">
              Upload a photo or paste a URL to generate a highly detailed AI prompt. Customize colors, lighting, and style to make it your own.
            </p>
          </div>
        )}

        {error && (
          <div className="max-w-2xl mx-auto p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <span className="text-center sm:text-left">{error}</span>
            {lastSubmission && (
              <button
                type="button"
                onClick={handleRetry}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Try Again
              </button>
            )}
          </div>
        )}

        {!promptData ? (
          <ImageInput onImageReady={handleImageReady} isLoading={isLoading} />
        ) : (
          <div className="space-y-8">
            <div className="flex justify-center">
              <button
                onClick={() => {
                  setPromptData(null);
                  setOriginalImage(null);
                }}
                className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
              >
                ← Start Over with a New Image
              </button>
            </div>
            <PromptEditor data={promptData} originalImage={originalImage!} />
          </div>
        )}
      </main>
    </div>
  );
}
