'use client'

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Loader2, Send, User, Dumbbell, ChevronRight, Leaf, Activity, Heart, Zap, Flame, Apple, Sparkles } from 'lucide-react'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '698efcf7ed4ba4329f3825a1'
const AGENT_NAME = 'Fitness Consultant Agent'

const THEME_VARS = {
  '--background': '120 15% 98%',
  '--foreground': '150 30% 10%',
  '--card': '120 15% 96%',
  '--card-foreground': '150 30% 10%',
  '--primary': '142 76% 26%',
  '--primary-foreground': '120 15% 98%',
  '--secondary': '120 15% 92%',
  '--secondary-foreground': '150 30% 15%',
  '--accent': '160 60% 30%',
  '--accent-foreground': '120 15% 98%',
  '--muted': '120 12% 90%',
  '--muted-foreground': '150 20% 45%',
  '--border': '120 15% 88%',
  '--input': '120 12% 80%',
  '--ring': '142 76% 26%',
  '--destructive': '0 84% 60%',
  '--radius': '0.875rem',
} as React.CSSProperties

const QUICK_SUGGESTIONS = [
  { label: 'Build muscle', icon: Dumbbell },
  { label: 'Lose weight', icon: Flame },
  { label: 'Meal plan', icon: Apple },
  { label: 'Home workout', icon: Activity },
  { label: 'Stretching routine', icon: Heart },
  { label: 'HIIT workout', icon: Zap },
]

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  workout: { bg: 'bg-emerald-100', text: 'text-emerald-800', border: 'border-emerald-300' },
  nutrition: { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-300' },
  general: { bg: 'bg-sky-100', text: 'text-sky-800', border: 'border-sky-300' },
  motivation: { bg: 'bg-rose-100', text: 'text-rose-800', border: 'border-rose-300' },
}

const SAMPLE_MESSAGES: Array<{ role: 'user' | 'assistant'; content: string; category?: string }> = [
  {
    role: 'user',
    content: 'I want to build muscle but I only have 30 minutes a day. What should I do?',
  },
  {
    role: 'assistant',
    content: '## 30-Minute Muscle Building Plan\n\nGreat news -- you can absolutely build muscle with just 30 minutes a day! Here\'s a focused approach:\n\n### Key Principles\n- **Compound movements** are your best friend for time efficiency\n- Focus on **progressive overload** -- gradually increase weight or reps\n- Keep rest periods to **60-90 seconds**\n\n### Sample Split\n1. **Day 1 - Push**: Bench press, overhead press, tricep dips\n2. **Day 2 - Pull**: Barbell rows, pull-ups, bicep curls\n3. **Day 3 - Legs**: Squats, Romanian deadlifts, lunges\n4. **Day 4 - Rest**\n\n### Nutrition Tips\n- Aim for **1.6-2.2g of protein per kg** of body weight\n- Eat in a slight caloric surplus (200-300 cal above maintenance)\n- Prioritize **post-workout nutrition** within 2 hours\n\nConsistency is more important than duration. 30 focused minutes beats an unfocused hour!',
    category: 'workout',
  },
  {
    role: 'user',
    content: 'What should I eat before and after my workouts?',
  },
  {
    role: 'assistant',
    content: '## Pre and Post-Workout Nutrition Guide\n\n### Pre-Workout (1-2 hours before)\n- **Carbs + Protein** is the ideal combo\n- Examples:\n  - Oatmeal with banana and protein powder\n  - Greek yogurt with berries and granola\n  - Whole grain toast with peanut butter\n- Avoid high-fat or high-fiber meals right before training\n\n### Post-Workout (within 2 hours)\n- Focus on **protein for muscle repair** and **carbs for glycogen replenishment**\n- Examples:\n  - Protein shake with a banana\n  - Grilled chicken with sweet potato and vegetables\n  - Eggs with whole grain toast and avocado\n\n### Hydration\n- Drink **500ml water** 2 hours before exercise\n- Sip **200ml every 15 minutes** during exercise\n- Replenish with **1.5x the fluid lost** after exercise\n\nRemember, **timing matters less than total daily intake**. Focus on hitting your macros first!',
    category: 'nutrition',
  },
]

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  category?: string
  timestamp: number
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1" style={{ color: 'hsl(142, 76%, 26%)' }}>
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1" style={{ color: 'hsl(150, 30%, 10%)' }}>
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2" style={{ color: 'hsl(150, 30%, 10%)' }}>
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (line.startsWith('  - ') || line.startsWith('  * '))
          return (
            <li key={i} className="ml-8 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(4))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(142, 76%, 26%)', animationDelay: '0ms' }} />
      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(142, 76%, 36%)', animationDelay: '150ms' }} />
      <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'hsl(142, 76%, 46%)', animationDelay: '300ms' }} />
    </div>
  )
}

