import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, LoaderCircle, MessageCircle, SendHorizontal, ShieldAlert, Sparkles, User, X } from 'lucide-react';
import { toast } from 'sonner';
import { Repository } from '../types';
import { chatWithDocuments } from '../utils/documents';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ScrollArea } from './ui/scroll-area';
import { Textarea } from './ui/textarea';
import { useIsMobile } from './ui/use-mobile';
import { cn } from './ui/utils';

type ChatMessage = {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  createdAt: string;
};

const MAX_HISTORY_MESSAGES = 10;
const MAX_TEXT_SNIPPET_LENGTH = 220;
const QUICK_PROMPTS = [
  'Кратко объясни, что изменилось в последней версии.',
  'Какие изменения здесь самые рискованные?',
  'Что стоит проверить перед согласованием документа?',
];

function createMessageId() {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function truncateText(value: string, maxLength = MAX_TEXT_SNIPPET_LENGTH) {
  const normalizedValue = value.replace(/\s+/g, ' ').trim();

  if (!normalizedValue) {
    return 'Нет данных';
  }

  if (normalizedValue.length <= maxLength) {
    return normalizedValue;
  }

  return `${normalizedValue.slice(0, maxLength - 1).trimEnd()}…`;
}

function formatRepositoryDate(value: string | null) {
  if (!value) {
    return 'Нет данных';
  }

  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMessageTime(value: string) {
  return new Date(value).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRiskLabel(riskLevel: Repository['documents'][number]['changes'][number]['riskLevel']) {
  if (riskLevel === 'danger') {
    return 'Критичный';
  }

  if (riskLevel === 'warning') {
    return 'Требует проверки';
  }

  return 'Безопасный';
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'Не удалось получить ответ от ИИ-сервиса';
}

function buildRepositoryContext(repository: Repository) {
  const latestDocument = repository.documents[repository.documents.length - 1] ?? null;
  const riskSummary = repository.documents.flatMap((document) => document.changes).reduce(
    (summary, change) => {
      if (change.riskLevel === 'danger') {
        summary.danger += 1;
      } else if (change.riskLevel === 'warning') {
        summary.warning += 1;
      } else {
        summary.safe += 1;
      }

      return summary;
    },
    { safe: 0, warning: 0, danger: 0 },
  );

  const versionBlocks = repository.documents.map((document, index) => {
    const lines = [
      `Версия v${index + 1}`,
      `- ID файла: ${document.id}`,
      `- Название: ${document.name}`,
      `- Загружен: ${formatRepositoryDate(document.uploadedAt)}`,
      `- Размер: ${document.sizeKb ? `${document.sizeKb} КБ` : 'Нет данных'}`,
      `- MIME-тип: ${document.mimeType ?? 'Нет данных'}`,
      `- Количество изменений относительно предыдущей версии: ${document.changes.length}`,
    ];

    if (document.changes.length === 0) {
      lines.push('- Детализация: это базовая версия или сервер не вернул изменений.');
      return lines.join('\n');
    }

    lines.push('- Изменения:');

    document.changes.forEach((change, changeIndex) => {
      lines.push(
        `  ${changeIndex + 1}. Риск: ${getRiskLabel(change.riskLevel)}. Раздел: ${truncateText(
          change.section,
          120,
        )}. Описание: ${truncateText(change.description, 240)}`,
      );
      lines.push(`     Рекомендация: ${truncateText(change.recommendation, 220)}`);

      if (change.legalReference) {
        lines.push(
          `     Нормативная ссылка: ${truncateText(
            `${change.legalReference.law}, ${change.legalReference.article}, ${change.legalReference.link}`,
            240,
          )}`,
        );
      }

      if (change.oldText.trim()) {
        lines.push(`     Было: ${truncateText(change.oldText, 180)}`);
      }

      if (change.newText.trim()) {
        lines.push(`     Стало: ${truncateText(change.newText, 180)}`);
      }
    });

    return lines.join('\n');
  });

  return [
    'КОНТЕКСТ ТЕКУЩЕГО РЕПОЗИТОРИЯ',
    `- ID репозитория: ${repository.id}`,
    `- Название: ${repository.name}`,
    `- Сводка: ${repository.summary}`,
    `- Создан: ${formatRepositoryDate(repository.createdAt)}`,
    `- Обновлен: ${formatRepositoryDate(repository.updatedAt)}`,
    `- Количество версий: ${repository.documents.length}`,
    `- Последний файл: ${latestDocument?.name ?? 'Нет данных'}`,
    `- Суммарно изменений: безопасных ${riskSummary.safe}, на проверку ${riskSummary.warning}, критичных ${riskSummary.danger}`,
    '',
    'ДОСТУПНЫЕ ВЕРСИИ И ИЗМЕНЕНИЯ',
    versionBlocks.join('\n\n'),
  ].join('\n');
}

function buildConversationHistory(messages: ChatMessage[]) {
  if (messages.length === 0) {
    return 'История переписки пока пустая.';
  }

  return messages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) =>
      `${message.role === 'user' ? 'Пользователь' : 'Ассистент'}: ${message.content}`,
    )
    .join('\n\n');
}

function buildChatPrompt(repository: Repository, messages: ChatMessage[], userMessage: string) {
  return [
    'Ты встроенный помощник по анализу репозитория документов.',
    'Отвечай на русском языке, опирайся на контекст ниже и не выдумывай детали.',
    'Если данных недостаточно, прямо скажи об этом.',
    '',
    buildRepositoryContext(repository),
    '',
    'ИСТОРИЯ ПЕРЕПИСКИ',
    buildConversationHistory(messages),
    '',
    'ТЕКУЩИЙ ВОПРОС ПОЛЬЗОВАТЕЛЯ',
    userMessage.trim(),
  ].join('\n');
}

export function RepositoryChatWidget({
  repository,
}: {
  repository: Repository;
}) {
  const isMobile = useIsMobile();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const totalChanges = useMemo(
    () =>
      repository.documents.reduce((count, document) => {
        return count + document.changes.length;
      }, 0),
    [repository],
  );
  const latestDocument = repository.documents[repository.documents.length - 1] ?? null;

  useEffect(() => {
    setMessages([]);
    setDraft('');
    setIsOpen(false);
  }, [repository.id]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
      messagesEndRef.current?.scrollIntoView({ block: 'end' });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen, messages]);

  const handleSend = async () => {
    const userMessage = draft.trim();

    if (!userMessage || isSending) {
      return;
    }

    const nextUserMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: userMessage,
      createdAt: new Date().toISOString(),
    };

    setMessages((currentMessages) => [...currentMessages, nextUserMessage]);
    setDraft('');
    setIsSending(true);

    try {
      const prompt = buildChatPrompt(repository, messages, userMessage);
      const response = await chatWithDocuments(prompt);
      const assistantMessage: ChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: response.ans.trim() || 'Сервис вернул пустой ответ.',
        createdAt: new Date().toISOString(),
      };

      setMessages((currentMessages) => [...currentMessages, assistantMessage]);
    } catch (error) {
      const fallbackErrorMessage = getErrorMessage(error);

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: createMessageId(),
          role: 'assistant',
          content: fallbackErrorMessage,
          createdAt: new Date().toISOString(),
        },
      ]);
      toast.error(fallbackErrorMessage);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="pointer-events-none fixed right-3 bottom-3 z-40 flex flex-col items-end sm:right-6 sm:bottom-6">
      <div
        className={cn(
          'pointer-events-auto mb-3 self-end origin-bottom-right transition-all duration-200',
          isOpen
            ? 'translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-3 scale-[0.98] opacity-0',
        )}
      >
        <Card
          id="repository-chat-panel"
          role="dialog"
          aria-label="Чат по репозиторию"
          className={cn(
            'gap-0 overflow-hidden border-slate-200 bg-white/98 shadow-2xl backdrop-blur',
            isMobile
              ? 'h-[min(82vh,46rem)] w-[calc(100vw-1.5rem)]'
              : 'h-[44rem] w-[min(34rem,calc(100vw-3rem))]',
          )}
        >
          <div className="border-b border-slate-200 bg-linear-to-r from-white via-slate-50 to-accent/30 px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-slate-500">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.16em]">
                    Контекст подключен
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">Чат по репозиторию</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {repository.name}
                </p>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-slate-500 hover:text-slate-900"
                onClick={() => setIsOpen(false)}
                aria-label="Закрыть чат"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                {repository.documents.length} версий
              </div>
              <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                {totalChanges} изменений
              </div>
              {latestDocument && (
                <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                  Последний файл: {truncateText(latestDocument.name, 48)}
                </div>
              )}
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1 bg-slate-50/60">
            <div className="space-y-4 p-4">
              {messages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary-foreground">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Я уже вижу контекст репозитория
                        </p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                          В ответ автоматически попадают версии, история изменений, уровни риска
                          и рекомендации сервера.
                        </p>
                      </div>

                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <p>
                          В чате используется доступный UI-контекст репозитория, а не полный текст
                          исходных файлов.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {QUICK_PROMPTS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-primary/20 hover:bg-accent/40 hover:text-slate-900"
                            onClick={() => {
                              setDraft(prompt);
                              textareaRef.current?.focus();
                            }}
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      'flex gap-3',
                      message.role === 'user' ? 'justify-end' : 'justify-start',
                    )}
                  >
                    {message.role === 'assistant' && (
                      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary-foreground">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}

                    <div
                      className={cn(
                        'max-w-[82%] rounded-2xl px-4 py-3 shadow-sm',
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-slate-200 bg-white text-slate-900',
                      )}
                    >
                      <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                      <p
                        className={cn(
                          'mt-2 text-[11px]',
                          message.role === 'user' ? 'text-white/75' : 'text-slate-500',
                        )}
                      >
                        {formatMessageTime(message.createdAt)}
                      </p>
                    </div>

                    {message.role === 'user' && (
                      <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white">
                        <User className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                ))
              )}

              {isSending && (
                <div className="flex items-start gap-3">
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary-foreground">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
                    <div className="flex items-center gap-2">
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Формирую ответ с учетом контекста репозитория...
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          <div className="border-t border-slate-200 bg-white p-4">

            <div className="flex items-end gap-3">
              <Textarea
                ref={textareaRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Спросите про риски, версии или изменения..."
                className="min-h-24 flex-1 rounded-2xl border-slate-200 bg-slate-50"
                disabled={isSending}
              />

              <Button
                type="button"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-2xl"
                disabled={!draft.trim() || isSending}
                onClick={() => void handleSend()}
                aria-label="Отправить сообщение"
              >
                {isSending ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <SendHorizontal className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Button
        type="button"
        size="lg"
        className="pointer-events-auto h-14 self-end rounded-full px-5 shadow-lg shadow-primary/25"
        onClick={() => setIsOpen((currentState) => !currentState)}
        aria-expanded={isOpen}
        aria-controls="repository-chat-panel"
      >
        {isOpen ? <X className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
        Чат по репозиторию
      </Button>
    </div>
  );
}
