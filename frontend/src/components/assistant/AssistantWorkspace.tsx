"use client";

import { useRef, useState } from "react";
import {
  Bot,
  Info,
  Loader2,
  Mic,
  PlugZap,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { AwaitingBackendNotice } from "@/components/shared/AwaitingBackendNotice";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getAssistantDemoAdapter,
  getSuggestedCommandsDemoAdapter,
} from "@/lib/adapters/previewAdapters";
import { sendChatCommand } from "@/lib/api/chat";
import { formatKarachiDateTime } from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import type { ApiServiceResult } from "@/types/api";
import type { AssistantMessageViewModel } from "@/types/ui";
import { VoiceRecorderCard } from "./VoiceRecorderCard";

export function AssistantWorkspace() {
  const { config, t } = useI18n();
  const initialMessages = getAssistantDemoAdapter().data;
  const suggestedCommands = getSuggestedCommandsDemoAdapter().data;

  const [messages, setMessages] =
    useState<AssistantMessageViewModel[]>(initialMessages);
  const [inputText, setInputText] = useState("");
  const [isSendingText, setIsSendingText] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const appendBackendResultNotice = (
    channel: "voice" | "text",
    result: ApiServiceResult<unknown>
  ) => {
    const nowIso = new Date().toISOString();

    if (result.awaitingBackendIntegration) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-await-${Date.now()}`,
          role: "assistant",
          text: `${result.endpoint} is wired to a TODO(API_CONTRACT) placeholder. Backend integration is pending — no AI action or shop transaction has been recorded.`,
          timestampUtc: nowIso,
          isDemoResponse: false,
          status: "awaiting-backend",
          channel,
        },
      ]);
      return;
    }

    if (!result.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          role: "assistant",
          text: result.error ?? "Request could not be completed.",
          timestampUtc: nowIso,
          isDemoResponse: false,
          status: "error",
          channel,
        },
      ]);
      return;
    }

    // TODO(API_CONTRACT): Parse structured assistant reply once backend/API_CONTRACT.md defines ChatResponsePayload / VoiceResponsePayload.
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-res-${Date.now()}`,
        role: "assistant",
        text: "Response received from backend. Map canonical fields in AssistantWorkspace.",
        timestampUtc: nowIso,
        isDemoResponse: false,
        channel,
      },
    ]);
  };

  const handleSendText = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSendingText) return;

    setChatError(null);
    setIsSendingText(true);

    const userMessage: AssistantMessageViewModel = {
      id: `msg-user-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestampUtc: new Date().toISOString(),
      isDemoResponse: false,
      channel: "text",
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText("");

    try {
      // TODO(API_CONTRACT): Replace payload shape once POST /chat schema is defined in backend/API_CONTRACT.md.
      const result = await sendChatCommand({ message: trimmed });
      appendBackendResultNotice("text", result);
    } catch {
      setChatError("Unable to prepare chat command.");
    } finally {
      setIsSendingText(false);
    }
  };

  const handleVoiceSubmitted = ({
    durationSeconds,
    result,
  }: {
    durationSeconds: number;
    result: ApiServiceResult<unknown>;
  }) => {
    const userVoiceMessage: AssistantMessageViewModel = {
      id: `msg-voice-${Date.now()}`,
      role: "user",
      text: `Voice clip recorded (${durationSeconds}s) — queued for POST /voice`,
      timestampUtc: new Date().toISOString(),
      isDemoResponse: false,
      channel: "voice",
    };

    setMessages((prev) => [...prev, userVoiceMessage]);
    appendBackendResultNotice("voice", result);
  };

  const handlePickSuggestion = (command: string) => {
    setInputText(command);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.assistant.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.assistant.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <Sparkles className="h-3.5 w-3.5" />
          <span>POST /voice · POST /chat</span>
        </Badge>
      </div>

      <Alert variant="default" className="border-emerald-200 bg-accent/60">
        <Info className="h-4 w-4 text-primary" />
        <AlertDescription className="text-xs font-medium text-accent-foreground">
          {t.assistant.notCommittedNotice}
        </AlertDescription>
      </Alert>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left column: Voice Recorder + Suggested Commands */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          <VoiceRecorderCard onVoiceSubmitted={handleVoiceSubmitted} />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {t.assistant.suggestedTitle}
              </CardTitle>
              <CardDescription>
                Tap any command to pre-fill the assistant chat box.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5">
              {suggestedCommands.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handlePickSuggestion(chip.command)}
                  className="flex min-h-12 flex-col items-start gap-1 rounded-xl border border-border bg-secondary/35 p-3 text-start transition-colors hover:border-emerald-300 hover:bg-accent/50 cursor-pointer"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {chip.languageLabel}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">
                      {chip.hint}
                    </span>
                  </div>
                  <span
                    dir={chip.dir}
                    className="w-full text-sm font-medium text-foreground"
                  >
                    {chip.command}
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Text Chat Workspace */}
        <Card className="flex min-w-0 flex-col lg:col-span-7">
          <CardHeader className="border-b border-border/70 pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-primary">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base">
                    {t.assistant.chatTitle}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t.app.awaitingBackendBadge}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="amber">{t.home.demoTag}</Badge>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
            <div className="space-y-3">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[82%] ${
                        isUser
                          ? "border-emerald-600 bg-primary text-primary-foreground"
                          : msg.status === "awaiting-backend"
                            ? "border-amber-200 bg-amber-50/70 text-foreground"
                            : "border-border bg-secondary/45 text-foreground"
                      }`}
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] opacity-85">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          {isUser ? (
                            <User className="h-3 w-3" />
                          ) : msg.status === "awaiting-backend" ? (
                            <PlugZap className="h-3 w-3 text-amber-700" />
                          ) : (
                            <Bot className="h-3 w-3 text-primary" />
                          )}
                          <span>{isUser ? "You" : "SmartShop AI"}</span>
                        </span>

                        {msg.channel === "voice" ? (
                          <span className="inline-flex items-center gap-1">
                            <Mic className="h-3 w-3" />
                            <span>Voice</span>
                          </span>
                        ) : null}

                        {msg.isDemoResponse ? (
                          <Badge variant="amber" className="text-[10px]">
                            Demo
                          </Badge>
                        ) : null}

                        {msg.status === "awaiting-backend" ? (
                          <Badge variant="amber" className="text-[10px]">
                            Not Recorded
                          </Badge>
                        ) : null}
                      </div>

                      <p className="leading-relaxed">{msg.text}</p>
                      <p className="mt-1.5 text-[10px] opacity-75">
                        {formatKarachiDateTime(
                          msg.timestampUtc,
                          config.intlLocale
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}

              {isSendingText ? (
                <div className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  <span>{t.assistant.sendingLabel}</span>
                </div>
              ) : null}

              {chatError ? (
                <ErrorState
                  message={chatError}
                  onRetry={() => setChatError(null)}
                />
              ) : null}
            </div>

            <div className="space-y-3 border-t border-border/70 pt-4">
              <AwaitingBackendNotice
                endpoint="POST /chat · POST /voice"
                description="Typed and recorded commands call src/lib/api/ placeholders and await backend/API_CONTRACT.md before executing live shop updates."
              />

              <form onSubmit={handleSendText} className="flex gap-2.5">
                <Input
                  ref={inputRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={t.assistant.inputPlaceholder}
                  disabled={isSendingText}
                  className="h-12 flex-1"
                />
                <Button
                  type="submit"
                  size="lg"
                  disabled={!inputText.trim() || isSendingText}
                  className="shrink-0"
                >
                  {isSendingText ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">
                    {t.assistant.sendTextButton}
                  </span>
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
