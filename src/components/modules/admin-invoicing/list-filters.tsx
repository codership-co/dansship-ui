import { useEffect, useState } from 'react';

import { Card, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';

const SEARCH_DEBOUNCE_MS = 300;

export interface FilterSelect {
  name: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}

interface ListFiltersProps {
  searchId: string;
  searchLabel: string;
  searchPlaceholder: string;
  search: string;
  onSearch: (value: string) => void;
  selects: Array<FilterSelect>;
}

export function ListFilters({ searchId, searchLabel, searchPlaceholder, search, onSearch, selects }: ListFiltersProps) {
  const [text, setText] = useState(search);

  useEffect(() => {
    if (text === search) return;

    const timeout = setTimeout(() => onSearch(text), SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [text, search, onSearch]);

  return (
    <Card className='grid gap-3 border-border bg-background-paper p-4 @3xl:grid-cols-3'>
      <div className='grid gap-1.5'>
        <Label htmlFor={searchId}>{searchLabel}</Label>
        <Input
          id={searchId}
          value={text}
          placeholder={searchPlaceholder}
          onChange={event => setText(event.target.value)}
        />
      </div>
      {selects.map(select => (
        <div key={select.name} className='grid gap-1.5'>
          <Label>{select.label}</Label>
          <Select value={select.value} onValueChange={select.onChange}>
            <SelectTrigger aria-label={select.label}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {select.options.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </Card>
  );
}
