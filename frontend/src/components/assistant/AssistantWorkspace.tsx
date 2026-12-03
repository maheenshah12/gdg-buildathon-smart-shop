"use client";
import { useRef,useState } from "react";
import { Bot,Info,Loader2,Mic,Send,Sparkles,User } from "lucide-react";
import { Alert,AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { sendChatCommand } from "@/lib/api/chat";
import { notifyDataChanged } from "@/lib/api/apiClient";
import { formatKarachiDateTime } from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import type { AgentResponse,ApiServiceResult } from "@/types/api";
import type { AssistantMessageViewModel } from "@/types/ui";
import { VoiceRecorderCard } from "./VoiceRecorderCard";
import { ToolResult } from "./ToolResult";
const suggestions=[{label:"Roman Urdu",command:"Cheeni ka kitna stock baqi hai?",dir:"ltr" as const},
  {label:"اردو",command:"آج کتنے کی سیل ہوئی ہے؟",dir:"rtl" as const},
  {label:"English",command:"Show products that need reordering.",dir:"ltr" as const}];
export function AssistantWorkspace() {
  const {config,t,locale}=useI18n();
  const [messages,setMessages]=useState<AssistantMessageViewModel[]>([]);
  const [inputText,setInputText]=useState(""); const [isSendingText,setIsSendingText]=useState(false);
  const inputRef=useRef<HTMLInputElement>(null);
  const pending=useRef<{message:string;key:string}|null>(null);
  const selected=useRef<{name:string;id:string}|null>(null);
  const lastCommand=useRef("");
  const append=(message:AssistantMessageViewModel)=>setMessages(prev=>[...prev,message]);
  const showResult=(channel:"text"|"voice",result:ApiServiceResult<AgentResponse>)=>{
    const response=result.data;
    append({id:crypto.randomUUID(),role:"assistant",text:response?.message||result.error||"Request failed.",
      timestampUtc:new Date().toISOString(),isDemoResponse:false,channel,
      status:result.ok?(response?.status==="clarification_required"?"clarification_required":"completed"):"error",result:response?.data});
    if(result.ok && ["record_sale","update_stock","replayed"].includes(response?.action??"")) notifyDataChanged();
  };
  const handleSendText=async(event:React.FormEvent)=>{
    event.preventDefault(); const text=inputText.trim(); if(!text||isSendingText)return;
    const message=selected.current?`${text}\nSelected exact product: ${selected.current.name}; product_id: ${selected.current.id}`:text;
    if(pending.current?.message!==message) pending.current={message,key:crypto.randomUUID()};
    lastCommand.current=text; setIsSendingText(true);setInputText("");
    append({id:crypto.randomUUID(),role:"user",text,timestampUtc:new Date().toISOString(),isDemoResponse:false,channel:"text"});
    try {
      const result=await sendChatCommand({message,language:locale==="ur"?"ur":locale==="ur-Latn"?"roman_ur":"auto",idempotency_key:pending.current.key});
      showResult("text",result);
      if(result.ok){pending.current=null;selected.current=null;} else setInputText(text);
    } finally {setIsSendingText(false);}
  };
  const handleVoiceSubmitted=({durationSeconds,result}:{durationSeconds:number;result:ApiServiceResult<AgentResponse>})=>{
    const transcript=result.data?.transcript;
    if(transcript) lastCommand.current=transcript;
    append({id:crypto.randomUUID(),role:"user",text:transcript||`Voice command (${durationSeconds}s)${result.data?.replayed?" · previous result returned":""}`,
      timestampUtc:new Date().toISOString(),isDemoResponse:false,channel:"voice"});showResult("voice",result);
  };
  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="text-2xl font-bold tracking-tight">{t.assistant.title}</h1><p className="mt-1 text-sm text-muted-foreground">{t.assistant.subtitle}</p></div><Badge variant="emerald"><Sparkles className="h-3.5 w-3.5"/>Connected assistant</Badge></div>
    <Alert className="border-emerald-200 bg-accent/60"><Info className="h-4 w-4 text-primary"/><AlertDescription>Explicit sales and stock commands change your shop records. Questions read records. Review bills before confirming any purchase.</AlertDescription></Alert>
    <div className="grid gap-5 lg:grid-cols-12"><div className="min-w-0 space-y-5 lg:col-span-5">
      <VoiceRecorderCard onVoiceSubmitted={handleVoiceSubmitted}/>
      <Card><CardHeader><CardTitle className="text-base">{t.assistant.suggestedTitle}</CardTitle><CardDescription>Choose a question or enter a complete sales or inventory command.</CardDescription></CardHeader><CardContent className="grid gap-2.5">
        {suggestions.map(s=><button key={s.command} type="button" className="min-h-12 rounded-xl border border-border bg-secondary/35 p-3 text-start hover:bg-accent/50" onClick={()=>{selected.current=null;setInputText(s.command);inputRef.current?.focus();}}><Badge variant="outline">{s.label}</Badge><span className="mt-2 block text-sm" dir={s.dir}>{s.command}</span></button>)}
      </CardContent></Card></div>
      <Card className="flex min-w-0 flex-col lg:col-span-7"><CardHeader className="border-b border-border/70"><div className="flex items-center gap-2"><Bot className="h-5 w-5 text-primary"/><div><CardTitle className="text-base">{t.assistant.chatTitle}</CardTitle><CardDescription>Urdu, Roman Urdu & English</CardDescription></div></div></CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4"><div className="space-y-3" aria-live="polite">
        {!messages.length?<p className="py-6 text-center text-sm text-muted-foreground">Ask about your shop or give a complete command.</p>:null}
        {messages.map(msg=><div key={msg.id} className={`flex ${msg.role==="user"?"justify-end":"justify-start"}`}><div className={`max-w-[95%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[88%] ${msg.role==="user"?"border-emerald-600 bg-primary text-primary-foreground":msg.status==="error"?"border-red-200 bg-red-50":msg.status==="clarification_required"?"border-amber-200 bg-amber-50":"border-border bg-secondary/45"}`}>
          <div className="mb-1.5 flex gap-2 text-[11px] font-semibold">{msg.role==="user"?<User className="h-3 w-3"/>:<Bot className="h-3 w-3"/>}{msg.role==="user"?"You":"SmartShop AI"}{msg.channel==="voice"?<Mic className="h-3 w-3"/>:null}{msg.status==="clarification_required"?<span>Needs clarification</span>:null}</div>
          <p className="whitespace-pre-wrap leading-relaxed" dir="auto">{msg.text}</p>
          {msg.result?<ToolResult data={msg.result} onChoose={(name,id)=>{selected.current={name,id};setInputText(lastCommand.current);inputRef.current?.focus();}}/>:null}
          <p className="mt-2 text-[10px] opacity-75">{formatKarachiDateTime(msg.timestampUtc,config.intlLocale)}</p>
        </div></div>)}
        {isSendingText?<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>{t.assistant.sendingLabel}</p>:null}
      </div><form onSubmit={handleSendText} className="flex gap-2.5 border-t border-border/70 pt-4">
        <Input aria-label="Text command" ref={inputRef} value={inputText} onChange={e=>{setInputText(e.target.value);selected.current=null;}} placeholder={t.assistant.inputPlaceholder} disabled={isSendingText} className="h-12 flex-1" maxLength={3800}/>
        <Button type="submit" size="lg" disabled={!inputText.trim()||isSendingText}>{isSendingText?<Loader2 className="h-4 w-4 animate-spin"/>:<Send className="h-4 w-4"/>}<span>{t.assistant.sendTextButton}</span></Button>
      </form></CardContent></Card>
    </div></div>;
}
