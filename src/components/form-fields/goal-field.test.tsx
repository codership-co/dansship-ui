import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GoalField } from './goal-field';

import { DansshipAPI, type GoalPayload } from '@core/api';
import '@core/i18n';

const onChange = vi.fn();

function Host({ initial = null }: { initial?: GoalPayload | null }) {
  const [goal, setGoal] = useState(initial);

  return (
    <GoalField
      label='¿Cuál es tu meta?'
      value={goal}
      onChange={next => {
        onChange(next);
        setGoal(next);
      }}
    />
  );
}

describe('GoalField', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(DansshipAPI.goals, 'getOptions').mockResolvedValue({
      ok: true,
      data: { options: [], custom_text_max_length: 50 },
    } as never);
  });
  afterEach(cleanup);

  it('keeps a single goal', () => {
    render(<Host />);

    fireEvent.click(screen.getByRole('radio', { name: 'Soltar el estrés' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Tonificar mi cuerpo' }));

    expect(screen.getAllByRole('radio').filter(radio => (radio as HTMLInputElement).checked)).toHaveLength(1);
    expect(onChange).toHaveBeenLastCalledWith({ option: 'buildBody', custom_text: '' });
    expect(screen.queryByLabelText('Vine a…')).not.toBeInTheDocument();
  });

  it('asks for their own words with the limit of the API', async () => {
    render(<Host />);

    fireEvent.click(screen.getByRole('radio', { name: 'Otra' }));
    fireEvent.change(screen.getByLabelText('Vine a…'), { target: { value: 'volver a bailar' } });

    expect(await screen.findByText('15 de 50')).toBeInTheDocument();
    expect(screen.getByLabelText('Vine a…')).toHaveAttribute('maxlength', '50');
    expect(onChange).toHaveBeenLastCalledWith({ option: 'other', custom_text: 'volver a bailar' });
  });
});
