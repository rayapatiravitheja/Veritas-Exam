import type { AttemptQuestion } from '../../types/attempt';
import { formatQuestionType } from '../../utils/examValidation';

export type SaveIndicatorState = 'idle' | 'saving' | 'saved' | 'error';

interface ExamQuestionCardProps {
  index: number;
  total: number;
  question: AttemptQuestion;
  selectedOptionId: string | null;
  textAnswer: string;
  saveState: SaveIndicatorState;
  disabled: boolean;
  onSelectOption: (optionId: string) => void;
  onTextChange: (value: string) => void;
  onFlushSave: () => void;
}

export function ExamQuestionCard({
  index,
  total,
  question,
  selectedOptionId,
  textAnswer,
  saveState,
  disabled,
  onSelectOption,
  onTextChange,
  onFlushSave,
}: ExamQuestionCardProps) {
  return (
    <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="text-xs font-medium text-slate-500">
          Question {index + 1} of {total} · {formatQuestionType(question.type)} · {question.points}{' '}
          pt{question.points === 1 ? '' : 's'}
        </div>
        <div className="text-xs font-medium" aria-live="polite">
          {saveState === 'saving' && <span className="text-slate-500">Saving…</span>}
          {saveState === 'saved' && <span className="text-emerald-700">Saved</span>}
          {saveState === 'error' && <span className="text-red-700">Save failed — retrying</span>}
        </div>
      </div>

      <h2 className="text-base font-medium text-slate-900 whitespace-pre-wrap leading-relaxed">
        {question.prompt}
      </h2>

      {question.type === 'mcq' ? (
        <fieldset disabled={disabled} className="space-y-2.5">
          <legend className="sr-only">Answer choices for question {index + 1}</legend>
          {question.options.map((opt) => {
            const selected = selectedOptionId === opt.id;
            return (
              <label
                key={opt.id}
                htmlFor={`ans-${question.id}-${opt.id}`}
                className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm cursor-pointer transition-colors ${
                  selected
                    ? 'border-slate-900 bg-slate-50 text-slate-900 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <input
                  id={`ans-${question.id}-${opt.id}`}
                  type="radio"
                  name={`question-${question.id}`}
                  value={opt.id}
                  checked={selected}
                  onChange={() => onSelectOption(opt.id)}
                  className="mt-0.5 h-4 w-4 accent-slate-900 shrink-0"
                />
                <span className="leading-snug">{opt.text}</span>
              </label>
            );
          })}
        </fieldset>
      ) : (
        <div>
          <label htmlFor={`text-${question.id}`} className="sr-only">
            Your answer for question {index + 1}
          </label>
          <textarea
            id={`text-${question.id}`}
            rows={question.type === 'essay' ? 10 : 4}
            maxLength={20_000}
            disabled={disabled}
            value={textAnswer}
            onChange={(e) => onTextChange(e.target.value)}
            onBlur={onFlushSave}
            placeholder={
              question.type === 'essay'
                ? 'Write your essay response here…'
                : 'Write your short answer here…'
            }
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-50"
          />
          <p className="mt-1.5 text-xs text-slate-500 text-right tabular-nums">
            {textAnswer.length.toLocaleString()} / 20,000 characters
          </p>
        </div>
      )}
    </article>
  );
}
