import React, { useEffect, useRef, useState } from 'react';
import {
  ChatMessage,
  QUICK_AI_PROMPTS,
  SAKURA_IMAGES,
} from '../data/sakuraData';
import { SakuraUserState } from '../utils/workoutLogic';
import { MaterialIcon, ResilientImage } from './SakuraMedia';

interface AiCoachScreenProps {
  messages: ChatMessage[];
  userState: SakuraUserState;
  aiAvailable: boolean;
  onBack: () => void;
  onOpenSettings: () => void;
  onAppendMessages: (newMessages: ChatMessage[]) => void;
}

export function AiCoachScreen({
  messages,
  userState,
  aiAvailable,
  onBack,
  onOpenSettings,
  onAppendMessages,
}: AiCoachScreenProps) {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  async function sendQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    onAppendMessages([userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const response = await fetch('/api/mochi-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          userContext: {
            displayName: userState.displayName,
            goal: userState.goal,
            weeklyFrequency: userState.weeklyFrequency,
            streakDays: userState.streakDays,
          },
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        onAppendMessages([
          {
            id: `mochi-err-${Date.now()}`,
            role: 'mochi',
            text:
              data.error ||
              'Mochi chưa kết nối được Gemini lúc này. Bạn thử gửi lại sau vài giây nhé!',
            isError: true,
          },
        ]);
      } else {
        onAppendMessages([
          {
            id: `mochi-${Date.now()}`,
            role: 'mochi',
            text: data.reply,
          },
        ]);
      }
    } catch {
      onAppendMessages([
        {
          id: `mochi-net-${Date.now()}`,
          role: 'mochi',
          text: 'Mạng đang hơi chập chờn nên Mochi chưa nhận được tin nhắn. Bạn thử lại nhé!',
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendQuestion(inputText);
  }

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 py-gutter-md flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <MaterialIcon name="arrow_back" />
          </button>

          <div className="flex items-center gap-gutter-sm min-w-0">
            <ResilientImage
              src={SAKURA_IMAGES.mochiCoach}
              alt="Mèo Mochi trợ lý AI"
              className="w-9 h-9 object-cover rounded-full border border-light-primary dark:border-dark-primary shrink-0"
              fallbackLabel="M"
            />
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                Trợ lý Mèo Mochi
              </h1>
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {aiAvailable ? 'Gemini AI • Sẵn sàng' : 'Gemini AI • Chờ kết nối'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt Mèo & Tôi"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <MaterialIcon name="tune" />
          </button>
        </div>
      </header>

      {/* Chat Messages Area */}
      <main
        className="flex-1 w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 pt-gutter-lg pb-44 flex flex-col gap-gutter-lg"
        aria-live="polite"
      >
        {/* Hint Banner */}
        <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary shrink-0">
            <MaterialIcon name="auto_awesome" filled className="text-body-lg" />
          </span>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Hỏi Mochi về tư thế, bài tập hoặc dinh dưỡng nhẹ.
          </p>
        </div>

        {/* Message Stream */}
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-xs sm:max-w-md rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary p-gutter-md">
                  <p className="font-body text-body-md text-pretty whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex items-start gap-gutter-sm">
              <ResilientImage
                src={SAKURA_IMAGES.mochiCoach}
                alt="Mochi"
                className="w-8 h-8 object-cover rounded-full border border-light-outline-variant dark:border-dark-outline-variant shrink-0 mt-1"
                fallbackLabel="M"
              />
              <div
                className={`max-w-xs sm:max-w-md rounded-xl border p-gutter-md flex flex-col gap-gutter-xs ${
                  msg.isError
                    ? 'bg-light-error-container/60 dark:bg-dark-error-container/60 border-light-error/30 dark:border-dark-error/30'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                  Mochi AI
                </span>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-wrap">
                  {msg.text}
                </p>
              </div>
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-start gap-gutter-sm">
            <ResilientImage
              src={SAKURA_IMAGES.mochiCoach}
              alt="Mochi đang suy nghĩ"
              className="w-8 h-8 object-cover rounded-full border border-light-outline-variant dark:border-dark-outline-variant shrink-0 mt-1"
              fallbackLabel="M"
            />
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                Mochi AI
              </span>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Mochi đang suy nghĩ...
              </p>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </main>

      {/* Bottom Quick Prompts & Input Dock */}
      <footer className="fixed bottom-0 left-0 right-0 z-20 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
        <div className="w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 py-gutter-md flex flex-col gap-gutter-sm">
          {/* Quick Suggestion Chips */}
          <div
            className="flex flex-wrap items-center gap-gutter-xs"
            role="group"
            aria-label="Câu hỏi gợi ý"
          >
            {QUICK_AI_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isSending}
                onClick={() => void sendQuestion(item.prompt)}
                className="min-h-[34px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-state-change font-label text-label-md whitespace-nowrap disabled:opacity-60"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Chat Input Form */}
          <form onSubmit={handleSubmit} className="flex items-center gap-gutter-sm">
            <label htmlFor="chat-input" className="sr-only">
              Nhập câu hỏi cho mèo Mochi
            </label>
            <input
              id="chat-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Nhắn hỏi mèo Mochi..."
              disabled={isSending}
              className="flex-1 min-h-[44px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              aria-label="Gửi câu hỏi"
              className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change hover:bg-light-primary-container active:scale-95 disabled:opacity-50"
            >
              <MaterialIcon name="send" filled />
            </button>
          </form>
        </div>
      </footer>
    </div>
  );
}
