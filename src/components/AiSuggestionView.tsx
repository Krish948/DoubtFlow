import { Badge } from '@/components/ui/badge';
import { Sparkles, AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react';

type AiSuggestionViewProps = {
  content: string;
};

type ParsedAiSuggestion = {
  summary: string;
  steps: string[];
  keyConcepts: string[];
  mistakesToAvoid: string[];
  confidence: 'high' | 'medium' | 'low' | string;
  sourceHints: string[];
};

const emptyParsed: ParsedAiSuggestion = {
  summary: '',
  steps: [],
  keyConcepts: [],
  mistakesToAvoid: [],
  confidence: 'medium',
  sourceHints: [],
};

const parseAiSuggestion = (raw: string): ParsedAiSuggestion => {
  const parsed = { ...emptyParsed };

  const lines = raw.split('\n').map((line) => line.trim());
  let section: keyof ParsedAiSuggestion | null = null;

  for (const line of lines) {
    if (!line) continue;

    const normalized = line.toLowerCase();
    if (normalized.includes('summary')) {
      section = 'summary';
      continue;
    }
    if (normalized.includes('step-by-step') || normalized.includes('solution steps')) {
      section = 'steps';
      continue;
    }
    if (normalized.includes('key concepts')) {
      section = 'keyConcepts';
      continue;
    }
    if (normalized.includes('common mistakes')) {
      section = 'mistakesToAvoid';
      continue;
    }
    if (normalized.includes('confidence')) {
      section = 'confidence';
      continue;
    }
    if (normalized.includes('source hints')) {
      section = 'sourceHints';
      continue;
    }

    const listValue = line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '');

    if (section === 'summary') {
      parsed.summary = parsed.summary ? `${parsed.summary} ${listValue}` : listValue;
    } else if (section === 'steps') {
      parsed.steps.push(listValue);
    } else if (section === 'keyConcepts') {
      parsed.keyConcepts.push(listValue);
    } else if (section === 'mistakesToAvoid') {
      parsed.mistakesToAvoid.push(listValue);
    } else if (section === 'confidence') {
      parsed.confidence = listValue.toLowerCase();
    } else if (section === 'sourceHints') {
      parsed.sourceHints.push(listValue);
    }
  }

  return parsed;
};

const confidenceTone = (confidence: string) => {
  if (confidence === 'high') return 'bg-success/20 text-success border-success/50';
  if (confidence === 'low') return 'bg-destructive/20 text-destructive border-destructive/50';
  return 'bg-warning/20 text-warning border-warning/50';
};

export const AiSuggestionView = ({ content }: AiSuggestionViewProps) => {
  const parsed = parseAiSuggestion(content);

  const hasStructuredContent =
    parsed.summary ||
    parsed.steps.length > 0 ||
    parsed.keyConcepts.length > 0 ||
    parsed.mistakesToAvoid.length > 0 ||
    parsed.sourceHints.length > 0;

  if (!hasStructuredContent) {
    return <div className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{content}</div>;
  }

  return (
    <div className="space-y-4 text-sm text-foreground/90">
      {parsed.summary && (
        <div className="rounded-lg border border-border/50 bg-background/50 p-3">
          <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Sparkles className="h-3 w-3" /> Summary
          </p>
          <p className="leading-relaxed">{parsed.summary}</p>
        </div>
      )}

      {parsed.steps.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <BookOpen className="h-3 w-3" /> Step-by-Step Solution
          </p>
          <ol className="space-y-2">
            {parsed.steps.map((step, index) => (
              <li key={`${step}-${index}`} className="rounded-md border border-border/40 bg-background/40 px-3 py-2">
                <span className="mr-2 font-semibold text-primary">{index + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {parsed.keyConcepts.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Key Concepts</p>
          <div className="flex flex-wrap gap-2">
            {parsed.keyConcepts.map((item, index) => (
              <Badge key={`${item}-${index}`} variant="secondary">{item}</Badge>
            ))}
          </div>
        </div>
      )}

      {parsed.mistakesToAvoid.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <AlertTriangle className="h-3 w-3" /> Common Mistakes to Avoid
          </p>
          <ul className="space-y-1">
            {parsed.mistakesToAvoid.map((item, index) => (
              <li key={`${item}-${index}`} className="text-sm">- {item}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Badge className={confidenceTone(parsed.confidence)}>Confidence: {parsed.confidence}</Badge>
        {parsed.sourceHints.length > 0 && (
          <span className="text-xs text-muted-foreground">
            Source hints: {parsed.sourceHints.join(' | ')}
          </span>
        )}
      </div>

      {parsed.sourceHints.length === 0 && (
        <p className="text-xs text-muted-foreground">Source hints: n/a</p>
      )}

      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <CheckCircle2 className="h-3 w-3" /> AI-generated educational guidance. Verify with your textbook or teacher.
      </p>
    </div>
  );
};

export default AiSuggestionView;