// ─── Category Badge ──────────────────────────────────────────────────────────

function CategoryBadge({ category }: { category: string }) {
  const colors = CATEGORY_COLORS[category] ?? CATEGORY_COLORS.general
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${colors.bg} ${colors.text} ${colors.border}`}>
      {category === 'workout' && <Dumbbell className="w-3 h-3" />}
      {category === 'nutrition' && <Apple className="w-3 h-3" />}
      {category === 'general' && <Activity className="w-3 h-3" />}
      {category === 'motivation' && <Heart className="w-3 h-3" />}
      {category}
    </span>
  )
}

// ─── Message Bubble ──────────────────────────────────────────────────────────

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end mb-4">
        <div className="flex items-start gap-2 max-w-[80%] md:max-w-[70%]">
          <div className="rounded-2xl rounded-tr-sm px-4 py-3 text-sm text-white shadow-md" style={{ backgroundColor: 'hsl(142, 76%, 26%)' }}>
            <p className="leading-relaxed">{message.content}</p>
          </div>
          <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-sm" style={{ backgroundColor: 'hsl(120, 15%, 92%)' }}>
            <User className="w-4 h-4" style={{ color: 'hsl(150, 30%, 15%)' }} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start mb-4">
      <div className="flex items-start gap-2 max-w-[85%] md:max-w-[75%]">
        <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-sm" style={{ backgroundColor: 'hsl(142, 76%, 26%)' }}>
          <Leaf className="w-4 h-4 text-white" />
        </div>
        <div>
          {message.category && (
            <div className="mb-1.5">
              <CategoryBadge category={message.category} />
            </div>
          )}
          <div className="rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm border" style={{ backgroundColor: 'hsl(120, 15%, 96%)', borderColor: 'hsl(120, 15%, 88%)' }}>
            {renderMarkdown(message.content)}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Welcome / Empty State ──────────────────────────────────────────────────

function WelcomeState({ onSuggestionClick }: { onSuggestionClick: (text: string) => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-4 py-12">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6 shadow-lg" style={{ background: 'linear-gradient(135deg, hsl(142, 76%, 26%), hsl(160, 60%, 30%))' }}>
        <Leaf className="w-8 h-8 text-white" />
      </div>
      <h2 className="text-2xl font-bold mb-2 text-center" style={{ color: 'hsl(150, 30%, 10%)', letterSpacing: '-0.01em' }}>
        Welcome to FitConsult AI
      </h2>
      <p className="text-center max-w-md mb-2" style={{ color: 'hsl(150, 20%, 45%)', lineHeight: '1.55' }}>
        Your personal fitness consultant powered by AI. Ask me about workout plans, nutrition advice, stretching routines, and more.
      </p>
      <p className="text-center text-sm max-w-sm mb-8" style={{ color: 'hsl(150, 20%, 55%)' }}>
        Try one of the suggestions below to get started:
      </p>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-w-lg w-full">
        {QUICK_SUGGESTIONS.map((suggestion) => {
          const Icon = suggestion.icon
          return (
            <button
              key={suggestion.label}
              onClick={() => onSuggestionClick(suggestion.label)}
              className="flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
              style={{ backgroundColor: 'hsl(120, 15%, 96%)', borderColor: 'hsl(120, 15%, 88%)', color: 'hsl(150, 30%, 15%)' }}
            >
              <Icon className="w-4 h-4 flex-shrink-0" style={{ color: 'hsl(142, 76%, 26%)' }} />
              <span>{suggestion.label}</span>
              <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-40" />
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ─── Agent Info Card ─────────────────────────────────────────────────────────

function AgentInfoCard({ isActive }: { isActive: boolean }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 text-xs border-t" style={{ backgroundColor: 'hsl(120, 15%, 96%)', borderColor: 'hsl(120, 15%, 88%)' }}>
      <div className="flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full ${isActive ? 'animate-pulse' : ''}`} style={{ backgroundColor: isActive ? 'hsl(142, 76%, 36%)' : 'hsl(120, 12%, 75%)' }} />
        <span className="font-medium" style={{ color: 'hsl(150, 30%, 15%)' }}>{AGENT_NAME}</span>
      </div>
      <Separator orientation="vertical" className="h-3" />
      <span style={{ color: 'hsl(150, 20%, 45%)' }}>Workout plans, nutrition advice, fitness guidance</span>
      {isActive && (
        <span className="ml-auto flex items-center gap-1" style={{ color: 'hsl(142, 76%, 26%)' }}>
          <Sparkles className="w-3 h-3" />
          Processing...
        </span>
      )}
    </div>
  )
}

