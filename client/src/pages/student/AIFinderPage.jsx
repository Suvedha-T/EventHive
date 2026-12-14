import { useState } from 'react';
import toast from 'react-hot-toast';
import { Sparkles, Send, Bot, User as UserIcon, AlertCircle } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import EventCard from '../../components/EventCard';

const EXAMPLE_PROMPTS = [
  'Show me upcoming AI and machine learning events',
  'Find coding competitions for second-year students',
  'Show free inter-department events',
  'Recommend upcoming hackathons',
  'Find workshops related to computer vision',
  'Show events from departments other than mine',
  'Find events happening next week',
];

export default function AIFinderPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hi! I am the EventHive AI Event Finder powered by Google Gemini. Ask me in natural language about upcoming workshops, hackathons, eligibility, or free events—every recommendation comes strictly from live approved events in our database.',
      events: [],
    },
  ]);

  const sendQuery = async (promptText) => {
    const trimmed = (promptText || query).trim();
    if (!trimmed) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuery('');

    try {
      setLoading(true);
      const { data } = await api.post('/ai/discover', { query: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: data.reply,
          events: data.events || [],
          filtersApplied: data.filtersApplied,
        },
      ]);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to reach AI Event Finder right now.');
      toast.error(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          isError: true,
          text: msg,
          events: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Sparkles className="h-6 w-6 text-violet-600" />
            AI Event Finder
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ask natural-language questions to discover verified campus events grounded in MongoDB.
          </p>
        </div>
      </div>

      {/* Example Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {EXAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={loading}
            onClick={() => sendQuery(sample)}
            className="rounded-full border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-50"
          >
            {sample}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="card-surface flex flex-col overflow-hidden">
        <div className="max-h-[60vh] space-y-6 overflow-y-auto p-6">
          {messages.map((msg) => (
            <div key={msg.id} className="space-y-4">
              <div
                className={`flex items-start gap-3 ${
                  msg.sender === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    msg.sender === 'user'
                      ? 'bg-indigo-600 text-white'
                      : msg.isError
                      ? 'bg-rose-100 text-rose-600'
                      : 'bg-violet-100 text-violet-700'
                  }`}
                >
                  {msg.sender === 'user' ? (
                    <UserIcon className="h-4 w-4" />
                  ) : msg.isError ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-indigo-600 text-white'
                      : msg.isError
                      ? 'border border-rose-200 bg-rose-50 text-rose-800'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                </div>
              </div>

              {msg.events && msg.events.length > 0 && (
                <div className="pl-12">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Matched Approved Events ({msg.events.length})
                  </p>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {msg.events.map((ev) => (
                      <EventCard key={ev._id} event={ev} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-xs font-semibold text-indigo-600">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
              Searching live approved events with Gemini...
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-3 border-t border-slate-200 bg-slate-50/70 p-4"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask e.g. 'Find free AI workshops happening next week'..."
            className="input-field flex-1"
            disabled={loading}
          />
          <button type="submit" disabled={loading || !query.trim()} className="btn-primary shrink-0">
            <Send className="h-4 w-4" />
            Ask AI
          </button>
        </form>
      </div>
    </div>
  );
}
