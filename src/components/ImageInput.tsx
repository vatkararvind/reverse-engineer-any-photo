import React, { useState, useRef, useEffect } from 'react';
import { Upload, Link as LinkIcon, Image as ImageIcon, Loader2, ClipboardPaste } from 'lucide-react';

interface ImageInputProps {
  onImageReady: (base64: string, mimeType: string, userPrompt: string) => void;
  isLoading: boolean;
}

export function ImageInput({ onImageReady, isLoading }: ImageInputProps) {
  const [url, setUrl] = useState('');
  const [userPrompt, setUserPrompt] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef(userPrompt);

  // Keep ref in sync with state for the event listener
  useEffect(() => {
    promptRef.current = userPrompt;
  }, [userPrompt]);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Don't intercept paste if they are typing in an input/textarea (unless it's a file paste)
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (!e.clipboardData?.files?.length) {
          return;
        }
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          e.preventDefault();
          const file = items[i].getAsFile();
          if (!file) continue;
          
          setError('');
          const reader = new FileReader();
          reader.onloadend = () => {
            onImageReady(reader.result as string, file.type, promptRef.current);
          };
          reader.onerror = () => setError('Failed to read pasted image');
          reader.readAsDataURL(file);
          break;
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [onImageReady]);

  const getYouTubeId = (url: string) => {
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    return match ? match[1] : null;
  };

  const fetchImageWithProxy = async (targetUrl: string) => {
    try {
      const res = await fetch(targetUrl);
      if (res.ok) {
        const blob = await res.blob();
        if (blob.type.startsWith('image/')) return blob;
      }
    } catch (e) {
      // Direct fetch failed, fallback to proxies
    }

    const proxies = [
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`
    ];

    for (const proxy of proxies) {
      try {
        const res = await fetch(proxy);
        if (res.ok) {
          const blob = await res.blob();
          if (blob.type.startsWith('image/')) return blob;
        }
      } catch (e) {
        continue;
      }
    }
    throw new Error('Failed to fetch image');
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;
    setError('');

    try {
      const ytId = getYouTubeId(trimmedUrl);
      let blob: Blob;

      if (ytId) {
        try {
          blob = await fetchImageWithProxy(`https://img.youtube.com/vi/${ytId}/maxresdefault.jpg`);
        } catch {
          blob = await fetchImageWithProxy(`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`);
        }
      } else {
        blob = await fetchImageWithProxy(trimmedUrl);
      }

      const mimeType = blob.type || 'image/jpeg';
      if (!mimeType.startsWith('image/')) {
        setError('The link provided returned a web page instead of an image file. Please provide a direct image link or upload an image file.');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        onImageReady(reader.result as string, mimeType, userPrompt);
      };
      reader.onerror = () => setError('Failed to read image data');
      reader.readAsDataURL(blob);
    } catch (err) {
      setError('Could not load image from URL. Try uploading it instead or check if the link is valid.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const reader = new FileReader();
    reader.onloadend = () => {
      onImageReady(reader.result as string, file.type, userPrompt);
    };
    reader.onerror = () => setError('Failed to read file');
    reader.readAsDataURL(file);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-6 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-gray-900">Reference Image</h2>
        <p className="text-sm text-gray-500">
          Provide an image to extract design, colors, and style. You can also <strong className="text-gray-700">Ctrl+V / Cmd+V</strong> to paste an image directly from your clipboard.
        </p>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-100">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* URL Input */}
        <form onSubmit={handleUrlSubmit} className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">From URL</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <LinkIcon className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="block w-full pl-10 pr-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent sm:text-sm transition-shadow"
                disabled={isLoading}
              />
            </div>
            <button
              type="submit"
              disabled={!url || isLoading}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Fetch
            </button>
          </div>
        </form>

        {/* File Upload */}
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Upload File</label>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:border-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Upload className="h-4 w-4" />
            Choose from Gallery
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept="image/*"
            className="hidden"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-gray-100 space-y-3">
        <label className="block text-sm font-medium text-gray-700">Optional Prompt</label>
        <textarea
          value={userPrompt}
          onChange={(e) => setUserPrompt(e.target.value)}
          placeholder="Add specific instructions (e.g., 'Make it cyberpunk style' or 'Focus on the lighting')"
          className="block w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent sm:text-sm transition-shadow resize-none"
          rows={3}
          disabled={isLoading}
        />
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-2 text-sm text-blue-600 py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Analyzing image and generating prompt...
        </div>
      )}
    </div>
  );
}