// ─── Main Page Component ─────────────────────────────────────────────────────

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [sessionId, setSessionId] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Generate session ID on mount
  useEffect(() => {
    setSessionId(crypto.randomUUID())
  }, [])

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      const el = scrollRef.current
      el.scrollTop = el.scrollHeight
    }
  }, [messages, isLoading])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 120) + 'px'
    }
  }, [inputValue])

  // Build display messages (real or sample)
  const displayMessages: ChatMessage[] = showSampleData && messages.length === 0
    ? SAMPLE_MESSAGES.map((m, i) => ({
        id: `sample-${i}`,
        role: m.role,
        content: m.content,
        category: m.category,
        timestamp: Date.now() - (SAMPLE_MESSAGES.length - i) * 60000,
      }))
    : messages

  const parseAgentResponse = (result: any): { response: string; category: string } => {
    let agentResponse = ''
    let category = 'general'

    try {
      const parsed = result?.response?.result
      if (parsed && typeof parsed === 'object') {
        agentResponse = parsed.response || ''
        category = parsed.category || 'general'
      } else if (typeof result?.response?.result === 'string') {
        try {
          const jsonParsed = JSON.parse(result.response.result)
          agentResponse = jsonParsed.response || result.response.result
          category = jsonParsed.category || 'general'
        } catch {
          agentResponse = result.response.result
        }
      } else if (result?.response?.message) {
        agentResponse = result.response.message
      } else if (typeof result === 'string') {
        agentResponse = result
      } else {
        agentResponse = 'I apologize, but I could not process your request. Please try again.'
      }
    } catch {
      agentResponse = 'Something went wrong. Please try again.'
    }

    return { response: agentResponse, category }
  }

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || isLoading) return

    setError(null)
    setInputValue('')

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    }

    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(trimmed, AGENT_ID, { session_id: sessionId })

      if (result.success) {
        const { response, category } = parseAgentResponse(result)

        const assistantMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response,
          category,
          timestamp: Date.now(),
        }

        setMessages((prev) => [...prev, assistantMessage])
      } else {
        setError(result.error || 'Failed to get a response. Please try again.')
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [isLoading, sessionId])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  const handleSuggestionClick = (text: string) => {
    if (showSampleData) {
      setShowSampleData(false)
    }
    sendMessage(text)
  }

  const hasMessages = displayMessages.length > 0

  return (
    <div
      className="min-h-screen flex flex-col font-sans"
      style={{
        ...THEME_VARS,
        background: 'linear-gradient(135deg, hsl(120 25% 96%) 0%, hsl(140 30% 94%) 35%, hsl(160 25% 95%) 70%, hsl(100 20% 96%) 100%)',
        color: 'hsl(150, 30%, 10%)',
        letterSpacing: '-0.01em',
        lineHeight: '1.55',
      }}
    >
      {/* ─── Header ──────────────────────────────────────────────────────── */}
      <header
        className="flex items-center justify-between px-4 md:px-6 py-3 border-b backdrop-blur-xl"
        style={{
          backgroundColor: 'hsla(120, 15%, 98%, 0.75)',
          borderColor: 'hsl(120, 15%, 88%)',
          borderBottom: '1px solid rgba(255,255,255,0.18)',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md" style={{ background: 'linear-gradient(135deg, hsl(142, 76%, 26%), hsl(160, 60%, 30%))' }}>
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold" style={{ color: 'hsl(150, 30%, 10%)' }}>
              FitConsult AI
            </h1>
            <p className="text-xs" style={{ color: 'hsl(150, 20%, 45%)' }}>
              Your Personal Fitness Consultant
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="sample-toggle" className="text-xs font-medium" style={{ color: 'hsl(150, 20%, 45%)' }}>
            Sample Data
          </label>
          <Switch
            id="sample-toggle"
            checked={showSampleData}
            onCheckedChange={(checked) => setShowSampleData(checked)}
          />
        </div>
      </header>

      {/* ─── Chat Area ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto" ref={scrollRef}>
          {!hasMessages ? (
            <WelcomeState onSuggestionClick={handleSuggestionClick} />
          ) : (
            <div className="max-w-3xl mx-auto w-full px-4 py-6">
              {displayMessages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}

              {isLoading && (
                <div className="flex justify-start mb-4">
                  <div className="flex items-start gap-2">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center shadow-sm" style={{ backgroundColor: 'hsl(142, 76%, 26%)' }}>
                      <Leaf className="w-4 h-4 text-white" />
                    </div>
                    <div className="rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm border" style={{ backgroundColor: 'hsl(120, 15%, 96%)', borderColor: 'hsl(120, 15%, 88%)' }}>
                      <TypingIndicator />
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex justify-center mb-4">
                  <div className="rounded-xl px-4 py-3 text-sm border max-w-md text-center" style={{ backgroundColor: 'hsl(0, 84%, 97%)', borderColor: 'hsl(0, 84%, 85%)', color: 'hsl(0, 84%, 40%)' }}>
                    {error}
                    <button
                      onClick={() => setError(null)}
                      className="ml-2 underline font-medium hover:opacity-80 transition-opacity"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ─── Quick Suggestions (when chat has messages) ─────────────────── */}
        {hasMessages && !isLoading && (
          <div className="max-w-3xl mx-auto w-full px-4 pb-2">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {QUICK_SUGGESTIONS.map((suggestion) => {
                const Icon = suggestion.icon
                return (
                  <button
                    key={suggestion.label}
                    onClick={() => handleSuggestionClick(suggestion.label)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition-all duration-200 hover:shadow-sm flex-shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'hsl(120, 15%, 96%)', borderColor: 'hsl(120, 15%, 88%)', color: 'hsl(150, 30%, 15%)' }}
                  >
                    <Icon className="w-3 h-3" style={{ color: 'hsl(142, 76%, 26%)' }} />
                    {suggestion.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ─── Input Bar ─────────────────────────────────────────────────── */}
        <div className="border-t px-4 py-3" style={{ borderColor: 'hsl(120, 15%, 88%)', backgroundColor: 'hsla(120, 15%, 98%, 0.75)', backdropFilter: 'blur(16px)' }}>
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about workouts or nutrition..."
                  rows={1}
                  disabled={isLoading}
                  className="w-full resize-none rounded-xl border px-4 py-3 pr-4 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:opacity-50 transition-all duration-200"
                  style={{
                    backgroundColor: 'hsl(120, 15%, 96%)',
                    borderColor: 'hsl(120, 15%, 88%)',
                    color: 'hsl(150, 30%, 10%)',
                    minHeight: '44px',
                    maxHeight: '120px',
                    borderRadius: '0.875rem',
                  }}
                />
              </div>
              <Button
                onClick={() => sendMessage(inputValue)}
                disabled={!inputValue.trim() || isLoading}
                className="rounded-xl h-11 w-11 p-0 flex items-center justify-center shadow-md transition-all duration-200 hover:shadow-lg"
                style={{
                  backgroundColor: inputValue.trim() && !isLoading ? 'hsl(142, 76%, 26%)' : 'hsl(120, 12%, 80%)',
                  color: 'white',
                  borderRadius: '0.875rem',
                }}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
            <p className="text-center text-xs mt-2" style={{ color: 'hsl(150, 20%, 60%)' }}>
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>

      {/* ─── Agent Status Footer ─────────────────────────────────────────── */}
      <AgentInfoCard isActive={activeAgentId === AGENT_ID} />
    </div>
  )
}
