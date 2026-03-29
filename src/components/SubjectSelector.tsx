import { useState, useMemo } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { SUBJECT_CATEGORIES } from '@/lib/subjects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import * as PopoverPrimitive from '@radix-ui/react-popover';

interface SubjectSelectorProps {
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  includeAll?: boolean;
  disabled?: boolean;
}

export const SubjectSelector = ({
  value,
  onValueChange,
  placeholder = 'Select subject',
  includeAll = false,
  disabled = false,
}: SubjectSelectorProps) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const allSubjects = useMemo(() => {
    const subjects = Object.values(SUBJECT_CATEGORIES).flat();
    if (includeAll) {
      return ['All', ...subjects];
    }
    return subjects;
  }, [includeAll]);

  const filteredCategories = useMemo(() => {
    if (!search.trim()) {
      return SUBJECT_CATEGORIES;
    }

    const searchLower = search.toLowerCase();
    const filtered: Record<string, string[]> = {};

    Object.entries(SUBJECT_CATEGORIES).forEach(([category, subjects]) => {
      const matchingSubjects = subjects.filter((subject) =>
        subject.toLowerCase().includes(searchLower)
      );

      if (matchingSubjects.length > 0) {
        filtered[category] = matchingSubjects;
      }
    });

    return filtered;
  }, [search]);

  const displayValue = value === 'All' ? 'All subjects' : value || placeholder;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          <span className="truncate text-left">{displayValue}</span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Content
        className="w-full min-w-[200px] p-0 rounded-md border bg-popover shadow-md z-50"
        align="start"
      >
        <div className="space-y-2 p-3">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search subjects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
              autoFocus
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2"
                title="Clear search"
              >
                <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto space-y-3">
            {includeAll && !search && (
              <button
                onClick={() => {
                  onValueChange('All');
                  setOpen(false);
                  setSearch('');
                }}
                className={cn(
                  'w-full text-left px-2 py-1.5 rounded text-sm hover:bg-accent transition-colors',
                  value === 'All' && 'bg-primary text-primary-foreground'
                )}
              >
                All subjects
              </button>
            )}

            {Object.entries(filteredCategories).length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No subjects found
              </p>
            ) : (
              Object.entries(filteredCategories).map(([category, subjects]) => (
                <div key={category}>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-2 py-1">
                    {category}
                  </p>
                  <div className="space-y-0.5">
                    {subjects.map((subject) => (
                      <button
                        key={subject}
                        onClick={() => {
                          onValueChange(subject);
                          setOpen(false);
                          setSearch('');
                        }}
                        className={cn(
                          'w-full text-left px-2 py-1.5 rounded text-sm hover:bg-accent transition-colors',
                          value === subject && 'bg-primary text-primary-foreground'
                        )}
                      >
                        {subject}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Root>
  );
};
