import React, { useState, useEffect } from 'react';
import { GeneratedPromptData } from '../services/gemini';
import { Copy, Check, Wand2, Type as TypeIcon } from 'lucide-react';

interface PromptEditorProps {
  data: GeneratedPromptData;
  originalImage: string;
}

export function PromptEditor({ data, originalImage }: PromptEditorProps) {
  const [colors, setColors] = useState(data.colors);
  const [attributes, setAttributes] = useState(data.attributes);
  const [textInImage, setTextInImage] = useState(data.textInImage);
  const [copied, setCopied] = useState(false);

  // Reset state when data changes
  useEffect(() => {
    setColors(data.colors);
    setAttributes(data.attributes);
    setTextInImage(data.textInImage);
  }, [data]);

  const handleColorChange = (id: string, newHex: string) => {
    setColors(colors.map(c => c.id === id ? { ...c, hex: newHex } : c));
  };

  const handleAttributeChange = (key: keyof typeof attributes, newValue: string) => {
    setAttributes({
      ...attributes,
      [key]: { ...attributes[key], value: newValue }
    });
  };

  const generateFinalPrompt = () => {
    let finalPrompt = data.template;
    
    colors.forEach(c => {
      finalPrompt = finalPrompt.replace(new RegExp(c.id.replace(/\[/g, '\\[').replace(/\]/g, '\\]'), 'g'), c.hex);
    });

    Object.values(attributes).forEach(attr => {
      const typedAttr = attr as { id: string; value: string; options: string[] };
      finalPrompt = finalPrompt.replace(new RegExp(typedAttr.id.replace(/\[/g, '\\[').replace(/\]/g, '\\]'), 'g'), typedAttr.value);
    });

    if (textInImage && textInImage.id) {
      finalPrompt = finalPrompt.replace(new RegExp(textInImage.id.replace(/\[/g, '\\[').replace(/\]/g, '\\]'), 'g'), textInImage.value);
    }

    return finalPrompt;
  };

  const finalPrompt = generateFinalPrompt();

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(finalPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Left Column: Controls */}
      <div className="lg:col-span-4 space-y-6">
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-blue-500" />
            Extracted Colors
          </h3>
          <div className="space-y-4">
            {colors.map((color) => (
              <div key={color.id} className="flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-medium text-gray-500 truncate" title={color.name}>
                    {color.name}
                  </label>
                  <div className="text-sm font-mono text-gray-900">{color.hex}</div>
                </div>
                <input
                  type="color"
                  value={color.hex}
                  onChange={(e) => handleColorChange(color.id, e.target.value)}
                  className="h-10 w-14 p-1 rounded cursor-pointer border border-gray-200 bg-white"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <h3 className="font-semibold text-gray-900">Attributes</h3>
          <div className="space-y-4">
            {(Object.keys(attributes) as Array<keyof typeof attributes>).map((key) => {
              const attr = attributes[key];
              // Ensure the current value is in the options list
              const options = Array.from(new Set([attr.value, ...attr.options]));
              
              return (
                <div key={key} className="space-y-1.5">
                  <label className="block text-xs font-medium text-gray-500 capitalize">
                    {String(key).replace(/([A-Z])/g, ' $1').trim()}
                  </label>
                  <select
                    value={attr.value}
                    onChange={(e) => handleAttributeChange(key, e.target.value)}
                    className="block w-full pl-3 pr-10 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white appearance-none"
                  >
                    {options.map((opt, i) => (
                      <option key={i} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>

        {textInImage && textInImage.id && (
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <TypeIcon className="h-4 w-4 text-blue-500" />
              Text in Image
            </h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-gray-500">
                Edit the text that appears in the prompt
              </label>
              <textarea
                value={textInImage.value}
                onChange={(e) => setTextInImage({ ...textInImage, value: e.target.value })}
                className="block w-full p-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white resize-none"
                rows={3}
              />
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Preview & Prompt */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
          <div className="aspect-video relative rounded-xl overflow-hidden bg-gray-100 flex items-center justify-center">
            <img 
              src={originalImage} 
              alt="Reference" 
              className="max-w-full max-h-full object-contain"
            />
          </div>
        </div>

        <div className="bg-gray-900 rounded-2xl shadow-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between bg-gray-900/50">
            <span className="text-sm font-medium text-gray-300">Generated Prompt</span>
            <button
              onClick={copyToClipboard}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-medium transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Prompt'}
            </button>
          </div>
          <div className="p-5">
            <p className="text-gray-100 text-lg leading-relaxed font-serif">
              {finalPrompt}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
